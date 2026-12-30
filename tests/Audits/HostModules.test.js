// HostModules.test.js - Check that each Dux test stand-in declares the members of the installed Dux shell.
// Rules: Runs against the installed shell when one is found (DMS_SOURCE_ROOT, else the running shell's source folder, else the packaged folder); it only reads files and never runs a process. Members a stand-in adds only for tests are listed with their reason.

"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { contractErrors } = require("./CheckHostContracts.js");

const harness = path.resolve(__dirname, "../Helpers/Harness");
// The running shell keeps its source in a folder named by a hash, under the user's runtime directory.
const runtimeShellRoot = path.join("/run/user", String(os.userInfo().uid), "dms-shell");
// The packaged location of the shell source, used when no shell is running.
const packagedShellRoot = "/usr/share/quickshell/dms";
// Stand-ins whose host file only wraps another component: the wrapped file holds the members to compare.
const wrappedHostFiles = { "Modals/FileBrowser/FileBrowserModal.qml": "DCommon/FileBrowser/FileBrowserModal.qml" };
// Members that a stand-in declares only for the checks. The keys are stand-in paths; each name is a test hook or test data.
const testOnlyMembers = {
    // A write to this key throws, so the checks can simulate a failed save; the write count shows when a save happened.
    "Common/SettingsData.qml": ["failingKey", "pluginSettingWrites"],
    // The trigger table that the stand-in returns to the launcher under test.
    "Services/AppSearchService.qml": ["builtInTriggers"],
    // The trigger table that the stand-in returns for plugins under test.
    "Services/PluginService.qml": ["pluginTriggersById"],
    // The record of shown toasts, which the checks read back.
    "Services/ToastService.qml": ["messages"]
};

// Return the newest running shell source folder, or the packaged folder, or null when no shell is installed.
function installedHostRoot() {
    if (process.env.DMS_SOURCE_ROOT) return process.env.DMS_SOURCE_ROOT;
    if (fs.existsSync(runtimeShellRoot)) {
        const running = fs
            .readdirSync(runtimeShellRoot)
            .map((name) => path.join(runtimeShellRoot, name))
            .filter((folder) => fs.existsSync(path.join(folder, "shell.qml")))
            .sort((first, second) => fs.statSync(second).mtimeMs - fs.statSync(first).mtimeMs);
        if (running.length) return running[0];
    }
    return fs.existsSync(packagedShellRoot) ? packagedShellRoot : null;
}

// Map each QML file name in a folder tree to the paths that carry it, so a base type can be found by name.
function indexFiles(directory, index = new Map()) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const location = path.join(directory, entry.name);
        if (entry.isDirectory()) indexFiles(location, index);
        else if (entry.name.endsWith(".qml")) index.set(entry.name, [...(index.get(entry.name) || []), location]);
    }
    return index;
}

// List every stand-in QML file below the harness, in a stable order.
function standInFiles(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const location = path.join(directory, entry.name);
        if (entry.isDirectory()) return standInFiles(location);
        return entry.name.endsWith(".qml") ? [location] : [];
    });
}

const host = installedHostRoot();
if (host === null) {
    console.log("Host module checks skipped: no installed Dux shell was found.");
} else {
    const index = indexFiles(host);
    // A base type is found only when exactly one host file carries its name; a dotted or ambiguous name is left unresolved.
    const resolveBase = (name) => {
        if (name.includes(".")) return null;
        const found = index.get(name + ".qml") || [];
        return found.length === 1 ? fs.readFileSync(found[0], "utf8") : null;
    };
    const problems = [];
    for (const standIn of standInFiles(harness)) {
        const relative = path.relative(harness, standIn).split(path.sep).join("/");
        // The harness entry points sit at the root and mirror no installed component.
        if (!relative.includes("/")) continue;
        const hostRelative = wrappedHostFiles[relative] || relative;
        const hostFile = path.join(host, hostRelative);
        assert.ok(fs.existsSync(hostFile), relative + " does not exist in the installed Dux module");
        for (const error of contractErrors(fs.readFileSync(hostFile, "utf8"), fs.readFileSync(standIn, "utf8"), {
            resolveBase,
            testOnly: testOnlyMembers[relative] || []
        }))
            problems.push(relative + ": " + error);
    }
    assert.deepEqual(problems, [], "stand-ins differ from the installed Dux module at " + host);
    console.log("Host module checks passed against " + host);
}
