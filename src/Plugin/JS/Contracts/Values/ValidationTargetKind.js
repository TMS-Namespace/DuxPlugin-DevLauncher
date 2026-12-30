// ValidationTargetKind.js - Name the kinds of path that a provider asks the plugin to check: a folder or a file.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid. This is separate from FieldKind because a check can target a file that no field declares.
.pragma library

// A folder that must be readable and searchable.

var Directory = "directory";
// A file that must be readable.
var File = "file";
var values = Object.freeze([Directory, File]);

// Return true when the value is one of the checkable path kinds.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
