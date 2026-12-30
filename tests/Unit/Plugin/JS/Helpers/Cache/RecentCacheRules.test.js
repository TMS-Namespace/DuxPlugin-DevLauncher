// RecentCacheRules.test.js - Check reconciliation of source answers, dates, launches, stat refreshes, and ordering.
// Rules: Runs in plain node; source answers must reconcile without duplicating entries, each entry keeps one GUID for its path,
// and dates are recomputed only past the threshold.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const cache = source("Helpers/Cache/RecentCacheRules.js");
const usageRules = source("Helpers/Cache/RecentCacheUsage.js");
const orderingRules = source("Helpers/Cache/RecentCacheOrdering.js");
const storeRules = source("Helpers/Cache/RecentCacheStore.js");
const providerIdentity = source("Helpers/Providers/ProviderIdentity.js");
const config = source("Helpers/Constants.js");
// The number of milliseconds in one day, which the day offsets in this file are multiplied by.
const DAY_MILLISECONDS = 86400000;
const day = DAY_MILLISECONDS;
// The year of the fixed reference time, in UTC.
const REFERENCE_YEAR = 2026;
// The zero-based month of the fixed reference time, where 10 is November.
const REFERENCE_MONTH_INDEX = 10;
// The day of the month of the fixed reference time.
const REFERENCE_DAY_OF_MONTH = 17;
// The hour of the fixed reference time, in UTC.
const REFERENCE_HOUR = 12;
const now = Date.UTC(REFERENCE_YEAR, REFERENCE_MONTH_INDEX, REFERENCE_DAY_OF_MONTH, REFERENCE_HOUR);
const ide = "4c8620ac-08b2-4f28-bcd7-cbe29a37b597";
const folder = "7b65f5c6-7284-47cf-9ce2-9a4a71a16571";
// The offset, in milliseconds after the first scan, of a later scan that reports the same path again.
const REPEAT_SCAN_OFFSET_MILLISECONDS = 500;
// The offset, in milliseconds after the first scan, of the scan in which the first source stops reporting a path.
const FIRST_SOURCE_STOP_OFFSET_MILLISECONDS = 1000;
// The offset, in milliseconds after the first scan, of the scan in which the second source stops reporting a path.
const SECOND_SOURCE_STOP_OFFSET_MILLISECONDS = 2000;
// The age, in days, of the first date a source reports in the newer-date check.
const FIRST_REPORTED_AGE_DAYS = 5;
// The offset, in milliseconds after the first scan, of the scan in which a newer date is reported.
const NEWER_DATE_SCAN_OFFSET_MILLISECONDS = 30000;
// The age, in days, of a date reported past the threshold, which is recomputed on the next scan.
const RECOMPUTED_DATE_AGE_DAYS = 3;
// The number of days after the first scan at which a launch is recorded.
const LAUNCH_OFFSET_DAYS = 5;
// The number of days after the first scan at which the usage map is synced and the saved activity is trimmed.
const SYNC_OFFSET_DAYS = 6;
// The age, in days, of a file's modification time from a stat refresh, which is older than the source date.
const MODIFIED_TIME_AGE_DAYS = 10;
// The age, in days, of the oldest entry in the ordering test.
const OLDEST_ENTRY_AGE_DAYS = 9;
// The number of launches of the oldest entry in the ordering test, which still sorts last because it is oldest.
const OLDEST_ENTRY_LAUNCH_COUNT = 50;
// The number of launches of each of the two newest entries in the ordering test, which tie and sort by path.
const TIED_ENTRY_LAUNCH_COUNT = 7;
// The number of launches saved for an entry under its GUID, which applies once the entry exists.
const RESTORED_LAUNCH_COUNT = 4;

// The cache is keyed by GUID and the path index maps each path to its GUID; these helpers read the entry for a path.
let store = {};
let pathIndex = {};
// Returns the entry the path index resolves for a path, or nothing when the path is not cached.
function entryAt(path) {
    return storeRules.entryFor(store, pathIndex, path);
}
// Lists every cached path, sorted, so tests can compare the whole cache at once.
function pathsInCache() {
    return Object.values(store)
        .map((entry) => entry.path)
        .sort();
}

// A source's answer creates one entry per path, under a GUID, dated from that source's history bound at once.
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/a.js", kind: resourceKinds.File, openedAt: now - 2 * day }],
    usage: {},
    now
});
const firstId = pathIndex["/tmp/a.js"];
assert.ok(providerIdentity.valid(firstId), "each new entry gets a GUID in the version 4 format");
assert.equal(entryAt("/tmp/a.js").id, firstId);
assert.equal(entryAt("/tmp/a.js").name, "a.js");
assert.equal(entryAt("/tmp/a.js").date, now - 2 * day);
assert.equal(entryAt("/tmp/a.js").sources[0].name, "Code");

