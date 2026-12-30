// DActionButton.qml - Match the Dux action button contract in tests.
// Rules: Stands in for Dux's DActionButton widget and must keep its property names, types and clicked signal.
import QtQuick

Item {
    property string iconName: ""
    property color backgroundColor: "transparent"
    property string tooltipText: ""

    signal clicked()
}
