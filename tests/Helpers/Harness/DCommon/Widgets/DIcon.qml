// DIcon.qml - Expose themed group icon properties to the settings integration test.
// Rules: Stands in for Dux's DIcon widget and must keep its name, size and color properties, with the implicit size following size.
import QtQuick

Item {
    property string name: ""
    property int size: 0
    property color color: "white"

    implicitWidth: size
    implicitHeight: size
}
