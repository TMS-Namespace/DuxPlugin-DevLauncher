// LaunchScopeRules.test.js - Check the systemd scope that each IDE launch is placed in.
const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const scopeRules = source("Helpers/LaunchScopeRules.js");
const config = source("Helpers/Constants.js");

const launchArguments = ["/usr/bin/code", "--reuse-window", "--profile", "Work", "/home/dev/a b/$HOME"];
const invocationId = "ed6bd47fae864ec7be8074e6abfdc79d";
const runtimeDirectory = "/run/user/1000";
const milliseconds = 1700000000000;

// A scope needs both the systemd marker and a session runtime directory, which holds the user bus that systemd-run --user connects to.
assert.equal(scopeRules.underSystemd(invocationId, runtimeDirectory), true);
assert.equal(scopeRules.underSystemd("", runtimeDirectory), false);
assert.equal(scopeRules.underSystemd(undefined, runtimeDirectory), false);
// A system unit without a session has no runtime directory, so its launches must stay unwrapped.
assert.equal(scopeRules.underSystemd(invocationId, ""), false);
assert.equal(scopeRules.underSystemd(invocationId, undefined), false);

// Without a scope the launch is unchanged, so the shell keeps launching IDEs as before.
const launchOptions = { argumentsList: launchArguments, providerType: "vscode", milliseconds, randomValue: 0.5 };
assert.deepEqual(
    Array.from(scopeRules.launchCommand({ ...launchOptions, invocationId: "", runtimeDirectory })),
    launchArguments
);
assert.deepEqual(
    Array.from(scopeRules.launchCommand({ ...launchOptions, invocationId, runtimeDirectory: "" })),
    launchArguments
);

// The unit name carries the provider type and a suffix, and it is a transient scope.
assert.equal(scopeRules.unitName("vscode", "k2x-1a"), "app-dev-launcher-vscode-k2x-1a.scope");
assert.equal(scopeRules.unitName("localgit", "0-0"), "app-dev-launcher-localgit-0-0.scope");
for (const providerType of ["VSCode", "", "../vscode", "vs code", "vscode;rm", "9vscode"])
    assert.throws(() => scopeRules.unitName(providerType, "k2x-1a"), undefined, providerType);
assert.throws(() => scopeRules.unitName("vscode", ""));
assert.throws(() => scopeRules.unitName("a".repeat(config.maxUnitNameLength), "k2x-1a"));

// The error shown to the user names the configuration, and the cause stays in the details.
try {
    scopeRules.unitName("VSCode", "k2x-1a");
    assert.fail("an invalid provider type must be refused");
} catch (caughtError) {
    assert.match(caughtError.userMessage, /Check the IDE's configuration/);
    assert.doesNotMatch(caughtError.userMessage, /Try again/);
    assert.match(caughtError.details, /VSCode/);
}

// Each launch gets its own suffix from the time and a random value, in base 36 and always lowercase.
assert.equal(scopeRules.uniqueSuffix(milliseconds, 0), milliseconds.toString(36) + "-0");
const largestSuffix = scopeRules.uniqueSuffix(milliseconds, 0.9999999);
assert.match(largestSuffix, /^[0-9a-z]+-[0-9a-z]+$/);
assert.notEqual(scopeRules.uniqueSuffix(milliseconds, 0.1), scopeRules.uniqueSuffix(milliseconds, 0.2));

// Under systemd the command is run by systemd-run, which creates the scope and then runs the IDE inside it.
const scoped = Array.from(scopeRules.launchCommand({ ...launchOptions, invocationId, runtimeDirectory }));
assert.deepEqual(scoped.slice(0, 6), [
    "systemd-run",
    "--user",
    "--scope",
    "--collect",
    "--quiet",
    "--unit=app-dev-launcher-vscode-" +
        milliseconds.toString(36) +
        "-" +
        Math.floor(0.5 * config.launchUnitRandomRange).toString(36) +
        ".scope"
]);
// The IDE's own arguments follow unchanged, so a path with spaces or a dollar sign stays one argument.
assert.deepEqual(scoped.slice(6), launchArguments);
