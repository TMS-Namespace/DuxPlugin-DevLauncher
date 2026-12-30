// PluginError.js - Keep friendly provider errors separate from diagnostic details.
// Rules: Callers put only friendly, safe text in the user message; text from foreign errors goes into the details only. No QML types or logging.
.pragma library
.import "./Values/ErrorCode.js" as ErrorCode

// One error type crosses the JavaScript and QML boundary.

function PluginError(code, userMessage, details, field) {
    this.name = "PluginError";
    this.code = code;
    this.userMessage = userMessage;
    this.details = details || "";
    this.message = this.details ? userMessage + ": " + this.details : userMessage;
    this.retryable = false;
    this.field = field || "";
}
PluginError.prototype = Object.create(Error.prototype);
PluginError.prototype.constructor = PluginError;

// Hide foreign exception text from the user interface.
function from(value) {
    return value instanceof PluginError
        ? value
        : new PluginError(ErrorCode.Parse, "Could not read an IDE's recent history.", String(value));
}
