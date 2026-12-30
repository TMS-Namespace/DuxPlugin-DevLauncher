// Comparison.js - Name how a provider field's value is matched against another value: the whole value, or only its file name.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid.
.pragma library

// The two values must be identical.

var Exact = "exact";
// The two values match when their file names (the part after the last slash) are identical.
var Basename = "basename";
var values = Object.freeze([Exact, Basename]);

// Return true when the value is one of the declarable comparisons.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
