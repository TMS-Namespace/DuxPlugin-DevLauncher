// Logger.qml - Centralize optional development diagnostics.
// Rules: Only this object checks development mode, and a failure while writing a message never interrupts the caller.
pragma Singleton

import "../../../JS/Helpers/Constants.js" as Constants
import QtQml

QtObject {
    // The level of a failure message, which the console and the sink treat as a warning.
    readonly property string errorLevel: "error"
    // The digits that the milliseconds of a log time are padded to, so every time has the same width.
    readonly property int millisecondDigits: 3
    property bool isDevMode: Constants.isDevMode
    property var sink: function(level, scope, message) {
        (level === errorLevel ? console.warn : console.info)("[Dev Launcher/" + scope + "]", message);
    }

    // The logger alone decides whether a diagnostic reaches the configured sink.
    function write(level, scope, message) {
        if (!isDevMode || !sink)
            return ;

        try {
            sink(level, scope, message);
        } catch (failure) {
            // documented exception: a failing diagnostic sink must never interrupt plugin work, so this one message is dropped.
            return ;
        }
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

    // The UTC time of day with milliseconds. Logs are not user views, so they use UTC like all stored and compared times.
    function clock() {
        const moment = new Date();
        return String(moment.getUTCHours()).padStart(2, "0") + ":" + String(moment.getUTCMinutes()).padStart(2, "0") + ":" + String(moment.getUTCSeconds()).padStart(2, "0") + "." + String(moment.getUTCMilliseconds()).padStart(millisecondDigits, "0");
    }

    // Log a development message about a decision or outcome.
    function debug(scope, message) {
        write("debug", scope, message);
    }

    // Log a development message about a failure.
    function error(scope, message) {
        write(errorLevel, scope, message);
    }

}
