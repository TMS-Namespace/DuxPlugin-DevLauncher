// RecentItemsCache.qml - The cache of recent items, shared by the scan and the launcher: one entry per GUID, kept ordered for searching.
// Rules: Only the scan, a recorded launch and the one-time restore at start change the entries, and a search reads the ordered list without sorting it.
// Scan answers are matched to entries by path through the path index; the entries themselves are keyed by their GUID.
// The ordered list is saved after each change, so the next start can show it before any scan has run.
import "../.."
import "../../../JS/Helpers/Cache/RecentCacheOrdering.js" as RecentCacheOrdering
import "../../../JS/Helpers/Cache/RecentCacheRules.js" as RecentCacheRules
import "../../../JS/Helpers/Cache/RecentCacheStore.js" as RecentCacheStore
import "../../../JS/Helpers/Cache/RecentCacheUsage.js" as RecentCacheUsage
import "../../../JS/Helpers/Constants.js" as Constants
import "../../../JS/Helpers/Files/PathRules.js" as PathRules
import "../../../JS/Helpers/Launch/LauncherRules.js" as LauncherRules
import "../../../JS/Helpers/Launch/ResultRules.js" as ResultRules
import "../../../JS/Storage/RecentItemsStorage.js" as RecentItemsStorage
pragma Singleton
import QtQml

