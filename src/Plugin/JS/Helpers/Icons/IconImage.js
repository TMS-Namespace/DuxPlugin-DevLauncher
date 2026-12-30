// IconImage.js - Embed a badge or base icon in a composed SVG: inline its drawing when it is an SVG, otherwise reference it.
// Rules: Pure SVG string building: no QML types, no logging, no I/O.
.pragma library

// The side length used when an embedded SVG declares no usable viewBox size.

var FALLBACK_SIDE_LENGTH = 64;
// Where the width and height sit in a viewBox list of min-x, min-y, width and height.
var VIEW_BOX_WIDTH_INDEX = 2;
var VIEW_BOX_HEIGHT_INDEX = 3;

// Escape a path so it can be written safely inside an SVG attribute.
function imageSource(path) {
    return String(path || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

// Flatten SVG icon markup because Qt's SVG Tiny renderer rejects nested SVG elements.
// request.path: the image file; request.svgText: its SVG content, if any; request.x, request.y: the position; request.size: the side length.
function imageElement(request) {
    const { path, svgText, x, y, size } = request;
    if (svgText) {
        const opening = svgText.match(/<svg\b([^>]*)>/i);
        const closing = svgText.lastIndexOf("</svg>");
        if (opening && closing > opening.index) {
            const viewBox = opening[1].match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
            const dimensions = viewBox
                ? viewBox[1]
                      .trim()
                      .split(/[\s,]+/)
                      .map(Number)
                : [];
            const width =
                dimensions[VIEW_BOX_WIDTH_INDEX] > 0 ? dimensions[VIEW_BOX_WIDTH_INDEX] : FALLBACK_SIDE_LENGTH;
            const height =
                dimensions[VIEW_BOX_HEIGHT_INDEX] > 0 ? dimensions[VIEW_BOX_HEIGHT_INDEX] : FALLBACK_SIDE_LENGTH;
            const left = Number.isFinite(dimensions[0]) ? dimensions[0] : 0;
            const top = Number.isFinite(dimensions[1]) ? dimensions[1] : 0;
            const attributes = opening[1].replace(
                /\s(?:xmlns(?::\w+)?|viewBox|x|y|width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi,
                ""
            );
            const transform =
                "translate(" +
                x +
                " " +
                y +
                ") scale(" +
                size / width +
                " " +
                size / height +
                ") translate(" +
                -left +
                " " +
                -top +
                ")";
            return (
                '<g transform="' +
                transform +
                '"' +
                attributes +
                ">" +
                svgText.slice(opening.index + opening[0].length, closing) +
                "</g>"
            );
        }
    }
    return (
        '<image href="' +
        imageSource(path) +
        '" x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        size +
        '" height="' +
        size +
        '"/>'
    );
}
