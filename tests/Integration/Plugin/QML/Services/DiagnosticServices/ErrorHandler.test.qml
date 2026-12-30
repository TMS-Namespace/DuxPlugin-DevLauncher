// ErrorHandler.test.qml - Check that raw failure details go to the log while the toast shows only the friendly message.
// Rules: Test: details go only to the log, user actions are never throttled, and only repeated messages are. Each check restores the logger or clears the throttle times it changes.
import "../../../../../../src/Plugin/QML" as Plugin
import QtQuick
import qs.Services as HostServices

QtObject {
    required property var fixture

    // Capture the log through the logger's sink, then confirm the details never reach the toast.
    function checkDetailsStayOutOfToast() {
        const previousSink = Plugin.Logger.sink;
        const logged = [];
        Plugin.Logger.configure({
            "isDevMode": true,
            "sink": function(level, scope, message) {
                logged.push(message);
            }
        });
        Plugin.ErrorHandler.lastNotificationTimes = ({
        });
        Plugin.ErrorHandler.report("launch", "Friendly message.", "raw /internal/detail");
        Plugin.Logger.configure({
            "isDevMode": false,
            "sink": previousSink
        });
        const toasts = HostServices.ToastService.messages;
        const toast = toasts.length ? toasts[toasts.length - 1] : "";
        Plugin.ErrorHandler.lastNotificationTimes = ({
        });
        return fixture.expect(logged.length === 1 && logged[0].includes("raw /internal/detail") && logged[0].includes("Friendly message."), "details were not written to the log: " + logged.join(" | ")) && fixture.expect(toast.includes("Friendly message.") && !toast.includes("raw /internal/detail"), "details reached the toast: " + toast);
    }

    // A failure of the user's own action, such as a launch, is shown every time, even inside the throttle window.
    function checkLaunchErrorsAlwaysShown() {
        const toastsBefore = HostServices.ToastService.messages.length;
        Plugin.ErrorHandler.reportAlways("launch", "First launch failed.");
        Plugin.ErrorHandler.reportAlways("launch", "First launch failed.");
        const shown = HostServices.ToastService.messages.length - toastsBefore;
        Plugin.ErrorHandler.lastNotificationTimes = ({
        });
        return fixture.expect(shown === 2, "launch failures were throttled: " + shown + " shown");
    }

    // A different error reported while another is recent is still shown; only a repeat of the same message is throttled.
    function checkDifferentErrorsNotDropped() {
        Plugin.ErrorHandler.lastNotificationTimes = ({
        });
        const toastsBefore = HostServices.ToastService.messages.length;
        Plugin.ErrorHandler.report("scan", "First problem.");
        Plugin.ErrorHandler.report("scan", "Second problem.");
        Plugin.ErrorHandler.report("scan", "First problem.");
        const shown = HostServices.ToastService.messages.length - toastsBefore;
        const texts = HostServices.ToastService.messages.slice(toastsBefore);
        Plugin.ErrorHandler.lastNotificationTimes = ({
        });
        return fixture.expect(shown === 2 && texts[0] === "Dev Launcher: First problem." && texts[1] === "Dev Launcher: Second problem.", "a different error was dropped: " + JSON.stringify(texts));
    }

}
