// CheckCodeRequirements.test.js - checks that the requirement audit reports planted violations, honours its baseline, and passes on this project.
// Rules: The fixture keywords are joined from pieces, so this test file does not trip the audit it checks.

"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { auditCodeRequirements } = require("./CheckCodeRequirements");

const emDash = String.fromCharCode(0x2014);
const keywordFunction = "func" + "tion";
const keywordLet = "le" + "t";

// Write one fixture file below the temporary project, creating its folders first.
function writeFixture(projectRoot, relative, lines) {
    const full = path.join(projectRoot, relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, lines.join("\n") + "\n");
}

// Return the rule names of the findings, read from the middle part of each key.
function ruleNames(findings) {
    return new Set(findings.map((finding) => finding.key.split("|")[1]));
}

const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "code-requirements-"));
try {
    writeFixture(projectRoot, "src/Plugin/QML/Sample.qml", [
        "pragma Singleton",
        "import QtQuick",
        "QtObject {",
        `    ${keywordFunction} wideHelper(first, second, third, fourth, fifth) {`,
        `        ${keywordLet} fn = 1;`,
        `        console.log("start ${emDash} here");`,
        "        return fn;",
        "    }",
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Sample.js", [
        "// Sample.js - fixture for the swallowed-exception rule.",
        "// Parse a value and keep the failure away from the caller.",
        `${keywordFunction} swallowValue(value) {`,
        "    try {",
        "        return JSON.parse(value);",
        "    } catch (error) {",
        "        return null;",
        "    }",
        "}",
        "// Parse a value and rethrow the failure for the caller.",
        `${keywordFunction} rethrowValue(value) {`,
        "    try {",
        "        return JSON.parse(value);",
        "    } catch (error) {",
        "        throw error;",
        "    }",
        "}",
        "// Parse an optional value and skip it when malformed.",
        `${keywordFunction} optionalValue(value) {`,
        "    try {",
        "        return JSON.parse(value);",
        "    } catch (error) {",
        "        // documented exception: optional values may be malformed.",
        "        return null;",
        "    }",
        "}"
    ]);

    // Literal fixtures: numbers in code are found, while declared defaults, comments, zero/one/two and object keys are not.
    writeFixture(projectRoot, "src/Plugin/JS/Literals.js", [
        "// Literals.js - fixture for the hard-coded number, string, URL and local-time rules.",
        "// The comment mentions 300 and 1000, which are not code and are ignored.",
        "const LIMIT_MS = 300;",
        "// Pick a window size for the items.",
        "function windowSize(items) {",
        "    let budget = 45;",
        '    let label = items.length > 0 ? "thread_done" : "thread_done";',
        '    let kind = "https://example.invalid/item";',
        "    let hour = new Date().getHours();",
        "    let utcHour = new Date().getUTCHours();",
        "    let counted = items.length + 0 + 1 + 2;",
        '    let record = { "threadId": budget };',
        '    let copy = { "threadId": record.threadId };',
        "    return [budget, label, kind, hour, utcHour, counted, copy, LIMIT_MS];",
        "}"
    ]);
    // Log lines and UI text with spaces are not domain values, and a view may show local time.
    writeFixture(projectRoot, "src/Plugin/JS/LogLiterals.js", [
        "// LogLiterals.js - fixture for the rule that log text is not a domain value.",
        "// Log the outcome of one thread.",
        "function logOutcome(logger) {",
        '    logger.debug("Scope", "thread_done");',
        '    logger.debug("Scope", "thread_done");',
        '    return "Label with spaces";',
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Constants/SampleConstants.js", [
        "// SampleConstants.js - fixture for a constants module, which declares the values it holds.",
        '.pragma library var localFileUrlPrefix = "file://"; var endpoint = "https://example.invalid/declared";'
    ]);
    writeFixture(projectRoot, "src/Plugin/QML/Views/Clock.qml", [
        "// Clock.qml - fixture for the view exception that allows local time.",
        "import QtQuick",
        "QtObject {",
        '    readonly property string updatedText: new Date().getHours() + ":" + new Date().getMinutes()',
        "}"
    ]);
    // Protocol fixture: a scheme separator and a W3C namespace are protocol syntax, while an endpoint URL is still reported.
    writeFixture(projectRoot, "src/Plugin/JS/ProtocolLiterals.js", [
        "// ProtocolLiterals.js - fixture for protocol syntax that is not an endpoint.",
        "// Rules: Fixture only.",
        ".pragma library",
        "// Return the protocol parts of a path and the endpoint of a service.",
        "function protocolParts() {",
        '    return ["://", "http://www.w3.org/2000/svg", "https://example.invalid/endpoint"];',
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/QML/Literals.qml", [
        "// Literals.qml - fixture for the declared-default exception in QML.",
        "import QtQuick",
        "QtObject {",
        "    readonly property int pollMs: 250",
        "    property Timer timer: Timer {",
        "        interval: 300",
        "    }",
        "}"
    ]);
    writeFixture(projectRoot, "src/Providers/Sample/JS/SampleProperties.js", [
        "// SampleProperties.js - fixture for a declaration file, which owns its limits.",
        "const declaration = { maxPageSize: 100 };",
        "// Return the declared limits.",
        "function declared() {",
        "    return declaration;",
        "}"
    ]);
    writeFixture(projectRoot, "src/Providers/Sample/JS/Sample.js", [
        "// Sample.js - fixture for a provider URL, which the provider owns.",
        "// Return the endpoint of the provider.",
        "function endpoint() {",
        '    return "https://example.invalid/provider";',
        "}"
    ]);

    // Header fixtures: one has no Rules line, one puts its Rules line below the imports, and one is correct.
    writeFixture(projectRoot, "src/Plugin/JS/NoRules.js", [
        "// NoRules.js - fixture for a header without a Rules line.",
        ".pragma library",
        "// Return one.",
        "function one() {",
        "    return 1;",
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/LateRules.js", [
        "// LateRules.js - fixture for a Rules line placed below the imports.",
        ".pragma library",
        '.import "./NoRules.js" as NoRules',
        "// Rules: Fixture only.",
        "// Return one.",
        "function one() {",
        "    return 1;",
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/RightRules.js", [
        "// RightRules.js - fixture for a Rules line inside the header.",
        "// Rules: Fixture only.",
        ".pragma library",
        "// Return one.",
        "function one() {",
        "    return 1;",
        "}"
    ]);
    // Contract fixtures: a contract holds data only, so a function, a handler and I/O are reported.
    writeFixture(projectRoot, "src/Plugin/QML/Contracts/Sample.qml", [
        "// Sample.qml - fixture for a contract that holds logic.",
        "// Rules: Fixture only.",
        "import QtQuick",
        "QtObject {",
        "    property int count: 0",
        "    onCountChanged: console.log(count)",
        `    ${keywordFunction} doubled() { return count * 2; }`,
        "    property Process process: Process { command: [] }",
        "}"
    ]);
    // View fixture: a view does I/O and timers itself, which is reported.
    writeFixture(projectRoot, "src/Plugin/QML/Views/Poller.qml", [
        "// Poller.qml - fixture for a view that starts its own process and timer.",
        "// Rules: Fixture only.",
        "import QtQuick",
        "Item {",
        "    Process { command: [] }",
        "    Timer { interval: 1 }",
        "}"
    ]);
    // Test fixtures: a behaviour test must not read a product source file as text; reading a fixture is allowed.
    writeFixture(projectRoot, "tests/Unit/Plugin/JS/Sample.test.js", [
        "// Sample.test.js - fixture for a test that reads source text.",
        "// Rules: Fixture only.",
        'const text = require("node:fs").readFileSync("src/Plugin/JS/Sample.js", "utf8");',
        'const fixture = require("node:fs").readFileSync("tests/Helpers/Fixtures/sample.txt", "utf8");'
    ]);
    // Constant placement fixtures: a value used by one file is reported, a value used by two files is not.
    writeFixture(projectRoot, "src/Plugin/JS/Helpers/SampleConstants.js", [
        "// SampleConstants.js - fixture for a constants module with one user and one shared value.",
        "// Rules: Fixture only.",
        ".pragma library",
        "var onlyUsed = 3;",
        "var sharedValue = 4;"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Helpers/UsesOnly.js", [
        "// UsesOnly.js - fixture for the only file that uses a constant.",
        "// Rules: Fixture only.",
        ".pragma library",
        '.import "./SampleConstants.js" as Constants',
        "// Return the value.",
        "function value() {",
        "    return Constants.onlyUsed + Constants.sharedValue;",
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Helpers/UsesShared.js", [
        "// UsesShared.js - fixture for a second file that uses the shared value.",
        "// Rules: Fixture only.",
        ".pragma library",
        '.import "./SampleConstants.js" as Constants',
        "// Return the value.",
        "function value() {",
        "    return Constants.sharedValue;",
        "}"
    ]);

    const withoutBaseline = auditCodeRequirements({
        root: projectRoot,
        baselinePath: path.join(projectRoot, "missing-baseline.json")
    });
    const rules = ruleNames(withoutBaseline.newFindings);
    for (const rule of [
        "header",
        "em-dash",
        "console",
        "undocumented-function",
        "parameter-count",
        "abbreviation",
        "swallowed-exception"
    ])
        assert.ok(rules.has(rule), "the audit must report " + rule);
    assert.ok(
        withoutBaseline.newFindings.every((finding) => !finding.key.includes("rethrowValue")),
        "a rethrown error is not swallowed"
    );
    assert.ok(
        withoutBaseline.newFindings.every((finding) => !finding.key.includes("optionalValue")),
        "a catch marked as a documented exception is accepted"
    );
    assert.ok(
        withoutBaseline.newFindings.some(
            (finding) => finding.key === "src/Plugin/JS/Sample.js|swallowed-exception|swallowValue"
        ),
        "a swallowed error names the function that contains it"
    );

    const keys = new Set(withoutBaseline.findings.map((finding) => finding.key));
    for (const key of [
        "src/Plugin/JS/NoRules.js|header|rules-line",
        "src/Plugin/JS/LateRules.js|header|rules-line",
        "src/Plugin/QML/Contracts/Sample.qml|contract-logic|function",
        "src/Plugin/QML/Contracts/Sample.qml|contract-logic|handler",
        "src/Plugin/QML/Contracts/Sample.qml|contract-logic|io",
        "src/Plugin/QML/Views/Poller.qml|view-io|Process",
        "src/Plugin/QML/Views/Poller.qml|view-io|Timer",
        "src/Plugin/JS/Helpers/SampleConstants.js|constant-placement|onlyUsed"
    ])
        assert.ok(keys.has(key), "the new rules must report " + key);
    for (const key of [
        "src/Plugin/JS/RightRules.js|header|rules-line",
        "src/Plugin/JS/Helpers/SampleConstants.js|constant-placement|sharedValue"
    ])
        assert.ok(!keys.has(key), "the new rules must not report " + key);
    const sourceReads = withoutBaseline.findings.filter((finding) => finding.key.includes("|test-reads-source|"));
    assert.equal(sourceReads.length, 1, "only the test that reads a product source file is reported");
    assert.ok(sourceReads[0].key.startsWith("tests/Unit/Plugin/JS/Sample.test.js|test-reads-source|"));
    assert.ok(!sourceReads[0].key.includes("Fixtures"), "a test that reads a fixture file is accepted");

    assert.ok(
        keys.has("src/Plugin/JS/ProtocolLiterals.js|hard-coded-url|https://example.invalid/endpoint"),
        "an endpoint URL is still reported"
    );
    for (const key of [
        "src/Plugin/JS/ProtocolLiterals.js|hard-coded-url|://",
        "src/Plugin/JS/ProtocolLiterals.js|hard-coded-url|http://www.w3.org/2000/svg"
    ])
        assert.ok(!keys.has(key), "protocol syntax is not an endpoint: " + key);
    for (const key of [
        "src/Plugin/JS/Literals.js|hard-coded-number|45",
        "src/Plugin/JS/Literals.js|repeated-string|thread_done",
        "src/Plugin/JS/Literals.js|hard-coded-url|https://example.invalid/item",
        "src/Plugin/JS/Literals.js|local-time|getHours",
        "src/Plugin/QML/Literals.qml|hard-coded-number|300"
    ])
        assert.ok(keys.has(key), "the literal rules must report " + key);
    for (const key of [
        "src/Plugin/JS/Literals.js|hard-coded-number|300",
        "src/Plugin/JS/Literals.js|hard-coded-number|1000",
        "src/Plugin/JS/Literals.js|hard-coded-number|0",
        "src/Plugin/JS/Literals.js|hard-coded-number|1",
        "src/Plugin/JS/Literals.js|hard-coded-number|2",
        "src/Plugin/JS/Literals.js|repeated-string|threadId",
        "src/Plugin/JS/LogLiterals.js|repeated-string|thread_done",
        "src/Plugin/QML/Views/Clock.qml|local-time|getHours",
        "src/Plugin/JS/Constants/SampleConstants.js|hard-coded-url|https://example.invalid/declared",
        "src/Plugin/JS/Literals.js|local-time|getUTCHours",
        "src/Plugin/QML/Literals.qml|hard-coded-number|250",
        "src/Providers/Sample/JS/SampleProperties.js|hard-coded-number|100",
        "src/Providers/Sample/JS/Sample.js|hard-coded-url|https://example.invalid/provider"
    ])
        assert.ok(!keys.has(key), "the literal rules must not report " + key);

    // Recording every current finding in the baseline makes the audit pass.
    const baselinePath = path.join(projectRoot, "baseline.json");
    fs.writeFileSync(baselinePath, JSON.stringify(withoutBaseline.findings.map((finding) => finding.key)));
    const recorded = auditCodeRequirements({ root: projectRoot, baselinePath });
    assert.deepEqual(recorded.newFindings, []);
    assert.deepEqual(recorded.staleEntries, []);
    assert.equal(recorded.recorded, withoutBaseline.findings.length);

    // A baseline entry whose violation was fixed must be removed, so the recorded list can only shrink.
    const staleKey = "src/Plugin/QML/Gone.qml|em-dash|character";
    fs.writeFileSync(
        baselinePath,
        JSON.stringify(withoutBaseline.findings.map((finding) => finding.key).concat([staleKey]))
    );
    const stale = auditCodeRequirements({ root: projectRoot, baselinePath });
    assert.deepEqual(stale.staleEntries, [staleKey]);
    assert.deepEqual(stale.newFindings, []);
} finally {
    fs.rmSync(projectRoot, { recursive: true, force: true });
}

// The real project must match its recorded baseline exactly.
const project = auditCodeRequirements();
assert.deepEqual(
    project.newFindings.map((finding) => finding.message),
    [],
    "new code requirement violations"
);
assert.deepEqual(project.staleEntries, [], "baseline entries that no longer occur");

console.log("Code requirement audit checks passed");
