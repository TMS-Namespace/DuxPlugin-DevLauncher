// NeoVimProperties.js - Validate and declare one NeoVim installation: its terminal command and its state folder.
// Rules: Checks one NeoVim installation and throws PluginError for an unsupported type or an invalid folder; no I/O, QML types or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/Providers/ProviderProperties.js" as Base
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "../../../Plugin/JS/Helpers/Launch/ArgumentRules.js" as ArgumentRules
.import "./NeoVimConstants.js" as Constants
.import "./NeoVimDescriptor.js" as Descriptor

// One NeoVim installation as checked plain data: its terminal command (the executable) and its state folder.

var NeoVimProperties = class NeoVimProperties extends Base.ProviderProperties {
    // Convert saved provider settings into checked plain data; the installation type is always present (see the storage layer).
    constructor(configuration) {
        const values = configuration || {};
        const installationType = values.installationType;
        if (!Descriptor.create().installations.some((choice) => choice.type === installationType))
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "This installation type is not supported by this provider.",
                String(installationType),
                "installationType"
            );
        const stateDirectory = values.config || "";
        if (!/^(\/|~\/)[^\u0000]*$/.test(stateDirectory))
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "Choose a valid NeoVim state folder.",
                stateDirectory,
                "config"
            );
        // An empty terminal command is kept: the default configuration must stay valid, and saving refuses an empty value through the shared check.
        const terminalCommand = String(values.executable || "").trim();
        super({
            providerType: Constants.PROVIDER_TYPE,
            installationType: installationType,
            providerId: values.id || "",
            name: values.name || "",
            executable: terminalCommand,
            extraArguments: ArgumentRules.validate(values.extraArguments || []),
            settings: { stateDirectory: stateDirectory }
        });
    }
};

// Build the checked declaration.
function create(configuration) {
    return new NeoVimProperties(configuration);
}

// Supply the defaults for a new NeoVim installation: the user enters the terminal command, so it starts empty.
function defaultConfiguration() {
    return {
        id: Constants.DEFAULT_PROVIDER_ID,
        type: Constants.PROVIDER_TYPE,
        installationType: InstallationType.Native,
        name: Constants.DEFAULT_NAME,
        executable: "",
        config: Constants.DEFAULT_STATE_DIRECTORY,
        extraArguments: []
    };
}
