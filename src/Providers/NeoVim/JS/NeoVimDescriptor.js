// NeoVimDescriptor.js - Declare NeoVim's installation types and the terminal command field the settings page shows.
// Rules: Plain declaration data only: no logic beyond returning the frozen descriptor; no QML types or logging.
.pragma library
.import "./NeoVimConstants.js" as Constants
.import "../../../Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
.import "../../../Plugin/JS/Contracts/Values/FieldKind.js" as FieldKind
.import "../../../Plugin/JS/Contracts/Values/Comparison.js" as Comparison

// The desktop entry identifier of the Flatpak NeoVim.

var FLATPAK_DESKTOP_ID = "io.neovim.nvim";
// The state folder of the Flatpak NeoVim, which the configuration field points at.
var FLATPAK_STATE_DIRECTORY = "~/.var/app/io.neovim.nvim/.local/state/nvim";
// The desktop entry identifier of the Snap NeoVim.
var SNAP_DESKTOP_ID = "nvim_nvim";

// The field key of the terminal command.
var EXECUTABLE_FIELD_KEY = "executable";

// NeoVim's declaration. The executable is the terminal command, which the user supplies for every installation type, so each
// installation declares userExecutable: the empty default is filled in by the user. The installation type decides the program
// started inside that terminal: native NeoVim, or the Flatpak and Snap launchers.
var descriptor = Object.freeze({
    typeId: Constants.PROVIDER_TYPE,
    installations: Object.freeze([
        {
            type: InstallationType.Native,
            desktopId: "nvim",
            executable: "",
            userExecutable: true,
            config: Constants.DEFAULT_STATE_DIRECTORY
        },
        {
            type: InstallationType.Flatpak,
            desktopId: FLATPAK_DESKTOP_ID,
            executable: "",
            userExecutable: true,
            config: FLATPAK_STATE_DIRECTORY
        },
        {
            type: InstallationType.Snap,
            desktopId: SNAP_DESKTOP_ID,
            executable: "",
            userExecutable: true,
            config: Constants.DEFAULT_STATE_DIRECTORY
        }
    ]),
    defaultEnabled: false,
    name: Constants.DEFAULT_NAME,
    // NeoVim opens items in a terminal, so it offers launching and a terminal command.
    launchable: true,
    // NeoVim reads its own history; it does not scan folders.
    scansFolders: false,
    fields: Object.freeze([
        Object.freeze({
            key: EXECUTABLE_FIELD_KEY,
            kind: FieldKind.Executable,
            label: "Terminal command",
            description:
                "The full command that opens a terminal window and runs a program in it, including the terminal's switch. NeoVim is started after it, for example: ghostty -e",
            placeholder: Constants.TERMINAL_PLACEHOLDER,
            chooserTitle: "Choose the terminal emulator",
            comparison: Comparison.Exact
        }),
        Object.freeze({
            key: "config",
            kind: FieldKind.Directory,
            label: "NeoVim state folder",
            description: "Holds NeoVim's history file, normally ~/.local/state/nvim.",
            placeholder: Constants.DEFAULT_STATE_DIRECTORY,
            chooserTitle: "Choose NeoVim state folder",
            comparison: Comparison.Exact
        })
    ]),
    dependents: Object.freeze({})
});

// Return the declaration consumed by the plugin's registry and editor.
function create() {
    return descriptor;
}
