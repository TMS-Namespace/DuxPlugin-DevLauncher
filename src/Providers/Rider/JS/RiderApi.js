// RiderApi.js - Build Rider commands and normalize versioned recent-solution history.
// Rules: Pure history parsing and command building: throws PluginError for bad input and never runs a process; no QML types or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/Providers/ProviderApi.js" as Base
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "../../../Plugin/JS/Helpers/Files/PathRules.js" as PathRules
.import "./RiderConstants.js" as Constants
.import "./RiderHistory.js" as RiderHistory
.import "../../../Plugin/JS/Contracts/Values/ValidationTargetKind.js" as ValidationTargetKind

// The settings fields that validation errors point at: the launcher executable and the configuration folder.

var EXECUTABLE_FIELD = "executable";
var CONFIG_FIELD = "config";

// Build a provider-specific validation error without exposing raw details in the UI, so the caller can throw it.
function validationError(message, details, field) {
    return new PluginError.PluginError(ErrorCode.ProviderConfig, message, details, field);
}

// Raise a provider-specific validation error without exposing raw details in the UI.
function fail(message, details, field) {
    throw validationError(message, details, field);
}

// The folder above a path, computed as text so no shell or filesystem lookup is needed; the root stays the root.
function parentOf(path) {
    const index = String(path).lastIndexOf("/");
    return index > 0 ? path.slice(0, index) : "/";
}
// The Rider history reader and command builder for native and Snap installations.
var RiderApi = class RiderApi extends Base.ProviderApi {
    // Describe the configuration root; the reader discovers its versioned history files.
    sources(properties) {
        return [{ path: properties.settings.configDirectory }];
    }
    // Normalize one parsed Rider history.
    parseHistory(snapshot, properties) {
        return RiderHistory.records(snapshot.text, snapshot.home, properties);
    }
    // Build the native or Snap command with separate path and switch arguments.
    launchArgs(path, properties, home, kind) {
        if (!path || !path.startsWith("/")) fail("Choose a local file or folder.", path, "");
        return [PathRules.expand(properties.executable, home, "")].concat(
            properties.installationType === InstallationType.Snap ? ["run", Constants.SNAP_NAME] : [],
            properties.extraArguments,
            [path]
        );
    }
    // Resolve the configured launcher before checking its installation.
    validationArgs(properties, home) {
        const executable = PathRules.expand(properties.executable, home, "");
        return properties.installationType === InstallationType.Snap
            ? [executable, "list", Constants.SNAP_NAME]
            : [executable];
    }
    // Read Rider's product metadata from the installation root, two folders above the launcher (bin/rider.sh).
    // The path is computed without resolving symlinks, so a launcher reached through a link must be picked by its real path.
    validationFile(properties, executable) {
        if (properties.installationType === InstallationType.Snap) return "";
        const installation = parentOf(parentOf(executable));
        return (installation === "/" ? "" : installation) + "/product-info.json";
    }
    // Require the configured Rider history root to exist and be readable.
    validationPaths(properties, home, configHome) {
        return [
            {
                field: CONFIG_FIELD,
                label: "Rider configuration folder",
                path: PathRules.expand(properties.settings.configDirectory, home, configHome),
                kind: ValidationTargetKind.Directory,
                optional: false,
                unique: true
            }
        ];
    }
    // Verify the installed Snap or the native product metadata.
    validateExecutable(output, properties) {
        if (properties.installationType === InstallationType.Snap) {
            if (
                !String(output)
                    .split("\n")
                    .some(function (line) {
                        return line.trim().split(/\s+/)[0] === Constants.SNAP_NAME;
                    })
            )
                fail("Choose an installed Rider Snap.", String(output), EXECUTABLE_FIELD);
            return true;
        }
        const name = String(properties.executable).split("/").pop();
        if (name !== "rider" && name !== "rider.sh")
            fail("Choose Rider's launcher in its installation bin folder.", name, EXECUTABLE_FIELD);
        // The metadata file is read whole, so an oversized one is refused before it is parsed.
        if (String(output).length > Constants.MAX_HISTORY_BYTES)
            fail(
                "Choose Rider's launcher in its installation bin folder.",
                "Product metadata is too large",
                EXECUTABLE_FIELD
            );
        let metadata;
        try {
            metadata = JSON.parse(output);
        } catch (error) {
            throw validationError(
                "Choose Rider's launcher in its installation bin folder.",
                String(error),
                EXECUTABLE_FIELD
            );
        }
        if (!metadata || metadata.productCode !== "RD")
            fail(
                "Choose Rider's launcher in its installation bin folder.",
                "Unexpected product metadata",
                EXECUTABLE_FIELD
            );
        return true;
    }
    // Reject empty or malformed arguments; metadata probes cannot verify Rider switches.
    validateArguments(output, errorOutput, properties) {
        for (const argument of properties.extraArguments)
            if (!argument || argument.indexOf("\u0000") >= 0)
                fail("Check the additional arguments.", argument, "extraArguments");
        return true;
    }
    // Confirm the provider can read at least one local recent project.
    validateHistory(records, properties) {
        if (!records.length)
            fail(
                "No recent Rider projects were found. Check its configuration folder.",
                properties.settings.configDirectory,
                CONFIG_FIELD
            );
        return true;
    }
};
// Create the provider API.
function create() {
    return new RiderApi();
}
