// LauncherRules.test.js - Check that the launcher filters ordered entries, applies the age cutoff and limit, and presents them.
// Rules: Runs in plain node; items keep their cached order and honor the age cutoff and limit, and the host transformer check runs only when the host source exists.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const { codeId, codiumId, configured } = require("../../../../../Helpers/ProviderFixture.cjs");
const rules = source("Helpers/Launch/LauncherRules.js");

// The number of milliseconds in one day.
const MILLISECONDS_PER_DAY = 86400000;
// The number of days in one month, as the age cutoff fixtures count it.
const DAYS_PER_MONTH = 30;
// The number of months in the age cutoff fixtures.
const CUTOFF_MONTHS = 3;
// The age cutoff in days, which is the cutoff months counted at thirty days each.
const CUTOFF_DAYS = CUTOFF_MONTHS * DAYS_PER_MONTH;
// The age in days of the old entries, which are older than the age cutoff.
const OLD_ENTRY_AGE_DAYS = 400;
// The launch count of the old archive entry.
const ARCHIVE_LAUNCH_COUNT = 9;
// The age in days of the source that changed its last opened time.
const CHANGED_SOURCE_AGE_DAYS = 5;
// The result limit that most checks in this file apply.
const RESULT_LIMIT = 10;
// A larger result limit, which keeps every entry that a check needs.
const LARGE_RESULT_LIMIT = 100;
// The year of the fixed current date.
const FIXTURE_YEAR = 2026;
// The zero-based month index of the fixed current date, which is November.
const NOVEMBER_MONTH_INDEX = 10;
// The day of the month of the fixed current date.
const FIXTURE_NOW_DAY = 17;
// The UTC hour that the fixed current date is set to.
const NOON_HOUR = 12;

const day = MILLISECONDS_PER_DAY;
const now = Date.UTC(FIXTURE_YEAR, NOVEMBER_MONTH_INDEX, FIXTURE_NOW_DAY, NOON_HOUR);

// A cache entry as the cache builds it: a date, a count, and the sources that reported it.
function entry(request) {
    const { path, date, count, sources, lastIde } = request;
    return {
        path: path,
        name: path.split("/").pop(),
        kind: resourceKinds.File,
        date: date,
        count: count || 0,
        sources: sources || [],
        lastIde: lastIde || "",
        modifiedAt: 0,
        statAt: 0,
        datedAt: now,
        launchedAt: 0,
        scannedAt: now
    };
}
// Each entry's date is the date its sources give, as the cache computes it, so the subtitle and the order agree.
const codeSource = { id: codeId, name: "Code", openedAt: now };
const codiumSource = { id: codiumId, name: "VSCodium", openedAt: now - 2 * day };
const entries = [
    entry({ path: "/tmp/project-folder/report.txt", date: now, count: 0, sources: [codeSource] }),
    entry({ path: "/tmp/project/notes.md", date: now - day, count: 2, sources: [codiumSource], lastIde: codiumId }),
    entry({
        path: "/tmp/old/archive.zip",
        date: now - OLD_ENTRY_AGE_DAYS * day,
        count: ARCHIVE_LAUNCH_COUNT,
        sources: [{ id: codeId, name: "Code", openedAt: now - OLD_ENTRY_AGE_DAYS * day }]
    })
];

// The entries come in as ordered; the launcher keeps that order and presents them with their chosen IDE and age.
const found = rules.items(entries, "", {
    limit: RESULT_LIMIT,
    providers: configured,
    defaultProvider: codeId,
    cutoff: now - CUTOFF_DAYS * day,
    searchPaths: false,
    now: now
});
assert.deepEqual(
    Array.from(found, (item) => item.path),
    ["/tmp/project-folder/report.txt", "/tmp/project/notes.md"]
);
assert.equal(found[0].provider, codeId);
assert.equal(found[1].provider, codiumId, "the IDE that launched the item last opens it");
assert.equal(found[1].sourceProvider, codiumId);
assert.deepEqual(Array.from(found[1].sources), ["VSCodium"]);
assert.equal(found[0].comment, "/tmp/project-folder/report.txt");
assert.equal(found[0].ageLabel, "just now");

// A search matches the name, or the whole path when path search is on.
assert.equal(
    rules.items(entries, "report", {
        limit: RESULT_LIMIT,
        providers: configured,
        defaultProvider: codeId,
        cutoff: 0,
        searchPaths: false,
        now: now
    }).length,
    1
);
assert.equal(
    rules.items(entries, "project-folder", {
        limit: RESULT_LIMIT,
        providers: configured,
        defaultProvider: codeId,
        cutoff: 0,
        searchPaths: false,
        now: now
    }).length,
    0
);
assert.equal(
    rules.items(entries, "project-folder", {
        limit: RESULT_LIMIT,
        providers: configured,
        defaultProvider: codeId,
        cutoff: 0,
        searchPaths: true,
        now: now
    }).length,
    1
);

// An @IDE override selects that IDE, and an unknown override shows nothing.
assert.equal(
    rules.items(entries, "notes @Code", {
        limit: RESULT_LIMIT,
        providers: configured,
        defaultProvider: codiumId,
        cutoff: 0,
        searchPaths: false,
        now: now
    })[0].provider,
    codeId
);
assert.equal(
    rules.items(entries, "@Unknown", {
        limit: RESULT_LIMIT,
        providers: configured,
        defaultProvider: codeId,
        cutoff: 0,
        searchPaths: false,
        now: now
    }).length,
    0
);

