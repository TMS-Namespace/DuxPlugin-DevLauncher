// VSCodeDescriptor.test.js - Check that the VS Code declaration carries every label and dependency the editor needs.
// Rules: Test: the VS Code declaration must carry the editor text, field kinds and dependencies of each field. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const comparisons = source("Contracts/Values/Comparison.js");
const fieldKinds = source("Contracts/Values/FieldKind.js");
const descriptor = source("Providers/VSCode/JS/VSCodeDescriptor.js").create();
// Find the declared field with the given key.
const field = (key) => descriptor.fields.find((declared) => declared.key === key);

assert.equal(descriptor.typeId, "vscode");
assert.equal(descriptor.name, "VS Code");
for (const key of ["executable", "config", "shared"]) {
    assert.ok(field(key), key + " must be declared");
    assert.ok(
        field(key).label && field(key).description && field(key).placeholder && field(key).chooserTitle,
        key + " needs its editor text"
    );
}
assert.equal(field("executable").kind, fieldKinds.Executable);
assert.equal(field("config").kind, fieldKinds.Directory);
assert.equal(field("shared").kind, fieldKinds.Directory);
assert.equal(field("executable").comparison, comparisons.Basename);
// The rules that used to be built into the editor are now declared here.
assert.deepEqual(Array.from(descriptor.dependents.executable), ["config", "shared"]);
assert.deepEqual(Array.from(descriptor.dependents.config), ["shared"]);
// The IDE declaration says it can open items.
assert.equal(descriptor.launchable, true);
