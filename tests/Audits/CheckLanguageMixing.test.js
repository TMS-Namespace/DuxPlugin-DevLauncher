// CheckLanguageMixing.test.js - checks that the language-mixing audit names each foreign language, honours its SVG exemption, and passes on this project.
// Rules: Planted fixtures are written to a temporary project, so the audit never reads its own examples; the foreign-language words are plain test data.

"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { collectFindings, languagesOfText } = require("./CheckLanguageMixing");

// Write one fixture file below the temporary project, creating its folders first.
function writeFixture(projectRoot, relative, lines) {
    const full = path.join(projectRoot, relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, lines.join("\n") + "\n");
}

// Return the file and language pairs of the findings, so each assertion names exactly what was reported.
function reportedPairs(findings) {
    return findings.map((finding) => `${finding.file}|${finding.language}`).sort();
}

// Text that is ordinary interface wording must not be taken for any foreign language.
assert.deepEqual(languagesOfText("Attach the file to the message"), []);
assert.deepEqual(languagesOfText("Select a folder for the launcher"), []);

// Each foreign language is recognised from its own text.
assert.deepEqual(languagesOfText("SELECT value FROM ItemTable WHERE key=?"), ["SQL"]);
assert.deepEqual(languagesOfText("PRAGMA query_only=ON"), ["SQL"]);
assert.deepEqual(languagesOfText("ATTACH DATABASE ? AS zedHistory"), ["SQL"]);
assert.deepEqual(languagesOfText("DETACH DATABASE zedHistory"), ["SQL"]);
assert.deepEqual(languagesOfText("cd /tmp && ls | grep x 2>/dev/null"), ["shell"]);
assert.deepEqual(languagesOfText('<svg viewBox="0 0 64 64"><rect fill="#fff"/></svg>'), ["markup"]);
assert.deepEqual(languagesOfText("python3 -c 'print(1)'"), ["Python"]);
assert.deepEqual(languagesOfText("import os;"), ["Python"]);

// Planted violations in a temporary project: each one must be reported under its own language.
const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), "language-mixing-"));
try {
    writeFixture(projectRoot, "src/Plugin/QML/Planted.qml", [
        "// Planted.qml - fixture with a JavaScript library directive.",
        "import QtQuick",
        '.import "Sample.js" as Sample',
        "QtObject {",
        "}"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Planted.js", [
        "// Planted.js - fixture with QML declarations, SQL, and shell text.",
        ".pragma library",
        "property int count: 1;",
        'const query = "SELECT name FROM items WHERE id = 1";',
        'const script = "cd /tmp && ls | grep x 2>/dev/null";'
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Helpers/Other.js", [
        "// Other.js - fixture with markup that is not in an SVG output module.",
        ".pragma library",
        "var icon = '<svg><rect fill=\"#fff\"/></svg>';"
    ]);
    writeFixture(projectRoot, "src/Plugin/JS/Helpers/Icons/IconImage.js", [
        "// IconImage.js - fixture with SVG output, which the exemption allows.",
        ".pragma library",
        "var icon = '<svg><rect fill=\"#fff\"/></svg>';"
    ]);
    writeFixture(projectRoot, "tests/Audits/Exempt.js", [
        "// Exempt.js - fixture inside the audit tools, which are not checked.",
        'const sample = "SELECT name FROM items WHERE id = 1";'
    ]);

    assert.deepEqual(reportedPairs(collectFindings(projectRoot)), [
        "src/Plugin/JS/Helpers/Other.js|markup",
        "src/Plugin/JS/Planted.js|QML",
        "src/Plugin/JS/Planted.js|SQL",
        "src/Plugin/JS/Planted.js|shell",
        "src/Plugin/QML/Planted.qml|JavaScript directive"
    ]);
} finally {
    fs.rmSync(projectRoot, { recursive: true, force: true });
}

// The project itself must pass: every foreign-language text is either in its own file or in an SVG output module.
const projectFindings = collectFindings();
assert.deepEqual(
    projectFindings.map((finding) => finding.message),
    [],
    "the project holds foreign-language text outside its dedicated files"
);

console.log("Language mixing audit passed.");
