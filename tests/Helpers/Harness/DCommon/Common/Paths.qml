// Paths.qml - Resolve deterministic theme icon paths in launcher tests.
// Rules: Stands in for Dux's DCommon Paths singleton and must keep the resolveIconPath contract: an immediate path string, or an empty string when there is no icon.
pragma Singleton
import QtQuick
import Quickshell

QtObject {
    // Return the fixture's icon file for a name, or an empty string for no name or the icon that must be missing.
    function resolveIconPath(name) {
        return name && name !== "missing-workspace-icon" ? Quickshell.env("DEV_LAUNCHER_FIXTURE") + "/icons/" + name + ".svg" : "";
    }

}
