// NeoVimMsgpackReader.js - Read bytes of a ShaDa MessagePack value with bounds checks, and turn UTF-8 bytes into text.
// Rules: Pure byte reading: throws PluginError on truncated or invalid input; no QML types, I/O, or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "./NeoVimConstants.js" as Constants

// Bits in one byte, used to find the sign bit of a fixed-width integer.

var BITS_PER_BYTE = 8;
// Radix of hexadecimal text, used when turning bytes into percent-encoded text.
var HEX_RADIX = 16;

// Build the parse error for damaged ShaDa data; the caller throws it, so the previous history is kept.
function damagedError(detail) {
    return new PluginError.PluginError(ErrorCode.Parse, "The NeoVim history file is damaged.", detail);
}

// A cursor over a plain array of byte values; every read checks the bounds before it moves forward.
var Reader = class Reader {
    // Start reading at the first byte of the array.
    constructor(bytes) {
        this.bytes = bytes;
        this.position = 0;
    }
    // Report whether every byte has been read.
    atEnd() {
        return this.position >= this.bytes.length;
    }
    // Take the next count bytes as a new array, refusing to read past the end.
    take(count) {
        if (count < 0 || this.position + count > this.bytes.length) throw damagedError("Truncated value");
        const slice = this.bytes.slice(this.position, this.position + count);
        this.position += count;
        return slice;
    }
    // Read a big-endian unsigned integer that is the given number of bytes wide.
    unsigned(width) {
        let value = 0;
        for (const item of this.take(width)) value = value * Constants.BYTE_RANGE + item;
        return value;
    }
    // Read a big-endian two's complement integer that is the given number of bytes wide.
    signed(width) {
        const value = this.unsigned(width);
        return value >= Math.pow(2, width * BITS_PER_BYTE - 1) ? value - Math.pow(2, width * BITS_PER_BYTE) : value;
    }
};

// Turn UTF-8 bytes into text; invalid UTF-8 is refused instead of being shown as replacement characters.
function text(bytes) {
    let encoded = "";
    for (const item of bytes) encoded += "%" + (item < HEX_RADIX ? "0" : "") + item.toString(HEX_RADIX);
    try {
        return decodeURIComponent(encoded);
    } catch (caughtError) {
        throw damagedError("Invalid UTF-8 text");
    }
}
