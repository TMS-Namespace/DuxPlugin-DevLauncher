// TestStructure.test.js - Keep pure and QML checks beside their source responsibilities.
// Rules: Test: test files must follow the naming and placement rules, QML checks must be run by a harness, and the harness entry points must stay under their line limits. It only reads files.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const unitRoot = path.join(root, "tests/Unit/Plugin/JS");
// The most lines the shell harness entry point may hold before it counts as a monolithic test.
const SHELL_HARNESS_LINE_CEILING = 200;
// The most lines the regression harness entry point may hold before it counts as a monolithic test.
const REGRESSION_HARNESS_LINE_CEILING = 150;

// Every pure-rule test names the production module whose behavior it checks.
function checkUnitDirectory(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const location = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            checkUnitDirectory(location);
            continue;
        }
        assert.ok(entry.name.endsWith(".test.js"), location + " must use the .test.js suffix");
        const relative = path.relative(unitRoot, location).replace(/\.test\.js$/, ".js");
        assert.ok(
            fs.existsSync(path.join(root, "src/Plugin/JS", relative)),
            relative + " has no matching source module"
        );
    }
}
checkUnitDirectory(unitRoot);
// Provider JavaScript tests mirror their provider's JS folder.
for (const provider of fs.readdirSync(path.join(root, "tests/Unit/Providers"))) {
    const directory = path.join(root, "tests/Unit/Providers", provider, "JS");
    for (const file of fs.readdirSync(directory)) {
        assert.ok(file.endsWith(".test.js"));
        assert.ok(fs.existsSync(path.join(root, "src/Providers", provider, "JS", file.replace(/\.test\.js$/, ".js"))));
    }
}

// Integration checks keep the settings, launcher, provider, and worker flows in separate files.
const qmlPairs = [
    ["Settings.test.qml", "Settings.qml"],
    ["Launcher.test.qml", "Launcher.qml"],
    ["LauncherLaunch.test.qml", "Launcher.qml"],
    ["Views/IdeSettings.test.qml", "Views/IdeSettings.qml"],
    ["Helpers/SettingsController.test.qml", "Helpers/SettingsController.qml"],
    ["Services/ScanServices/ScanOrchestrator.test.qml", "Services/ScanServices/ScanOrchestrator.qml"],
    ["Services/IconServices/ResultItemIcon.test.qml", "Services/IconServices/ResultItemIcon.qml"]
];
for (const [testPath, sourcePath] of qmlPairs) {
    assert.ok(fs.existsSync(path.join(root, "tests/Integration/Plugin/QML", testPath)), testPath + " is missing");
    assert.ok(fs.existsSync(path.join(root, "src/Plugin/QML", sourcePath)), sourcePath + " is missing");
}
// Require each QML suite in this directory to be registered by one of the harnesses.
function checkIntegrationDirectory(directory) {
    const harnesses = ["shell.qml", "regression.qml", "CheckLoader.qml"].map((name) =>
        fs.readFileSync(path.join(root, "tests/Helpers/Harness", name), "utf8")
    );
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const location = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            checkIntegrationDirectory(location);
            continue;
        }
        assert.ok(entry.name.endsWith(".test.qml"), location + " must use the .test.qml suffix");
        const relative = path
            .relative(path.join(root, "tests/Integration/Plugin/QML"), location)
            .split(path.sep)
            .join("/");
        assert.ok(
            harnesses.some((harness) => harness.includes('"' + relative + '"')),
            relative + " is not run by a harness"
        );
    }
}
checkIntegrationDirectory(path.join(root, "tests/Integration/Plugin/QML"));
for (const provider of fs.readdirSync(path.join(root, "tests/Integration/Providers"))) {
    const directory = path.join(root, "tests/Integration/Providers", provider, "QML");
    for (const file of fs.readdirSync(directory)) {
        assert.ok(file.endsWith(".test.qml"));
        assert.ok(
            fs.existsSync(path.join(root, "src/Providers", provider, "QML", file.replace(/\.test\.qml$/, ".qml")))
        );
        assert.ok(
            fs
                .readFileSync(path.join(root, "tests/Helpers/Harness/CheckLoader.qml"), "utf8")
                .includes("../../Providers/" + provider + "/QML/" + file)
        );
    }
}
assert.ok(fs.existsSync(path.join(root, "tests/Integration/Live/Providers/VSCode/QML/HistoryDatabase.test.qml")));

// The two harness entry points provide fixtures and sequencing, not the bulk of assertions.
for (const [name, ceiling] of [
    ["shell.qml", SHELL_HARNESS_LINE_CEILING],
    ["regression.qml", REGRESSION_HARNESS_LINE_CEILING]
]) {
    const count = fs.readFileSync(path.join(root, "tests/Helpers/Harness", name), "utf8").split("\n").length;
    assert.ok(count <= ceiling, name + " has grown into a monolithic test again");
}

