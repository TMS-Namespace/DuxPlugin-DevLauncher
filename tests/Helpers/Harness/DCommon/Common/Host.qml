// Host.qml - Supply the Dux file metadata and appearance doors in tests.
// Rules: Stands in for Dux's DCommon Host singleton and must keep its files and appearance properties; they stay null until a harness assigns them.
pragma Singleton
import QtQuick

QtObject {
    property var files: null
    property var appearance: null
}
