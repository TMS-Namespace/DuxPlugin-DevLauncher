// LocalGitProvider.qml - The only QML entry point the plugin uses for the local Git folder source; it supplies the reader component.
// Rules: Declares only the reader component for the local Git folder source; it scans nothing and imports only its own folder and the shared contracts.
import ".."
import "../../../../Plugin/QML/Contracts"
import QtQml

// Declares the reader component that the facade creates on first use.
ProviderBase {

    readerType: Component {
        LocalGitRecents {
        }

    }

}
