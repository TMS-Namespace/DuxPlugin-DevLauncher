// VSCodeCommands.js - Build the VS Code launch and validation commands for native, Flatpak, and Snap installations.
// Rules: Pure command building: no process is run and no QML types or logging are used; PluginError marks bad input.
.pragma library
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "../../../Plugin/JS/Helpers/Files/PathRules.js" as PathRules
.import "./VSCodeConstants.js" as Constants
.import "../../../Plugin/JS/Contracts/Values/ResourceType.js" as ResourceType
.import "../../../Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind

// The subcommand that a packaging launcher uses to run an application it has installed.

var RUN_SUBCOMMAND = "run";

// Place provider switches before the path and keep every value in its own argument.
function launchArgs(path, properties, home, kind) {
    if (!PathRules.resourcePath(path))
        throw new PluginError.PluginError(ErrorCode.ProviderConfig, "Choose a valid file or folder.", path);
    const launcherArgs =
        properties.installationType === InstallationType.Flatpak
            ? [RUN_SUBCOMMAND, Constants.FLATPAK_ID]
            : properties.installationType === InstallationType.Snap
              ? [RUN_SUBCOMMAND, Constants.SNAP_NAME]
              : [];
    const remoteArgs =
        PathRules.resourceType(path) === ResourceType.Remote
            ? [kind === ResourceKind.File || kind === ResourceKind.Workspace ? "--file-uri" : "--folder-uri", path]
            : [path];
    return [PathRules.expand(properties.executable, home, "")].concat(
        launcherArgs,
        properties.extraArguments,
        remoteArgs
    );
}

// Build the command that checks the configured executable without opening a window: a version call for native installs, a package query for Flatpak and Snap.
function validationArgs(properties, home) {
    const executable = PathRules.expand(properties.executable, home, "");
    if (properties.installationType === InstallationType.Flatpak)
        return [executable, "info", "--show-ref", Constants.FLATPAK_ID];
    if (properties.installationType === InstallationType.Snap) return [executable, "list", Constants.SNAP_NAME];
    return [executable].concat(properties.extraArguments, ["--version"]);
}
