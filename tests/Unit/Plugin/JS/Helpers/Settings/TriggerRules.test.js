// TriggerRules.test.js - Check launcher trigger limits and conflicts.
// Rules: Test: a trigger must be short, without digits or spaces, and unused by other launchers. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const triggers = source("Helpers/Settings/TriggerRules.js");
// The longest trigger that the plugin accepts, which is the limit the error message names.
const MAXIMUM_TRIGGER_LENGTH = 5;
assert.equal(triggers.refusalReason("ab", "devLauncher", {}, {}), "");
assert.equal(triggers.refusalReason("`", "devLauncher", { "`": "devLauncher" }, {}), "");
assert.match(triggers.refusalReason("abcdeF", "devLauncher", {}, {}), new RegExp(`1 to ${MAXIMUM_TRIGGER_LENGTH}`));
assert.match(triggers.refusalReason("ab2", "devLauncher", {}, {}), /no numbers/);
assert.match(triggers.refusalReason("a b", "devLauncher", {}, {}), /no numbers or spaces/);
assert.match(triggers.refusalReason("²", "devLauncher", {}, {}), /no numbers/);
assert.match(triggers.refusalReason("!", "devLauncher", { "!": "anotherPlugin" }, {}), /another launcher plugin/);
assert.match(triggers.refusalReason("?", "devLauncher", {}, { "?": "calculator" }), /built-in launcher plugin/);
