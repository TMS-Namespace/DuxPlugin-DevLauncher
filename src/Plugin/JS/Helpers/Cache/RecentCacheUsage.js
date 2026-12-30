// RecentCacheUsage.js - Show the saved launch activity on cache entries, and record launches and trims in the cache.
// Rules: Pure cache updates: changes only the cache it is given; no I/O, QML types or logging.
.pragma library
.import "./RecentCacheDates.js" as Dates
.import "../Providers/ProviderIdentity.js" as ProviderIdentity

// The usage map is keyed by the GUID of each recent item, never by its path.
// Copy the saved launch activity of an entry's GUID from the usage map; an entry the map no longer holds has none.

function applyUsage(entry, usage) {
    const activity = (usage || {})[entry.id] || {};
    entry.count = Number(activity.count) || 0;
    entry.launchedAt = Number(activity.recent) || 0;
    entry.lastIde = String(activity.ide || "");
    return entry;
}

// Record one launch after the usage map was updated: the entry takes the saved activity and its date is recomputed at once.
// An item the cache no longer holds has no source, so a launch never creates an entry for it.
function recordLaunch(cache, id, usage, now) {
    const entry = cache[id];
    if (!entry) return cache;
    applyUsage(entry, usage);
    Dates.refreshDate(entry, now, true);
    return cache;
}

// Keep only the saved activity whose key is a GUID. Activity saved by path from earlier versions is dropped, because
// the usage map is not migrated: its counts start again from the next launch.
function withIdentifiers(usage) {
    const kept = {};
    for (const key of Object.keys(usage || {})) {
        if (ProviderIdentity.valid(key)) kept[key] = usage[key];
    }
    return kept;
}

// Make every entry show the saved launch activity. The usage map is trimmed to a bounded size, so an entry whose saved
// activity was trimmed shows none, and its date follows the change at once.
function syncUsage(cache, usage, now) {
    for (const id of Object.keys(cache)) {
        const entry = cache[id];
        const launchedBefore = entry.launchedAt;
        applyUsage(entry, usage);
        if (entry.launchedAt !== launchedBefore) Dates.refreshDate(entry, now, true);
    }
    return cache;
}
