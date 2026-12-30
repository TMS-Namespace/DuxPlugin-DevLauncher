// CheckHostContracts.test.js - verifies that host-contract audits catch overly permissive doubles.
// Rules: Pure text checks on planted declarations: the audit is given strings, so no host file or process is needed for these cases.

"use strict";
const assert = require("node:assert/strict");
const { contractErrors } = require("./CheckHostContracts");
assert.deepEqual(contractErrors("required property string settingKey", "required property string settingKey"), []);
assert.equal(contractErrors("required property string settingKey", "property string settingKey").length, 1);
assert.equal(contractErrors("property string value", "property bool value").length, 1);
assert.equal(contractErrors("property string value", "property int madeUpProperty").length, 1);
assert.deepEqual(contractErrors("property alias text: input.text", "property string text"), []);
console.log("Host contract audits passed");
assert.equal(contractErrors("Item {function saveValue(key, value) {}}", "Item {function saveValue(key) {}}").length, 1);
assert.deepEqual(
    contractErrors(
        "Item {property string value; Item {required property var modelData}}",
        "Item {property string value}"
    ),
    []
);
// A host file whose strings and regular expressions hold braces must still expose the functions after them.
const bracedHost = [
    "Singleton {",
    '    readonly property string opening: "{"',
    "    readonly property var pattern: /[{}]/g",
    '    function first(value) { return "}" + value; }',
    "    function second(value, other) { return value; }",
    "}"
].join("\n");
assert.deepEqual(contractErrors(bracedHost, "Singleton {function second(value, other) {}}"), []);
assert.equal(contractErrors(bracedHost, "Singleton {function second(value) {}}").length, 1);
assert.equal(contractErrors(bracedHost, "Singleton {function missing() {}}").length, 1);

// Members that a base type declares are found through its file, so an inherited property is not reported as missing.
const bases = new Map([["StyledButton", 'Item {\n    property string text: ""\n}']]);
const resolveBase = (name) => (bases.has(name) ? bases.get(name) : null);
assert.deepEqual(contractErrors("StyledButton {}", 'Item {property string text: ""}', { resolveBase }), []);
assert.equal(contractErrors("StyledButton {}", "Item {property int text: 0}", { resolveBase }).length, 1);

// A base that cannot be found leaves missing names unverified, so the audit does not report them as absent.
assert.deepEqual(contractErrors("Controls.Slider {}", "Item {property bool wheelEnabled: true}"), []);

// Members the stand-in adds for tests are accepted only when they are listed as test-only.
assert.deepEqual(contractErrors("Item {}", 'Item {property string failingKey: ""}', { testOnly: ["failingKey"] }), []);
assert.equal(contractErrors("Item {}", 'Item {property string failingKey: ""}').length, 1);
console.log("Host contract structure tests passed");
