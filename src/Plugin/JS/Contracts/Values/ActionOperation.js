// ActionOperation.js - Name the operations that a result action carries back to the launcher.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid. The launcher, not this module, decides what each operation does.
.pragma library

// Open the item with an IDE provider chosen by the action.

var Provider = "provider";
// Open the item with the desktop's default application.
var System = "system";
// Open the item's folder, or the containing folder, in the desktop file browser.
var Location = "location";
// Copy the item's path to the clipboard.
var Copy = "copy";
// Show the details window for the item.
var Details = "details";
var values = Object.freeze([Provider, System, Location, Copy, Details]);

// Return true when the value is one of the known action operations.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
