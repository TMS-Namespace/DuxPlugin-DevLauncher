// DDropdown.qml - Match the Dux dropdown properties and choice signal in tests.
// Rules: Stands in for Dux's DDropdown widget and must keep its property names, types and valueChanged(string) signal; a dropdown without label text keeps its own width.
import QtQuick

Item {
    property string text: ""
    property string description: ""
    property var options: []
    property var optionValues: []
    property string currentValue: ""
    property string emptyText: ""
    property bool showLabel: true
    property int dropdownWidth: 200

    signal valueChanged(string value)

    width: text === "" && description === "" ? dropdownWidth : parent ? parent.width : dropdownWidth
}
