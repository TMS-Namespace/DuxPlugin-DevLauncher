// VSCodeHistoryPayload.test.js - Check SQLite and JSON history decoding.
// Rules: Test: broken or oversized history must throw, with the size limit counted in UTF-8 bytes and taken from the provider constants.

const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const errorCodes = source("Contracts/Values/ErrorCode.js");
const payload = source("Providers/VSCode/JS/VSCodeHistoryPayload.js");
// The characters kept clear of the size limit in the multibyte fixture, so its character count stays under the limit.
const MULTIBYTE_FIXTURE_CHARACTER_MARGIN = 10;
// The UTF-8 bytes in the ASCII text "abc", one byte per letter.
const SIMPLE_TEXT_BYTE_COUNT = 3;
// The UTF-8 bytes in the euro sign, which takes three bytes.
const EURO_SIGN_BYTE_COUNT = 3;
// The UTF-8 bytes in one emoji, which is a surrogate pair that takes four bytes.
const EMOJI_BYTE_COUNT = 4;
assert.equal(payload.decode('{"entries":[1]}', "unused", "sqlite").entries.length, 1);
assert.equal(
    payload.decode('{"history.recentlyOpenedPathsList":{"entries":[1]}}', "history.recentlyOpenedPathsList", "json")
        .entries.length,
    1
);
assert.throws(() => payload.decode("broken", "key", "sqlite"));
// An oversize JSON history file is refused with a friendly parse error instead of being parsed.
const oversizeText = "{" + "a".repeat(source("Providers/VSCode/JS/VSCodeConstants.js").MAX_HISTORY_BYTES) + "}";
assert.throws(
    () => payload.decode(oversizeText, "openedPathsList", "json"),
    (error) => error.code === errorCodes.Parse && error.userMessage.includes("too large")
);
// The size limit counts UTF-8 bytes, not characters: 'é' is two bytes, so a multibyte file just over the limit is refused as too large.
const limit = source("Providers/VSCode/JS/VSCodeConstants.js").MAX_HISTORY_BYTES;
const multibyteOver =
    '{"k":"' +
    "é".repeat(Math.floor((limit - MULTIBYTE_FIXTURE_CHARACTER_MARGIN) / 2) + MULTIBYTE_FIXTURE_CHARACTER_MARGIN) +
    '"}';
assert.ok(
    multibyteOver.length < limit && payload.utf8ByteLength(multibyteOver) > limit,
    "the fixture must be under the limit in characters and over it in bytes"
);
assert.throws(
    () => payload.decode(multibyteOver, "openedPathsList", "json"),
    (error) => error.code === errorCodes.Parse && error.userMessage.includes("too large")
);
// Bytes of common characters, a surrogate pair, and an empty text.
assert.equal(payload.utf8ByteLength("abc"), SIMPLE_TEXT_BYTE_COUNT);
assert.equal(payload.utf8ByteLength("é"), 2);
assert.equal(payload.utf8ByteLength("€"), EURO_SIGN_BYTE_COUNT);
assert.equal(payload.utf8ByteLength("😀"), EMOJI_BYTE_COUNT);
assert.equal(payload.utf8ByteLength(""), 0);
