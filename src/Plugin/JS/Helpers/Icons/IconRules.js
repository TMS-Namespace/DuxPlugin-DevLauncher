// IconRules.js - Choose launcher icon descriptors from Dux file metadata.
// Rules: Pure icon descriptor choice: no QML types, no logging, no I/O; the SVG composition lives in IconComposition.js.
.pragma library
.import "./IconComposition.js" as IconComposition
.import "../../Contracts/Values/ResourceKind.js" as ResourceKind

// The themed folder icon, which has the same name as the folder kind.

var FOLDER_ICON_NAME = ResourceKind.Folder;
// The themed fallback name for a generic file.
var GENERIC_TEXT_ICON_NAME = "text-x-generic";
// The icon types: a Material symbol name, or a path or file name of an image.
var MATERIAL_ICON_TYPE = "material";
var IMAGE_ICON_TYPE = "image";

// The items that the icon prefetch needs, read from the cache entries: each path, its kind, and the IDE ids that reported it.
function prefetchItems(entries) {
    return entries.map(function (entry) {
        const sourceProviders = entry.sources.map(function (source) {
            return source.id;
        });
        return {
            path: entry.path,
            kind: entry.kind,
            sourceProviders: sourceProviders,
            sourceProvider: sourceProviders[0] || ""
        };
    });
}

// Prefer the file service's icon, then choose a themed fallback for each item kind.
function iconCandidates(kind, iconName) {
    const candidates = iconName ? [iconName] : [];
    if (kind === ResourceKind.Repository || kind === ResourceKind.Folder) candidates.push(FOLDER_ICON_NAME);
    else if (kind === ResourceKind.Workspace) candidates.push(GENERIC_TEXT_ICON_NAME, FOLDER_ICON_NAME);
    else candidates.push(GENERIC_TEXT_ICON_NAME, "application-octet-stream");
    return candidates.filter(function (name, index) {
        return candidates.indexOf(name) === index;
    });
}

// Choose the icon descriptor for one launcher item: a composed SVG when badges or markers apply, otherwise the plain icon.
// request.kind, request.iconName, request.remote: the item; request.resolvedIconPath, request.baseSvg: its base icon; request.badgeIconPath: badge files; request.pieces: prebuilt pieces.
function descriptor(request) {
    const { kind, iconName, resolvedIconPath, badgeIconPath, baseSvg, remote, pieces } = request;
    const hasBadges = Array.isArray(badgeIconPath) ? badgeIconPath.length > 0 : !!badgeIconPath;
    const remoteItem = remote === true;
    // Use a themed folder with a branch badge for repositories.
    if (kind === ResourceKind.Repository) {
        if (resolvedIconPath)
            return composed({ resolvedIconPath, badgeIconPath, baseSvg, repository: true, remote: remoteItem, pieces });
        return { icon: "material:account_tree", iconType: MATERIAL_ICON_TYPE, complete: true };
    }
    if ((hasBadges || remoteItem) && resolvedIconPath)
        return composed({ resolvedIconPath, badgeIconPath, baseSvg, repository: false, remote: remoteItem, pieces });
    if (iconName) return { icon: iconName, iconType: IMAGE_ICON_TYPE, complete: true };
    if (kind === ResourceKind.Folder) return { icon: FOLDER_ICON_NAME, iconType: IMAGE_ICON_TYPE, complete: true };
    if (kind === ResourceKind.Workspace)
        return { icon: "material:workspaces", iconType: MATERIAL_ICON_TYPE, complete: true };
    return { icon: "material:description", iconType: MATERIAL_ICON_TYPE, complete: true };
}

// Compose an icon with its badges and markers, keeping whether every prebuilt piece it needed was ready.
// request.resolvedIconPath, request.baseSvg: the base icon; request.badgeIconPath: badge files; request.repository, request.remote: the markers; request.pieces: prebuilt pieces.
function composed(request) {
    const { resolvedIconPath, badgeIconPath, baseSvg, repository, remote, pieces } = request;
    const result = IconComposition.composite({
        basePath: resolvedIconPath,
        badgePaths: badgeIconPath,
        baseSvg,
        repository,
        remote,
        pieces
    });
    return { icon: result.icon, iconType: IMAGE_ICON_TYPE, complete: result.complete };
}
