// VSCodeHistoryPayload.js - Decode VS Code's SQLite and JSON recent-item values.
// Rules: Pure decoding: throws PluginError for a damaged or oversized history and returns null when there are no records; no I/O, QML types or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "./VSCodeConstants.js" as Constants

// The history format that stores its records as JSON under a key, rather than as a SQLite value.

var JSON_FORMAT = "json";

// The highest character that takes one UTF-8 byte, and the highest that takes two.
var ONE_BYTE_LIMIT = 0x80;
var TWO_BYTE_LIMIT = 0x800;
// A high surrogate followed by a low surrogate forms one character outside the basic range; the mask keeps only the surrogate's marker bits.
var HIGH_SURROGATE_MIN = 0xd800;
var HIGH_SURROGATE_MAX = 0xdbff;
var LOW_SURROGATE_MIN = 0xdc00;
var SURROGATE_MARKER_MASK = 0xfc00;
// Byte counts of the UTF-8 forms that are not one byte.
var TWO_BYTES = 2;
var THREE_BYTES = 3;
var FOUR_BYTES = 4;

// Count the UTF-8 bytes of a text, so the size limit applies to bytes as the reader fetches them.
// A surrogate pair is one code point of four bytes; other characters take one, two, or three bytes.
function utf8Length(text) {
    let bytes = 0;
    for (let index = 0; index < text.length; index++) {
        const code = text.charCodeAt(index);
        if (code < ONE_BYTE_LIMIT) bytes += 1;
        else if (code < TWO_BYTE_LIMIT) bytes += TWO_BYTES;
        else if (
            code >= HIGH_SURROGATE_MIN &&
            code <= HIGH_SURROGATE_MAX &&
            index + 1 < text.length &&
            (text.charCodeAt(index + 1) & SURROGATE_MARKER_MASK) === LOW_SURROGATE_MIN
        ) {
            bytes += FOUR_BYTES;
            index++;
        } else bytes += THREE_BYTES;
    }
    return bytes;
}

// Return a usable history object or null when the source has no records.
function decode(text, key, format) {
    if (!String(text || "").trim()) return null;
    // A JSON file over the limit is refused, because the reader only fetches the first bytes of it.
    if (format === JSON_FORMAT && utf8Length(String(text)) > Constants.MAX_HISTORY_BYTES)
        throw new PluginError.PluginError(
            ErrorCode.Parse,
            "The IDE history file is too large to read.",
            "larger than " + Constants.MAX_HISTORY_BYTES + " bytes"
        );
    let parsed;
    try {
        parsed = JSON.parse(text);
    } catch (error) {
        throw new PluginError.PluginError(ErrorCode.Parse, "An IDE history file is damaged.", String(error));
    }
    const history = format === JSON_FORMAT ? parsed && parsed[key] : parsed;
    return history && typeof history === "object" && !Array.isArray(history) && Object.keys(history).length
        ? history
        : null;
}

// Expose the byte counter so the size limit can be checked on multibyte text.
var utf8ByteLength = utf8Length;
