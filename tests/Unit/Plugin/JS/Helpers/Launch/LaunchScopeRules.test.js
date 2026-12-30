// LaunchScopeRules.test.js - Check the systemd scope that each IDE launch is placed in.
// Rules: Test: launches are wrapped in a systemd scope only under systemd with a session, and the IDE's arguments stay unchanged. No process is started.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const scopeRules = source("Helpers/Launch/LaunchScopeRules.js");
const config = source("Helpers/Constants.js");

// The fixed time, in milliseconds, that the launch fixtures are built at.
const FIXTURE_MILLISECONDS = 1700000000000;
// The radix that unit name suffixes are written in, which is base 36.
const SUFFIX_RADIX = 36;
// A random value halfway through its range, which the launch fixtures use.
const FIXED_RANDOM_VALUE = 0.5;
// A random value just below one, which gives the largest suffix.
const LARGEST_RANDOM_VALUE = 0.9999999;
// A random value that gives one suffix for the fixture time.
const FIRST_RANDOM_VALUE = 0.1;
// A different random value that gives another suffix for the same fixture time.
const SECOND_RANDOM_VALUE = 0.2;
// The number of leading arguments that systemd-run takes before the IDE's own arguments.
const SYSTEMD_PREFIX_LENGTH = 6;

const launchArguments = ["/usr/bin/code", "--reuse-window", "--profile", "Work", "/home/dev/a b/$HOME"];
const invocationId = "ed6bd47fae864ec7be8074e6abfdc79d";
const runtimeDirectory = "/run/user/1000";

// A scope needs both the systemd marker and a session runtime directory, which holds the user bus that systemd-run --user connects to.
assert.equal(scopeRules.underSystemd(invocationId, runtimeDirectory), true);
assert.equal(scopeRules.underSystemd("", runtimeDirectory), false);
assert.equal(scopeRules.underSystemd(undefined, runtimeDirectory), false);
// A system unit without a session has no runtime directory, so its launches must stay unwrapped.
assert.equal(scopeRules.underSystemd(invocationId, ""), false);
assert.equal(scopeRules.underSystemd(invocationId, undefined), false);

// Without a scope the launch is unchanged, so the shell keeps launching IDEs as before.
const launchOptions = {
    argumentsList: launchArguments,
    providerType: "vscode",
    milliseconds: FIXTURE_MILLISECONDS,
    randomValue: FIXED_RANDOM_VALUE
};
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
assert.equal(scopeRules.uniqueSuffix(FIXTURE_MILLISECONDS, 0), FIXTURE_MILLISECONDS.toString(SUFFIX_RADIX) + "-0");
const largestSuffix = scopeRules.uniqueSuffix(FIXTURE_MILLISECONDS, LARGEST_RANDOM_VALUE);
assert.match(largestSuffix, /^[\da-z]+-[\da-z]+$/);
assert.notEqual(
    scopeRules.uniqueSuffix(FIXTURE_MILLISECONDS, FIRST_RANDOM_VALUE),
    scopeRules.uniqueSuffix(FIXTURE_MILLISECONDS, SECOND_RANDOM_VALUE)
);

// Under systemd the command is run by systemd-run, which creates the scope and then runs the IDE inside it.
const scoped = Array.from(scopeRules.launchCommand({ ...launchOptions, invocationId, runtimeDirectory }));
assert.deepEqual(scoped.slice(0, SYSTEMD_PREFIX_LENGTH), [
    "systemd-run",
    "--user",
    "--scope",
    "--collect",
    "--quiet",
    "--unit=app-dev-launcher-vscode-" +
        FIXTURE_MILLISECONDS.toString(SUFFIX_RADIX) +
        "-" +
        Math.floor(FIXED_RANDOM_VALUE * config.launchUnitRandomRange).toString(SUFFIX_RADIX) +
        ".scope"
]);
// The IDE's own arguments follow unchanged, so a path with spaces or a dollar sign stays one argument.
assert.deepEqual(scoped.slice(SYSTEMD_PREFIX_LENGTH), launchArguments);
