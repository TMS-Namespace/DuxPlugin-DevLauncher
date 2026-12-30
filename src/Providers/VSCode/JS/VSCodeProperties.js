// VSCodeProperties.js - Declare one VS Code compatible IDE installation.
// Rules: Checks saved VS Code settings and throws PluginError for an unsupported type or invalid folder; no I/O, QML types or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/Providers/ProviderProperties.js" as Base
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Helpers/Launch/ArgumentRules.js" as ArgumentRules
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "./VSCodeConstants.js" as Constants
.import "./VSCodeDescriptor.js" as Descriptor

// One VS Code compatible IDE installation as checked plain data.

var VSCodeProperties = class VSCodeProperties extends Base.ProviderProperties {
    // Convert saved provider settings into checked plain data.
    constructor(configuration) {
        const values = configuration || {};
        // The installation type is always present: the storage layer fills it in for older saved entries.
        const installationType = values.installationType;
        if (
            !Descriptor.create().installations.some(function (choice) {
                return choice.type === installationType;
            })
        )
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "This installation type is not supported by this provider.",
                String(installationType),
                "installationType"
            );
        const configDirectory = values.config || "";
        const sharedStorageDirectory = values.shared || "";
        const localDirectory = /^(\/|~\/|\$XDG_CONFIG_HOME\/)[^\u0000]*$/;
        if (!localDirectory.test(configDirectory))
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "Choose a valid VS Code data folder.",
                configDirectory,
                "config"
            );
        if (sharedStorageDirectory && !localDirectory.test(sharedStorageDirectory))
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "Choose a valid shared history folder.",
                sharedStorageDirectory,
                "shared"
            );
        super({
            providerType: Constants.PROVIDER_TYPE,
            installationType: installationType,
            providerId: values.id || "",
            name: values.name || "",
            executable: values.executable || "",
            extraArguments: ArgumentRules.validate(values.extraArguments || []),
            settings: { configDirectory: configDirectory, sharedStorageDirectory: sharedStorageDirectory }
        });
    }
};

// Build the declaration expected by ProvidersManager.
function create(configuration) {
    return new VSCodeProperties(configuration);
}

// Provide the conventional paths for a new VS Code installation.
function defaultConfiguration() {
    return {
        id: Constants.DEFAULT_PROVIDER_ID,
        type: Constants.PROVIDER_TYPE,
        installationType: InstallationType.Native,
        name: Constants.DEFAULT_NAME,
        config: Constants.DEFAULT_CONFIG_DIRECTORY,
        executable: Constants.DEFAULT_EXECUTABLE,
        shared: Constants.DEFAULT_SHARED_STORAGE_DIRECTORY,
        extraArguments: []
    };
}
