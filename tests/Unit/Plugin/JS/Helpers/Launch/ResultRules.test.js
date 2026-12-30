// ResultRules.test.js - Check the result-count choices.
// Rules: Test: only the listed result counts are valid, and a missing value uses the default. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const resultRules = source("Helpers/Launch/ResultRules.js");
// The result count that the launcher uses when no count is given, which is the default.
const DEFAULT_RESULT_LIMIT = 100;
// A listed result count that the launcher accepts as a choice.
const CHOSEN_RESULT_LIMIT = 25;
assert.equal(resultRules.limit(undefined), DEFAULT_RESULT_LIMIT);
assert.equal(resultRules.limit("25"), CHOSEN_RESULT_LIMIT);
assert.equal(resultRules.valid("150"), true);
assert.equal(resultRules.valid("30"), false);
assert.equal(resultRules.valid("501"), false);
assert.equal(resultRules.valid("3.5"), false);
