// ProviderBase.js - Abstract entry point that every IDE provider exports to the plugin.
// Rules: Abstract base only: every method throws a missing-method PluginError until a provider overrides it; no I/O, QML types or logging.
.pragma library
.import "../PluginError.js" as PluginError
.import "../Values/ErrorCode.js" as ErrorCode

// Reject a provider whose entry point leaves a required method inherited.

function missing(method) {
    throw new PluginError.PluginError(
        ErrorCode.ProviderConfig,
        "An IDE provider is misconfigured.",
        "Missing " + method
    );
}

// The abstract provider entry point: every method throws until a provider overrides it.
var ProviderBase = class ProviderBase {
    // Return the stable identifier written into saved IDE entries.
    typeId() {
        return missing("typeId");
    }
    // Return the name shown in the IDE type list.
    name() {
        return missing("name");
    }
    // Return the declaration of labels, placeholders, field kinds, and dependent fields.
    descriptor() {
        return missing("descriptor");
    }
    // Return the default saved installation values.
    defaultConfiguration() {
        return missing("defaultConfiguration");
    }
    // Build the declaration for one saved installation.
    createProperties(configuration) {
        return missing("createProperties");
    }
    // Build the provider API used for parsing, launching, and validation.
    createApi() {
        return missing("createApi");
    }
};

// Expose the abstract entry point for contributor checks and provider implementations.
function create() {
    return new ProviderBase();
}
