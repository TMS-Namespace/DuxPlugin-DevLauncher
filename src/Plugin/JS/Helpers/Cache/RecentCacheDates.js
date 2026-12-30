// RecentCacheDates.js - Compute an entry's display date from the dates its sources reported and its launches.
// Rules: Pure date arithmetic: the only change it makes is to the date fields of the entry it is given, updated in place; no I/O, QML types or logging.
.pragma library
.import "../Settings/AgeFilterRules.js" as AgeFilterRules
.import "../Constants.js" as Constants

// The latest date any source reported for an entry; a source that reported none contributes nothing.

function latestSourceDate(entry) {
    let latest = 0;
    for (const source of entry.sources) latest = Math.max(latest, Number(source.openedAt) || 0);
    return latest;
}

// Gather the three dates of an entry in the shape that the age calculation reads.
function ageRecord(entry) {
    return { openedAt: latestSourceDate(entry), modifiedAt: entry.modifiedAt, launchedAt: entry.launchedAt };
}

// Recompute the entry's date when it was never computed, when forced, or when the last computation is older than the threshold.
function refreshDate(entry, now, forced) {
    if (forced || entry.datedAt === 0 || now - entry.datedAt >= Constants.redateMilliseconds) {
        entry.date = AgeFilterRules.itemAge(ageRecord(entry), now).date;
        entry.datedAt = now;
    }
    return entry;
}
