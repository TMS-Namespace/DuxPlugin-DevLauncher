// RecentItemsStorage.test.js - Check the saved recent-items list: entries, GUIDs and icon names survive a round trip, and invalid or repeated entries are dropped and counted.
// Rules: Runs in plain node; a saved list must decode to the entries it was encoded from, and a value that is not a list is treated as empty.

const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const resourceTypes = source("Contracts/Values/ResourceType.js");
const storage = source("Storage/RecentItemsStorage.js");

// Compare two values as JSON text, because the module runs in its own realm and its objects do not share this prototype.
function assertSame(actual, expected, message) {
    assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
}

const appId = "4c8620ac-08b2-4f28-bcd7-cbe29a37b597";
const notesId = "7b65f5c6-7284-47cf-9ce2-9a4a71a16571";
// The time the app was opened in its VS Code source record.
const APP_SOURCE_OPENED_AT = 10;
// The recent date of the app entry, which is the date its VS Code source reports.
const APP_DATE = 10;
// The time the app was last launched from the launcher.
const APP_LAUNCHED_AT = 5;
// The time the notes file was opened in its Zed source record.
const NOTES_SOURCE_OPENED_AT = 3;
// The recent date of the notes entry, which is the date its Zed source reports.
const NOTES_DATE = 3;
// An icon name that is a number instead of text, which the decoder must drop.
const NUMERIC_ICON_NAME = 7;
// The number of invalid or repeated entries in the damaged list, each of which is dropped and counted.
const DAMAGED_ENTRY_DROP_COUNT = 8;
// The number of entries without usable dates or counts in the shaped list, each of which is dropped and counted.
const UNSHAPED_ENTRY_DROP_COUNT = 3;
const entries = [
    {
        id: appId,
        path: "/home/u/code/app",
        name: "app",
        kind: resourceKinds.Repository,
        sources: [{ id: "vscode", name: "VS Code", openedAt: APP_SOURCE_OPENED_AT }],
        modifiedAt: 0,
        statAt: 0,
        date: APP_DATE,
        datedAt: 0,
        scannedAt: 0,
        count: 2,
        launchedAt: APP_LAUNCHED_AT,
        lastIde: "vscode",
        locationType: resourceTypes.Local
    },
    {
        id: notesId,
        path: "/home/u/notes.md",
        name: "notes.md",
        kind: resourceKinds.File,
        sources: [{ id: "zed", name: "Zed", openedAt: NOTES_SOURCE_OPENED_AT }],
        modifiedAt: 0,
        statAt: 0,
        date: NOTES_DATE,
        datedAt: 0,
        scannedAt: 0,
        count: 0,
        launchedAt: 0,
        lastIde: "",
        locationType: resourceTypes.Local
    }
];
const iconNames = ["", "text-markdown"];

// Encoding copies each entry and its source records, adds each icon name, and leaves the cache entry as it was.
const encoded = storage.encode(entries, iconNames);
assertSame(
    encoded,
    entries.map((entry, index) => Object.assign({}, entry, { iconName: iconNames[index] })),
    "encoding keeps every field, the GUID included, and adds the icon name"
);
assert.notEqual(encoded[0], entries[0]);
assert.notEqual(encoded[0].sources, entries[0].sources);
encoded[0].sources[0].name = "changed";
assert.equal(entries[0].sources[0].name, "VS Code", "the cache entry keeps its own source record");
assert.equal(entries[0].iconName, undefined, "encoding does not add an icon name to the cache entry");

// A saved list decodes to the same entries in the same order, with their GUIDs and icon names, and nothing is dropped.
const decoded = storage.decode(JSON.parse(JSON.stringify(storage.encode(entries, iconNames))));
assertSame(
    decoded.items.map((entry) => entry.id),
    [appId, notesId],
    "the saved order and GUIDs are kept"
);
assertSame(
    decoded.items.map((entry) => entry.iconName),
    ["", "text-markdown"],
    "the saved icon names are kept"
);
assert.equal(decoded.dropped, 0);

// A list saved without icon names decodes with an empty name for each entry.
const withoutNames = storage.decode(JSON.parse(JSON.stringify(entries)));
assertSame(
    withoutNames.items.map((entry) => entry.iconName),
    ["", ""],
    "an entry saved without an icon name gets an empty one"
);

// A list from the earlier format has no GUIDs, so every entry is dropped and the next scan rebuilds the list.
const earlierFormat = entries.map(function (entry) {
    const copy = Object.assign({}, entry);
    delete copy.id;
    return copy;
});
assertSame(storage.decode(earlierFormat), { items: [], dropped: 2 }, "entries without a GUID are dropped");

// Invalid or repeated entries are dropped and counted: an empty path, a source without a name, a non-text icon name,
// a GUID that is not in the version 4 format, a repeated GUID, a repeated path, a null, and a plain string.
const damaged = storage.decode([
    entries[0],
    { id: notesId, path: "", name: "x", kind: resourceKinds.File, sources: [] },
    { id: notesId, path: "/x", name: "x", kind: resourceKinds.File, sources: [{ id: "vscode" }] },
    { id: notesId, path: "/y", name: "y", kind: resourceKinds.File, sources: [], iconName: NUMERIC_ICON_NAME },
    { id: "not-a-guid", path: "/z", name: "z", kind: resourceKinds.File, sources: [] },
    {
        id: "9c8620ac-08b2-4f28-bcd7-cbe29a37b597",
        path: "/home/u/code/app",
        name: "app",
        kind: resourceKinds.File,
        sources: []
    },
    Object.assign({}, entries[0], { path: "/other/path" }),
    null,
    "text",
    entries[1]
]);
assertSame(
    damaged.items.map((entry) => entry.id),
    [appId, notesId],
    "only the valid entries are kept, the first of each repeated GUID or path"
);
assert.equal(damaged.dropped, DAMAGED_ENTRY_DROP_COUNT, "each dropped entry is counted");

// An entry with the identity fields but missing or non-numeric dates and counts is dropped, because sorting would read NaN.
const withoutDate = Object.assign({}, entries[1], { id: "5d8c3f1e-2b4a-4c6d-8e9f-0a1b2c3d4e5f" });
delete withoutDate.date;
const textCount = Object.assign({}, entries[1], {
    id: "6e9d4a2f-3c5b-4d7e-9f0a-1b2c3d4e5f60",
    path: "/text/count",
    count: "3"
});
const unknownSourceDate = Object.assign({}, entries[1], {
    id: "7f0e5b3a-4d6c-4e8f-8a1b-2c3d4e5f6071",
    path: "/no/source/date"
});
unknownSourceDate.sources = [{ id: "zed", name: "Zed" }];
const shaped = storage.decode([withoutDate, textCount, unknownSourceDate, entries[1]]);
assertSame(
    shaped.items.map((entry) => entry.id),
    [notesId],
    "only the entry with every date and count is kept"
);
assert.equal(
    shaped.dropped,
    UNSHAPED_ENTRY_DROP_COUNT,
    "entries with missing or non-numeric dates are counted as dropped"
);

// A saved value that is not a list is treated as an empty list, not as an error.
assertSame(storage.decode({ path: "/x" }), { items: [], dropped: 0 }, "a value that is not a list is empty");
assertSame(storage.decode(undefined), { items: [], dropped: 0 }, "a missing value is empty");
