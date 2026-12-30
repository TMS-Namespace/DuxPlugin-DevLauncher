// TriggerRules.js - Check launcher prefix characters and active Dux trigger ownership.
// Rules: Returns an empty string for a usable trigger and a friendly reason otherwise. The caller supplies the current trigger owners.
.pragma library

// The longest trigger, in characters, that the launcher accepts.

var MAX_TRIGGER_CHARACTERS = 5;
// The surrogate ranges of UTF-16: a high surrogate followed by a low surrogate forms one character above the basic range.
var HIGH_SURROGATE_MIN = 0xd800;
var HIGH_SURROGATE_MAX = 0xdbff;
var LOW_SURROGATE_MIN = 0xdc00;
var LOW_SURROGATE_MAX = 0xdfff;
// The code point where supplementary characters begin, and the size of one surrogate step.
var SUPPLEMENTARY_BASE = 0x10000;
var SURROGATE_STEP = 0x400;
// Code points that a trigger may not contain, as inclusive ranges. The groups are: control characters and the space;
// the delete and no-break-space area; Unicode spaces and format characters; digits in several scripts; superscript
// digits; vulgar fractions; number forms; enclosed and circled numbers; fullwidth digits; mathematical digits.
// QML's JavaScript engine does not recognize Unicode numeric property escapes, so these ranges are listed by hand.
var BLOCKED_TRIGGER_RANGES = [
    [0, 0x20],
    [0x7f, 0xa0],
    [0x1680, 0x1680],
    [0x2000, 0x200f],
    [0x2028, 0x202f],
    [0x205f, 0x206f],
    [0x3000, 0x3000],
    [0xfeff, 0xfeff],
    [0x30, 0x39],
    [0x660, 0x669],
    [0x6f0, 0x6f9],
    [0x966, 0x96f],
    [0xb2, 0xb2],
    [0xb3, 0xb3],
    [0xb9, 0xb9],
    [0xbc, 0xbe],
    [0x2150, 0x2189],
    [0x2460, 0x24ff],
    [0xff10, 0xff19],
    [0x1d7ce, 0x1d7ff]
];

// Return the code point of one character, joining a surrogate pair into the full character.
function codePointOf(character) {
    const first = character.charCodeAt(0);
    const second = character.length > 1 ? character.charCodeAt(1) : 0;
    const isPair =
        first >= HIGH_SURROGATE_MIN &&
        first <= HIGH_SURROGATE_MAX &&
        second >= LOW_SURROGATE_MIN &&
        second <= LOW_SURROGATE_MAX;
    return isPair
        ? SUPPLEMENTARY_BASE + (first - HIGH_SURROGATE_MIN) * SURROGATE_STEP + second - LOW_SURROGATE_MIN
        : first;
}

// Report whether a code point falls inside any blocked range.
function isBlocked(code) {
    return BLOCKED_TRIGGER_RANGES.some(function (range) {
        return code >= range[0] && code <= range[1];
    });
}

// Return a friendly reason when a trigger cannot be used by this plugin.
function refusalReason(value, pluginId, pluginOwners, builtInOwners) {
    const trigger = typeof value === "string" ? value : "";
    const characters = Array.from(trigger);
    if (
        characters.length < 1 ||
        characters.length > MAX_TRIGGER_CHARACTERS ||
        characters.some(function (character) {
            return isBlocked(codePointOf(character));
        })
    )
        return "Use 1 to " + MAX_TRIGGER_CHARACTERS + " letters or symbols, with no numbers or spaces.";
    const pluginOwner = (pluginOwners || {})[trigger];
    if (pluginOwner && pluginOwner !== pluginId) return "This trigger is already used by another launcher plugin.";
    if ((builtInOwners || {})[trigger]) return "This trigger is already used by a built-in launcher plugin.";
    return "";
}
