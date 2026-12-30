// NeoVimConstants.js - NeoVim provider defaults, the ShaDa file layout, the program each installation starts, and read limits.
// Rules: Constants only: no logic, no QML types, no logging.
.pragma library

var PROVIDER_TYPE = "neovim";
// The NeoVim program name: the native install runs it, and the Snap package is named after it.
var NVIM_NAME = "nvim";
var DEFAULT_NAME = "NeoVim";
var DEFAULT_PROVIDER_ID = "2ec31f6d-69ef-426e-b640-44cef0b5a640";
var DEFAULT_STATE_DIRECTORY = "~/.local/state/nvim";
// The terminal command has no default: the user enters the terminal they want, with the switch that runs a command in it.
var TERMINAL_PLACEHOLDER = "ghostty -e";
// Byte values of the MessagePack data that ShaDa files hold.
// Number of distinct values one byte can hold; a negative fixed integer is the marker minus this range.
var BYTE_RANGE = 256;
// ShaDa timestamps are whole seconds since the Unix epoch; the plugin works in milliseconds.
var MILLISECONDS_PER_SECOND = 1000;
// ShaDa item types 7 (global file mark) and 10 (local file mark). NeoVim builds v:oldfiles from these entries.
var FILE_MARK_TYPES = Object.freeze([7, 10]);
// Largest ShaDa file read in one pass; a larger file is refused rather than read whole.
var MAX_SHADA_BYTES = 4 * 1024 * 1024;
var MAX_PER_LIST = 500;
var READ_TIMEOUT = "4s";
// The reader abandons a read whose process never answers, so one stuck process cannot block later reads.
var READ_WATCHDOG_MILLISECONDS = 10000;
var MAX_DIAGNOSTIC_CHARACTERS = 256;
// The program started inside the terminal for each installation type: native NeoVim, or the Flatpak and Snap launchers.
var NATIVE_PROGRAM = NVIM_NAME;
var FLATPAK_PROGRAM = "flatpak";
var FLATPAK_ID = "io.neovim.nvim";
var SNAP_PROGRAM = "snap";
var SNAP_NAME = NVIM_NAME;
