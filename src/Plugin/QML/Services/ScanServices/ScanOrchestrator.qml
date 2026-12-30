// ScanOrchestrator.qml - Coordinate host-owned scans and write each source's answer into the shared recent-items cache.
// Rules: One scan runs at a time, and a failing source is recorded without stopping the others; only newly added folders may raise a toast.
// Every scan source is a provider: IDEs read their history, and each scanned folder is a folder provider.
import "../.."
import "../../../JS/Helpers/Constants.js" as Constants
import "../../../JS/Helpers/Icons/IconRules.js" as IconRules
import "../../../JS/Helpers/Scan/RepositoryNotificationRules.js" as RepositoryNotificationRules
import "../../../JS/Helpers/Settings/ConfigurationRules.js" as ConfigurationRules
import QtQuick

Item {
    id: root

    // The storage key that saves the scan folder list.
    readonly property string foldersStorageKey: "folders"
    // How long after the plugin starts its warm-up waits: the saved list is shown from the start, and the icons and providers load after this delay.
    readonly property int warmUpDelayMilliseconds: 2000
    property var pluginService: null
    property string pluginId: Constants.pluginId
    property string activeConfiguration: ""
    property bool rescanPending: false
    property bool scanRunning: false
    // When the running scan started, so its duration can be logged when it publishes.
    property double scanBegan: 0
    // When the last scan finished, read from the shared scan state; zero until a scan has finished.
    readonly property double lastScanAt: ScanState.scannedAt
    property var pendingProviderIds: []
    property var providerNames: ({
    })
    property var providerErrors: []
    property var observedFolders: []
    property var pendingNewFolders: []
    property var notificationFolders: []

    // Compare settings without touching provider state or launching processes.
    function configuration() {
        return JSON.stringify(ConfigurationRules.scan(DataStorage.load(foldersStorageKey, Constants.folders), DataStorage.load("providers", ProvidersManager.defaultConfigurations()), DataStorage.load("repositoryDepth", Constants.defaultRepositoryDepth)));
    }

    // The identifiers of the saved scan folders, used to tell which folders were just added.
    function folderIds(scanSettings) {
        return scanSettings.folders.map(function(entry) {
            return entry.id;
        });
    }

    // Every configuration that becomes a provider in this scan: the IDEs, then each folder with the global depth.
    function scanConfigurations(scanSettings) {
        const folderConfigurations = scanSettings.folders.map(function(entry) {
            return Object.assign({
            }, entry, {
                "name": ConfigurationRules.folderName(entry),
                "depth": scanSettings.depth
            });
        });
        return scanSettings.providers.concat(folderConfigurations);
    }

    // Settings changes invalidate discovery; the next launcher request owns the work.
    function invalidate() {
        ScanState.invalidateScan();
    }

    // Load the providers of these settings and keep their display names. The scan and the warm-up both load sources this way.
    function loadSources(scanSettings) {
        const scanConfigs = scanConfigurations(scanSettings);
        ProvidersManager.reload(scanConfigs);
        const names = {
        };
        for (const provider of scanConfigs) names[provider.id] = provider.name
        providerNames = names;
        return scanConfigs;
    }

    // Runs once, after the warm-up delay: load the providers and queue the icons of the saved list, so the first search has them.
    // A running scan owns the providers, so a warm-up that finds one running is skipped; its icons then load on the next search.
    function warmUp() {
        if (!pluginService || scanRunning)
            return ;

        loadSources(JSON.parse(configuration()));
        ResultItemIcon.prefetchIcons(IconRules.prefetchItems(RecentItemsCache.ordered), DataStorage.load("showBadges", Constants.showBadges) !== false);
        Logger.debug("icons", "at " + Logger.clock() + " queued icons for " + RecentItemsCache.ordered.length + " saved items");
    }

    // Start one bounded scan, leaving a changed configuration pending until it finishes.
    function refresh() {
        if (!pluginService)
            return ;

        const nextConfiguration = configuration();
        const scanSettings = JSON.parse(nextConfiguration);
        const currentFolderIds = folderIds(scanSettings);
        const newlyAdded = RepositoryNotificationRules.newlyAdded(observedFolders, currentFolderIds);
        pendingNewFolders = RepositoryNotificationRules.pending(pendingNewFolders, newlyAdded, currentFolderIds);
        observedFolders = currentFolderIds;
        if (scanRunning) {
            if (nextConfiguration !== activeConfiguration)
                rescanPending = true;

            return ;
        }
        activeConfiguration = nextConfiguration;
        notificationFolders = pendingNewFolders;
        pendingNewFolders = [];
        const scanConfigs = loadSources(scanSettings);
        Logger.debug("scan", "at " + Logger.clock() + " configured " + Object.keys(ProvidersManager.handlers).length + " sources and " + scanSettings.folders.length + " folders");
        pendingProviderIds = Object.keys(ProvidersManager.handlers);
        // Sources the cache holds that are no longer configured, including those saved before this run, are dropped at once.
        RecentItemsCache.dropSourcesNotIn(pendingProviderIds, Date.now());
        providerErrors = [];
        scanRunning = true;
        // A scan that starts with nothing cached replaces the empty list only when it publishes, so the list shows its placeholder until then.
        ScanState.setScanRunning(true, RecentItemsCache.ordered.length === 0);
        scanBegan = Logger.isDevMode ? Date.now() : 0;
        mountScanner.read(function(mounts) {
            if (!root)
                return ;

            RecentItemsCache.mounts = mounts;
            nextProvider();
        });
    }

    // Ask each source for its normalized recents. A source failure is kept per source and shown in its settings row;
    // it is never toasted on every scan.
    function nextProvider() {
        if (!pendingProviderIds.length) {
            refreshDates();
            return ;
        }
        const providerId = pendingProviderIds.shift();
        const providerName = providerNames[providerId] || "IDE";
        const handler = ProvidersManager.handlerFor(providerId);
        if (!handler) {
            recordProviderError(providerId, "Provider is unavailable.");
            nextProvider();
            return ;
        }
        try {
            const started = handler.recents(function(recentItems, message, details, answerSucceeded) {
                // A source may answer after this orchestrator was destroyed; then there is nothing left to publish.
                if (!root)
                    return ;

                // A failed answer keeps what the cache already holds for this source; a successful one replaces it.
                // A partial answer (for example a folder that hit its time limit) carries succeeded = false explicitly.
                const succeeded = answerSucceeded === undefined ? !message : answerSucceeded;
                RecentItemsCache.reconcileSource({
                    "sourceId": providerId,
                    "sourceName": providerName,
                    "items": recentItems || [],
                    "succeeded": succeeded,
                    "now": Date.now()
                });
                // The raw provider detail goes to the log only; the settings row shows the friendly message.
                if (details)
                    Logger.error("scan", providerName + ": " + details);

                if (message)
                    recordProviderError(providerId, message);

                nextProvider();
            });
            if (started)
                return ;

            recordProviderError(providerId, "Could not start the history read.");
        } catch (caughtError) {
            Logger.error("scan", String(caughtError));
            recordProviderError(providerId, caughtError.userMessage || "Could not read recent items.");
        }
        nextProvider();
    }

    // Finish this requested scan with bounded date checks, then publish the ordered snapshot once.
    function refreshDates() {
        const stale = RecentItemsCache.stalePaths(Date.now());
        if (!stale.length) {
            publish();
            return ;
        }
        dateRefresher.refresh(stale, function(modifiedByPath, missing) {
            if (!root)
                return ;

            RecentItemsCache.applyModifiedTimes(modifiedByPath, missing, Date.now(), false);
            publish();
        });
    }

    // Keep one error record for a source; the list is replaced on every scan.
    function recordProviderError(providerId, message) {
        providerErrors = providerErrors.concat([{
            "providerId": providerId,
            "message": message
        }]);
    }

    // Publish one complete snapshot for deduplication and icon checks in the launcher.
    function publish() {
        scanRunning = false;
        RecentItemsCache.commit();
        // The shared state is cleared before the publish signal, so a launcher redraw it triggers reads the finished scan.
        ScanState.setScanRunning(false, false);
        // Scan errors of every source are published for the settings page, which shows each one on its own row.
        const loadFailures = ProvidersManager.loadErrors.map(function(error) {
            return {
                "providerId": error.providerId,
                "message": error.userMessage
            };
        });
        const sourceErrors = providerErrors.concat(loadFailures);
        ScanState.publishScan(Date.now(), sourceErrors);
        // Only a folder added since the last scan can produce a toast. Every other error stays in the settings page,
        // because a scan runs again and again and a repeated toast would spam the user.
        const newlyAddedErrors = RepositoryNotificationRules.messages(sourceErrors, notificationFolders);
        if (newlyAddedErrors.length)
            ErrorHandler.report("scan", newlyAddedErrors.join("\n"));

        if (Logger.isDevMode)
            Logger.debug("scan", "at " + Logger.clock() + " finished with " + RecentItemsCache.ordered.length + " cached items in " + (Date.now() - scanBegan) + " ms");

        if (rescanPending || configuration() !== activeConfiguration) {
            rescanPending = false;
            invalidate();
        }
    }

    // Attach storage and the cache, plan the warm-up, and remember the folders that already exist.
    Component.onCompleted: {
        DataStorage.configure(pluginService);
        RecentItemsCache.start();
        if (pluginService)
            warmUpTimer.restart();

        if (pluginService)
            observedFolders = folderIds({
            "folders": ConfigurationRules.folderEntries(DataStorage.load(foldersStorageKey, Constants.folders))
        });

    }
    // Do the same setup again when the plugin service is attached or replaced.
    onPluginServiceChanged: {
        DataStorage.configure(pluginService);
        RecentItemsCache.start();
        if (pluginService)
            warmUpTimer.restart();

        if (pluginService)
            observedFolders = folderIds({
            "folders": ConfigurationRules.folderEntries(DataStorage.load(foldersStorageKey, Constants.folders))
        });

    }

    // Runs the warm-up once, a fixed delay after the plugin starts, so the shell is not slowed down while it starts.
    Timer {
        id: warmUpTimer

        interval: warmUpDelayMilliseconds
        repeat: false
        onTriggered: root.warmUp()
    }

    Connections {
        // Mark the last scan outdated when this plugin's saved data changes the scan configuration.
        function onPluginDataChanged(changedPluginId) {
            if (changedPluginId === root.pluginId && root.configuration() !== root.activeConfiguration)
                root.invalidate();

        }

        target: root.pluginService
        enabled: root.pluginService !== null
    }

    // A refresh request from the launcher starts a scan; a saved setting that changed the configuration invalidates the last scan.
    Connections {
        // Start a scan when the launcher asks for one.
        function onRefreshRequested() {
            // A destroyed orchestrator may still receive the signal; it must not start a scan then.
            if (!root)
                return ;

            root.refresh();
        }

        // Mark the last scan outdated when a saved setting changes the scan configuration.
        function onSettingsChanged() {
            if (!root)
                return ;

            if (root.configuration() !== root.activeConfiguration)
                root.invalidate();

        }

        target: ScanState
    }

    MountScanner {
        id: mountScanner
    }

    DateRefresher {
        id: dateRefresher
    }

}
