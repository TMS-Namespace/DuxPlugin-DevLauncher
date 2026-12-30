// ScanPlaceholderRules.js - Describe the single row the launcher shows while the first scan has no cached items to list.
// Rules: The placeholder has no path, so every action on it does nothing, and it is never written to the recent-items cache.
.pragma library
.import "../../Contracts/Values/ResourceKind.js" as ResourceKind

// The placeholder shows for the whole of a scan that started with no cached list; only its publish removes it.
// A cached item that appears during that scan does not replace the placeholder.

function shows(scanReplacesEmptyList) {
    return scanReplacesEmptyList === true;
}

// Build the one placeholder row. A host row cannot animate, so the icon is a static progress symbol.
function item() {
    return {
        id: "scanning",
        name: "Scanning for recent items...",
        kind: ResourceKind.Placeholder,
        comment: "Reading IDE history and folders. Recent items appear here when the scan finishes.",
        action: "",
        icon: "material:progress_activity",
        iconType: "material",
        categories: ["Dev Launcher"]
    };
}
