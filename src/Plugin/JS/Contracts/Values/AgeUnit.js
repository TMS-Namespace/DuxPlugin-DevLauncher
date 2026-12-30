// AgeUnit.js - Name the supported calendar units for result age filtering.
// Rules: Pure value domain: only the units listed here are valid; an unknown unit gives false or an empty label.
.pragma library

var Days = "days";
var Weeks = "weeks";
var Months = "months";
var Years = "years";
var values = Object.freeze([Days, Weeks, Months, Years]);

// Accept only units offered by the settings dropdown.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
// Return the unit name with a capital first letter, or an empty string for an unknown unit.
function label(value) {
    return isValid(value) ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}
