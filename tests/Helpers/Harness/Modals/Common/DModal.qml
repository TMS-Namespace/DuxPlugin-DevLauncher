// DModal.qml - Keep Dux modal visibility and content behavior testable offscreen.
// Rules: Stands in for Dux's DModal and must keep its visibility methods, size properties and content loader contract.
import QtQuick

Item {
    id: root

    property string layerNamespace: ""
    property bool allowStacking: false
    property bool useOverlayLayer: false
    property bool shouldBeVisible: false
    property real modalWidth: 400
    property real modalHeight: 300
    property Component content: null
    readonly property alias contentLoader: contentLoader

    signal backgroundClicked()

    // Mark the dialog as visible.
    function open() {
        shouldBeVisible = true;
    }

    // Mark the dialog as hidden.
    function close() {
        shouldBeVisible = false;
    }

    Loader {
        id: contentLoader

        sourceComponent: root.content
        width: root.modalWidth
        height: root.modalHeight
    }

}
