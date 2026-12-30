// Theme.qml - Supply the host theme properties used by this settings page.
// Rules: Stands in for Dux's qs.Common Theme singleton and must keep the names and types of the properties the settings page reads.
pragma Singleton

import QtQuick

QtObject {
    property real iconSizeLarge: 32
    // The dialog width limit of the installed Theme (560).
    property real dialogMaxWidth: 560
    property color surfaceText: "white"
    property color surfaceVariantText: "gray"
    property color surfaceContainerHigh: "#303030"
    property color surfaceContainerHighest: "#404040"
    property real fontSizeLarge: 18
    property real fontSizeMedium: 14
    property real fontSizeSmall: 12
    property real spacingS: 8
    property real spacingM: 12
    property real spacingXS: 4
    property real cornerRadiusS: 8
    property color error: "red"
}
