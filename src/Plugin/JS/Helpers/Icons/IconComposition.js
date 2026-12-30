// IconComposition.js - Place IDE badges, the Git marker, and the remote marker on an icon's corners as one SVG from prebuilt pieces.
// Rules: Pure SVG composition: no QML types, no logging, no I/O. A composition only reads pieces built ahead of time, and never builds one.
.pragma library
.import "./BadgeColorRules.js" as BadgeColorRules
.import "../Constants.js" as Constants
.import "./IconConstants.js" as IconConstants
.import "./IconCorners.js" as IconCorners
.import "./IconImage.js" as IconImage
.import "./IconPieces.js" as IconPieces

// The xlink namespace that composed icons declare for the images they embed.

var XLINK_NAMESPACE_URL = "http://www.w3.org/1999/xlink";

// Place IDE badges in corners, the Git badge in the next free corner, and the remote marker in the next free corner after that.
// Returns the SVG and whether every piece was ready; an incomplete icon is still drawn, but the caller must not remember it.
// request.basePath and request.baseSvg: the base icon; request.badgePaths: the badge files; request.repository, request.remote: the markers; request.pieces: the prebuilt pieces.
function composite(request) {
    const { basePath, badgePaths, baseSvg, repository, remote, pieces } = request;
    const paths = Array.isArray(badgePaths) ? badgePaths : badgePaths ? [badgePaths] : [];
    const store = pieces || { values: {} };
    const light = BadgeColorRules.lightBase(baseSvg);
    const taken = [];
    let complete = true;
    let badges = "";
    for (let index = 0; index < paths.length && index < Constants.maxSourceBadges; index++) {
        const corner = IconCorners.badgeCorner(index, paths.length, repository);
        taken.push(corner);
        const piece = store.values[IconPieces.badgeKey(light, corner, paths[index])];
        if (piece === undefined) complete = false;
        else badges += piece;
    }
    let marker = "";
    const git = repository ? IconCorners.gitCorner(paths.length) : null;
    if (git) {
        taken.push(git);
        const piece = store.values[IconPieces.markerKey("git", light, git)];
        if (piece === undefined) complete = false;
        else marker += piece;
    }
    const remoteSlot = remote ? IconCorners.remoteCorner(taken) : null;
    if (remoteSlot) {
        const piece = store.values[IconPieces.markerKey("remote", light, remoteSlot)];
        if (piece === undefined) complete = false;
        else marker += piece;
    }
    const size = IconCorners.BASE_ICON_SIZE;
    const svg =
        '<svg xmlns="' +
        IconConstants.SVG_NAMESPACE_URL +
        '" xmlns:xlink="' +
        XLINK_NAMESPACE_URL +
        '" width="' +
        size +
        '" height="' +
        size +
        '" viewBox="0 0 ' +
        size +
        " " +
        size +
        '">' +
        IconImage.imageElement({ path: basePath, svgText: baseSvg, x: 0, y: 0, size: size }) +
        badges +
        marker +
        "</svg>";
    return { icon: "svg:data:image/svg+xml," + encodeURIComponent(svg), complete: complete };
}
