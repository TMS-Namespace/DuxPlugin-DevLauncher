// RecentCacheRules.js - Reconcile each source's answer into the cache, matching items by path and storing them by GUID.
// Rules: Pure cache reconciliation: changes only the cache and the path index it is given; no I/O, QML types or logging.
.pragma library
.import "../Files/PathRules.js" as PathRules
.import "./RecentCacheDates.js" as Dates
.import "./RecentCacheStore.js" as Store
.import "./RecentCacheUsage.js" as Usage
.import "../../Contracts/Values/ResourceKind.js" as ResourceKind
.import "../../Contracts/Values/ResourceType.js" as ResourceType

// The saved usage map is the only store of launch counts; entries mirror it and never keep their own copy.
// A scan answer is matched to an entry by its path; the entry itself is stored and changed under its GUID.
// The last path segment, which is the name shown for an item; a root shows its whole path.

function baseName(path) {
    const name = String(path).split("/").pop() || String(path);
    try {
        return PathRules.resourceType(path) === ResourceType.Remote ? decodeURIComponent(name) : name;
    } catch (error) {
        // documented exception: a name that cannot be decoded is shown as it was saved, so one odd name never hides its item.
        return name;
    }
}

// Build the entry for a path that no source has reported yet, under its new GUID, starting from its saved launch activity.
function newEntry(id, path, kind, usage) {
    const entry = {
        id: id,
        path: path,
        name: baseName(path),
        kind: kind,
        sources: [],
        modifiedAt: 0,
        statAt: 0,
        date: 0,
        datedAt: 0,
        scannedAt: 0,
        count: 0,
        launchedAt: 0,
        lastIde: ""
    };
    return Usage.applyUsage(entry, usage);
}

// Record one source's date for an entry, keeping one record per source.
function setSource(entry, sourceId, sourceName, openedAt) {
    entry.sources = entry.sources.filter(function (source) {
        return source.id !== sourceId;
    });
    entry.sources.push({ id: sourceId, name: sourceName, openedAt: Number(openedAt) || 0 });
}

// Apply one successful answer from one source. Entries the source no longer reports lose that source, and an entry with no
// source left is removed. Reported entries keep their other sources and get the scan time. A failed answer must not reach here.
// request.cache, request.pathIndex: changed in place; request.sourceId, request.sourceName, request.items: the answer; request.usage: launch activity; request.now: the time.
function reconcile(request) {
    const { cache, pathIndex, sourceId, sourceName, items, usage, now } = request;
    const reported = {};
    for (const item of items || []) {
        const path = PathRules.resourcePath(item.path);
        if (path) reported[path] = Object.assign({}, item, { path: path });
    }
    for (const id of Object.keys(cache)) {
        const entry = cache[id];
        if (
            reported[entry.path] ||
            !entry.sources.some(function (source) {
                return source.id === sourceId;
            })
        )
            continue;
        entry.sources = entry.sources.filter(function (source) {
            return source.id !== sourceId;
        });
        if (entry.sources.length === 0) Store.removeEntry(cache, pathIndex, id);
        else Dates.refreshDate(entry, now, true);
    }
    for (const path of Object.keys(reported)) {
        const item = reported[path];
        const isNew = Store.entryFor(cache, pathIndex, path) === undefined;
        if (isNew) Store.addEntry(cache, pathIndex, newEntry(Store.newId(cache), path, item.kind, usage));
        const entry = Store.entryFor(cache, pathIndex, path);
        const latestBefore = Dates.latestSourceDate(entry);
        if (item.kind === ResourceKind.Repository) entry.kind = ResourceKind.Repository;
        setSource(entry, sourceId, sourceName, item.openedAt);
        entry.scannedAt = now;
        // A newer date from any source is applied at once; the threshold only delays recomputation when no date changed.
        Dates.refreshDate(entry, now, isNew || Dates.latestSourceDate(entry) !== latestBefore);
    }
    return cache;
}

// Drop the given sources, for example the IDEs and folders removed from settings, and recompute the dates they touched.
function dropSources(cache, pathIndex, sourceIds, now) {
    for (const id of Object.keys(cache)) {
        const entry = cache[id];
        const kept = entry.sources.filter(function (source) {
            return !sourceIds.includes(source.id);
        });
        if (kept.length === entry.sources.length) continue;
        entry.sources = kept;
        if (kept.length === 0) Store.removeEntry(cache, pathIndex, id);
        else Dates.refreshDate(entry, now, true);
    }
    return cache;
}

// Store the modification times read by a stat refresh; a path that did not answer is missing and is removed.
// request.cache, request.pathIndex: changed in place; request.modifiedByPath: times read; request.missingPaths: paths to remove; request.now: the time.
function applyModifiedTimes(request) {
    const { cache, pathIndex, modifiedByPath, missingPaths, now } = request;
    for (const path of missingPaths || []) Store.removeEntry(cache, pathIndex, Store.idFor(pathIndex, path));
    for (const path of Object.keys(modifiedByPath || {})) {
        const entry = Store.entryFor(cache, pathIndex, path);
        if (!entry) continue;
        entry.modifiedAt = Number(modifiedByPath[path]) || 0;
        entry.statAt = now;
        Dates.refreshDate(entry, now, true);
    }
    return cache;
}