// Two sources of one path keep one entry, and its date is the latest date any source reported.
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: folder,
    sourceName: "Folder 7b65f5",
    items: [{ path: "/tmp/a.js", kind: resourceKinds.Repository, openedAt: 0 }],
    usage: {},
    now
});
assert.equal(entryAt("/tmp/a.js").sources.length, 2);
assert.equal(entryAt("/tmp/a.js").kind, resourceKinds.Repository);
assert.equal(entryAt("/tmp/a.js").date, now - 2 * day);

// A later scan that reports the path again keeps the same GUID, so the entry is the same item.
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/a.js", kind: resourceKinds.File, openedAt: now - 2 * day }],
    usage: {},
    now: now + REPEAT_SCAN_OFFSET_MILLISECONDS
});
assert.equal(pathIndex["/tmp/a.js"], firstId, "a reported path keeps its GUID across scans");

// A source that stops reporting a path loses it; the entry stays while another source still reports it.
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [],
    usage: {},
    now: now + FIRST_SOURCE_STOP_OFFSET_MILLISECONDS
});
assert.equal(entryAt("/tmp/a.js").sources.length, 1);
assert.equal(entryAt("/tmp/a.js").sources[0].id, folder);
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: folder,
    sourceName: "Folder 7b65f5",
    items: [],
    usage: {},
    now: now + SECOND_SOURCE_STOP_OFFSET_MILLISECONDS
});
assert.equal(Object.keys(store).length, 0, "an entry with no source left is removed");
assert.equal(pathIndex["/tmp/a.js"], undefined, "a removed entry leaves the path index too");

// Dates older than the threshold are recomputed; newer ones are kept, so a scan does not repeat the date work.
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/b.js", kind: resourceKinds.File, openedAt: now - day }],
    usage: {},
    now
});
const datedAt = entryAt("/tmp/b.js").datedAt;
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/b.js", kind: resourceKinds.File, openedAt: now - day }],
    usage: {},
    now: now + config.redateMilliseconds - 1
});
assert.equal(entryAt("/tmp/b.js").datedAt, datedAt, "a date inside the threshold is not recomputed");
assert.equal(entryAt("/tmp/b.js").date, now - day);
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/b.js", kind: resourceKinds.File, openedAt: now - RECOMPUTED_DATE_AGE_DAYS * day }],
    usage: {},
    now: now + config.redateMilliseconds
});
assert.equal(
    entryAt("/tmp/b.js").date,
    now - RECOMPUTED_DATE_AGE_DAYS * day,
    "a date past the threshold is recomputed"
);

// A newer date reported by a source is applied at once, even inside the threshold.
const newerIndex = {};
let newerStore = cache.reconcile({
    cache: {},
    pathIndex: newerIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/i.js", kind: resourceKinds.File, openedAt: now - FIRST_REPORTED_AGE_DAYS * day }],
    usage: {},
    now
});
newerStore = cache.reconcile({
    cache: newerStore,
    pathIndex: newerIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/i.js", kind: resourceKinds.File, openedAt: now - day }],
    usage: {},
    now: now + NEWER_DATE_SCAN_OFFSET_MILLISECONDS
});
assert.equal(
    storeRules.entryFor(newerStore, newerIndex, "/tmp/i.js").date,
    now - day,
    "a newer source date inside the threshold is applied at once"
);

// A launch is recorded in the usage map first; the entry then takes the saved activity and moves to the time of the launch.
store = {};
pathIndex = {};
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/b.js", kind: resourceKinds.File, openedAt: now - day }],
    usage: {},
    now
});
// The usage map is keyed by the entry's GUID, so the launch is recorded under the GUID the path index gives.
const launchedId = pathIndex["/tmp/b.js"];
const launched = { [launchedId]: { count: 1, recent: now + LAUNCH_OFFSET_DAYS * day, ide: ide } };
store = usageRules.recordLaunch(store, launchedId, launched, now + LAUNCH_OFFSET_DAYS * day);
assert.equal(entryAt("/tmp/b.js").count, 1);
assert.equal(entryAt("/tmp/b.js").lastIde, ide);
assert.equal(entryAt("/tmp/b.js").date, now + LAUNCH_OFFSET_DAYS * day);

// The usage map is the only store: an entry whose saved activity was trimmed shows none after the next sync.
store = usageRules.syncUsage(store, {}, now + SYNC_OFFSET_DAYS * day);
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
const restored = cache.reconcile({
    cache: {},
    pathIndex: restoredIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/c.js", kind: resourceKinds.File, openedAt: now - day }],
    usage: { "/tmp/c.js": { count: RESTORED_LAUNCH_COUNT, recent: now - 2 * day, ide: folder } },
    now
});
const restoredEntry = storeRules.entryFor(restored, restoredIndex, "/tmp/c.js");
assert.equal(restoredEntry.count, 0, "a count keyed by path applied to an entry");

