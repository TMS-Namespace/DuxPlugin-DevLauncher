// FileMetadataRules.js - Share MIME icon metadata by extension where appropriate.
// Rules: Builds keys from the path text only and never reads the file system. Only files with an extension may share a key.
.pragma library
.import "../../Contracts/Values/ResourceKind.js" as ResourceKind

// Keep extensionless files and folders path-specific.

function cacheKey(path, kind) {
    if (kind === ResourceKind.File) {
        const name = String(path).split("/").pop();
        const dot = name.lastIndexOf(".");
        if (dot > 0 && dot < name.length - 1) return "type:" + name.slice(dot + 1).toLowerCase();
    }
    return "path:" + path;
}
