// ProviderIdentity.js - Create and check stable GUIDs for configured IDE installations, folders, and recent items.
// Rules: Identifiers are version 4 UUIDs, never display text. Creation tries a limited number of times and then throws PluginError.
.pragma library
.import "../../Contracts/PluginError.js" as PluginError
.import "../../Contracts/Values/ErrorCode.js" as ErrorCode

// Radix of the hexadecimal digits that make up a UUID.

var HEX_RADIX = 16;
// A UUID body has this many hexadecimal digits, shown in five dash-separated groups.
var UUID_DIGIT_COUNT = 32;
// Digit counts of the five UUID groups, in order: the first group has eight digits, each of the three short groups has
// four, and the last group has twelve.
var UUID_FIRST_GROUP_DIGITS = 8;
var UUID_SHORT_GROUP_DIGITS = 4;
var UUID_LAST_GROUP_DIGITS = 12;
var UUID_GROUP_DIGIT_COUNTS = [
    UUID_FIRST_GROUP_DIGITS,
    UUID_SHORT_GROUP_DIGITS,
    UUID_SHORT_GROUP_DIGITS,
    UUID_SHORT_GROUP_DIGITS,
    UUID_LAST_GROUP_DIGITS
];
// The digit that marks a version 4 UUID, and the position where it is written.
var VERSION_DIGIT_INDEX = 12;
var VERSION_FOUR_DIGIT = "4";
// The variant digit sits at this position; its two low bits are random and its high bits are set to the variant pattern.
var VARIANT_DIGIT_INDEX = 16;
var VARIANT_RANDOM_MASK = 3;
var VARIANT_PATTERN_BITS = 8;
// The character class of the variant digit: the values 8, 9, a and b that a version 4 UUID may hold there.
var VARIANT_DIGIT_CLASS = "[89ab]";
// How many random values are tried before creation gives up on finding an unused identifier.
var MAX_CREATE_ATTEMPTS = 8;

// Build the pattern of one run of hexadecimal digits with the given count.
function hexRun(count) {
    return "[\\da-f]{" + count + "}";
}

// The pattern of a UUID: five groups, where the third starts with the version digit and the fourth with the variant class.
var UUID_PATTERN = new RegExp(
    "^" +
        [
            hexRun(UUID_FIRST_GROUP_DIGITS),
            hexRun(UUID_SHORT_GROUP_DIGITS),
            VERSION_FOUR_DIGIT + hexRun(UUID_SHORT_GROUP_DIGITS - 1),
            VARIANT_DIGIT_CLASS + hexRun(UUID_SHORT_GROUP_DIGITS - 1),
            hexRun(UUID_LAST_GROUP_DIGITS)
        ].join("-") +
        "$"
);

// Check the stored UUID format without relying on the installation's display name.
function valid(value) {
    return typeof value === "string" && UUID_PATTERN.test(value);
}

// Join the digits into one dash-separated UUID text, cutting each group by its digit count.
function formatUuid(digits) {
    let value = "";
    let start = 0;
    for (const count of UUID_GROUP_DIGIT_COUNTS) {
        value += (start ? "-" : "") + digits.slice(start, start + count).join("");
        start += count;
    }
    return value;
}

// Give a new stored object, such as an installation or a recent item, a unique version 4 UUID.
function create(existingIds) {
    const used = existingIds || [];
    for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt++) {
        const digits = [];
        for (let index = 0; index < UUID_DIGIT_COUNT; index++)
            digits.push(Math.floor(Math.random() * HEX_RADIX).toString(HEX_RADIX));
        digits[VERSION_DIGIT_INDEX] = VERSION_FOUR_DIGIT;
        digits[VARIANT_DIGIT_INDEX] = (
            (parseInt(digits[VARIANT_DIGIT_INDEX], HEX_RADIX) & VARIANT_RANDOM_MASK) |
            VARIANT_PATTERN_BITS
        ).toString(HEX_RADIX);
        const value = formatUuid(digits);
        if (!used.includes(value)) return value;
    }
    throw new PluginError.PluginError(
        ErrorCode.ProviderConfig,
        "Could not create a unique IDE identifier. Try again.",
        "UUID collision"
    );
}
