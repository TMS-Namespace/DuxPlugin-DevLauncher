// ProviderLoadError.qml - Typed details for one provider that could not start.
// Rules: A plain data holder for one load failure; only the user message is meant for the screen, the details are for the log.
import QtQml

QtObject {
    property string providerId: ""
    property string name: ""
    property string userMessage: ""
    property string details: ""
}
