// ScanPlaceholderRules.test.js - Check when the first-scan placeholder shows and that its row cannot act on a path.
// Rules: Test: the placeholder shows only for a flag set to true, and its row has no path or action. Each call must return a new row.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const rules = source("Helpers/Launch/ScanPlaceholderRules.js");

// The placeholder shows for a scan that started with no cached list; only a flag set to true shows it.
assert.equal(rules.shows(true), true);
assert.equal(rules.shows(false), false);
assert.equal(rules.shows(undefined), false);
assert.equal(rules.shows("true"), false);

// The row has a name and a static material icon, and no path, so the launcher's path checks and action rules ignore it.
const row = rules.item();
assert.equal(typeof row.name, "string");
assert.ok(row.name.length > 0);
assert.equal(row.icon, "material:progress_activity");
assert.equal(row.iconType, "material");
assert.equal(row.path, undefined);
assert.equal(row.action, "");

// Each call builds a new row, so a caller that changes one row cannot change the next.
assert.notEqual(rules.item(), rules.item());
