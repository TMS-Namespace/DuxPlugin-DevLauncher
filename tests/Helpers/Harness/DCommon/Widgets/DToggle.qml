// DToggle.qml - Match Dux checked state and toggle signal in settings tests.
// Rules: Stands in for Dux's DToggle widget and must keep its checked property and toggled(bool) signal.
import QtQuick

Item {
    property bool checked: false

    signal toggled(bool checked)
}
