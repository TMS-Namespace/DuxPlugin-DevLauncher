// IconCorners.js - Name the four corners of a base icon where a badge or marker may sit, and choose the corner of each one.
// Rules: Pure geometry on plain numbers: no QML types, no logging, no I/O. Every corner is inset from the base icon's edge by the badge inset.
.pragma library
.import "../Constants.js" as Constants

// The gap between a badge and the edge of the base icon, in the same units as the base icon size.

var SOURCE_BADGE_INSET = 2;

// The side of a base icon, in SVG units. Badges are placed against this square.
var BASE_ICON_SIZE = 64;

// The four corners a badge or marker may take, in the order a marker prefers them.
function cornerSlots() {
    const inset = SOURCE_BADGE_INSET;
    const far = BASE_ICON_SIZE - inset - Constants.sourceBadgeSize;
    return [
        { left: far, top: far },
        { left: inset, top: inset },
        { left: inset, top: far },
        { left: far, top: inset }
    ];
}

// The corner of one IDE badge: the first two take the right corners, the rest the left ones, alternating top and bottom.
function badgeCorner(index, count, repository) {
    const inset = SOURCE_BADGE_INSET;
    const far = BASE_ICON_SIZE - inset - Constants.sourceBadgeSize;
    const top = count === 1 ? (repository ? inset : far) : index % 2 ? far : inset;
    return { left: index < 2 ? far : inset, top: top };
}

// The corner of the Git marker on a repository, or null when IDE badges take every corner.
function gitCorner(count) {
    const inset = SOURCE_BADGE_INSET;
    const far = BASE_ICON_SIZE - inset - Constants.sourceBadgeSize;
    if (count <= 1) return { left: far, top: far };
    if (count < Constants.maxSourceBadges) return { left: inset, top: count === 2 ? inset : far };
    return null;
}

// The first corner that no badge or marker takes, or null when all four are taken.
function remoteCorner(taken) {
    return (
        cornerSlots().find(function (corner) {
            return !taken.some(function (used) {
                return used.left === corner.left && used.top === corner.top;
            });
        }) || null
    );
}
