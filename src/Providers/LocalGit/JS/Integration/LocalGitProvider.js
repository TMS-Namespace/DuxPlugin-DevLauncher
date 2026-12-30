// LocalGitProvider.js - The only JavaScript entry point the plugin uses for the local Git folder source.
// Rules: Entry point only: each method hands the call to a local Git folder module; no logic, QML types or logging.
.pragma library
.import "../../../../Plugin/JS/Contracts/Providers/ProviderBase.js" as Base
.import "../LocalGitApi.js" as LocalGitApi
.import "../LocalGitConstants.js" as Constants
.import "../LocalGitDescriptor.js" as LocalGitDescriptor
.import "../LocalGitProperties.js" as LocalGitProperties

// The local Git folder entry point: each method hands the call to the matching local Git module.

var LocalGitProvider = class LocalGitProvider extends Base.ProviderBase {
    // Return the local Git folder provider type identifier.
    typeId() {
        return Constants.PROVIDER_TYPE;
    }
    // Return the display name from the local Git folder descriptor.
    name() {
        return LocalGitDescriptor.create().name;
    }
    // Return the local Git folder descriptor declaration.
    descriptor() {
        return LocalGitDescriptor.create();
    }
    // Return the placeholder configuration of a scanned folder.
    defaultConfiguration() {
        return LocalGitProperties.defaultConfiguration();
    }
    // Build the checked folder properties from a saved configuration.
    createProperties(configuration) {
        return LocalGitProperties.create(configuration);
    }
    // Create the API that reads find output and checks the folder.
    createApi() {
        return LocalGitApi.create();
    }
};

// Create the entry point the plugin's provider registry calls.
function create() {
    return new LocalGitProvider();
}
