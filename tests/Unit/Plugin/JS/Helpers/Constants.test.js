// Constants.test.js - Check defaults shared by settings and manifest.
// Rules: Test: the shared defaults must keep their values and the manifest trigger must equal the default trigger. It only reads plugin.json.

const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const fs = require("node:fs");
const path = require("node:path");
// The default age filter value, in months, that the settings defaults and the manifest share.
const DEFAULT_AGE_FILTER_VALUE = 3;
// The default refresh interval, in milliseconds, that the settings defaults keep.
const DEFAULT_REFRESH_MILLISECONDS = 10000;
const defaults = source("Helpers/Constants.js");
assert.equal(defaults.trigger, "`");
const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../../../plugin.json"), "utf8"));
assert.equal(manifest.trigger, defaults.trigger);
assert.equal(manifest.icon, "account_tree");
assert.equal(defaults.searchPaths, false);
assert.deepEqual({ ...defaults.defaultAgeFilter }, { value: DEFAULT_AGE_FILTER_VALUE, unit: "months" });
assert.equal(defaults.refreshMilliseconds, DEFAULT_REFRESH_MILLISECONDS);
