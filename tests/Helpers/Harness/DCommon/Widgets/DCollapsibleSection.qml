// DCollapsibleSection.qml - Keep Dux group content and layout behavior in tests.
// Rules: Stands in for Dux's DCollapsibleSection widget and must keep its title, description, expanded and default content properties.
import QtQuick
import QtQuick.Layouts

ColumnLayout {
    required property string title
    property string description: ""
    property bool expanded: false
    default property alias content: groupContent.data

    ColumnLayout {
        id: groupContent

        Layout.fillWidth: true
    }

}
