// RiderXml.js - Decode XML entities, count UTF-8 bytes, and read tag attributes strictly for Rider's recent-solution files.
// Rules: Pure XML primitives: throws PluginError on invalid input and never resolves external entities; no QML types or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode

// The code points at which a UTF-8 sequence grows to two, three and four bytes.

var ONE_BYTE_LIMIT = 0x80;
var TWO_BYTE_LIMIT = 0x800;
var THREE_BYTE_LIMIT = 0x10000;
var THREE_BYTES = 3;
var FOUR_BYTES = 4;
// The radixes of the numeric character references: decimal digits, or hexadecimal digits after an x.
var DECIMAL_RADIX = 10;
var HEXADECIMAL_RADIX = 16;

// Decode the five XML entities and numeric character references; refuse unknown or invalid entities.
function decode(value) {
    return String(value).replace(/&([^;\s<&]+;)?/g, function (match, encoded) {
        if (!encoded)
            throw new PluginError.PluginError(
                ErrorCode.Parse,
                "The Rider history file is damaged.",
                "Invalid XML entity"
            );
        const entity = encoded.slice(0, -1);
        const known = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
        if (Object.prototype.hasOwnProperty.call(known, entity)) return known[entity];
        const numeric = /^#(\d+)$/.exec(entity) || /^#x([\da-f]+)$/i.exec(entity);
        if (numeric) {
            const number = parseInt(numeric[1], entity[1].toLowerCase() === "x" ? HEXADECIMAL_RADIX : DECIMAL_RADIX);
            if (number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff))
                return String.fromCodePoint(number);
        }
        throw new PluginError.PluginError(ErrorCode.Parse, "The Rider history file is damaged.", "Invalid XML entity");
    });
}

// Count UTF-8 bytes so a bounded process cannot return a truncated multibyte document.
function byteLength(text) {
    let length = 0;
    for (const character of text) {
        const code = character.codePointAt(0);
        length +=
            code < ONE_BYTE_LIMIT ? 1 : code < TWO_BYTE_LIMIT ? 2 : code < THREE_BYTE_LIMIT ? THREE_BYTES : FOUR_BYTES;
    }
    return length;
}

// Read attributes strictly so malformed entries cannot silently erase previously cached history.
function attributes(tag) {
    const found = {};
    let remaining = tag.replace(/^<[A-Za-z_:][\w:.-]*/, "").replace(/\/?\s*>$/, "");
    const pattern = /^\s+([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/;
    while (remaining.trim()) {
        const match = pattern.exec(remaining);
        if (!match || Object.prototype.hasOwnProperty.call(found, match[1]))
            throw new PluginError.PluginError(
                ErrorCode.Parse,
                "The Rider history file is damaged.",
                "Invalid XML attributes"
            );
        const [, name, doubleQuoted, singleQuoted] = match;
        found[name] = decode(doubleQuoted === undefined ? singleQuoted : doubleQuoted);
        remaining = remaining.slice(match[0].length);
    }
    return found;
}
