// IconPieces.js - Build the reusable SVG pieces of badges and markers for every corner and both base brightnesses, and forget the ones no longer used.
// Rules: Pure SVG building: no QML types, no logging, no I/O. Pieces are built ahead of time, so a composition only reads them.
.pragma library
.import "./BadgeAppearanceRules.js" as BadgeAppearanceRules
.import "../Constants.js" as Constants
.import "./IconConstants.js" as IconConstants
.import "./IconCorners.js" as IconCorners
.import "./IconImage.js" as IconImage

// The space left between a badge's surface and the image drawn inside it.

var SOURCE_BADGE_PADDING = 1;

// Stand-in base icons for the two brightnesses. A badge surface or marker depends only on whether the base is light, so a piece
// built against a stand-in is the same piece that a real base of that brightness would give.
var lightStandIn = standInIcon("#ffffff");
var darkStandIn = standInIcon("#000000");

// Build a plain square icon of one fill colour at the base icon size.
function standInIcon(fill) {
    return (
        '<svg xmlns="' +
        IconConstants.SVG_NAMESPACE_URL +
        '" viewBox="0 0 ' +
        IconCorners.BASE_ICON_SIZE +
        " " +
        IconCorners.BASE_ICON_SIZE +
        '"><rect width="' +
        IconCorners.BASE_ICON_SIZE +
        '" height="' +
        IconCorners.BASE_ICON_SIZE +
        '" fill="' +
        fill +
        '"/></svg>'
    );
}

// The key of one piece: an IDE badge depends on its file, its corner, and the base's brightness; a marker on the last two.
function badgeKey(light, corner, path) {
    return ["badge", light, corner.left, corner.top, path].join("|");
}
// The key of one marker piece: its kind (Git or remote), the base's brightness, and its corner.
function markerKey(kind, light, corner) {
    return [kind, light, corner.left, corner.top].join("|");
}

// Build one IDE badge piece: its surface, then its image inside it.
function badgePiece(standIn, corner, path, content) {
    const size = Constants.sourceBadgeSize;
    const padding = SOURCE_BADGE_PADDING;
    return (
        BadgeAppearanceRules.surfaceAt(standIn, corner.left, corner.top, size) +
        IconImage.imageElement({
            path,
            svgText: content,
            x: corner.left + padding,
            y: corner.top + padding,
            size: size - padding * 2
        })
    );
}

// Build the pieces of one IDE badge file for every corner and both brightnesses, once its SVG content is known.
function prepareBadge(pieces, path, content) {
    for (const light of [true, false])
        for (const corner of IconCorners.cornerSlots())
            pieces.values[badgeKey(light, corner, path)] = badgePiece(
                light ? lightStandIn : darkStandIn,
                corner,
                path,
                content
            );
}

// Forget the pieces of a badge file that no provider uses any more.
function dropBadge(pieces, path) {
    for (const key of Object.keys(pieces.values)) if (key.endsWith("|" + path)) delete pieces.values[key];
}

// Build the Git and remote marker pieces for every corner and both brightnesses. They do not depend on any IDE, so they are built once.
function prepareMarkers(pieces) {
    const size = Constants.sourceBadgeSize;
    for (const light of [true, false]) {
        const standIn = light ? lightStandIn : darkStandIn;
        for (const corner of IconCorners.cornerSlots()) {
            pieces.values[markerKey("git", light, corner)] = BadgeAppearanceRules.gitMarkerAt(
                standIn,
                corner.left,
                corner.top,
                size
            );
            pieces.values[markerKey("remote", light, corner)] = BadgeAppearanceRules.remoteMarkerAt(
                standIn,
                corner.left,
                corner.top,
                size
            );
        }
    }
}
