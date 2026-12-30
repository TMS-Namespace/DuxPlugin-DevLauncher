// RecentItemsCache.test.qml - Check that the recent-items list and its icon names are saved, and restored in the same order on the next start.
// Rules: Runs in the regression harness with the real cache and metadata singletons and the settings stand-in; a restored list must match the saved one in order.
import "../../../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../../../src/Plugin/JS/Helpers/Constants.js" as Constants
import "../../../../../../src/Plugin/JS/Helpers/Providers/ProviderIdentity.js" as ProviderIdentity
import "../../../../../../src/Plugin/QML" as Plugin
import QtQuick

QtObject {
    id: checks

    required property var fixture
    // How old in milliseconds the second saved entry is, so its order differs from the newest entry.
    readonly property int plainEntryAgeMilliseconds: 1000
    // How old in milliseconds the third saved entry is, so it is the oldest of the three.
    readonly property int laterEntryAgeMilliseconds: 2000
    // How many entries a restored list holds beyond the icon cache limit, so the limit would evict a name if it were lost.
    readonly property int entriesBeyondIconCacheLimit: 40

    // Return the paths of a list of cache entries, in their order, so two lists can be compared as text.
    function pathsOf(entries) {
        return JSON.stringify(entries.map(function(entry) {
            return entry.path;
        }));
    }

    // Return the saved entry for one path, or undefined when the list has none.
    function savedEntry(savedEntries, path) {
        return savedEntries.find(function(entry) {
            return entry.path === path;
        });
    }

    // Save two entries with their icon names, restart, and check the order and the names come back.
    // Then a name read later is saved as soon as the metadata reports it.
    function checkSavedListRestores() {
        const cache = Plugin.RecentItemsCache;
        const metadata = Plugin.FileMetadataService;
        // Each path uses its own file extension, so no icon name read by an earlier check shares its key.
        const namedPath = fixture.fixtureRoot + "/saved-one.zzrecent";
        const plainPath = fixture.fixtureRoot + "/saved-two";
        const laterPath = fixture.fixtureRoot + "/saved-later.zzlater";
        metadata.rememberIconName(namedPath, ResourceKind.File, "text-markdown");
        cache.reconcileSource({
            "sourceId": fixture.thirdIdentifier,
            "sourceName": "Saved",
            "items": [{
                "path": namedPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now()
            }, {
                "path": plainPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now() - checks.plainEntryAgeMilliseconds
            }, {
                "path": laterPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now() - checks.laterEntryAgeMilliseconds
            }],
            "succeeded": true,
            "now": Date.now()
        });
        cache.commit();
        const orderedPaths = pathsOf(cache.ordered);
        const saved = Plugin.DataStorage.load("recentItems", []);
        if (!fixture.expect(pathsOf(saved) === orderedPaths, "the changed recent items were not saved in order"))
            return false;

        if (!fixture.expect(savedEntry(saved, namedPath).iconName === "text-markdown", "the saved entry did not keep its icon name"))
            return false;

        // A restart forgets the list and every icon name in memory; restoring brings both back from the saved list.
        cache.clear();
        metadata.cache = ({
        });
        metadata.iconCount = 0;
        cache.restore();
        if (!fixture.expect(pathsOf(cache.ordered) === orderedPaths, "the saved recent items were not restored in the saved order"))
            return false;

        if (!fixture.expect(metadata.iconNameFor(namedPath, ResourceKind.File) === "text-markdown", "the restored item did not show its saved icon name"))
            return false;

        if (!fixture.expect(metadata.iconNameFor(plainPath, ResourceKind.File) === "" && metadata.iconNameFor(fixture.fixtureRoot + "/never.zznever", ResourceKind.File) === "", "an item with no saved name is not generic"))
            return false;

        // A name read after the save is written as soon as the metadata reports it.
        metadata.rememberIconName(laterPath, ResourceKind.File, "text-plain");
        metadata.metadataChanged();
        return fixture.expect(savedEntry(Plugin.DataStorage.load("recentItems", []), laterPath).iconName === "text-plain", "a name read later was not saved when the metadata changed");
    }

    // Restore a saved list longer than the icon cache holds. The newest entry keeps its icon name in memory, and every
    // entry's name is still in the list saved next, so the icon cache's limit cannot lose a name.
    function checkRestoreKeepsNewestIconNames() {
        const cache = Plugin.RecentItemsCache;
        const metadata = Plugin.FileMetadataService;
        // Folders have one icon key per path, so each saved name takes its own slot in the icon cache.
        const count = Constants.maxIconEntries + checks.entriesBeyondIconCacheLimit;
        const saved = [];
        for (let index = 0; index < count; index++) {
            saved.push({
                "id": ProviderIdentity.create([]),
                "path": fixture.fixtureRoot + "/restore-folder-" + index,
                "name": "restore-folder-" + index,
                "kind": ResourceKind.Folder,
                "sources": [{
                    "id": fixture.thirdIdentifier,
                    "name": "Restore",
                    "openedAt": Date.now() - index
                }],
                "modifiedAt": 0,
                "statAt": 0,
                "date": Date.now() - index,
                "datedAt": 0,
                "scannedAt": 0,
                "count": 0,
                "launchedAt": 0,
                "lastIde": "",
                "iconName": "folder-icon-" + index
            });
        }
        if (!fixture.expect(Plugin.DataStorage.save("recentItems", saved) === true, "the restore list could not be saved for the check"))
            return false;

        metadata.cache = ({
        });
        metadata.iconCount = 0;
        cache.clear();
        cache.restore();
        const newest = saved[0];
        const newestName = metadata.iconNameFor(newest.path, ResourceKind.Folder);
        const namesSaved = JSON.stringify(cache.encodedList().map(function(entry) {
            return entry.iconName;
        }));
        const namesExpected = JSON.stringify(saved.map(function(entry) {
            return entry.iconName;
        }));
        const passed = fixture.expect(newestName === newest.iconName, "the newest saved icon name was evicted when the list was restored") && fixture.expect(namesSaved === namesExpected, "a saved icon name was lost on the next save");
        // Put the shared state back, so no later check sees the restore list.
        Plugin.DataStorage.save("recentItems", []);
        metadata.cache = ({
        });
        metadata.iconCount = 0;
        cache.clear();
        return passed;
    }

}
