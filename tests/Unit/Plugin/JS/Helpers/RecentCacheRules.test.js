// RecentCacheRules.test.js - Check reconciliation of source answers, dates, launches, stat refreshes, and ordering.
// Rules: Runs in plain node; source answers must reconcile without duplicating entries, each entry keeps one GUID for its path,
// and dates are recomputed only past the threshold.
const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const cache = source("Helpers/RecentCacheRules.js");
const usageRules = source("Helpers/RecentCacheUsage.js");
const orderingRules = source("Helpers/RecentCacheOrdering.js");
const storeRules = source("Helpers/RecentCacheStore.js");
const providerIdentity = source("Helpers/ProviderIdentity.js");
const config = source("Helpers/Constants.js");
const day = 86400000;
const now = Date.UTC(2026, 10, 17, 12);
const ide = "4c8620ac-08b2-4f28-bcd7-cbe29a37b597";
const folder = "7b65f5c6-7284-47cf-9ce2-9a4a71a16571";

// The cache is keyed by GUID and the path index maps each path to its GUID; these helpers read the entry for a path.
let store = {};
let pathIndex = {};
function entryAt(path) {
    return storeRules.entryFor(store, pathIndex, path);
}
function pathsInCache() {
    return Object.values(store)
        .map((entry) => entry.path)
        .sort();
}

// A source's answer creates one entry per path, under a GUID, dated from that source's history bound at once.
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/a.js", kind: "file", openedAt: now - 2 * day }],
    {},
    now
);
const firstId = pathIndex["/tmp/a.js"];
assert.ok(providerIdentity.valid(firstId), "each new entry gets a GUID in the version 4 format");
assert.equal(entryAt("/tmp/a.js").id, firstId);
assert.equal(entryAt("/tmp/a.js").name, "a.js");
assert.equal(entryAt("/tmp/a.js").date, now - 2 * day);
assert.equal(entryAt("/tmp/a.js").sources[0].name, "Code");

// Two sources of one path keep one entry, and its date is the latest date any source reported.
store = cache.reconcile(
    store,
    pathIndex,
    folder,
    "Folder 7b65f5",
    [{ path: "/tmp/a.js", kind: "repository", openedAt: 0 }],
    {},
    now
);
assert.equal(entryAt("/tmp/a.js").sources.length, 2);
assert.equal(entryAt("/tmp/a.js").kind, "repository");
assert.equal(entryAt("/tmp/a.js").date, now - 2 * day);

// A later scan that reports the path again keeps the same GUID, so the entry is the same item.
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/a.js", kind: "file", openedAt: now - 2 * day }],
    {},
    now + 500
);
assert.equal(pathIndex["/tmp/a.js"], firstId, "a reported path keeps its GUID across scans");

// A source that stops reporting a path loses it; the entry stays while another source still reports it.
store = cache.reconcile(store, pathIndex, ide, "Code", [], {}, now + 1000);
assert.equal(entryAt("/tmp/a.js").sources.length, 1);
assert.equal(entryAt("/tmp/a.js").sources[0].id, folder);
store = cache.reconcile(store, pathIndex, folder, "Folder 7b65f5", [], {}, now + 2000);
assert.equal(Object.keys(store).length, 0, "an entry with no source left is removed");
assert.equal(pathIndex["/tmp/a.js"], undefined, "a removed entry leaves the path index too");

// Dates older than the threshold are recomputed; newer ones are kept, so a scan does not repeat the date work.
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/b.js", kind: "file", openedAt: now - day }],
    {},
    now
);
const datedAt = entryAt("/tmp/b.js").datedAt;
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/b.js", kind: "file", openedAt: now - day }],
    {},
    now + config.redateMilliseconds - 1
);
assert.equal(entryAt("/tmp/b.js").datedAt, datedAt, "a date inside the threshold is not recomputed");
assert.equal(entryAt("/tmp/b.js").date, now - day);
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/b.js", kind: "file", openedAt: now - 3 * day }],
    {},
    now + config.redateMilliseconds
);
assert.equal(entryAt("/tmp/b.js").date, now - 3 * day, "a date past the threshold is recomputed");

