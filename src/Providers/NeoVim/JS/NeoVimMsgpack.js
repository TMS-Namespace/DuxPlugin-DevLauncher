// NeoVimMsgpack.js - Decode the MessagePack values that NeoVim writes into its ShaDa history file.
// Rules: Pure byte decoding: the reader throws PluginError on truncated input, and this module refuses values nested too deeply or unsupported; no QML types, I/O, or logging.
.pragma library
.import "./NeoVimConstants.js" as Constants
.import "./NeoVimMsgpackReader.js" as ByteReader

// The deepest nesting of maps and arrays that is read before the data is refused.

var MAX_DEPTH = 32;
// Byte widths of the four-byte and eight-byte formats.
var FOUR_BYTES = 4;
var EIGHT_BYTES = 8;
// Marker ranges. A fixed-size map, array or string keeps its entry count or length in the low bits of its marker.
var FIXMAP_MIN = 0x80;
var FIXMAP_MAX = 0x8f;
var FIXARRAY_MIN = 0x90;
var FIXARRAY_MAX = 0x9f;
var FIXSTR_MIN = 0xa0;
var FIXSTR_MAX = 0xbf;
var POSITIVE_FIXINT_MAX = 0x7f;
var NEGATIVE_FIXINT_MIN = 0xe0;
var FIXED_COUNT_MASK = 0x0f;
var FIXSTR_LENGTH_MASK = 0x1f;
// Marker bytes of the typed formats.
var MARKER = {
    NIL: 0xc0,
    FALSE: 0xc2,
    TRUE: 0xc3,
    BIN8: 0xc4,
    BIN16: 0xc5,
    BIN32: 0xc6,
    FLOAT32: 0xca,
    FLOAT64: 0xcb,
    UINT8: 0xcc,
    UINT16: 0xcd,
    UINT32: 0xce,
    UINT64: 0xcf,
    INT8: 0xd0,
    INT16: 0xd1,
    INT32: 0xd2,
    INT64: 0xd3,
    STR8: 0xd9,
    STR16: 0xda,
    STR32: 0xdb,
    ARRAY16: 0xdc,
    ARRAY32: 0xdd,
    MAP16: 0xde,
    MAP32: 0xdf
};

// Read a MessagePack map of the given entry count, converting every key to text.
function map(reader, count, depth) {
    const result = {};
    for (let index = 0; index < count; index++) {
        const key = readValue(reader, depth + 1);
        result[String(key)] = readValue(reader, depth + 1);
    }
    return result;
}

// Read a MessagePack array of the given entry count.
function array(reader, count, depth) {
    const result = [];
    for (let index = 0; index < count; index++) result.push(readValue(reader, depth + 1));
    return result;
}

// Read the next MessagePack value from the reader. Floats are skipped as null, because ShaDa paths and times never use them.
function readValue(reader, depth) {
    if (depth > MAX_DEPTH) throw ByteReader.damagedError("Value nested too deeply");
    const marker = reader.take(1)[0];
    if (marker <= POSITIVE_FIXINT_MAX) return marker;
    if (marker >= NEGATIVE_FIXINT_MIN) return marker - Constants.BYTE_RANGE;
    if (marker >= FIXMAP_MIN && marker <= FIXMAP_MAX) return map(reader, marker & FIXED_COUNT_MASK, depth);
    if (marker >= FIXARRAY_MIN && marker <= FIXARRAY_MAX) return array(reader, marker & FIXED_COUNT_MASK, depth);
    if (marker >= FIXSTR_MIN && marker <= FIXSTR_MAX) return ByteReader.text(reader.take(marker & FIXSTR_LENGTH_MASK));
    switch (marker) {
        case MARKER.NIL:
            return null;
        case MARKER.FALSE:
            return false;
        case MARKER.TRUE:
            return true;
        // NeoVim writes file names as binary values that hold UTF-8, so binary values are read as text.
        case MARKER.BIN8:
            return ByteReader.text(reader.take(reader.unsigned(1)));
        case MARKER.BIN16:
            return ByteReader.text(reader.take(reader.unsigned(2)));
        case MARKER.BIN32:
            return ByteReader.text(reader.take(reader.unsigned(FOUR_BYTES)));
        case MARKER.FLOAT32:
            reader.take(FOUR_BYTES);
            return null;
        case MARKER.FLOAT64:
            reader.take(EIGHT_BYTES);
            return null;
        case MARKER.UINT8:
            return reader.unsigned(1);
        case MARKER.UINT16:
            return reader.unsigned(2);
        case MARKER.UINT32:
            return reader.unsigned(FOUR_BYTES);
        case MARKER.UINT64:
            return reader.unsigned(EIGHT_BYTES);
        case MARKER.INT8:
            return reader.signed(1);
        case MARKER.INT16:
            return reader.signed(2);
        case MARKER.INT32:
            return reader.signed(FOUR_BYTES);
        case MARKER.INT64:
            return reader.signed(EIGHT_BYTES);
        case MARKER.STR8:
            return ByteReader.text(reader.take(reader.unsigned(1)));
        case MARKER.STR16:
            return ByteReader.text(reader.take(reader.unsigned(2)));
        case MARKER.STR32:
            return ByteReader.text(reader.take(reader.unsigned(FOUR_BYTES)));
        case MARKER.ARRAY16:
            return array(reader, reader.unsigned(2), depth);
        case MARKER.ARRAY32:
            return array(reader, reader.unsigned(FOUR_BYTES), depth);
        case MARKER.MAP16:
            return map(reader, reader.unsigned(2), depth);
        case MARKER.MAP32:
            return map(reader, reader.unsigned(FOUR_BYTES), depth);
        default:
            throw ByteReader.damagedError("Unsupported value type");
    }
}

// Decode the first value of a byte array, which is the whole item body in the ShaDa format.
function decodeValue(bytes) {
    return readValue(new ByteReader.Reader(bytes), 0);
}

// Read the next value from a shared reader, so a ShaDa item can read its type, timestamp, and length one after another.
function next(reader) {
    return readValue(reader, 0);
}
