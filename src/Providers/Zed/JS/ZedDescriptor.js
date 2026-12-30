// ZedDescriptor.js - Declare Zed's executable and history folder settings.
// Rules: Plain declaration data only: no logic beyond returning the frozen descriptor; no QML types or logging.
.pragma library
.import "./ZedConstants.js" as Constants
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/Values/FieldKind.js" as FieldKind
.import "../../../Plugin/JS/Contracts/Values/Comparison.js" as Comparison

// The native Zed program is named after the provider type, so the type name is also its executable.

var NATIVE_EXECUTABLE = Constants.PROVIDER_TYPE;
// The native Zed data folder, which the configuration field points at.
var NATIVE_DATA_DIRECTORY = "~/.local/share/zed";
// The field key of the executable.
var EXECUTABLE_FIELD_KEY = "executable";

// Zed's declaration: its installations, name, icon, and the two fields the settings page shows.
var descriptor = Object.freeze({
    typeId: Constants.PROVIDER_TYPE,
    installations: Object.freeze([
        {
            type: InstallationType.Native,
            executable: NATIVE_EXECUTABLE,
            config: NATIVE_DATA_DIRECTORY
        },
        {
            type: InstallationType.Flatpak,
            executable: Constants.DEFAULT_EXECUTABLE,
            config: Constants.DEFAULT_DATA_DIRECTORY
        },
        {
            type: InstallationType.Snap,
            desktopId: "zed_zed",
            executable: Constants.SNAP_EXECUTABLE,
            config: NATIVE_DATA_DIRECTORY
        }
    ]),
    name: Constants.DEFAULT_NAME,
    iconName: "dev.zed.Zed",
    launchable: true,
    scansFolders: false,
    fields: Object.freeze([
        Object.freeze({
            key: EXECUTABLE_FIELD_KEY,
            kind: FieldKind.Executable,
            label: "IDE executable path",
            description: "Choose Zed or the Flatpak executable.",
            placeholder: Constants.DEFAULT_EXECUTABLE,
            chooserTitle: "Choose Zed executable",
            comparison: Comparison.Exact
        }),
        Object.freeze({
            key: "config",
            kind: FieldKind.Directory,
            label: "IDE data folder",
            description: "Stores this installation's workspace history.",
            placeholder: Constants.DEFAULT_DATA_DIRECTORY,
            chooserTitle: "Choose Zed data folder",
            comparison: Comparison.Exact
        })
    ]),
    dependents: Object.freeze({})
});
// Return Zed's declaration.
function create() {
    return descriptor;
}
