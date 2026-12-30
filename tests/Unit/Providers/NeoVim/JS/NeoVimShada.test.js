// NeoVimShada.test.js - Check ShaDa decoding on a real NeoVim file and on damaged or oversized input.
// Rules: Runs in plain node; the real fixture comes from NeoVim 0.12 itself, and damaged input must throw PluginError rather than return partial history.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = require("../../../../Helpers/LoadSource.cjs");
const errorCodes = source("Contracts/Values/ErrorCode.js");
const { encodeItem, encodeShada, encodeValue } = require("../../../../Helpers/ShadaFixture.cjs");
const Shada = source("Providers/NeoVim/JS/NeoVimShada.js");
const MessagePack = source("Providers/NeoVim/JS/NeoVimMsgpack.js");
const Constants = source("Providers/NeoVim/JS/NeoVimConstants.js");

// The earliest timestamp, in seconds, that the real NeoVim file may carry: a date in late 2023, so an unset timestamp fails.
const EARLIEST_REAL_SHADA_TIMESTAMP = 1700000000;
// The ShaDa item type of the header item that names the writing program.
const HEADER_ITEM_TYPE = 1;
// The ShaDa item type of a jump list entry, which is not a file mark.
const JUMP_ITEM_TYPE = 8;
// The ShaDa item type of a global file mark, which Constants.FILE_MARK_TYPES lists first.
const GLOBAL_MARK_ITEM_TYPE = 7;
// The ShaDa item type of a local file mark, which Constants.FILE_MARK_TYPES lists second.
const LOCAL_MARK_ITEM_TYPE = 10;
// An item type that NeoVim does not define, so the reader must skip it by its length.
const UNKNOWN_ITEM_TYPE = 77;
// The timestamp, in seconds, of the header item.
const HEADER_TIMESTAMP = 100;
// The timestamp, in seconds, of the jump list entry.
const JUMP_TIMESTAMP = 200;
// The timestamp, in seconds, of the newer local mark, which is the one the list keeps first.
const NEWER_LOCAL_MARK_TIMESTAMP = 300;
// The timestamp, in seconds, of the older local mark in the same file.
const OLDER_LOCAL_MARK_TIMESTAMP = 250;
// The timestamp, in seconds, of the global file mark.
const GLOBAL_MARK_TIMESTAMP = 400;
// The timestamp, in seconds, of the item whose type is unknown.
const UNKNOWN_ITEM_TIMESTAMP = 5;
// The timestamp, in seconds, of the local mark that points at a remote buffer.
const REMOTE_BUFFER_TIMESTAMP = 10;
// The timestamp, in seconds, of the local mark that points at a terminal buffer.
const TERMINAL_BUFFER_TIMESTAMP = 11;
// The timestamp, in seconds, of the local mark whose path is relative.
const RELATIVE_PATH_TIMESTAMP = 12;
// The timestamp, in seconds, of the local mark that carries no file name.
const NAMELESS_MARK_TIMESTAMP = 13;
// The timestamp, in seconds, of the local mark that points at a local file.
const LOCAL_PATH_TIMESTAMP = 14;
// The timestamp, in seconds, of the first item in the list that overflows the limit.
const OVERFLOW_FIRST_TIMESTAMP = 1000;
// The line number that the newer local mark records.
const NEWER_MARK_LINE_NUMBER = 4;
// The mark name code that the newer local mark records.
const NEWER_MARK_NAME_CODE = 46;
// The mark name code that the older local mark records.
const OLDER_MARK_NAME_CODE = 34;
// The mark name code that the global file mark records.
const GLOBAL_MARK_NAME_CODE = 48;
// The malformed body starts with this byte, which is followed by bytes that are not a valid MessagePack map.
const MALFORMED_BODY_LEADING_BYTE = 99;
// How many items the overflow input holds beyond the list limit.
const OVERFLOW_ITEM_COUNT = 5;
// How many bytes of a single item are kept, which cuts the item short of its data.
const TRUNCATED_ITEM_BYTE_COUNT = 6;
// A data length that the item declares, which is longer than the bytes that follow it.
const OVERSIZED_ITEM_LENGTH = 200;
// The data length that the item with invalid UTF-8 path bytes declares.
const INVALID_ENCODING_ITEM_LENGTH = 4;
// A value that needs the 16-bit unsigned MessagePack form, so it is not a small number.
const UNSIGNED_SIXTEEN_BIT_TEST_VALUE = 256;
// How many nested arrays the deep input wraps around its value, which is beyond the decoder's depth limit.
const DEEP_NESTING_LEVEL_COUNT = 40;

