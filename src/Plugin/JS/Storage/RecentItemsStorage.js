// RecentItemsStorage.js - Encode the ordered recent-items cache for saving, and decode a saved list back into valid entries.
// Rules: Pure format handling for the saved recent-items list; it returns plain data and never touches storage, QML types or logging.
.pragma library
.import "../Helpers/Providers/ProviderIdentity.js" as ProviderIdentity

// A saved entry that does not match the current shape is dropped and counted, and is never guessed at.
// Every entry needs its GUID; an entry from the earlier format has none, so it is dropped and the next scan rebuilds it.
// Copy each cache entry into plain data that can be saved as JSON, with its own copy of each source record.
// The icon name of each entry comes from the parallel list iconNames; an entry with no name read yet is saved with "".

function encode(entries, iconNames) {
    return entries.map(function (entry, index) {
        return Object.assign({}, entry, {
            sources: entry.sources.map(function (source) {
                return Object.assign({}, source);
            }),
            iconName: iconNames[index] || ""
        });
    });
}

// Whether a value is a finite number, so sorting and date checks never see a missing or text value.
function finiteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
}

// Whether a saved value has the shape of one cache entry: a GUID, a path, a kind, a name, the sources that reported it,
// the dates and counts that ordering and the launcher read, and an icon name when one was saved.
function validEntry(value) {
    return (
        !!value &&
        typeof value === "object" &&
        ProviderIdentity.valid(value.id) &&
        typeof value.path === "string" &&
        value.path.length > 0 &&
        typeof value.kind === "string" &&
        typeof value.name === "string" &&
        Array.isArray(value.sources) &&
        value.sources.every(function (source) {
            return (
                !!source &&
                typeof source.id === "string" &&
                typeof source.name === "string" &&
                finiteNumber(source.openedAt)
            );
        }) &&
        ["count", "date", "datedAt", "launchedAt", "modifiedAt", "scannedAt", "statAt"].every(function (field) {
            return finiteNumber(value[field]);
        }) &&
        typeof value.lastIde === "string" &&
        (value.locationType === undefined || typeof value.locationType === "string") &&
        (value.iconName === undefined || typeof value.iconName === "string")
    );
}

// Return the valid entries of a saved list, in their saved order, and how many were dropped. A value that is not a list is empty.
// An entry saved without an icon name gets "", so readers never see a missing name. A repeated GUID or path is dropped
// after its first entry, so the restored cache and its path index always agree.
function decode(value) {
    if (!Array.isArray(value)) return { items: [], dropped: 0 };
    const seenIds = {};
    const seenPaths = {};
    const items = [];
    for (const entry of value) {
        if (!validEntry(entry) || seenIds[entry.id] || seenPaths[entry.path]) continue;
        seenIds[entry.id] = true;
        seenPaths[entry.path] = true;
        items.push(Object.assign({}, entry, { iconName: entry.iconName || "" }));
    }
    return { items: items, dropped: value.length - items.length };
}