// A newer date reported by a source is applied at once, even inside the threshold.
const newerIndex = {};
let newerStore = cache.reconcile(
    {},
    newerIndex,
    ide,
    "Code",
    [{ path: "/tmp/i.js", kind: "file", openedAt: now - 5 * day }],
    {},
    now
);
newerStore = cache.reconcile(
    newerStore,
    newerIndex,
    ide,
    "Code",
    [{ path: "/tmp/i.js", kind: "file", openedAt: now - day }],
    {},
    now + 30000
);
assert.equal(
    storeRules.entryFor(newerStore, newerIndex, "/tmp/i.js").date,
    now - day,
    "a newer source date inside the threshold is applied at once"
);

// A launch is recorded in the usage map first; the entry then takes the saved activity and moves to the time of the launch.
store = {};
pathIndex = {};
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/b.js", kind: "file", openedAt: now - day }],
    {},
    now
);
// The usage map is keyed by the entry's GUID, so the launch is recorded under the GUID the path index gives.
const launchedId = pathIndex["/tmp/b.js"];
const launched = { [launchedId]: { count: 1, recent: now + 5 * day, ide: ide } };
store = usageRules.recordLaunch(store, launchedId, launched, now + 5 * day);
assert.equal(entryAt("/tmp/b.js").count, 1);
assert.equal(entryAt("/tmp/b.js").lastIde, ide);
assert.equal(entryAt("/tmp/b.js").date, now + 5 * day);

// The usage map is the only store: an entry whose saved activity was trimmed shows none after the next sync.
store = usageRules.syncUsage(store, {}, now + 6 * day);
assert.equal(entryAt("/tmp/b.js").count, 0);
assert.equal(entryAt("/tmp/b.js").lastIde, "");

// A launch of an item the cache no longer holds never creates an entry without a source.
assert.deepEqual(Object.keys(usageRules.recordLaunch({}, "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", launched, now)), []);

// Activity saved by path from earlier versions is dropped; only GUID keys survive.
const guidKey = "4f2f7b8e-1c3a-4d5e-8f90-123456789abc";
assert.equal(
    JSON.stringify(usageRules.withIdentifiers({ "/tmp/b.js": { count: 1 }, [guidKey]: { count: 2 } })),
    JSON.stringify({ [guidKey]: { count: 2 } })
);

// Launch counts are keyed by GUID: a count saved under the path does not apply to the entry the source creates.
const restoredIndex = {};
const restored = cache.reconcile(
    {},
    restoredIndex,
    ide,
    "Code",
    [{ path: "/tmp/c.js", kind: "file", openedAt: now - day }],
    { "/tmp/c.js": { count: 4, recent: now - 2 * day, ide: folder } },
    now
);
const restoredEntry = storeRules.entryFor(restored, restoredIndex, "/tmp/c.js");
assert.equal(restoredEntry.count, 0, "a count keyed by path applied to an entry");

// A count keyed by the entry's GUID applies once the entry exists.
usageRules.syncUsage(restored, { [restoredIndex["/tmp/c.js"]]: { count: 4, recent: now - 2 * day, ide: folder } }, now);
assert.equal(restoredEntry.count, 4);
assert.equal(restoredEntry.lastIde, folder);

// A stat refresh sets the modification time; the earlier of the file date and the source date is the date.
store = {};
pathIndex = {};
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [{ path: "/tmp/d.js", kind: "file", openedAt: now - day }],
    {},
    now
);
store = cache.applyModifiedTimes(
    store,
    pathIndex,
    { "/tmp/d.js": now - 10 * day },
    [],
    now + config.redateMilliseconds
);
assert.equal(entryAt("/tmp/d.js").modifiedAt, now - 10 * day);
assert.equal(entryAt("/tmp/d.js").date, now - 10 * day, "the older file date caps the source date");
assert.ok(entryAt("/tmp/d.js").statAt > 0);

// A path that did not answer the stat is missing and is removed from the cache and the index.
store = cache.applyModifiedTimes(store, pathIndex, {}, ["/tmp/d.js"], now + 2 * config.redateMilliseconds);
assert.equal(entryAt("/tmp/d.js"), undefined);
assert.equal(pathIndex["/tmp/d.js"], undefined);

