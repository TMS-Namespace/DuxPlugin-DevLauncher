// StringSetting.qml - Represent a host string control without drawing it.
// Rules: Stands in for Dux's StringSetting and must keep its required settingKey and label properties and its optional text properties.
import QtQuick

Item {
    required property string settingKey
    required property string label
    property string description: ""
    property string placeholder: ""
    property string defaultValue: ""
}
