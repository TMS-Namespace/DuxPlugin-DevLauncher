// Logger.qml - Centralize optional development diagnostics.
pragma Singleton

import "../../JS/Helpers/Constants.js" as Constants
import QtQml

QtObject {
    property bool isDevMode: Constants.isDevMode
    property var sink: function(level, scope, message) {
        (level === "error" ? console.warn : console.info)("[Dev Launcher/" + scope + "]", message);
    }

    // The logger alone decides whether a diagnostic reaches the configured sink.
    function write(level, scope, message) {
        if (!isDevMode || !sink)
            return ;

        try {
            sink(level, scope, message);
        } catch (failure) {
        } // A diagnostic must never interrupt plugin work.
    }

    // Allow an integration test to capture output without changing normal logging.
    function configure(settings) {
        const changes = settings || {
        };
        if (changes.isDevMode !== undefined)
            isDevMode = !!changes.isDevMode;

        if (changes.sink !== undefined)
            sink = changes.sink;

    }

    // The local time of day with milliseconds, so lines from different parts of the plugin can be placed on one timeline.
    function clock() {
        const moment = new Date();
        return String(moment.getHours()).padStart(2, "0") + ":" + String(moment.getMinutes()).padStart(2, "0") + ":" + String(moment.getSeconds()).padStart(2, "0") + "." + String(moment.getMilliseconds()).padStart(3, "0");
    }

    function debug(scope, message) {
        write("debug", scope, message);
    }

    function error(scope, message) {
        write("error", scope, message);
    }

}
