// LauncherRefresh.test.qml - A redraw reads the cache; throttled discovery never schedules work for later.
// Rules: Test: redraws and expired throttles must not start discovery, only a new search does, and a published scan must not ask for a redraw. It clears the shared item cache before it starts.
import "../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../src/Plugin/JS/Helpers/Constants.js" as Constants
import "../../../../src/Plugin/QML" as Plugin
import QtQuick

QtObject {
    id: checks

    required property var fixture
    property var launcher: null
    property var nextCheck: null
    property var expectedRequest: null
    property int expectedSortCount: 0
    property string existingPath: ""
    property Timer idleCheck
    // Counts the redraws that Dux is asked for, so a cache change that asks for one can be caught.
    property int redrawRequests: 0
    property Connections redrawWatcher
    // The delay in milliseconds before the idle check reads the launcher after the throttle has expired.
    readonly property int idleCheckIntervalMilliseconds: 150
    // How many milliseconds short of a full refresh interval the last request is placed, so the throttle is still active.
    readonly property int throttleShortfallMilliseconds: 50

    // Pretend a throttle interval is about to expire, then redraw a stale cache without changing the query.
    function startIdleCheck(next) {
        nextCheck = next;
        existingPath = fixture.fixtureRoot + "/example.js";
        Plugin.RecentItemsCache.clear();
        Plugin.RecentItemsCache.reconcileSource({
            "sourceId": fixture.thirdIdentifier,
            "sourceName": "Idle",
            "items": [{
                "path": existingPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now()
            }],
            "succeeded": true,
            "now": Date.now()
        });
        Plugin.RecentItemsCache.commit();
        launcher = fixture.launcherComponent.createObject(null, {
            "pluginService": fixture.testPluginService
        });
        Plugin.ScanState.scannedAt = Date.now();
        launcher.getItems("example");
        Plugin.ScanState.scannedAt = Date.now() - Constants.refreshMilliseconds - 1;
        launcher.lastRequest = Date.now() - Constants.refreshMilliseconds + throttleShortfallMilliseconds;
        launcher.getItems("example typed");
        expectedRequest = Plugin.ScanState.refreshRequestedAt;
        expectedSortCount = Plugin.RecentItemsCache.sortCount;
        idleCheck.start();
    }

    // Counts each redraw request that the launcher sends to Dux.
    redrawWatcher: Connections {
        // Count one redraw request.
        function onRequestLauncherUpdate(changedPluginId) {
            checks.redrawRequests += 1;
        }

        target: checks.fixture.testPluginService
    }

    idleCheck: Timer {
        interval: checks.idleCheckIntervalMilliseconds
        repeat: false
        onTriggered: {
            // Expired throttles do nothing by themselves, including when Dux redraws an unchanged query.
            checks.launcher.lastRequest = 0;
            checks.launcher.getItems("example typed");
            const cached = Plugin.RecentItemsCache.entryFor(checks.existingPath);
            if (!checks.fixture.expect(Plugin.ScanState.refreshRequestedAt === checks.expectedRequest && cached.statAt === 0 && Plugin.RecentItemsCache.sortCount === checks.expectedSortCount, "an idle redraw or expired throttle started discovery, queried dates, or reordered results"))
                return ;

            // A search starts with the empty query: a stale scan is requested then, even when the throttle has expired.
            checks.launcher.lastRequest = 0;
            checks.launcher.getItems("");
            const startRequest = Plugin.ScanState.refreshRequestedAt;
            if (!checks.fixture.expect(startRequest !== checks.expectedRequest, "a new search with a stale scan did not request discovery"))
                return ;

            // Typing does not start a scan for each character: the throttle is recent, and the expired throttle below is not used.
            checks.launcher.getItems("e");
            checks.launcher.getItems("ex");
            checks.launcher.lastRequest = 0;
            checks.launcher.getItems("exa");
            if (!checks.fixture.expect(Plugin.ScanState.refreshRequestedAt === startRequest, "typing characters during a search requested discovery again"))
                return ;

            // A scan that publishes new items does not ask Dux to redraw the open list; the next search shows them.
            const redrawsBeforePublish = checks.redrawRequests;
            Plugin.RecentItemsCache.reconcileSource({
                "sourceId": checks.fixture.thirdIdentifier,
                "sourceName": "Idle",
                "items": [{
                    "path": checks.existingPath + ".published",
                    "kind": ResourceKind.File,
                    "openedAt": Date.now()
                }],
                "succeeded": true,
                "now": Date.now()
            });
            Plugin.RecentItemsCache.commit();
            if (!checks.fixture.expect(checks.redrawRequests === redrawsBeforePublish, "a published scan asked Dux to redraw the open list"))
                return ;

            // A saved setting still asks for a redraw, which shows that the counter does see redraw requests.
            Plugin.ScanState.announceSettingsChange(Date.now());
            if (!checks.fixture.expect(checks.redrawRequests === redrawsBeforePublish + 1, "a saved setting did not ask Dux to redraw the open list"))
                return ;

            checks.launcher.destroy();
            checks.launcher = null;
            checks.nextCheck();
        }
    }

}
