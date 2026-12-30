// DTextField.qml - Match the Dux field editing signals in tests.
// Rules: Stands in for Dux's DTextField widget and must keep its property names, types and the textEdited and editingFinished signals.
import QtQuick

Item {
    property string text: ""
    property string labelText: ""
    property string placeholderText: ""
    property bool inputFocused: false
    property var validator: null

    signal textEdited()
    signal editingFinished()
}
