// RiderDescriptor.js - Declare Rider installation and history settings for the generic editor.
// Rules: Plain declaration data only: no logic beyond returning the frozen descriptor; no QML types or logging.
.pragma library
.import "./RiderConstants.js" as Constants
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/Values/FieldKind.js" as FieldKind
.import "../../../Plugin/JS/Contracts/Values/Comparison.js" as Comparison

// The field key of the launcher executable.

var EXECUTABLE_FIELD_KEY = "executable";
var descriptor = Object.freeze({
    typeId: Constants.PROVIDER_TYPE,
    name: Constants.DEFAULT_NAME,
    iconName: "jetbrains-rider",
    nativeIconFile: "rider.svg",
    launchable: true,
    scansFolders: false,
    installations: Object.freeze([
        {
            type: InstallationType.Native,
            desktopId: "jetbrains-rider",
            executable: Constants.DEFAULT_EXECUTABLE,
            config: Constants.DEFAULT_CONFIG_DIRECTORY
        },
        {
            type: InstallationType.Snap,
            desktopId: "rider_rider",
            executable: Constants.SNAP_EXECUTABLE,
            config: Constants.DEFAULT_CONFIG_DIRECTORY
        }
    ]),
    fields: Object.freeze([
        Object.freeze({
            key: EXECUTABLE_FIELD_KEY,
            kind: FieldKind.Executable,
            label: "IDE executable path",
            description: "Choose the Rider launcher in its bin folder.",
            placeholder: "rider",
            chooserTitle: "Choose Rider executable",
            comparison: Comparison.Exact
        }),
        Object.freeze({
            key: "config",
            kind: FieldKind.Directory,
            label: "IDE data folder",
            description: "Choose the JetBrains configuration folder or one Rider version folder.",
            placeholder: Constants.DEFAULT_CONFIG_DIRECTORY,
            chooserTitle: "Choose Rider configuration folder",
            comparison: Comparison.Exact
        })
    ]),
    dependents: Object.freeze({})
});
// Expose the provider declaration through its entry point.
function create() {
    return descriptor;
}
