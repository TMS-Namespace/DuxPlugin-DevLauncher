// ScanOrchestrator.test.qml - Exercise on-demand scanning, refresh, and warning delivery.
// Rules: Test: scans run only on demand, results publish after their date checks, and a folder warning shows once. It runs once inside shell.qml, and its phases on the fixture must advance in order.
import "../../../../../../src/Plugin/QML" as Plugin
import QtQuick
import Quickshell
import qs.Common as HostCommon
import qs.Services as DuxServices

Item {
    id: checks

    required property var fixture
    readonly property var root: fixture
    readonly property var pluginService: fixture.testPluginService
    readonly property var settingsPage: fixture.settingsPage
    readonly property var launcher: fixture.launcher
    // The number of items the launcher lists for an empty search once the first scan has published.
    readonly property int publishedItemCount: 3
    // The results limit that the test sets through the settings controller, as a number.
    readonly property int changedResultsLimit: 25
    // The delay in milliseconds before the system default launch check reads the toast messages.
    readonly property int systemLaunchIntervalMilliseconds: 150
    // The milliseconds the whole run may take before the timeout check fails it.
    readonly property int runTimeoutMilliseconds: 9000

    // Start the delayed check that follows the system default launch.
    function startSystemLaunchCheck() {
        systemLaunchCheck.start();
    }

    // The launcher asks Dux for a refresh through the plugin service; the check counts those requests after a scan.
    Connections {
        // Count redraw requests that arrive after a finished scan.
        function onRequestLauncherUpdate(changedPluginId) {
            if (Plugin.ScanState.scannedAt)
                root.liveRefreshNotifications++;

        }

        target: checks.pluginService
    }

    Connections {
        // Check the folder warning in the later phases, or the launcher results after the first scan.
        function onScanPublished() {
            if (!Plugin.ScanState.scannedAt)
                return ;

            if (root.notificationPhase > 0) {
                const completedPhase = root.notificationPhase;
                Qt.callLater(function() {
                    const messages = DuxServices.ToastService.messages;
                    const blockedPath = Quickshell.env("DEV_LAUNCHER_FIXTURE") + "/blocked-root";
                    if (completedPhase === 1) {
                        if (messages.length !== 1 || !messages[0].includes(blockedPath) || !messages[0].includes("permission denied")) {
                            console.warn("T:FAIL new repository folder warning");
                            Qt.quit();
                            return ;
                        }
                        root.notificationPhase = 2;
                        root.orchestrator.refresh();
                    } else if (messages.length !== 1) {
                        console.warn("T:FAIL repository warning repeated on rescan");
                        Qt.quit();
                    } else {
                        root.verifiedProvider = true;
                        console.warn("T:PASS QML entry points");
                        Qt.quit();
                    }
                });
                return ;
            }
            if (root.finished)
                return ;

            if (Plugin.RecentItemsCache.sortCount !== 1 || Plugin.RecentItemsCache.ordered.some(function(entry) {
                return entry.statAt === 0;
            })) {
                console.warn("T:FAIL discovery published before its date checks, or sorted more than once");
                Qt.quit();
                return ;
            }
            if (!settingsPage.controller.setResultsLimit("25") || launcher.getItems("").length !== checks.publishedItemCount || root.settings.resultsLimit !== checks.changedResultsLimit || settingsPage.controller.setResultsLimit("30") || !settingsPage.controller.setResultsLimit("100") || root.pluginDataChanges !== 0 || !settingsPage.globalSettingsGroup.expanded) {
                console.warn("T:FAIL global result limit setting");
                Qt.quit();
                return ;
            }
            if (launcher.getItems("dev-launcher-").length !== 0) {
                console.warn("T:FAIL path matched with path search off");
                Qt.quit();
                return ;
            }
            settingsPage.searchPathsToggle.toggled(true);
            if (!settingsPage.controller.searchPaths || launcher.getItems("dev-launcher-").length === 0 || root.pluginDataChanges !== 0 || !settingsPage.globalSettingsGroup.expanded) {
                console.warn("T:FAIL path search toggle on");
                Qt.quit();
                return ;
            }
            settingsPage.searchPathsToggle.toggled(false);
            if (settingsPage.controller.searchPaths || launcher.getItems("dev-launcher-").length !== 0) {
                console.warn("T:FAIL path search toggle off");
                Qt.quit();
                return ;
            }
            const items = launcher.getItems("sample");
            const primaryItem = items.find(function(item) {
                return item.name === "sample";
            });
            const fileItems = launcher.getItems("example");
            const secondItems = launcher.getItems("second-sample");
            const fileActions = launcher.getContextMenuActions(fileItems[0]);
            root.finished = true;
            if (items.length !== 2 || secondItems.length !== 1 || fileItems.length !== 1 || !primaryItem || primaryItem.provider !== root.settings.providers[0].id || !Plugin.RecentItemsCache.ordered.some(function(entry) {
                return entry.path.endsWith("/sample") && entry.sources.some(function(source) {
                    return source.id === root.settings.providers[0].id;
                });
            }) || !fileActions.some(function(choice) {
                return choice.text === "Open with VS Code";
            }) || !fileActions.some(function(choice) {
                return choice.text === "Open with system default";
            }) || !fileActions.some(function(choice) {
                return choice.text === "Open containing folder";
            }) || !fileActions.some(function(choice) {
                return choice.text === "Details";
            }) || settingsPage.saveValue("trigger", "`") !== true) {
                console.warn("T:FAIL unexpected launcher items " + JSON.stringify({
                    "items": items,
                    "secondCount": secondItems.length,
                    "fileCount": fileItems.length,
                    "sources": Plugin.RecentItemsCache.ordered.map(function(entry) {
                        return {
                            "path": entry.path,
                            "sources": entry.sources
                        };
                    }),
                    "actions": fileActions.map(function(action) {
                        return action.text;
                    })
                }));
                Qt.quit();
                return ;
            }
            fileActions.find(function(choice) {
                return choice.text === "Open containing folder";
            }).action();
            launcher.executeItem(primaryItem);
            root.launcherChecks.startLaunchCheck();
        }

        target: Plugin.ScanState
    }

    Timer {
        id: systemLaunchCheck

        interval: checks.systemLaunchIntervalMilliseconds
        repeat: false
        onTriggered: {
            if (DuxServices.ToastService.messages.length !== 0) {
                console.warn("T:FAIL repository warning on startup");
                Qt.quit();
                return ;
            }
            root.notificationPhase = 1;
            root.settingsPage.controller.addFolder(Quickshell.env("DEV_LAUNCHER_FIXTURE") + "/blocked-root");
            if (root.orchestrator.scanRunning) {
                console.warn("T:FAIL saving a folder started discovery without a search");
                Qt.quit();
                return ;
            }
            root.launcher.lastRequest = 0;
            root.launcher.getItems("new scan folder");
        }
    }

    Timer {
        interval: checks.runTimeoutMilliseconds
        running: true
        repeat: false
        onTriggered: {
            if (!root.finished || !root.verifiedProvider || !root.rankingVerified)
                console.warn("T:FAIL scan or provider validation timed out");

            Qt.quit();
        }
    }

}
