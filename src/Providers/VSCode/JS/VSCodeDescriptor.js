// VSCodeDescriptor.js - Declare every label, placeholder, chooser title, and field dependency the plugin needs for VS Code.
// Rules: Plain declaration data only: no logic beyond returning the frozen descriptor; no QML types or logging.
.pragma library
.import "./VSCodeConstants.js" as Constants
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/Values/FieldKind.js" as FieldKind
.import "../../../Plugin/JS/Contracts/Values/Comparison.js" as Comparison

// The Flatpak configuration folder of VS Code, which the configuration field points at.

var FLATPAK_CONFIG_DIRECTORY = "~/.var/app/com.visualstudio.code/config/Code";
// The field keys that the declared fields use, named once here.
var EXECUTABLE_FIELD_KEY = "executable";
var CONFIG_FIELD_KEY = "config";
var SHARED_FIELD_KEY = "shared";

// The plugin reads names, field text, and dependencies only from this declaration, never from its own literals.
// Field kinds tell the plugin which chooser to open: an executable or a directory.
// "comparison: basename" means two executable paths match when their file names match.
// Each dependents entry lists the fields that are cleared when the key changes away from its default.
// defaultEnabled: true seeds this IDE into a new settings list; other IDEs are added by the user.
var descriptor = Object.freeze({
    typeId: Constants.PROVIDER_TYPE,
    installations: Object.freeze([
        {
            type: InstallationType.Native,
            executable: Constants.DEFAULT_EXECUTABLE,
            config: Constants.DEFAULT_CONFIG_DIRECTORY,
            shared: Constants.DEFAULT_SHARED_STORAGE_DIRECTORY
        },
        {
            type: InstallationType.Flatpak,
            iconName: Constants.FLATPAK_ID,
            executable: "/usr/bin/flatpak",
            config: FLATPAK_CONFIG_DIRECTORY,
            shared: Constants.FLATPAK_SHARED_DIRECTORY
        },
        {
            type: InstallationType.Snap,
            desktopId: "code_code",
            executable: Constants.SNAP_EXECUTABLE,
            config: Constants.DEFAULT_CONFIG_DIRECTORY,
            shared: Constants.DEFAULT_SHARED_STORAGE_DIRECTORY
        }
    ]),
    defaultEnabled: true,
    name: Constants.DEFAULT_NAME,
    // The IDE opens items, so it offers launching and an executable.
    launchable: true,
    // The IDE reads its own history; it does not scan folders.
    scansFolders: false,
    fields: Object.freeze([
        Object.freeze({
            key: EXECUTABLE_FIELD_KEY,
            kind: FieldKind.Executable,
            label: "IDE executable path",
            description: "Choose the executable used to open results.",
            placeholder: "/usr/bin/code",
            chooserTitle: "Choose IDE executable",
            comparison: Comparison.Basename
        }),
        Object.freeze({
            key: CONFIG_FIELD_KEY,
            kind: FieldKind.Directory,
            label: "IDE data folder",
            description: "Stores this installation's recent history.",
            placeholder: Constants.DEFAULT_CONFIG_DIRECTORY,
            chooserTitle: "Choose IDE data folder",
            comparison: Comparison.Exact
        }),
        Object.freeze({
            key: SHARED_FIELD_KEY,
            kind: FieldKind.Directory,
            label: "Shared history folder",
            description: "Used by VS Code's shared recent history.",
            placeholder: Constants.DEFAULT_SHARED_STORAGE_DIRECTORY,
            chooserTitle: "Choose shared IDE storage folder",
            comparison: Comparison.Exact
        })
    ]),
    dependents: Object.freeze({
        executable: Object.freeze([CONFIG_FIELD_KEY, SHARED_FIELD_KEY]),
        config: Object.freeze([SHARED_FIELD_KEY])
    })
});

// Return the declaration consumed by the plugin's registry and editor.
function create() {
    return descriptor;
}
