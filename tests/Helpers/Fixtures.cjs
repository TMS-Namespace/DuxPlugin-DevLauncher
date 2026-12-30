// Fixtures.cjs - Load the stand-in commands, data files, and sample documents that the tests write or read.
// Rules: Test helper: files live beside this module, are read as text or copied unchanged, and nothing here runs a process.
const fs = require("node:fs");
const path = require("node:path");

// The folder that holds every fixture file.
const fixtureRoot = path.join(__dirname, "Fixtures");

// Read one fixture as text, so a test can embed the exact sample document.
function readFixture(name) {
    return fs.readFileSync(path.join(fixtureRoot, name), "utf8");
}

// Copy a stand-in command into a test folder and make it executable.
function copyScript(name, destination) {
    fs.copyFileSync(path.join(fixtureRoot, name), destination);
    fs.chmodSync(destination, 0o755);
}

module.exports = { fixtureRoot, readFixture, copyScript };
