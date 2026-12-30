// LauncherPlaceholder.test.qml - A scan that starts with no cached list shows one placeholder row until it publishes, then Dux is asked to redraw once.
// Rules: Runs in the regression harness with the real launcher and scan state. The scan state and the cache are put back before the check returns.
import "../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../src/Plugin/JS/Helpers/Launch/ScanPlaceholderRules.js" as ScanPlaceholderRules
import "../../../../src/Plugin/QML" as Plugin
import QtQuick

QtObject {
    id: checks

    required property var fixture
    // Counts the redraws that Dux is asked for, so the placeholder's one redraw can be checked.
    property int redrawRequests: 0
    property Connections redrawWatcher

    // Build a launcher and keep the scan from starting: its last request is recent and the scan time is fresh.
    function freshLauncher() {
        const launcher = fixture.launcherComponent.createObject(null, {
            "pluginService": fixture.testPluginService
        });
        launcher.lastRequest = Date.now();
        Plugin.ScanState.scannedAt = Date.now();
        return launcher;
    }

    // Run every placeholder case against one launcher; the caller restores the shared state afterwards.
    function runPlaceholderChecks(launcher) {
        const cache = Plugin.RecentItemsCache;
        const scanState = Plugin.ScanState;
        const placeholderName = ScanPlaceholderRules.item().name;
        const itemPath = fixture.fixtureRoot + "/placeholder-item.js";
        // A scan that started with a cached list shows no placeholder, even when the list it shows is empty.
        cache.clear();
        scanState.setScanRunning(true, false);
        const warmEmpty = launcher.getItems("");
        if (!fixture.expect(warmEmpty.length === 0 && launcher.placeholderShown === false, "a scan that started with a cached list showed the placeholder row"))
            return false;

        // A finished scan with no items shows an empty list, not the placeholder.
        scanState.setScanRunning(false, false);
        const finishedEmpty = launcher.getItems("");
        if (!fixture.expect(finishedEmpty.length === 0 && launcher.placeholderShown === false, "a finished scan with no items still showed the placeholder row"))
            return false;

        // A scan that starts with no cached list shows only the placeholder row, with no path, so Dux cannot launch it.
        cache.clear();
        scanState.setScanRunning(true, true);
        const scanning = launcher.getItems("");
        if (!fixture.expect(scanning.length === 1 && scanning[0].name === placeholderName && scanning[0].path === undefined && launcher.placeholderShown === true, "a scan that started with no cached list did not show only the placeholder row"))
            return false;

        // An item that reaches the cache during the scan does not replace the placeholder; only the publish does.
        cache.reconcileSource({
            "sourceId": fixture.thirdIdentifier,
            "sourceName": "Placeholder",
            "items": [{
                "path": itemPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now()
            }],
            "succeeded": true,
            "now": Date.now()
        });
        cache.commit();
        const stillScanning = launcher.getItems("");
        if (!fixture.expect(stillScanning.length === 1 && stillScanning[0].name === placeholderName && launcher.placeholderShown === true, "a cached item during the scan replaced the placeholder row before the scan published"))
            return false;

        // The scan's publish redraws the open list once, because the placeholder was on screen, and the list then shows the items.
        const redrawsBeforePublish = checks.redrawRequests;
        scanState.setScanRunning(false, false);
        scanState.publishScan(Date.now(), []);
        if (!fixture.expect(checks.redrawRequests === redrawsBeforePublish + 1, "the first scan's publish did not redraw the placeholder row once"))
            return false;

        const published = launcher.getItems("");
        if (!fixture.expect(published.length === 1 && published[0].path === itemPath && launcher.placeholderShown === false, "the list after the first publish did not show the scanned items"))
            return false;

        // A later publish, with the placeholder gone, asks for no redraw, so routine scans stay quiet.
        const redrawsAfterFirst = checks.redrawRequests;
        scanState.publishScan(Date.now(), []);
        return fixture.expect(checks.redrawRequests === redrawsAfterFirst, "a later scan asked Dux to redraw the open list after the placeholder was gone");
    }

    // Run the placeholder checks, then put back the scan state and clear the cache so no later check sees this data.
    function checkFirstScanPlaceholder() {
        const scanState = Plugin.ScanState;
        const savedReplacesEmptyList = scanState.scanReplacesEmptyList;
        const savedScannedAt = scanState.scannedAt;
        const savedProviderErrors = scanState.providerErrors;
        // A publish first clears any placeholder that an earlier check left on another launcher, so only this check's launcher can redraw below.
        scanState.publishScan(Date.now(), []);
        const launcher = freshLauncher();
        const passed = runPlaceholderChecks(launcher);
        launcher.destroy();
        scanState.scanReplacesEmptyList = savedReplacesEmptyList;
        scanState.scannedAt = savedScannedAt;
        scanState.providerErrors = savedProviderErrors;
        Plugin.RecentItemsCache.clear();
        return passed;
    }

    // Counts each redraw request that the launcher sends to Dux.
    redrawWatcher: Connections {
        // Counts every redraw request the test plugin service receives, whichever plugin id it names.
        function onRequestLauncherUpdate(changedPluginId) {
            checks.redrawRequests += 1;
        }

        target: checks.fixture.testPluginService
    }

}
