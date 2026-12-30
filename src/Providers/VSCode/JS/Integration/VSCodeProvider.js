// VSCodeProvider.js - The only JavaScript entry point the plugin uses for VS Code; it extends the shared provider base class.
// Rules: Entry point only: each method hands the call to a VS Code module; no logic, QML types or logging.
.pragma library
.import "../../../../Plugin/JS/Contracts/Providers/ProviderBase.js" as Base
.import "../VSCodeApi.js" as VSCodeApi
.import "../VSCodeConstants.js" as Constants
.import "../VSCodeDescriptor.js" as VSCodeDescriptor
.import "../VSCodeProperties.js" as VSCodeProperties

// VS Code's entry point: each method hands the call to the matching VS Code module.

var VSCodeProvider = class VSCodeProvider extends Base.ProviderBase {
    // Return the VS Code provider type identifier.
    typeId() {
        return Constants.PROVIDER_TYPE;
    }
    // Return the display name from the VS Code descriptor.
    name() {
        return VSCodeDescriptor.create().name;
    }
    // Return the VS Code descriptor declaration.
    descriptor() {
        return VSCodeDescriptor.create();
    }
    // Return the default configuration for a new VS Code installation.
    defaultConfiguration() {
        return VSCodeProperties.defaultConfiguration();
    }
    // Build the checked VS Code properties from a saved configuration.
    createProperties(configuration) {
        return VSCodeProperties.create(configuration);
    }
    // Create the VS Code history and command API.
    createApi() {
        return VSCodeApi.create();
    }
};

// Create the entry point the plugin's provider registry calls.
function create() {
    return new VSCodeProvider();
}
