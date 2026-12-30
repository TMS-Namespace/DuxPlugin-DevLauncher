// VSCodeConstants.js - VS Code program names, default folders, and the history limit.
// Rules: Constants only: no logic, no QML types, no logging.
.pragma library

// The program names: the VS Code provider type and shared storage name, and the code launcher that runs it.

var VSCODE_NAME = "vscode";
var CODE_NAME = "code";
var PROVIDER_TYPE = VSCODE_NAME;
var MAX_PER_LIST = 500;
// Largest JSON history file read in one pass; a larger file is refused rather than read whole.
var MAX_HISTORY_BYTES = 8 * 1024 * 1024;
// The reader abandons a read whose process never answers, so one stuck process cannot block later reads.
var READ_WATCHDOG_MILLISECONDS = 10000;
var MAX_DIAGNOSTIC_CHARACTERS = 256;
var DEFAULT_NAME = "VS Code";
var DEFAULT_PROVIDER_ID = "6a54e4b5-6173-46bf-8bd1-8f3960905460";
var DEFAULT_CONFIG_DIRECTORY = "~/.config/Code";
var DEFAULT_SHARED_STORAGE_DIRECTORY = "~/.vscode-shared";
var DEFAULT_EXECUTABLE = CODE_NAME;
var FLATPAK_ID = "com.visualstudio.code";
var FLATPAK_SHARED_DIRECTORY = "~/.var/app/com.visualstudio.code/.vscode-shared";
var SNAP_NAME = CODE_NAME;
var SNAP_EXECUTABLE = "/usr/bin/snap";
