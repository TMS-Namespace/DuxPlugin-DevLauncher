// ResourceType.js - Name the kinds of location that a history path can point to: local, remote, or a network share.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid.
.pragma library

// A path on this machine's own disk.

var Local = "local";
// A URI for a remote IDE resource, such as an SSH or container location.
var Remote = "remote";
// A path on a mounted network share.
var Share = "share";
var values = Object.freeze([Local, Remote, Share]);

// Return true when the value is one of the known resource types.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