// Items older than the cutoff are hidden, and the limit keeps only the first matches in order.
assert.equal(
    rules.items(entries, "archive", {
        limit: RESULT_LIMIT,
        providers: configured,
        defaultProvider: codeId,
        cutoff: now - CUTOFF_DAYS * day,
        searchPaths: false,
        now: now
    }).length,
    0
);
assert.deepEqual(
    Array.from(
        rules.items(entries, "", {
            limit: 1,
            providers: configured,
            defaultProvider: codeId,
            cutoff: 0,
            searchPaths: false,
            now: now
        }),
        (item) => item.path
    ),
    ["/tmp/project-folder/report.txt"]
);

// With no launchable IDE, the default is the system opener, and the launch is recorded with the IDE that opened it.
assert.equal(
    rules.items(entries, "notes", {
        limit: RESULT_LIMIT,
        providers: [],
        defaultProvider: "",
        cutoff: 0,
        searchPaths: false,
        now: now
    })[0].provider,
    ""
);
// The usage map is keyed by the item's GUID, never by its path.
const itemId = "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";
const usage = rules.recordLaunch({ usage: {}, id: itemId, ideId: codeId, now, limit: RESULT_LIMIT });
assert.equal(usage[itemId].count, 1);
assert.equal(usage[itemId].ide, codeId);
assert.equal(usage["/tmp/project"], undefined);

// Cached ranking and filtering must use the same date as the subtitle, even before a source-date refresh is due.
const changedSource = entry({
    path: "/tmp/changed",
    date: now - day,
    count: 0,
    sources: [{ id: codeId, name: "Code", openedAt: now - CHANGED_SOURCE_AGE_DAYS * day }]
});
const unchangedSource = entry({
    path: "/tmp/unchanged",
    date: now - 2 * day,
    count: 0,
    sources: [{ id: codeId, name: "Code", openedAt: now - 2 * day }]
});
const stableDates = rules.items([changedSource, unchangedSource], "", {
    limit: RESULT_LIMIT,
    providers: configured,
    defaultProvider: codeId,
    cutoff: 0,
    searchPaths: false,
    now: now
});
assert.deepEqual(
    Array.from(stableDates, (item) => item.ageLabel),
    ["1d ago", "2d ago"]
);

// A deduplicated path retains every reporting IDE, excluding folder sources and unavailable IDEs.
const sharedEntry = entry({
    path: "/tmp/shared.js",
    date: now,
    count: 0,
    sources: [
        codeSource,
        { id: "folder", name: "Folder", openedAt: now },
        codiumSource,
        { id: "unavailable", name: "Unavailable", openedAt: now }
    ]
});
const sharedItem = rules.items([sharedEntry], "shared", {
    limit: RESULT_LIMIT,
    providers: configured,
    defaultProvider: codeId,
    cutoff: 0,
    searchPaths: false,
    now
})[0];
assert.deepEqual(Array.from(sharedItem.sourceProviders), [codeId, codiumId]);

// Dux's actual plugin transformer preserves the supplied primary action and executes the same item.
assert.equal(found[0].primaryAction.name, "Launch");
assert.equal(found[0].primaryAction.action, "execute");
const hostTransformer = require("node:path").join(
    process.env.DMS_SOURCE_ROOT || "/usr/share/quickshell/dms",
    "Modals/DLauncherV2/ItemTransformers.js"
);
if (require("node:fs").existsSync(hostTransformer)) {
    const transform = require("../../../../../Audits/LoadQmlJs.js").load(hostTransformer);
    const transformed = transform.transformPluginItem(found[0], "devLauncher", "Select");
    assert.equal(transformed.primaryAction.name, "Launch");
    assert.equal(transformed.primaryAction.action, "execute");
    assert.equal(transformed.data.path, found[0].path);
}

// Remote entries are kept even if their provider date is older than the local age cutoff.
const remoteEntry = entry({
    path: "vscode-remote://ssh-remote+host/work/item.js",
    date: now - OLD_ENTRY_AGE_DAYS * day,
    count: 0,
    sources: [codeSource]
});
const remoteResults = rules.items([remoteEntry], "item", {
    limit: LARGE_RESULT_LIMIT,
    providers: [{ id: codeId, name: "Code" }],
    defaultProvider: "",
    cutoff: now - CUTOFF_DAYS * day,
    searchPaths: false,
    now
});
assert.equal(remoteResults.length, 1);

// A remote item cannot be redirected to an IDE that did not report it, including by @alias or last-use state.
const remoteOwner = entry({
    path: "vscode-remote://ssh-remote+host/work/remote.js",
    date: now,
    count: 0,
    sources: [codeSource]
});
remoteOwner.lastIde = codiumId;
const remoteOptions = {
    limit: LARGE_RESULT_LIMIT,
    providers: configured,
    defaultProvider: codiumId,
    cutoff: 0,
    searchPaths: false,
    now
};
assert.equal(rules.items([remoteOwner], "remote.js", remoteOptions)[0].provider, codeId);
assert.equal(rules.items([remoteOwner], "remote.js @VSCodium", remoteOptions).length, 0);
assert.equal(rules.items([remoteOwner], "remote.js @Code", remoteOptions)[0].provider, codeId);