// A count keyed by the entry's GUID applies once the entry exists.
usageRules.syncUsage(
    restored,
    { [restoredIndex["/tmp/c.js"]]: { count: RESTORED_LAUNCH_COUNT, recent: now - 2 * day, ide: folder } },
    now
);
assert.equal(restoredEntry.count, RESTORED_LAUNCH_COUNT);
assert.equal(restoredEntry.lastIde, folder);

// A stat refresh sets the modification time; the earlier of the file date and the source date is the date.
store = {};
pathIndex = {};
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/d.js", kind: resourceKinds.File, openedAt: now - day }],
    usage: {},
    now
});
store = cache.applyModifiedTimes({
    cache: store,
    pathIndex,
    modifiedByPath: { "/tmp/d.js": now - MODIFIED_TIME_AGE_DAYS * day },
    missingPaths: [],
    now: now + config.redateMilliseconds
});
assert.equal(entryAt("/tmp/d.js").modifiedAt, now - MODIFIED_TIME_AGE_DAYS * day);
assert.equal(entryAt("/tmp/d.js").date, now - MODIFIED_TIME_AGE_DAYS * day, "the older file date caps the source date");
assert.ok(entryAt("/tmp/d.js").statAt > 0);

// A path that did not answer the stat is missing and is removed from the cache and the index.
store = cache.applyModifiedTimes({
    cache: store,
    pathIndex,
    modifiedByPath: {},
    missingPaths: ["/tmp/d.js"],
    now: now + 2 * config.redateMilliseconds
});
assert.equal(entryAt("/tmp/d.js"), undefined);
assert.equal(pathIndex["/tmp/d.js"], undefined);

// Only paths never read, or read longer ago than the threshold, need a stat.
store = {};
pathIndex = {};
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [
        { path: "/tmp/e.js", kind: resourceKinds.File, openedAt: now },
        { path: "/tmp/f.js", kind: resourceKinds.File, openedAt: now }
    ],
    usage: {},
    now
});
entryAt("/tmp/f.js").statAt = now;
assert.deepEqual(Array.from(orderingRules.stalePaths(store, now)), ["/tmp/e.js"]);
assert.deepEqual(Array.from(orderingRules.stalePaths(store, now + config.redateMilliseconds)), [
    "/tmp/e.js",
    "/tmp/f.js"
]);

// Dropping a removed source takes its items out, and keeps the others.
store = {};
pathIndex = {};
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [{ path: "/tmp/g.js", kind: resourceKinds.File, openedAt: now }],
    usage: {},
    now
});
store = cache.reconcile({
    cache: store,
    pathIndex,
    sourceId: folder,
    sourceName: "Folder",
    items: [
        { path: "/tmp/g.js", kind: resourceKinds.Repository, openedAt: 0 },
        { path: "/tmp/h.js", kind: resourceKinds.Repository, openedAt: 0 }
    ],
    usage: {},
    now
});
store = cache.dropSources(store, pathIndex, [ide], now);
assert.deepEqual(pathsInCache(), ["/tmp/g.js", "/tmp/h.js"]);
assert.equal(entryAt("/tmp/g.js").sources.length, 1);

// Ordering: newest date first, then the most launches, then the path; the cache is ordered once, never when searched.
const ordered = orderingRules.sortEntries({
    old: { id: "old", path: "/tmp/old.js", date: now - OLDEST_ENTRY_AGE_DAYS * day, count: OLDEST_ENTRY_LAUNCH_COUNT },
    "new-few": { id: "new-few", path: "/tmp/new-few.js", date: now, count: 1 },
    "new-many": { id: "new-many", path: "/tmp/new-many.js", date: now, count: TIED_ENTRY_LAUNCH_COUNT },
    "new-b": { id: "new-b", path: "/tmp/new-b.js", date: now, count: TIED_ENTRY_LAUNCH_COUNT }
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
const networkStore = cache.reconcile({
    cache: {},
    pathIndex: networkIndex,
    sourceId: ide,
    sourceName: "Code",
    items: [
        { path: remotePath, kind: resourceKinds.File, openedAt: now - day },
        {
            path: "/run/user/1000/gvfs/smb-share:server=host,share=team/item",
            kind: resourceKinds.File,
            openedAt: now - day
        }
    ],
    usage: {},
    now
});
assert.equal(storeRules.entryFor(networkStore, networkIndex, remotePath).date, now - day);
assert.ok(!Array.from(orderingRules.stalePaths(networkStore, now)).includes(remotePath));
assert.ok(Array.from(orderingRules.stalePaths(networkStore, now)).some((path) => path.includes("/gvfs/")));

// A mounted share whose filesystem reports no usable mtime keeps its provider date.
const sharePath = "/run/user/1000/gvfs/smb-share:server=host,share=team/item";
cache.applyModifiedTimes({
    cache: networkStore,
    pathIndex: networkIndex,
    modifiedByPath: { [sharePath]: 0 },
    missingPaths: [],
    now
});
assert.equal(storeRules.entryFor(networkStore, networkIndex, sharePath).date, now - day);
