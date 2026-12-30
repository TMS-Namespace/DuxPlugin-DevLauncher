// FieldKind.js - Name the kinds of setting field a provider declares: an executable file or a data folder.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid.
.pragma library

// A field that holds the IDE executable, opened with a file chooser.

var Executable = "executable";
// A field that holds a folder, opened with a folder chooser.
var Directory = "directory";
var values = Object.freeze([Executable, Directory]);

// Return true when the value is one of the declarable field kinds.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
