// ActionRules.js - Describe result actions and format details for Dux surfaces.
// Rules: Only describes actions and builds text, and never runs an action. A remote item gets no system-default or folder actions.
.pragma library
.import "../Files/PathRules.js" as PathRules
.import "../../Contracts/Values/ResourceType.js" as ResourceType
.import "../../Contracts/Values/ActionOperation.js" as ActionOperation
.import "../../Contracts/Values/ResourceKind.js" as ResourceKind

// The icon names of the copy and details actions, which both the remote and the local action lists show.

var COPY_ICON_NAME = "content_copy";
var INFO_ICON_NAME = "info";

// Offer each configured installation by alias and the appropriate desktop folder action.
function actions(item, providers) {
    if (!item || !item.path) return [];
    const remote = PathRules.resourceType(item.path) === ResourceType.Remote;
    const sources = Array.isArray(item.sourceProviders) ? item.sourceProviders : [];
    const choices = (providers || [])
        .filter(function (provider) {
            return !remote || sources.includes(provider.id);
        })
        .map(function (provider) {
            return {
                text: "Open with " + provider.name,
                icon: "code",
                operation: ActionOperation.Provider,
                provider: provider.id
            };
        });
    if (remote)
        return choices.concat([
            { text: "Copy path", icon: COPY_ICON_NAME, operation: ActionOperation.Copy },
            { text: "Details", icon: INFO_ICON_NAME, operation: ActionOperation.Details }
        ]);
    const isFolder = item.kind === ResourceKind.Folder || item.kind === ResourceKind.Repository;
    return choices.concat([
        { text: "Open with system default", icon: "open_in_new", operation: ActionOperation.System },
        {
            text: isFolder ? "Open folder" : "Open containing folder",
            icon: "folder_open",
            operation: ActionOperation.Location,
            path: isFolder ? item.path : PathRules.parentDirectory(item.path)
        },
        { text: "Copy path", icon: COPY_ICON_NAME, operation: ActionOperation.Copy },
        { text: "Details", icon: INFO_ICON_NAME, operation: ActionOperation.Details }
    ]);
}

// Format a valid UTC timestamp without letting damaged metadata break the details action.
function timestamp(value) {
    const milliseconds = Number(value);
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) return "Unavailable";
    const date = new Date(milliseconds);
    return Number.isFinite(date.getTime()) ? date.toISOString() : "Unavailable";
}

// Show real file modification time separately from approximate IDE history recency.
function details(item, modifiedAt) {
    const sources = Array.isArray(item.sources) && item.sources.length ? item.sources.join(", ") : "Unknown";
    const modified = timestamp(modifiedAt);
    const providerHistoryDate = timestamp(item.openedAt);
    const recent = timestamp(item.recent);
    return (
        "Path: " +
        item.path +
        "\nSource: " +
        sources +
        "\nModified: " +
        modified +
        "\nProvider history date (approx.): " +
        providerHistoryDate +
        "\nLast recorded use (approx.): " +
        recent +
        "\nDev Launcher opens: " +
        (Number(item.count) || 0)
    );
}