// Copy a value produced by a QML JavaScript module into this realm, so strict comparisons see plain arrays and objects.
function plain(value) {
    return JSON.parse(JSON.stringify(value));
}

// Throw unless the code raises a PluginError with the parse code.
function assertParseError(action, label) {
    assert.throws(
        action,
        (error) =>
            error && error.code === errorCodes.Parse && error.userMessage === "The NeoVim history file is damaged.",
        label
    );
}

// The reader hands ShaDa bytes over as a plain array of byte values, which is what FileView.data() gives after Array.from.
function bytesOf(buffer) {
    return Array.from(buffer);
}

// A real ShaDa file written by NeoVim 0.12.6: it marks three local paths, one of them a folder.
const realBytes = fs.readFileSync(path.join(__dirname, "..", "fixtures", "nvim-real.shada"));
const realRecords = Shada.records(bytesOf(realBytes));
assert.deepEqual(plain(realRecords.map((record) => record.path).sort()), [
    "/srv/dl-fixture/project",
    "/srv/dl-fixture/project/main.lua",
    "/srv/dl-fixture/project/notes.md"
]);
assert.ok(
    realRecords.every(
        (record) => Number.isInteger(record.timestamp) && record.timestamp > EARLIEST_REAL_SHADA_TIMESTAMP
    )
);

// Item types other than file marks are skipped by their length, so their body is never decoded.
const mixed = encodeShada([
    { type: HEADER_ITEM_TYPE, timestamp: HEADER_TIMESTAMP, data: { generator: "nvim" } },
    { type: JUMP_ITEM_TYPE, timestamp: JUMP_TIMESTAMP, data: { f: "/srv/jump-only" } },
    {
        type: LOCAL_MARK_ITEM_TYPE,
        timestamp: NEWER_LOCAL_MARK_TIMESTAMP,
        data: { f: "/srv/marked.md", l: NEWER_MARK_LINE_NUMBER, n: NEWER_MARK_NAME_CODE }
    },
    {
        type: LOCAL_MARK_ITEM_TYPE,
        timestamp: OLDER_LOCAL_MARK_TIMESTAMP,
        data: { f: "/srv/marked.md", l: 1, n: OLDER_MARK_NAME_CODE }
    },
    {
        type: GLOBAL_MARK_ITEM_TYPE,
        timestamp: GLOBAL_MARK_TIMESTAMP,
        data: { f: "/srv/global.lua", n: GLOBAL_MARK_NAME_CODE }
    }
]);
// A later item type with a malformed body must not stop the read, because its length still frames it.
const unknownBody = Buffer.from([MALFORMED_BODY_LEADING_BYTE, 0x82, 0xc1, 0xc1]);
const stream = Buffer.concat([
    mixed,
    Buffer.from(encodeValue(UNKNOWN_ITEM_TYPE)),
    Buffer.from(encodeValue(UNKNOWN_ITEM_TIMESTAMP)),
    Buffer.from(encodeValue(unknownBody.length)),
    unknownBody
]);
const mixedRecords = Shada.records(bytesOf(stream));
assert.deepEqual(plain(mixedRecords.map((record) => [record.path, record.timestamp])), [
    ["/srv/global.lua", GLOBAL_MARK_TIMESTAMP],
    ["/srv/marked.md", NEWER_LOCAL_MARK_TIMESTAMP]
]);

