// LaunchScopeRules.js - Place each IDE launch in its own systemd user scope, so restarting the shell does not stop the IDE or its helper processes.
// Rules: Pure functions over plain data; they never read the environment, start a process or touch QML. The caller supplies the environment values, the time and the random value.
.pragma library
.import "../Constants.js" as Constants
.import "../../Contracts/PluginError.js" as PluginError
.import "../../Contracts/Values/ErrorCode.js" as ErrorCode

// Radix of the base-36 text used for the time and random parts of a launch unit name.

var BASE36_RADIX = 36;
// The fixed prefix of every launch unit, so the units of this plugin are easy to recognise in systemd.
var UNIT_PREFIX = "app-dev-launcher-";
// Launch units end with this systemd suffix; systemd requires it for transient scopes.
var UNIT_SUFFIX = ".scope";
// A provider type is a lowercase slug, so it is safe inside a unit name without escaping.
var PROVIDER_TYPE_PATTERN = /^[a-z][a-z0-9_-]*$/;
// The systemd-run options that create a transient scope for one command and remove the unit when the command ends.
var SCOPE_OPTIONS = ["--user", "--scope", "--collect", "--quiet"];

// Tell whether a scope can be requested: INVOCATION_ID shows the shell runs as a systemd unit, and XDG_RUNTIME_DIR shows a login session, whose user bus systemd-run --user connects to.
// This is a heuristic: it does not test that the user bus answers, so a launch can still fail when the bus is unreachable.
function underSystemd(invocationId, runtimeDirectory) {
    return isNonEmptyString(invocationId) && isNonEmptyString(runtimeDirectory);
}

// Tell whether a value is a string with at least one character.
function isNonEmptyString(value) {
    return typeof value === "string" && value.length > 0;
}

// Build a unique unit name from the provider type and a suffix made from the time and a random value, both in base 36.
function unitName(providerType, suffix) {
    if (typeof providerType !== "string" || !PROVIDER_TYPE_PATTERN.test(providerType) || !suffix)
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Dev Launcher could not name the systemd unit for this IDE. Check the IDE's configuration.",
            "providerType must be a lowercase slug and suffix nonempty; got " +
                String(providerType) +
                " and " +
                String(suffix)
        );
    const name = UNIT_PREFIX + providerType + "-" + suffix + UNIT_SUFFIX;
    if (name.length > Constants.maxUnitNameLength)
        throw new PluginError.PluginError(
            ErrorCode.ProviderConfig,
            "Dev Launcher could not name the systemd unit for this IDE. Check the IDE's configuration.",
            "unit name has " + name.length + " characters; the limit is " + Constants.maxUnitNameLength
        );
    return name;
}

// Make a suffix that changes with each launch, from the time and a random value between 0 and 1.
function uniqueSuffix(milliseconds, randomValue) {
    const randomPart = Math.floor(randomValue * Constants.launchUnitRandomRange).toString(BASE36_RADIX);
    return milliseconds.toString(BASE36_RADIX) + "-" + randomPart;
}

// Put the launch command behind systemd-run, so the IDE and every process it starts stay in the scope named for it.
function scopedArguments(argumentsList, providerType, suffix) {
    return ["systemd-run"]
        .concat(SCOPE_OPTIONS)
        .concat(["--unit=" + unitName(providerType, suffix)])
        .concat(argumentsList);
}

// Return the launch command unchanged when no scope can be requested, or wrapped in its own scope when one can.
// The options object carries the command, the provider type, the two environment values, the time and a random value in [0, 1).
function launchCommand(options) {
    if (!underSystemd(options.invocationId, options.runtimeDirectory)) return options.argumentsList;
    const suffix = uniqueSuffix(options.milliseconds, options.randomValue);
    return scopedArguments(options.argumentsList, options.providerType, suffix);
}
