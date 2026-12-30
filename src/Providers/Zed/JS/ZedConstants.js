// ZedConstants.js - Zed provider defaults and program names.
// Rules: Constants only: no logic, no QML types, no logging.
.pragma library

// The Zed program name: the provider type, the native launcher and the Snap package all carry it.

var ZED_NAME = "zed";

var PROVIDER_TYPE = ZED_NAME;
var DEFAULT_NAME = "Zed";
var DEFAULT_PROVIDER_ID = "48ff4331-c992-41fd-b8bd-d9121cb9fa01";
var DEFAULT_EXECUTABLE = "/usr/bin/flatpak";
var DEFAULT_DATA_DIRECTORY = "~/.var/app/dev.zed.Zed/data/zed";
var FLATPAK_ID = "dev.zed.Zed";
var SNAP_NAME = ZED_NAME;
var SNAP_EXECUTABLE = "/usr/bin/snap";
