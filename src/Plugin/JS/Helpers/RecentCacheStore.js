// RecentCacheStore.js - Find, add and remove recent-item entries by their GUID, keeping the path index in step with them.
.pragma library
.import "ProviderIdentity.js" as ProviderIdentity
// Rules: Pure storage of entries: the cache is keyed by GUID and the path index maps each path to its GUID. Every add and remove
// updates both, so they never disagree. No I/O, QML types or logging.

// The GUID of the entry for a path, or undefined when no entry has that path.
function idFor(pathIndex, path) {
    return Object.prototype.hasOwnProperty.call(pathIndex, path) ? pathIndex[path] : undefined;
}

// The entry for a path, or undefined when the cache holds none for it.
function entryFor(cache, pathIndex, path) {
    const id = idFor(pathIndex, path);
    return id === undefined ? undefined : cache[id];
}

// A new GUID in the version 4 format that no entry of the cache uses. Each candidate is checked with one lookup,
// so adding many entries in one scan costs the same per entry however large the cache grows.
function newId(cache) {
    let id = ProviderIdentity.create([]);
    while (cache[id] !== undefined) id = ProviderIdentity.create([]);
    return id;
}

// Store an entry under its GUID and index its path.
function addEntry(cache, pathIndex, entry) {
    cache[entry.id] = entry;
    pathIndex[entry.path] = entry.id;
    return entry;
}

// Remove the entry with this GUID and its path from the index. An unknown GUID changes nothing.
function removeEntry(cache, pathIndex, id) {
    const entry = cache[id];
    if (!entry) return;
    delete pathIndex[entry.path];
    delete cache[id];
}
