// RiderConstants.js - Rider installation defaults and bounded history limits.
// Rules: Constants only: no logic, no QML types, no logging.
.pragma library

// The Rider program name: the provider type, the default launcher and the Snap package all carry it.

var RIDER_NAME = "rider";
var PROVIDER_TYPE = RIDER_NAME;
var DEFAULT_NAME = "Rider";
var DEFAULT_PROVIDER_ID = "3966a8ed-d323-4e6c-8863-8b9522673f59";
var DEFAULT_EXECUTABLE = RIDER_NAME;
var DEFAULT_CONFIG_DIRECTORY = "~/.config/JetBrains";
var SNAP_EXECUTABLE = "/usr/bin/snap";
var SNAP_NAME = RIDER_NAME;
var MAX_HISTORY_BYTES = 8388608;
var READ_TIMEOUT = "5s";
var READ_WATCHDOG_MILLISECONDS = 7000;
