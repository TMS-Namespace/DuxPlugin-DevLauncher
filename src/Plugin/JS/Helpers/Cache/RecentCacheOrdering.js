// RecentCacheOrdering.js - Order cache entries for searching, bound the cache, and list the paths that need a fresh stat read.
// Rules: Pure ordering and bounding: changes only the cache and the path index it is given; no I/O, QML types or logging.
.pragma library
.import "../Constants.js" as Constants
.import "../Files/PathRules.js" as PathRules
.import "./RecentCacheStore.js" as Store
.import "../../Contracts/Values/ResourceType.js" as ResourceType

// The entries ordered for searching: newest date first, then the most launches, then the path.

function sortEntries(cache) {
    return Object.keys(cache)
        .map(function (id) {
            return cache[id];
        })
        .sort(function (left, right) {
            if (right.date !== left.date) return right.date - left.date;
            if (right.count !== left.count) return right.count - left.count;
            return left.path < right.path ? -1 : left.path > right.path ? 1 : 0;
        });
}

// Order the entries, then remove every entry beyond the bound from the cache itself. The cache keeps only its newest
// entries, so it never grows without limit; a removed entry comes back with the next scan that reports it.
function orderAndBound(cache, pathIndex, bound) {
    const ordered = sortEntries(cache);
    for (const entry of ordered.slice(bound)) Store.removeEntry(cache, pathIndex, entry.id);
    return ordered.slice(0, bound);
}

// The paths that have never been read for a modification time, or whose read is older than the threshold.
function stalePaths(cache, now) {
    return Object.keys(cache)
        .map(function (id) {
            return cache[id];
        })
        .filter(function (entry) {
            return (
                PathRules.resourceType(entry.path) !== ResourceType.Remote &&
                (entry.statAt === 0 || now - entry.statAt >= Constants.redateMilliseconds)
            );
        })
        .map(function (entry) {
            return entry.path;
        });
}
