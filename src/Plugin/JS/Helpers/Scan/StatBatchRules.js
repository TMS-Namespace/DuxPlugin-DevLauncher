// StatBatchRules.js - Build batched stat commands for many paths, and read their modification times back.
// Rules: Never starts a process or executes diagnostic text. A path is reported missing only when the stat output clearly says so.
.pragma library
.import "../Constants.js" as Constants

// The radixes for octal escapes in GNU diagnostics and for the hexadecimal bytes they decode to.

var OCTAL_RADIX = 8;
var HEX_RADIX = 16;
// Number of octal digits in one GNU escape, such as \303 for one byte of a UTF-8 character.
var OCTAL_ESCAPE_LENGTH = 3;
// The character class of an octal digit, as written in a pattern.
var OCTAL_DIGIT_CLASS = "[0-7]";
// Matches one octal escape or one other escaped character, or else a run of plain text; the escape digits are captured.
var ESCAPE_OR_TEXT_PATTERN = new RegExp(
    "\\\\(" + OCTAL_DIGIT_CLASS + "{" + OCTAL_ESCAPE_LENGTH + "}|.)|([^\\\\]+)",
    "g"
);
// Matches a whole octal escape of exactly the escape length.
var OCTAL_ESCAPE_PATTERN = new RegExp("^" + OCTAL_DIGIT_CLASS + "{" + OCTAL_ESCAPE_LENGTH + "}$");

// Split paths into groups no larger than the batch size, so one command never receives too many arguments.
function batches(paths, size) {
    const groups = [];
    for (let start = 0; start < paths.length; start += size) groups.push(paths.slice(start, start + size));
    return groups;
}

// NUL separates timestamp/path fields, so tabs and newlines in names remain intact.
// Arguments follow --. The caller runs the process with LC_ALL=C, so diagnostics use a fixed language.
function command(paths) {
    return ["timeout", Constants.statBatchTimeout, "stat", "--printf=%Y\\0%n\\0", "--"].concat(paths);
}

// Read complete NUL-delimited timestamp/path pairs; a partial final record is ignored.
function parse(output) {
    const fields = String(output || "").split("\u0000");
    const modified = {};
    for (let i = 0; i + 2 < fields.length; i += 2) {
        if (!/^-?\d+$/.test(fields[i]) || !fields[i + 1]) continue;
        modified[fields[i + 1]] = Number(fields[i]) * Constants.millisecondsPerSecond;
    }
    return modified;
}

// Decode only the quoting emitted by GNU diagnostics; no diagnostic text is ever executed.
// Octal bytes are decoded together as UTF-8, including non-ASCII characters split across segments.
function diagnosticPath(quoted) {
    let remaining = quoted;
    let encoded = "";
    while (remaining) {
        const segment = /^(?:'([^']*)'|"((?:\\.|[^"\\])*)"|\$'((?:\\.|[^'\\])*)'|\\(.))/.exec(remaining);
        if (!segment) return "";
        const [matched, singleQuoted, doubleQuoted, ansiQuoted, escapedCharacter] = segment;
        const plain = singleQuoted !== undefined ? singleQuoted : escapedCharacter;
        if (plain !== undefined) encoded += encodeURIComponent(plain);
        else {
            const text = doubleQuoted !== undefined ? doubleQuoted : ansiQuoted;
            const escapes = {
                n: "\n",
                r: "\r",
                t: "\t",
                a: "\u0007",
                b: "\b",
                f: "\f",
                v: "\u000b",
                e: "\u001b",
                "\\": "\\",
                "'": "'",
                '"': '"',
                $: "$",
                "`": "`"
            };
            let invalid = false;
            encoded += text.replace(ESCAPE_OR_TEXT_PATTERN, function (match, escape, literal) {
                if (literal !== undefined) return encodeURIComponent(literal);
                if (OCTAL_ESCAPE_PATTERN.test(escape))
                    return "%" + parseInt(escape, OCTAL_RADIX).toString(HEX_RADIX).padStart(2, "0");
                if (Object.prototype.hasOwnProperty.call(escapes, escape)) return encodeURIComponent(escapes[escape]);
                invalid = true;
                return "";
            });
            if (invalid) return "";
        }
        remaining = remaining.slice(matched.length);
    }
    try {
        return decodeURIComponent(encoded);
    } catch (invalidEncoding) {
        // documented exception: malformed bytes never confirm that a path is absent, so the empty result counts as unknown.
        return "";
    }
}

// Only explicit absence diagnostics confirm a missing path. Permission failures, timeouts, and command failures do not.
// Unknown quoting formats are kept conservatively; diagnostics are compared as text and never executed.
function missingPaths(requested, modified, errorOutput, exitCode) {
    if (exitCode !== 1) return [];
    const lines = String(errorOutput || "").split("\n");
    const absent = lines.map(function (line) {
        const diagnostic = /^stat: cannot statx? (.*): (?:No such file or directory|Not a directory)$/.exec(line);
        return diagnostic ? diagnosticPath(diagnostic[1]) : "";
    });
    return requested.filter(function (path) {
        if (Object.prototype.hasOwnProperty.call(modified, path)) return false;
        if (absent.includes(path)) return true;
        return ["cannot stat", "cannot statx"].some(function (operation) {
            return ["'", '"'].some(function (quote) {
                const prefix = "stat: " + operation + " " + quote + path + quote + ": ";
                return (
                    lines.includes(prefix + "No such file or directory") || lines.includes(prefix + "Not a directory")
                );
            });
        });
    });
}
