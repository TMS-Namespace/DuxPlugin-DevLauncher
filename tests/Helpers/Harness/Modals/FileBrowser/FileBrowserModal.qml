// FileBrowserModal.qml - Stand in for Dux's built-in folder and file picker.
// Rules: Stands in for Dux's FileBrowserModal and must keep its property names, open method and accepted(paths) signal; it never browses the filesystem.
import QtQuick

Item {
    property string browserTitle: ""
    property string mode: "open"
    property var filters: []
    property bool showHiddenFiles: false
    property bool opened: false

    signal accepted(var paths)

    // Record that the picker was opened.
    function open() {
        opened = true;
    }

}
