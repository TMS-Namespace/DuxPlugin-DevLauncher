// AppSearchService.qml - Supply active built-in launcher triggers to settings tests.
// Rules: Stands in for Dux's AppSearchService singleton and must keep the getBuiltInLauncherTriggers contract: a map from trigger to launcher name.
pragma Singleton
import QtQuick

QtObject {
    property var builtInTriggers: ({
        "?": "calculator"
    })

    // Return the triggers used by the built-in launchers.
    function getBuiltInLauncherTriggers() {
        return builtInTriggers;
    }

}
