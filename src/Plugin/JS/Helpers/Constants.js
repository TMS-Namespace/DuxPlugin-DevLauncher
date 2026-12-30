// Constants.js - Fixed plugin values: defaults that settings start from, resource limits, timeouts, and sizes.
// Rules: Constants only: no logic, no QML types, no logging; defaults and limits are declared here, grouped under their section heading.
.pragma library

// Plugin identity and the defaults that saved settings start from.

var pluginId = "devLauncher";
var trigger = "`";
var folders = [];
var searchPaths = false;
var showBadges = true;
var defaultAgeFilter = Object.freeze({ value: 3, unit: "months" });
var defaultRepositoryDepth = 3;
var defaultResultsLimit = 100;
var isDevMode = true;

// Time units: the conversions that stored and logged times use.
var millisecondsPerSecond = 1000;

// Result, cache and usage limits.
var resultLimitOptions = [25, 50, 100, 150, 200];
var maxUsageEntries = 2000;
var maxIconEntries = 500;
var maxIconLookups = 4;

// Folder, provider and repository limits.
var maxScanFolders = 20;
var maxProviders = 12;
var maxRepositories = 500;
var minRepositoryDepth = 1;
var maxRepositoryDepth = 20;
var minAgeFilterValue = 1;
var maxAgeFilterValue = 9999;
var maxAdditionalArguments = 32;
var maxAdditionalArgumentLength = 256;
// A launch unit name must stay below systemd's limit of 255 characters, so the length is checked before the unit is requested.
var maxUnitNameLength = 200;
// The random part of a launch unit name is a number below this range, written in base 36.
var launchUnitRandomRange = 1679616;

// Scan, process and stat timeouts.
var repositoryScanTimeout = "15s";
var statBatchTimeout = "10s";
// Modification times are read in batches of this many paths, each batch with its own timeout.
var statBatchSize = 200;
// The environment of the scan and stat processes: LC_ALL=C keeps their diagnostics in English, so missing paths can be recognised.
var commandEnvironment = { LC_ALL: "C" };
// The exit codes of a process that was stopped by its timeout: 124 from the timeout command, and 137 when the process was killed.
var timeoutExitCode = 124;
var killedExitCode = 137;
var iconRefreshDebounceMilliseconds = 50;

// Date refresh, retry and refresh schedule.
// An item's approximate date is recomputed after this much time, so a scan does not repeat the date work for every item.
var redateMilliseconds = 60000;
var refreshMilliseconds = 10000;

// Settings layout.
var settingsControlWidthFraction = 0.55;

// Badge sizes in pixels. A badge is bounded by the file and folder icon sizes that Dux provides and by what the launcher
// displays. The sizes are fixed so that up to four badges fit a 2x2 grid in the corners of the icon, with space left
// within the base icon so it stays visible. Every badge is pre-rendered and cached, so a size that changed per result
// would slow drawing and would need every cached badge to be rebuilt.
// Maximum number of IDE sources shown over one result icon.
var maxSourceBadges = 4;
var sourceBadgeSize = 28;
