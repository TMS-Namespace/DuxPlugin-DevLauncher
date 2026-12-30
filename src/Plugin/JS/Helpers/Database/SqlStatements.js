// SqlStatements.js - Pick one named statement out of a .sql file that holds several statements.
// Rules: Pure text reading: a statement starts at a line `-- @query <name>` and runs to the next such line; no I/O, no logging.
.pragma library

// The text that opens a named statement on its own line.

var MARKER_PREFIX = "-- @query ";
// The line break that ends a marker line and separates statements.
var LINE_BREAK = "\n";

// Return the statement with the given name, without its marker line, or an empty string when the file does not hold it.
function statementNamed(text, name) {
    const marker = LINE_BREAK + MARKER_PREFIX + name + LINE_BREAK;
    const padded = LINE_BREAK + text + LINE_BREAK;
    const start = padded.indexOf(marker);
    if (start < 0) return "";
    const bodyStart = start + marker.length;
    const nextMarker = padded.indexOf(LINE_BREAK + MARKER_PREFIX, bodyStart);
    const bodyEnd = nextMarker < 0 ? padded.length : nextMarker;
    return padded.slice(bodyStart, bodyEnd).trim();
}