// The singleton cache of recent items: one entry per GUID, a path index for matching scan answers, and the sorted list that searches read.
QtObject {
    id: root

    // The storage key that saves the usage counts of the recent items.
    readonly property string usageStorageKey: "usage"
    // The entries by GUID, changed in place. The ordered list is rebuilt only by commit().
    property var entries: ({
    })
    // Maps each entry's path to its GUID, so scan answers and launches find the entry for a path.
    property var pathIndex: ({
    })
    // The sorted, bounded list that the launcher searches; it is replaced only by commit().
    property var ordered: []
    // The saved launch counts by recent-item GUID, loaded once when the plugin starts. This map is the only stored source of launch activity.
    property var usage: ({
    })
    property var mounts: []
    property bool started: false
    // The cache keeps this many times the number of results the user chose to see, so searches have room to filter.
    readonly property int cachedResultsMultiplier: 50
    // Counts how often the list was ordered, so a check can show that searching never orders it again.
    property int sortCount: 0
    // The last ordered list that was saved or loaded, as JSON, so an unchanged list is not written again.
    property string persistedSnapshot: ""
    // Saves the list again when file metadata arrives, so the icon names read in this run are kept for the next start.
    property Connections metadataWatcher

    signal changed()

    // Load the saved launch counts and the saved list once the plugin's storage is attached.
    function start() {
        if (started || !DataStorage.pluginService)
            return ;

        usage = RecentCacheUsage.withIdentifiers(DataStorage.load(usageStorageKey, {
        }));
        started = true;
        restore();
    }

    // Forget every entry and the ordered list. The saved list and the launch counts are not changed.
    function clear() {
        entries = ({
        });
        pathIndex = ({
        });
        ordered = [];
    }

    // Load the saved list into the entries and the ordered list, so the first search shows it before any scan has run.
    // Damaged saved entries, including entries from the earlier format that have no GUID, are dropped and logged;
    // the next scan rebuilds the list from the IDEs and folders.
    function restore() {
        const decoded = RecentItemsStorage.decode(DataStorage.load("recentItems", []));
        if (decoded.dropped > 0)
            Logger.error("cache", "Dropped " + decoded.dropped + " saved recent items that were invalid or repeated.");

        const restoredEntries = {
        };
        const restoredIndex = {
        };
        for (const entry of decoded.items) RecentCacheStore.addEntry(restoredEntries, restoredIndex, entry)
        entries = restoredEntries;
        pathIndex = restoredIndex;
        ordered = decoded.items;
        // The icon names saved with the list are shown until each file type is read again, so the first search is not generic.
        // The list is walked oldest first: the icon cache evicts its oldest names when full, so the newest names are the ones kept.
        for (let index = decoded.items.length - 1; index >= 0; index--) {
            const entry = decoded.items[index];
            FileMetadataService.rememberIconName(entry.path, entry.kind, entry.iconName);
        }
        persistedSnapshot = JSON.stringify(encodedList());
    }

    // The ordered list as plain data, each entry with the icon name it shows now. A name the icon cache has evicted keeps
    // the name it was saved with, so a restart does not lose it.
    function encodedList() {
        const iconNames = ordered.map(function(entry) {
            return FileMetadataService.iconNameFor(entry.path, entry.kind) || entry.iconName || "";
        });
        return RecentItemsStorage.encode(ordered, iconNames);
    }

    // Save the ordered list when it differs from the last saved one. Nothing is saved before start, so an early change cannot
    // replace the saved list with an empty one. A failed save is logged and shown as a toast, and the next change tries again.
    // The toast is limited to one per error interval by ErrorHandler, so repeated failures do not flood the screen.
    function persist() {
        if (!started || !DataStorage.pluginService)
            return ;

        const encoded = encodedList();
        const snapshot = JSON.stringify(encoded);
        if (snapshot === persistedSnapshot)
            return ;

        // On failure, ErrorHandler logs the message and shows the toast, limited to one toast per error interval.
        if (DataStorage.save("recentItems", encoded) === true)
            persistedSnapshot = snapshot;
        else
            ErrorHandler.report("cache", "Could not save the recent items list. It will be saved again after the next change.");
    }

    // The entry for a path, or undefined when the cache holds none for it.
    function entryFor(path) {
        return RecentCacheStore.entryFor(entries, pathIndex, path);
    }

    // Apply one source's answer. A failed answer leaves that source's entries as they are.
    // request.sourceId and request.sourceName: the source; request.items: its answer; request.succeeded: whether it answered; request.now: the time.
    function reconcileSource(request) {
        const {
            "sourceId": sourceId,
            "sourceName": sourceName,
            "items": items,
            "succeeded": succeeded,
            "now": now
        } = request;
        if (!succeeded)
            return ;

        RecentCacheRules.reconcile({
            "cache": entries,
            "pathIndex": pathIndex,
            "sourceId": sourceId,
            "sourceName": sourceName,
            "items": items,
            "usage": usage,
            "now": now
        });
        for (const item of items) {
            const path = PathRules.resourcePath(item.path);
            const entry = path ? entryFor(path) : undefined;
            if (entry)
                entry.locationType = PathRules.resourceType(path, mounts);

        }
    }

    // Remove the given sources, such as an IDE or folder removed from settings, so their items disappear at once.
    function dropSources(sourceIds, now) {
        RecentCacheRules.dropSources(entries, pathIndex, sourceIds, now);
    }

    // Remove every source the cache holds that is not in the given list of configured sources. The sources come from the
    // cache itself, so a source removed while the shell was not running is dropped at the first scan after a restart.
    function dropSourcesNotIn(sourceIds, now) {
        const present = {
        };
        for (const id of Object.keys(entries)) {
            for (const source of entries[id].sources) present[source.id] = true
        }
        const removed = Object.keys(present).filter(function(id) {
            return !sourceIds.includes(id);
        });
        if (removed.length > 0)
            dropSources(removed, now);

    }

    // The number of entries the cache may keep: a multiple of the results the user chose, read at each commit.
    function bound() {
        return ResultRules.limit(DataStorage.load("resultsLimit", Constants.defaultResultsLimit)) * cachedResultsMultiplier;
    }

    // Make the entries show the saved launch activity, order them once, drop those beyond the bound, save the list if it changed, and announce the change.
    function commit() {
        RecentCacheUsage.syncUsage(entries, usage, Date.now());
        ordered = RecentCacheOrdering.orderAndBound(entries, pathIndex, bound());
        sortCount++;
        persist();
        changed();
    }

    // Record one launch of the entry with this GUID: update the saved counts first, save them, then let the entry take them and move to its new place.
    function recordLaunch(id, ideId, now) {
        usage = LauncherRules.recordLaunch({
            "usage": usage,
            "id": id,
            "ideId": ideId,
            "now": now,
            "limit": Constants.maxUsageEntries
        });
        RecentCacheUsage.recordLaunch(entries, id, usage, now);
        if (DataStorage.save(usageStorageKey, usage) !== true)
            ErrorHandler.report("launch", "Could not save launch history.");

        commit();
    }

    // The paths whose modification time must be read again.
    function stalePaths(now) {
        return RecentCacheOrdering.stalePaths(entries, now);
    }

    // Store read times and remove confirmed missing paths; a scan defers publication until its final snapshot.
    function applyModifiedTimes(modifiedByPath, missingPaths, now, publish) {
        RecentCacheRules.applyModifiedTimes({
            "cache": entries,
            "pathIndex": pathIndex,
            "modifiedByPath": modifiedByPath,
            "missingPaths": missingPaths,
            "now": now
        });
        if (publish !== false)
            commit();

    }

    metadataWatcher: Connections {
        // Save the list again so it keeps the newly read icon names.
        function onMetadataChanged() {
            root.persist();
        }

        target: FileMetadataService
    }

}
