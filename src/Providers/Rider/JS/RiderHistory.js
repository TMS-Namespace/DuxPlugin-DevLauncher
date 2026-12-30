// RiderHistory.js - Parse bounded JetBrains recent-solution XML without executing markup or resolving entities externally.
// Rules: Pure XML reader: throws PluginError on damaged or oversized input and never resolves external entities; no QML types or logging.
.pragma library
.import "../../../Plugin/JS/Contracts/PluginError.js" as PluginError
.import "../../../Plugin/JS/Contracts/Values/ErrorCode.js" as ErrorCode
.import "../../../Plugin/JS/Helpers/Files/PathRules.js" as PathRules
.import "./RiderConstants.js" as Constants
.import "./RiderXml.js" as RiderXml
.import "../../../Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
.import "../../../Plugin/JS/Contracts/Values/ResourceType.js" as ResourceType

// The most recent projects that one history file may list; a file with more is refused as too large.

var MAX_HISTORY_ENTRIES = 2000;

// Rider writes the user's home folder as this placeholder; its length is where the rest of the path starts.
var USER_HOME_PLACEHOLDER = "$USER_HOME$";
// The XML element names of a recent project: the component that holds the manager, each entry, and each option.
var COMPONENT_ELEMENT = "component";
var ENTRY_ELEMENT = "entry";
var OPTION_ELEMENT = "option";

// Normalize local recent entries and their actual Rider project-open times.
function records(text, home, properties) {
    const xml = String(text || "");
    if (!xml || RiderXml.byteLength(xml) > Constants.MAX_HISTORY_BYTES || /<!DOCTYPE/i.test(xml))
        throw new PluginError.PluginError(
            ErrorCode.Parse,
            "Could not read Rider history.",
            "Empty, oversized, or unsupported XML"
        );
    const token =
        /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/?[A-Za-z_:][^<>"']*(?:"[^"]*"[^<>"']*|'[^']*'[^<>"']*)*>/g;
    const stack = [];
    const result = [];
    let current = null;
    let previousEnd = 0;
    let foundComponent = false;
    let match;
    while ((match = token.exec(xml))) {
        if (xml.slice(previousEnd, match.index).includes("<"))
            throw new PluginError.PluginError(
                ErrorCode.Parse,
                "The Rider history file is damaged.",
                "Invalid XML markup"
            );
        previousEnd = token.lastIndex;
        const tag = match[0];
        if (tag.startsWith("<?") || tag.startsWith("<!--") || tag.startsWith("<![CDATA[")) continue;
        const closing = tag.startsWith("</");
        const name = /^<\/?([A-Za-z_:][\w:.-]*)/.exec(tag)[1];
        if (closing) {
            if (!stack.length || stack.pop().name !== name)
                throw new PluginError.PluginError(
                    ErrorCode.Parse,
                    "The Rider history file is damaged.",
                    "Unbalanced XML"
                );
            if (name === ENTRY_ELEMENT && current && stack.length === current.depth) {
                const source =
                    current.path === USER_HOME_PLACEHOLDER
                        ? home
                        : current.path.startsWith(USER_HOME_PLACEHOLDER + "/")
                          ? home + current.path.slice(USER_HOME_PLACEHOLDER.length)
                          : current.path;
                const path = PathRules.resourcePath(source);
                // Rider's command line only accepts local paths; do not publish an unlaunchable remote URI.
                if (path && PathRules.resourceType(path) === ResourceType.Remote) {
                    current = null;
                    continue;
                }
                if (path && result.length >= MAX_HISTORY_ENTRIES)
                    throw new PluginError.PluginError(
                        ErrorCode.Parse,
                        "The Rider history file is too large to read.",
                        "Too many recent projects"
                    );
                if (path)
                    result.push({
                        path: path,
                        kind: /\.(slnx?|csproj|fsproj|vbproj)$/i.test(path) ? ResourceKind.File : ResourceKind.Folder,
                        provider: properties.providerId,
                        providerName: properties.name,
                        openedAt: current.openedAt,
                        recent: current.openedAt
                    });
                current = null;
            }
            continue;
        }
        const data = RiderXml.attributes(tag);
        if (name === COMPONENT_ELEMENT && data.name === "RiderRecentProjectsManager") foundComponent = true;
        if (
            name === ENTRY_ELEMENT &&
            !current &&
            stack.some(function (item) {
                return item.name === COMPONENT_ELEMENT && item.data.name === "RiderRecentProjectsManager";
            }) &&
            stack.some(function (item) {
                return item.name === OPTION_ELEMENT && item.data.name === "additionalInfo";
            }) &&
            data.key
        )
            current = { path: data.key, openedAt: 0, depth: stack.length };
        if (name === OPTION_ELEMENT && current && data.name === "projectOpenTimestamp")
            current.openedAt = Math.max(0, Number(data.value) || 0);
        if (!tag.endsWith("/>")) stack.push({ name: name, data: data });
    }
    if (!foundComponent || stack.length || xml.slice(previousEnd).includes("<"))
        throw new PluginError.PluginError(ErrorCode.Parse, "The Rider history file is damaged.", "Incomplete XML");
    return result;
}

// Merge the records of all history files into one per path. The same path can occur in several versioned histories,
// so the record with the latest recorded opening date is kept.
function merge(records) {
    const entries = Object.create(null);
    for (const record of records || []) {
        const previous = entries[record.path];
        if (!previous || record.openedAt > previous.openedAt) entries[record.path] = record;
    }
    return Object.keys(entries).map(function (path) {
        return entries[path];
    });
}
