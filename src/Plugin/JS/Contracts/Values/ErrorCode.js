// ErrorCode.js - Name the codes that a PluginError carries, so callers can tell a configuration problem from a damaged file.
// Rules: Pure value domain: no QML types, no logging, no throwing; an unknown value gives false from isValid. The code strings are part of the error contract and must not change.
.pragma library

// The provider's declaration, settings, or executable is wrong and the user must fix it.

var ProviderConfig = "providerConfig";
// An IDE's history data could not be read or was damaged.
var Parse = "parse";
var values = Object.freeze([ProviderConfig, Parse]);

// Return true when the value is one of the known error codes.
function isValid(value) {
    return values.indexOf(value) >= 0;
}
