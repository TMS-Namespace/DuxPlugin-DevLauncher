// BadgeAppearanceRules.js - Build the rounded badge surfaces and the Git and remote marker artwork for an icon's corners.
// Rules: Pure SVG string building: no QML types, no logging, no I/O. The numbers inside the marker path strings are artwork geometry; the offsets and sizes around them are named.
.pragma library
.import "./BadgeColorRules.js" as BadgeColorRules

// The opacity of a source badge's surface, so the base icon shows through the badge.

var SOURCE_BADGE_OPACITY = 0.6;

// The corner radius of a badge surface, in SVG units.
var SURFACE_CORNER_RADIUS = 6;
// The badge surface sits at this offset, and its artwork is scaled from this many units.
var SURFACE_ORIGIN = 34;
var SURFACE_DESIGN_SIZE = 30;
// The marker artwork is centred on this point, and it is scaled up by the marker scale about that centre.
var ARTWORK_CENTRE = 49.5;
var ARTWORK_SCALE = 1.2;

// Draw a contrasting rounded square at a requested badge position.
function surfaceAt(svgText, x, y, size) {
    // Hard-coded colour pair: see the design note in BadgeColorRules.js.
    const fill = BadgeColorRules.inkFor(svgText);
    return (
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        size +
        '" height="' +
        size +
        '" rx="' +
        SURFACE_CORNER_RADIUS +
        '" fill="' +
        fill +
        '" fill-opacity="' +
        SOURCE_BADGE_OPACITY +
        '"/>'
    );
}

// Draw a square that contrasts with the icon beneath the badge.
function surface(svgText, top) {
    return surfaceAt(svgText, SURFACE_ORIGIN, top ? 0 : SURFACE_ORIGIN, SURFACE_DESIGN_SIZE);
}

// The transform that scales marker artwork about its centre.
function artworkTransform() {
    return (
        "translate(" +
        ARTWORK_CENTRE +
        " " +
        ARTWORK_CENTRE +
        ") scale(" +
        ARTWORK_SCALE +
        ") translate(-" +
        ARTWORK_CENTRE +
        " -" +
        ARTWORK_CENTRE +
        ")"
    );
}

// Keep the Git marker inside the same square treatment as IDE badges.
function gitMarker(svgText) {
    // Hard-coded colour pair: see the design note in BadgeColorRules.js.
    const color = BadgeColorRules.markerInk(svgText);
    return (
        surface(svgText, false) +
        '<g transform="' +
        artworkTransform() +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M42 44v11m0-4c0-3 2-4 5-4h8"/>' +
        '<rect x="39" y="39" width="6" height="6" rx="1" fill="' +
        color +
        '" stroke="none"/>' +
        '<rect x="39" y="54" width="6" height="6" rx="1" fill="' +
        color +
        '" stroke="none"/>' +
        '<rect x="52" y="43" width="6" height="6" rx="1" fill="' +
        color +
        '" stroke="none"/>' +
        "</g>"
    );
}

// Place the Git marker in the same sized corner surface as the other badges.
function gitMarkerAt(svgText, x, y, size) {
    const scale = size / SURFACE_DESIGN_SIZE;
    return (
        '<g transform="translate(' +
        x +
        " " +
        y +
        ") scale(" +
        scale +
        ") translate(-" +
        SURFACE_ORIGIN +
        " -" +
        SURFACE_ORIGIN +
        ')">' +
        gitMarker(svgText) +
        "</g>"
    );
}

// Draw the remote marker, a small globe, on the same surface treatment as the Git marker.
function remoteMarker(svgText) {
    // Hard-coded colour pair: see the design note in BadgeColorRules.js.
    const color = BadgeColorRules.markerInk(svgText);
    return (
        surface(svgText, false) +
        '<g transform="' +
        artworkTransform() +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="2" stroke-linecap="round">' +
        '<circle cx="49.5" cy="49.5" r="8"/>' +
        '<ellipse cx="49.5" cy="49.5" rx="3.5" ry="8"/>' +
        '<path d="M41.5 49.5h16"/>' +
        "</g>"
    );
}

// Place the remote marker in a corner surface sized like the other badges.
function remoteMarkerAt(svgText, x, y, size) {
    const scale = size / SURFACE_DESIGN_SIZE;
    return (
        '<g transform="translate(' +
        x +
        " " +
        y +
        ") scale(" +
        scale +
        ") translate(-" +
        SURFACE_ORIGIN +
        " -" +
        SURFACE_ORIGIN +
        ')">' +
        remoteMarker(svgText) +
        "</g>"
    );
}