// Remote and virtual buffers and relative names are not local paths, so they are left out.
const virtual = encodeShada([
    { type: LOCAL_MARK_ITEM_TYPE, timestamp: REMOTE_BUFFER_TIMESTAMP, data: { f: "scp://host/home/file" } },
    { type: LOCAL_MARK_ITEM_TYPE, timestamp: TERMINAL_BUFFER_TIMESTAMP, data: { f: "term://bash" } },
    { type: LOCAL_MARK_ITEM_TYPE, timestamp: RELATIVE_PATH_TIMESTAMP, data: { f: "relative/file.md" } },
    { type: LOCAL_MARK_ITEM_TYPE, timestamp: NAMELESS_MARK_TIMESTAMP, data: { n: NEWER_MARK_NAME_CODE } },
    { type: LOCAL_MARK_ITEM_TYPE, timestamp: LOCAL_PATH_TIMESTAMP, data: { f: "/srv/local.md" } }
]);
assert.deepEqual(plain(Shada.records(bytesOf(virtual)).map((record) => record.path)), ["/srv/local.md"]);

// The list keeps only the newest entries within the declared limit.
const many = [];
for (let index = 0; index < Constants.MAX_PER_LIST + OVERFLOW_ITEM_COUNT; index++)
    many.push({
        type: LOCAL_MARK_ITEM_TYPE,
        timestamp: OVERFLOW_FIRST_TIMESTAMP + index,
        data: { f: "/srv/item-" + index }
    });
const limited = Shada.records(bytesOf(encodeShada(many)));
assert.equal(limited.length, Constants.MAX_PER_LIST);
assert.equal(limited[0].path, "/srv/item-" + (Constants.MAX_PER_LIST + OVERFLOW_ITEM_COUNT - 1));

// Damaged input throws a parse error instead of returning partial history.
const truncated = encodeItem(LOCAL_MARK_ITEM_TYPE, 1, { f: "/srv/x" }).subarray(0, TRUNCATED_ITEM_BYTE_COUNT);
assertParseError(() => Shada.records(bytesOf(truncated)), "truncated item");
const badLength = Buffer.from(
    encodeValue(LOCAL_MARK_ITEM_TYPE).concat(
        encodeValue(1),
        encodeValue(OVERSIZED_ITEM_LENGTH),
        encodeValue({ f: "/x" })
    )
);
assertParseError(() => Shada.records(bytesOf(badLength)), "item length beyond the data");
const badUtf8 = Buffer.from(
    encodeValue(LOCAL_MARK_ITEM_TYPE).concat(
        encodeValue(1),
        encodeValue(INVALID_ENCODING_ITEM_LENGTH),
        [0xa2, 0xc3, 0x28]
    )
);
assertParseError(() => Shada.records(bytesOf(badUtf8)), "invalid UTF-8 in a path");

// Bytes over the size limit are refused before they are parsed.
assertParseError(() => Shada.records(new Array(Constants.MAX_SHADA_BYTES + 1).fill(0)), "oversized ShaDa file");

// The decoder reads all MessagePack forms that ShaDa items use, and refuses nesting beyond the depth limit.
assert.deepEqual(MessagePack.decodeValue([0xc3]), true);
assert.deepEqual(MessagePack.decodeValue([0xd0, 0xff]), -1);
assert.deepEqual(MessagePack.decodeValue([0xcd, 0x01, 0x00]), UNSIGNED_SIXTEEN_BIT_TEST_VALUE);
assert.deepEqual(MessagePack.decodeValue([0xa1, 0x61]), "a");
assert.deepEqual(plain(MessagePack.decodeValue([0x92, 0x01, 0x02])), [1, 2]);
assert.equal(MessagePack.decodeValue([0xc4, 0x02, 0x61, 0x62]), "ab");
assert.deepEqual(plain(MessagePack.decodeValue([0x81, 0xa1, 0x66, 0x01])), { f: 1 });
let deep = [0x01];
for (let level = 0; level < DEEP_NESTING_LEVEL_COUNT; level++) deep = [0x91].concat(deep);
assertParseError(() => MessagePack.decodeValue(deep), "nesting beyond the depth limit");
console.log("NeoVimShada tests passed");
