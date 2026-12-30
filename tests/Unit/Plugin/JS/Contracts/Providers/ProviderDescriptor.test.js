// ProviderDescriptor.test.js - Check that a provider's declaration is accepted only when every field the plugin reads is present and well-formed.
// Rules: Runs in plain node; a missing or malformed declaration field must be refused with a providerConfig error.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const errorCodes = source("Contracts/Values/ErrorCode.js");
const installationTypes = source("Contracts/Values/InstallationType.js");
const descriptors = source("Contracts/Providers/ProviderDescriptor.js");
const vsCode = source("Providers/VSCode/JS/VSCodeDescriptor.js").create();
// A provider name that is a number rather than text, which must be refused.
const NUMERIC_NAME = 42;
// A desktop ID that is a number rather than text, which must be refused.
const NUMERIC_DESKTOP_ID = 9;

// The VS Code declaration is accepted as it is.
assert.equal(descriptors.validate(vsCode).typeId, "vscode");

// Each rule the plugin depends on is checked: a bad declaration is refused with a provider-misconfiguration error.
// Asserts that the given broken declaration is refused with a providerConfig error and the standard user message.
const refused = function (broken) {
    assert.throws(
        () => descriptors.validate(broken),
        (error) => error.code === errorCodes.ProviderConfig && error.userMessage === "An IDE provider is misconfigured."
    );
};
// Returns a copy of the VS Code declaration whose first field has the given overrides applied.
const withField = function (overrides) {
    return Object.assign({}, vsCode, { fields: [Object.assign({}, vsCode.fields[0], overrides)] });
};
refused(null);
refused(Object.assign({}, vsCode, { typeId: "" }));
refused(Object.assign({}, vsCode, { name: NUMERIC_NAME }));
refused(Object.assign({}, vsCode, { fields: "not a list" }));
refused(withField({ kind: "file" }));
refused(withField({ comparison: "fuzzy" }));
refused(withField({ label: undefined }));
refused(Object.assign({}, vsCode, { dependents: { executable: "config" } }));
refused(Object.assign({}, vsCode, { dependents: { executable: [1] } }));

// Every declaration says whether the provider can open items; a missing or non-boolean value is refused.
refused(Object.assign({}, vsCode, { launchable: undefined }));
refused(Object.assign({}, vsCode, { launchable: "yes" }));
assert.equal(descriptors.validate(Object.assign({}, vsCode, { launchable: false })).launchable, false);

// Provider-supplied desktop icons are optional and must be strings.
refused(Object.assign({}, vsCode, { iconName: 1 }));
assert.equal(descriptors.validate(Object.assign({}, vsCode, { iconName: "dev.zed.Zed" })).iconName, "dev.zed.Zed");

// Installation declarations must be nonempty, unique, valid, and complete.
refused(Object.assign({}, vsCode, { installations: [] }));
refused(Object.assign({}, vsCode, { installations: [{ type: "unknown", executable: "x" }] }));
refused(
    Object.assign({}, vsCode, {
        installations: [
            { type: installationTypes.Native, executable: "x" },
            { type: installationTypes.Native, executable: "y" }
        ]
    })
);
refused(Object.assign({}, vsCode, { installations: [{ type: installationTypes.Native, executable: "" }] }));
// An empty executable is accepted only when the installation declares that the user supplies it.
assert.equal(
    descriptors.validate(
        Object.assign({}, vsCode, {
            installations: [{ type: installationTypes.Native, executable: "", userExecutable: true }]
        })
    ).installations[0].userExecutable,
    true
);
refused(
    Object.assign({}, vsCode, {
        installations: [{ type: installationTypes.Native, executable: "", userExecutable: "yes" }]
    })
);

// Provider-specific package choices can omit Flatpak, as a Native/Snap-only provider would.
const nativeAndSnap = Object.assign({}, vsCode, {
    installations: [
        { type: installationTypes.Native, executable: "/opt/ide/bin/ide" },
        { type: installationTypes.Snap, executable: "/usr/bin/snap", desktopId: "ide_ide" }
    ]
});
assert.equal(descriptors.validate(nativeAndSnap).installations.length, 2);
refused(
    Object.assign({}, nativeAndSnap, {
        installations: [{ type: installationTypes.Snap, executable: "/usr/bin/snap", desktopId: NUMERIC_DESKTOP_ID }]
    })
);
