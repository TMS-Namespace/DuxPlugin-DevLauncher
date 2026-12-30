// ProviderRules.js - Check complete declarations and required provider overrides.
// Rules: Pure declaration checks: throws PluginError for unknown fields, bad settings or missing overrides; no QML types or logging.
.pragma library
.import "../../Contracts/PluginError.js" as PluginError
.import "../../Contracts/Values/ErrorCode.js" as ErrorCode
.import "../../Contracts/Providers/ProviderApi.js" as Base
.import "../Launch/ArgumentRules.js" as ArgumentRules
.import "../../Contracts/Values/InstallationType.js" as InstallationType
.import "./ProviderIdentity.js" as ProviderIdentity

// The declaration field names of the name and the executable, which the checks and their messages both refer to.

var NAME_PROPERTY = "name";
var EXECUTABLE_PROPERTY = "executable";
// The shortest and longest user-visible alias that an IDE installation may have, in characters.
var MIN_IDE_ALIAS_LENGTH = 3;
var MAX_IDE_ALIAS_LENGTH = 20;

var PropertyNames = Object.freeze([
    "providerType",
    "providerId",
    "installationType",
    NAME_PROPERTY,
    EXECUTABLE_PROPERTY,
    "extraArguments",
    "settings"
]);
var RequiredMethods = Object.freeze([
    "sources",
    "parseHistory",
    "launchArgs",
    "validationArgs",
    "validationPaths",
    "validateExecutable",
    "validateArguments",
    "validateHistory"
]);

// A provider can only create configurations for installation types it declares.
function assertInstallation(declared, descriptor) {
    if (
        !(descriptor.installations || []).some(function (entry) {
            return entry.type === declared.installationType;
        })
    )
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "This installation type is not supported by this provider.",
            declared.installationType,
            "installationType"
        );
    return true;
}

// Tell whether the descriptor lets the user supply the executable for the declared installation type.
function userSuppliesExecutable(declared, descriptor) {
    return (descriptor && descriptor.installations ? descriptor.installations : []).some(function (entry) {
        return entry.type === declared.installationType && entry.userExecutable === true;
    });
}

// Refuse unknown fields, invalid settings, and inherited abstract methods.
// The descriptor, when given, says which installation types let the user supply the executable; without it an empty executable is refused.
function assertDeclaration(declared, api, descriptor) {
    for (const key of Object.keys(declared)) {
        if (PropertyNames.indexOf(key) < 0)
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "An IDE provider is misconfigured.",
                "Unknown property " + key
            );
    }
    ArgumentRules.validate(declared.extraArguments);
    if (!InstallationType.isValid(declared.installationType))
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Choose a supported installation type.",
            String(declared.installationType),
            "installationType"
        );
    if (!ProviderIdentity.valid(declared.providerId))
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Remove and add this IDE again to assign its internal identifier.",
            declared.name
        );
    if (
        typeof declared.name !== "string" ||
        declared.name.length < MIN_IDE_ALIAS_LENGTH ||
        declared.name.length > MAX_IDE_ALIAS_LENGTH ||
        !/^[A-Za-z][A-Za-z\d _-]*$/.test(declared.name)
    )
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Enter an IDE alias of " +
                MIN_IDE_ALIAS_LENGTH +
                " to " +
                MAX_IDE_ALIAS_LENGTH +
                " characters, starting with a letter and using letters, numbers, spaces, underscores, or hyphens.",
            declared.providerId,
            NAME_PROPERTY
        );
    // An empty executable is accepted only for an installation the descriptor marks as user-supplied; the validator then refuses it before saving.
    const emptyAllowed = userSuppliesExecutable(declared, descriptor);
    if (
        typeof declared.executable !== "string" ||
        (!declared.executable && !emptyAllowed) ||
        (declared.executable && !/^[A-Za-z\d_.\/~+][A-Za-z\d_.\/~+ -]*$/.test(declared.executable))
    )
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Choose a valid IDE executable.",
            declared.providerId,
            EXECUTABLE_PROPERTY
        );
    if (
        typeof declared.providerType !== "string" ||
        !/^[a-z][a-z\d_-]*$/.test(declared.providerType) ||
        !declared.settings ||
        typeof declared.settings !== "object" ||
        Array.isArray(declared.settings)
    )
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Check this IDE's provider settings.",
            declared.providerId,
            "type"
        );
    for (const method of RequiredMethods) {
        if (typeof api[method] !== "function" || api[method] === Base.ProviderApi.prototype[method])
            throw new PluginError.PluginError(
                ErrorCode.ProviderConfig,
                "An IDE provider is misconfigured.",
                "Missing " + method
            );
    }
    return true;
}
