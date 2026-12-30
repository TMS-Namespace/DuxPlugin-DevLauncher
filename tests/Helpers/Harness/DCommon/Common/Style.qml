// Style.qml - Provide header metrics used by Dux settings section icons.
// Rules: Stands in for Dux's DCommon Style singleton and must keep the names and types of the metrics the settings sections read.
pragma Singleton
import QtQuick

QtObject {
    property real spacingL: 16
    property real spacingM: 12
    property real iconSize: 24
    property real listItemHeight: 56
}
