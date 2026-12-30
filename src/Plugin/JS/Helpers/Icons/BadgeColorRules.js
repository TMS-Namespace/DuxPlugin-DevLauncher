// BadgeColorRules.js - Choose the ink colour for a badge from the brightness of the icon beneath it.
// Rules: Pure colour arithmetic on SVG text: no QML types, no logging, no I/O. The colours are hard-coded on purpose; Theme colours are not used.
.pragma library

// Design note for the badge colours below (#111820 and #ffffff). They are hard-coded on purpose, and Theme colours
// are not used. A badge must stand out from the file or folder icon it is drawn over, and theme colours could match
// that icon. Each badge is therefore drawn in two variants ahead of time, one for a light base and one for a dark base,
// and both are cached. At display time the variant is chosen from the brightness of the base icon, so no colour is
// computed per result, which keeps drawing fast.
// The two ink colours: the dark ink is drawn on a light base, and the light ink on a dark base.

var DARK_INK = "#111820";
var LIGHT_INK = "#ffffff";
// Hexadecimal text: a short colour has one digit per channel, which is doubled, and each channel has two digits.
var SHORT_HEX_LENGTH = 3;
var HEX_RADIX = 16;
var HEX_CHANNEL_WIDTH = 2;
var CHANNEL_MAX_VALUE = 255;
// The sRGB transfer curve that turns a channel into linear light.
var SRGB_LINEAR_LIMIT = 0.04045;
var SRGB_LINEAR_DIVISOR = 12.92;
var SRGB_OFFSET = 0.055;
var SRGB_SCALE = 1.055;
var SRGB_EXPONENT = 2.4;
// The Rec. 709 weights of the red, green and blue channels in relative luminance.
var LUMINANCE_RED_WEIGHT = 0.2126;
var LUMINANCE_GREEN_WEIGHT = 0.7152;
var LUMINANCE_BLUE_WEIGHT = 0.0722;
// Luminance at or above this value counts as a light base.
var LIGHT_BASE_LUMINANCE = 0.42;

// Estimate the base icon's brightness from its first explicit hexadecimal fill.
function lightBase(svgText) {
    const match = String(svgText || "").match(/(?:fill\s*=\s*["']|fill\s*:\s*)(#[0-9a-f]{3}(?:[0-9a-f]{3})?)/i);
    if (!match) return true;
    const digits = match[1].slice(1);
    const hex =
        digits.length === SHORT_HEX_LENGTH
            ? digits
                  .split("")
                  .map(function (digit) {
                      return digit + digit;
                  })
                  .join("")
            : digits;
    const channels = [0, 1, 2].map(function (channel) {
        const offset = channel * HEX_CHANNEL_WIDTH;
        return parseInt(hex.slice(offset, offset + HEX_CHANNEL_WIDTH), HEX_RADIX) / CHANNEL_MAX_VALUE;
    });
    const linear = channels.map(function (channel) {
        return channel <= SRGB_LINEAR_LIMIT
            ? channel / SRGB_LINEAR_DIVISOR
            : Math.pow((channel + SRGB_OFFSET) / SRGB_SCALE, SRGB_EXPONENT);
    });
    return (
        linear[0] * LUMINANCE_RED_WEIGHT + linear[1] * LUMINANCE_GREEN_WEIGHT + linear[2] * LUMINANCE_BLUE_WEIGHT >=
        LIGHT_BASE_LUMINANCE
    );
}

// The ink colour that contrasts with the base icon.
function inkFor(svgText) {
    return lightBase(svgText) ? DARK_INK : LIGHT_INK;
}

// The ink colour drawn on the surface, which is the opposite of the surface colour.
function markerInk(svgText) {
    return lightBase(svgText) ? LIGHT_INK : DARK_INK;
}