// Only paths never read, or read longer ago than the threshold, need a stat.
store = {};
pathIndex = {};
store = cache.reconcile(
    store,
    pathIndex,
    ide,
    "Code",
    [
        { path: "/tmp/e.js", kind: "file", openedAt: now },
        { path: "/tmp/f.js", kind: "file", openedAt: now }
    ],
    {},
    now
);
entryAt("/tmp/f.js").statAt = now;
assert.deepEqual(Array.from(orderingRules.stalePaths(store, now)), ["/tmp/e.js"]);
assert.deepEqual(Array.from(orderingRules.stalePaths(store, now + config.redateMilliseconds)), [
    "/tmp/e.js",
    "/tmp/f.js"
]);

// Dropping a removed source takes its items out, and keeps the others.
store = {};
pathIndex = {};
store = cache.reconcile(store, pathIndex, ide, "Code", [{ path: "/tmp/g.js", kind: "file", openedAt: now }], {}, now);
store = cache.reconcile(
    store,
    pathIndex,
    folder,
    "Folder",
    [
        { path: "/tmp/g.js", kind: "repository", openedAt: 0 },
        { path: "/tmp/h.js", kind: "repository", openedAt: 0 }
    ],
    {},
    now
);
store = cache.dropSources(store, pathIndex, [ide], now);
assert.deepEqual(pathsInCache(), ["/tmp/g.js", "/tmp/h.js"]);
assert.equal(entryAt("/tmp/g.js").sources.length, 1);

// Ordering: newest date first, then the most launches, then the path; the cache is ordered once, never when searched.
const ordered = orderingRules.sortEntries({
    old: { id: "old", path: "/tmp/old.js", date: now - 9 * day, count: 50 },
    "new-few": { id: "new-few", path: "/tmp/new-few.js", date: now, count: 1 },
    "new-many": { id: "new-many", path: "/tmp/new-many.js", date: now, count: 7 },
    "new-b": { id: "new-b", path: "/tmp/new-b.js", date: now, count: 7 }
});
assert.deepEqual(
    Array.from(ordered, (entry) => entry.path),
    ["/tmp/new-b.js", "/tmp/new-many.js", "/tmp/new-few.js", "/tmp/old.js"]
);

// The cache keeps only its newest entries up to the bound, and removes the rest from the cache and the index.
const boundedIndex = { "/tmp/x1.js": "x1", "/tmp/x2.js": "x2", "/tmp/x3.js": "x3" };
const bounded = {
    x1: { id: "x1", path: "/tmp/x1.js", date: now, count: 0 },
    x2: { id: "x2", path: "/tmp/x2.js", date: now - day, count: 0 },
    x3: { id: "x3", path: "/tmp/x3.js", date: now - 2 * day, count: 0 }
};
const keptEntries = orderingRules.orderAndBound(bounded, boundedIndex, 2);
assert.deepEqual(
    Array.from(keptEntries, (entry) => entry.path),
    ["/tmp/x1.js", "/tmp/x2.js"]
);
assert.equal(bounded.x3, undefined, "an entry beyond the bound is removed from the cache");
assert.equal(boundedIndex["/tmp/x3.js"], undefined, "an entry beyond the bound is removed from the index");
assert.equal(Object.keys(bounded).length, 2);

// Remote items remain in the cache without being sent to local filesystem stat.
const remotePath = "vscode-remote://ssh-remote+host/work/item";
const networkIndex = {};
const networkStore = cache.reconcile(
    {},
    networkIndex,
    ide,
    "Code",
    [
        { path: remotePath, kind: "file", openedAt: now - day },
        { path: "/run/user/1000/gvfs/smb-share:server=host,share=team/item", kind: "file", openedAt: now - day }
    ],
    {},
    now
);
assert.equal(storeRules.entryFor(networkStore, networkIndex, remotePath).date, now - day);
assert.ok(!Array.from(orderingRules.stalePaths(networkStore, now)).includes(remotePath));
assert.ok(Array.from(orderingRules.stalePaths(networkStore, now)).some((path) => path.includes("/gvfs/")));

// A mounted share whose filesystem reports no usable mtime keeps its provider date.
const sharePath = "/run/user/1000/gvfs/smb-share:server=host,share=team/item";
cache.applyModifiedTimes(networkStore, networkIndex, { [sharePath]: 0 }, [], now);
assert.equal(storeRules.entryFor(networkStore, networkIndex, sharePath).date, now - day);
