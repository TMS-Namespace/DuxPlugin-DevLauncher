// PluginSettings.qml - Keep the host's late service attachment and visual content contract.
// Rules: Stands in for Dux's PluginSettings and must keep its contract: pluginId is required, pluginService may be attached after creation, and children are laid out in a column.
import QtQuick

Item {
    id: root

    required property string pluginId
    property var pluginService: null
    default property alias content: settingsColumn.data

    Column {
        id: settingsColumn

        width: root.width
    }

}
