// ResourceKind.js - Name the kinds of launcher item: a file, a folder, a repository, a workspace file, or a scan placeholder.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid. Values are persisted in the cache, so they must not change.
.pragma library

// A plain file, such as a source file or an IDE history file.

var File = "file";
// A plain folder.
var Folder = "folder";
// A folder that holds version-control data.
var Repository = "repository";
// An IDE workspace definition file.
var Workspace = "workspace";
// The single row that the launcher shows while the first scan runs; it has no path.
var Placeholder = "placeholder";
var values = Object.freeze([File, Folder, Repository, Workspace, Placeholder]);

// Return true when the value is one of the known item kinds.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
