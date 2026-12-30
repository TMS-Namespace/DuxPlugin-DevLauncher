// CheckLanguageMixing.js - Keep QML and JavaScript files free of other languages, which belong in their own dedicated files.
// Rules: Static text checks only: it reads source files, reports every embedded shell, SQL, markup, or Python text and every QML declaration inside JavaScript, and never runs a process.

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { splitLiterals } = require("./CheckCodeRequirements");

const root = path.resolve(__dirname, "../..");
const checkedRoots = ["src", "tests"];
// The audit tools handle other languages as their data, so their folder is not product code for this rule.
const exemptFolder = "tests/Audits/";
// A shell script needs at least this many distinct shell constructs in one string before it counts as shell text.
const MINIMUM_SHELL_SIGNALS = 2;

// Constructs that only a shell script uses; a string that holds two of them is a shell script, not a sentence.
const shellSignals = [
    /\$\(/,
    /&&/,
    /\|\|/,
    /\s\|\s/,
    /\s2>/,
    />\s*\/dev\/null/,
    /\bexport\s+[A-Z_]+=/,
    /\bset\s+-[euo]+\b/,
    /^#!\s*\/(?:usr\/)?bin\//m,
    /;\s*done\b/,
    /\bthen\b[\s\S]*\bfi\b/
];
// Keywords that open an SQL statement with a target, and words that only such a statement uses.
const sqlStatementPattern = /^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|WITH)\b/;
const sqlClausePattern = /\b(?:FROM|INTO|WHERE|TABLE|VALUES|SET)\b/;
// Database control statements that carry no table name, so they are SQL on their own.
const sqlControlPattern = /^\s*(?:PRAGMA|ATTACH|DETACH)\b/;
// A markup element with a closing tag or a self-closing tag, as in SVG or XML text.
const markupPattern = /<\/[A-Za-z][\w:-]*\s*>|<[A-Za-z][\w:-]*(?:\s[^<>]*)?\/>/;
// Python text: a definition or import line, or a one-line interpreter run such as python3 -c.
const pythonPattern = /^\s*def\s+\w+\s*\([^)]*\)\s*:\s*$|^\s*import\s+[\w.]+\s*(?:;|$)|\bpython3?\s+-[cm]\b/m;
// Product modules whose output is SVG text by design: the icon pipeline builds the SVG that Dux draws, so these
// modules may hold markup. Every other language check still applies to them.
const svgOutputModules = [
    "src/Plugin/JS/Helpers/Icons/BadgeAppearanceRules.js",
    "src/Plugin/JS/Helpers/Icons/IconComposition.js",
    "src/Plugin/JS/Helpers/Icons/IconImage.js",
    "src/Plugin/JS/Helpers/Icons/IconPieces.js"
];
// Declarations that only QML objects use, and that cannot appear in JavaScript code.
const qmlDeclarationPattern =
    /^\s*(?:required\s+|readonly\s+|default\s+)?property\s+[\w.<>[\]]+\s+\w+\s*:|^\s*signal\s+\w+\s*\(|^\s*import\s+(?:Qt|Quick|qs|Quickshell)\w*/m;
// QML files do not use the JavaScript library directives that a .js module needs.
const javaScriptDirectivePattern = /^\s*\.(?:pragma|import)\b/m;

// Report whether one string literal holds a shell script, based on how many shell constructs it uses.
function isShellText(value) {
    const distinct = shellSignals.filter((signal) => signal.test(value)).length;
    return distinct >= MINIMUM_SHELL_SIGNALS;
}

// Name each foreign language that one string literal's text is written in, in a stable order.
function languagesOfText(value) {
    const languages = [];
    if (isShellText(value)) languages.push("shell");
    if (sqlControlPattern.test(value) || (sqlStatementPattern.test(value) && sqlClausePattern.test(value)))
        languages.push("SQL");
    if (markupPattern.test(value)) languages.push("markup");
    if (pythonPattern.test(value)) languages.push("Python");
    return languages;
}

// Collect every checked QML or JavaScript file below the project's source and test folders.
function collectFiles(directory, files) {
    if (!fs.existsSync(directory)) return files;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            if (entry.name !== "lint-imports" && entry.name !== "node_modules") collectFiles(full, files);
        } else if (/\.(qml|js)$/.test(entry.name)) files.push(full);
    }
    return files;
}

// Report each foreign language written inside a string literal of a QML or JavaScript file.
function stringFindings(relative, text) {
    const { literals } = splitLiterals(text);
    const findings = [];
    const markupAllowed = svgOutputModules.includes(relative);
    for (const literal of literals) {
        for (const language of languagesOfText(literal.value)) {
            if (language === "markup" && markupAllowed) continue;
            findings.push({
                file: relative,
                language,
                message: `${relative}: holds ${language} text in a string; move it to a dedicated ${language} file.`
            });
        }
    }
    return findings;
}

// Report QML object declarations written into a JavaScript module, which should hold only JavaScript.
function declarationFindings(relative, text) {
    const { code } = splitLiterals(text);
    return qmlDeclarationPattern.test(code)
        ? [
              {
                  file: relative,
                  language: "QML",
                  message: `${relative}: declares QML objects or imports in JavaScript; keep QML in .qml files.`
              }
          ]
        : [];
}

// Report JavaScript library directives written into a QML file, which should hold only QML.
function directiveFindings(relative, text) {
    return javaScriptDirectivePattern.test(text)
        ? [
              {
                  file: relative,
                  language: "JavaScript directive",
                  message: `${relative}: holds JavaScript library directives; move the module into a .js file.`
              }
          ]
        : [];
}

// Collect every finding in the project, in file order, so a report names each file once per language.
function collectFindings(projectRoot = root) {
    const files = [];
    for (const checkedRoot of checkedRoots) collectFiles(path.join(projectRoot, checkedRoot), files);
    const findings = [];
    for (const file of files.sort()) {
        const relative = path.relative(projectRoot, file).split(path.sep).join("/");
        if (relative.startsWith(exemptFolder)) continue;
        const text = fs.readFileSync(file, "utf8");
        findings.push(...stringFindings(relative, text));
        if (file.endsWith(".js")) findings.push(...declarationFindings(relative, text));
        if (file.endsWith(".qml")) findings.push(...directiveFindings(relative, text));
    }
    return findings;
}

module.exports = { collectFindings, languagesOfText };

if (require.main === module) {
    const findings = collectFindings();
    for (const finding of findings) console.error(finding.message);
    console.log(`Language mixing: ${findings.length} foreign-language findings.`);
    if (findings.length) process.exitCode = 1;
}