// Return every file under a folder, as repository-relative paths in a stable order.
function listFiles(folder) {
    const found = [];
    for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
        const relative = path.posix.join(folder, entry.name);
        if (entry.isDirectory()) found.push(...listFiles(relative));
        else found.push(relative);
    }
    return found.sort();
}

// Return the tested name of a test file: its base name without the .test.js or .test.qml suffix.
function testedName(testFile) {
    return path.posix.basename(testFile).replace(/\.test\.(js|qml)$/, "");
}

// A source file matches when its base name, before the first dot, is the tested name; a folder matches by its name.
function hasSourceNamed(folder, name, recursive) {
    const absolute = path.join(root, folder);
    if (!fs.existsSync(absolute)) return false;
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
        if (/\.test\./.test(entry.name)) continue;
        if (entry.name.split(".")[0] === name) return true;
        if (recursive && entry.isDirectory() && hasSourceNamed(path.posix.join(folder, entry.name), name, true))
            return true;
    }
    return false;
}

// Each test folder mirrors one source folder. Live provider tests are matched anywhere under their provider.
function sourceFolderFor(testFile) {
    const mappings = [
        ["tests/Audits/", "tests/Audits/", false],
        ["tests/Unit/Plugin/JS/", "src/Plugin/JS/", false],
        ["tests/Unit/Providers/", "src/Providers/", false],
        ["tests/Integration/Plugin/QML/", "src/Plugin/QML/", false],
        ["tests/Integration/Providers/", "src/Providers/", false],
        ["tests/Integration/Live/Providers/", "src/Providers/", true]
    ];
    for (const [testFolder, sourceFolder, recursive] of mappings)
        if (testFile.startsWith(testFolder)) {
            const relativeFolder = path.posix.dirname(testFile).slice(testFolder.length);
            return { folder: path.posix.join(sourceFolder, relativeFolder), recursive };
        }
    return null;
}

// Every test file under the tests folder is a .test.js or .test.qml file, and no older tst_ names remain.
function checkTestNames() {
    for (const file of listFiles("tests")) {
        const base = path.posix.basename(file);
        assert.ok(!base.startsWith("tst_"), file + " still uses the older tst_ prefix");
        if (file.startsWith("tests/Unit/") || file.startsWith("tests/Integration/")) {
            if (/\.(js|qml)$/.test(base))
                assert.ok(/\.test\.(js|qml)$/.test(base), file + " must use the .test.js or .test.qml suffix");
        }
    }
}

// Feature flows and stand-in checks: tests whose names describe a flow across several sources, or a check of a whole folder.
// Each entry names the source the test drives; the audit still requires that source to exist.
const featureFlowSources = {
    "tests/Integration/Plugin/QML/LauncherLaunch.test.qml": "src/Plugin/QML/Launcher.qml",
    "tests/Integration/Plugin/QML/LauncherPlaceholder.test.qml": "src/Plugin/QML/Launcher.qml",
    "tests/Integration/Plugin/QML/LauncherRefresh.test.qml": "src/Plugin/QML/Launcher.qml",
    "tests/Integration/Plugin/QML/Services/ScanServices/ScanOrchestratorErrors.test.qml":
        "src/Plugin/QML/Services/ScanServices/ScanOrchestrator.qml",
    "tests/Audits/HostModules.test.js": "tests/Helpers/Harness"
};

// Every test is placed beside the source file or folder it checks, so a reader finds the source from the test path.
function checkTestPlacement() {
    const testFiles = [
        ...listFiles("tests/Unit"),
        ...listFiles("tests/Integration"),
        ...listFiles("tests/Audits")
    ].filter((file) => /\.test\.(js|qml)$/.test(file));
    const problems = [];
    for (const testFile of testFiles) {
        // This audit checks the test tree itself, so it has no source file of its own.
        if (testFile === "tests/Audits/TestStructure.test.js") continue;
        if (featureFlowSources[testFile]) {
            if (!fs.existsSync(path.join(root, featureFlowSources[testFile])))
                problems.push(testFile + " names a source that does not exist: " + featureFlowSources[testFile]);
            continue;
        }
        const mapping = sourceFolderFor(testFile);
        if (!mapping) {
            problems.push(testFile + " is not in a known test folder");
            continue;
        }
        // A test named after its whole folder, such as Scripts.test.js, checks that folder.
        if (path.posix.basename(mapping.folder) === testedName(testFile)) continue;
        if (!hasSourceNamed(mapping.folder, testedName(testFile), mapping.recursive))
            problems.push(testFile + " has no source named " + testedName(testFile) + " under " + mapping.folder);
    }
    assert.deepEqual(problems, [], "test files must sit beside the source they check");
}

// Helper files are not tests: nothing in the helper folders may carry the .test suffix.
function checkHelpersAreNotTests() {
    for (const file of [...listFiles("tests/Helpers")])
        assert.ok(!/\.test\./.test(path.posix.basename(file)), file + " is a helper and must not be a test");
}

checkTestNames();
checkTestPlacement();
checkHelpersAreNotTests();
console.log("Test structure placement checks passed");
