// ScanOrchestratorErrors.test.qml - Check that IDE scan errors are published for settings and never toasted.
// Rules: Runs in the offscreen shell; IDE scan errors must reach settings without a toast, and a failed read must keep its cached items.
import "../../../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../../../src/Plugin/QML" as Plugin
import QtQuick
import qs.Services as DuxServices

QtObject {
    required property var fixture
    readonly property var pluginService: fixture.testPluginService

    // An IDE's scan error is published for its settings row and is never toasted, because the scan repeats.
    function checkProviderErrorsStayOutOfToast() {
        const component = Qt.createComponent("file://" + fixture.pluginRoot + "/src/Plugin/QML/Services/ScanServices/ScanOrchestrator.qml");
        if (!fixture.expect(component.status === Component.Ready, "orchestrator load " + component.errorString()))
            return false;

        const orchestrator = component.createObject(null, {
            "pluginService": pluginService
        });
        const toastsBefore = DuxServices.ToastService.messages.length;
        orchestrator.providerErrors = [{
            "providerId": fixture.firstIdentifier,
            "message": "IDE history read did not finish."
        }];
        orchestrator.publish();
        const published = Plugin.ScanState.providerErrors;
        const toastsAfter = DuxServices.ToastService.messages.length;
        orchestrator.destroy();
        const shown = published.some(function(entry) {
            return entry.providerId === fixture.firstIdentifier && entry.message === "IDE history read did not finish.";
        });
        return fixture.expect(toastsAfter === toastsBefore, "an IDE scan error was toasted") && fixture.expect(shown, "the IDE scan error was not published for settings: " + JSON.stringify(published));
    }

    // A source whose read fails keeps the items it reported before; only a successful read replaces them, even when empty.
    function checkFailedReadKeepsItems() {
        const cache = Plugin.RecentItemsCache;
        const sourceId = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
        cache.reconcileSource({
            "sourceId": sourceId,
            "sourceName": "Failing source",
            "items": [{
                "path": "/tmp/kept.js",
                "kind": ResourceKind.File,
                "openedAt": Date.now()
            }],
            "succeeded": true,
            "now": Date.now()
        });
        cache.reconcileSource({
            "sourceId": sourceId,
            "sourceName": "Failing source",
            "items": [],
            "succeeded": false,
            "now": Date.now()
        });
        const kept = cache.entryFor("/tmp/kept.js") !== undefined;
        cache.reconcileSource({
            "sourceId": sourceId,
            "sourceName": "Failing source",
            "items": [],
            "succeeded": true,
            "now": Date.now()
        });
        const dropped = cache.entryFor("/tmp/kept.js") === undefined;
        return fixture.expect(kept && dropped, "a failed read changed the cache, or a successful empty read kept items");
    }

    // A scan that starts drops the cached items of a source settings no longer configure, even one saved by an earlier run,
    // and keeps the items of every configured source.
    function checkRemovedSourceDroppedAtStart() {
        const component = Qt.createComponent("file://" + fixture.pluginRoot + "/src/Plugin/QML/Services/ScanServices/ScanOrchestrator.qml");
        if (!fixture.expect(component.status === Component.Ready, "orchestrator load " + component.errorString()))
            return false;

        const cache = Plugin.RecentItemsCache;
        const configured = Object.keys(Plugin.ProvidersManager.handlers);
        const removedPath = fixture.fixtureRoot + "/removed-source-item.js";
        const keptPath = fixture.fixtureRoot + "/configured-source-item.js";
        cache.clear();
        cache.reconcileSource({
            "sourceId": "removed-ide-identifier",
            "sourceName": "Removed IDE",
            "items": [{
                "path": removedPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now()
            }],
            "succeeded": true,
            "now": Date.now()
        });
        if (configured.length > 0)
            cache.reconcileSource({
            "sourceId": configured[0],
            "sourceName": "Configured IDE",
            "items": [{
                "path": keptPath,
                "kind": ResourceKind.File,
                "openedAt": Date.now()
            }],
            "succeeded": true,
            "now": Date.now()
        });

        cache.commit();
        const orchestrator = component.createObject(null, {
            "pluginService": pluginService
        });
        orchestrator.refresh();
        const removedDropped = cache.entryFor(removedPath) === undefined;
        const configuredKept = configured.length > 0 && cache.entryFor(keptPath) !== undefined;
        orchestrator.destroy();
        cache.clear();
        return fixture.expect(configured.length > 0 && removedDropped && configuredKept, "a scan start did not drop the items of an unconfigured source, or dropped a configured one");
    }

}
