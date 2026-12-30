// AppIconRenderer.qml - Expose IDE icon values in settings tests.
// Rules: Stands in for Dux's AppIconRenderer widget and must keep its required iconValue and iconSize properties; it draws nothing.
import QtQuick

Item {
    required property string iconValue
    required property int iconSize
}
