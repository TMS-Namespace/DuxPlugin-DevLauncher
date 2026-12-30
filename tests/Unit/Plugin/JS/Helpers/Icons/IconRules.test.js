// IconRules.test.js - Check system icons and repository and IDE badges.
// Rules: Runs in plain node; icon fallbacks, badge positions, and badge order must match the expected SVG composition.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const { readFixture } = require("../../../../../Helpers/Fixtures.cjs");
const iconRules = source("Helpers/Icons/IconRules.js");
const memoModule = source("Helpers/Icons/IconMemo.js");
const iconPieces = source("Helpers/Icons/IconPieces.js");

// The position of a badge in a right-hand corner of the icon, which is the same on both axes in the bottom-right corner.
const RIGHT_CORNER_POSITION = 34;
// The width and height of one badge surface.
const BADGE_SIZE = 28;
// The empty gap between two adjacent badge surfaces.
const BADGE_GAP = 4;
// The most badges that fit around the icon, one in each corner.
const MAXIMUM_BADGE_COUNT = 4;
// A badge count of three, at which the repository's Git marker moves to a different corner.
const THREE_BADGE_COUNT = 3;
// The number of composed icons that the memo keeps at most.
const MEMO_LIMIT = 3;
// The number of composed icons that the memo check stores, which is two more than the memo limit.
const MEMO_ENTRY_COUNT = 5;

// The prefetch items keep each cache entry's path, kind and every IDE id that reported it, so the icons match a search's icons.
const prefetched = iconRules.prefetchItems([
    {
        path: "/home/u/code/app",
        name: "app",
        kind: resourceKinds.Repository,
        sources: [
            { id: "vscode", name: "VS Code" },
            { id: "zed", name: "Zed" }
        ]
    },
    { path: "/home/u/notes.md", name: "notes.md", kind: resourceKinds.File, sources: [] }
]);
// The comparison uses JSON text, because the module runs in its own realm and its objects do not share this prototype.
assert.equal(
    JSON.stringify(prefetched[0]),
    JSON.stringify({
        path: "/home/u/code/app",
        kind: resourceKinds.Repository,
        sourceProviders: ["vscode", "zed"],
        sourceProvider: "vscode"
    })
);
assert.equal(
    JSON.stringify(prefetched[1]),
    JSON.stringify({ path: "/home/u/notes.md", kind: resourceKinds.File, sourceProviders: [], sourceProvider: "" })
);

// Build the pieces the icon service builds ahead of time: the markers once, and each badge file for its content.
function piecesFor(badgePaths, contents) {
    const pieces = { values: {} };
    iconPieces.prepareMarkers(pieces);
    badgePaths.forEach((path, index) => iconPieces.prepareBadge(pieces, path, contents[index] || ""));
    return pieces;
}
// Render one item through the descriptor, with its badges' pieces prepared first.
function render(request) {
    const { kind, iconName, resolvedPath, badgePaths, baseSvg, contents, remote } = request;
    return iconRules.descriptor({
        kind,
        iconName,
        resolvedIconPath: resolvedPath,
        badgeIconPath: badgePaths,
        baseSvg,
        remote: remote === true,
        pieces: piecesFor(badgePaths, contents)
    });
}
assert.deepEqual(Array.from(iconRules.iconCandidates(resourceKinds.Workspace, "missing-workspace-icon")), [
    "missing-workspace-icon",
    "text-x-generic",
    "folder"
]);
assert.match(
    iconRules.descriptor({ kind: resourceKinds.Repository, iconName: "folder", resolvedIconPath: "/theme/folder.svg" })
        .icon,
    /^svg:data:image\/svg\+xml,/
);
assert.equal(
    iconRules.descriptor({ kind: resourceKinds.File, iconName: "text-x-javascript", resolvedIconPath: "" }).icon,
    "text-x-javascript"
);
const sampleSvg = readFixture("sample-icon.svg");
const composite = render({
    kind: resourceKinds.File,
    iconName: "text-x-javascript",
    resolvedPath: "/theme/text-x-javascript.svg",
    badgePaths: ["/theme/vscode.svg"],
    baseSvg: sampleSvg,
    contents: [sampleSvg]
}).icon;
assert.match(
    decodeURIComponent(composite),
    /<g transform="translate\(35 35\) scale\(0\.5416666666666666 0\.5416666666666666\)/
);
assert.match(
    decodeURIComponent(composite),
    /<g transform="translate\(0 0\) scale\(1\.3333333333333333 1\.3333333333333333\)/
);
assert.equal(decodeURIComponent(composite).includes("<circle"), false);
assert.match(decodeURIComponent(composite), /<rect x="34" y="34" width="28" height="28" rx="6"/);
const repositoryComposite = render({
    kind: resourceKinds.Repository,
    iconName: "folder",
    resolvedPath: "/theme/folder.svg",
    badgePaths: ["/theme/vscode.svg"],
    baseSvg: sampleSvg,
    contents: [sampleSvg]
}).icon;
assert.match(repositoryComposite, /^svg:data:image\/svg\+xml,/);
assert.match(decodeURIComponent(repositoryComposite), /<rect x="34" y="2" width="28" height="28" rx="6"/);
assert.match(decodeURIComponent(repositoryComposite), /<path d="M42 44v11/);
const badgeAppearance = source("Helpers/Icons/BadgeAppearanceRules.js");
const badgeColor = source("Helpers/Icons/BadgeColorRules.js");
const lightSvg = readFixture("light-icon.svg");
const darkSvg = readFixture("dark-icon.svg");
assert.equal(badgeColor.lightBase(lightSvg), true);
assert.equal(badgeColor.lightBase(darkSvg), false);
assert.match(badgeAppearance.surface(lightSvg, false), /fill="#111820"/);
assert.match(badgeAppearance.surface(darkSvg, false), /fill="#ffffff"/);
assert.equal(badgeAppearance.surface(darkSvg, false).includes("stroke="), false);
const executableIcons = source("Helpers/Icons/ExecutableIconRules.js");
assert.equal(
    executableIcons.iconName("/usr/bin/code", [{ execString: "/usr/share/code/code %F", icon: "vscode" }]),
    "vscode"
);
assert.equal(
    executableIcons.iconName("/opt/other/code", [
        { execString: "/usr/share/code/code %F", icon: "vscode" },
        { execString: "/opt/other/code %F", icon: "otheride" }
    ]),
    "otheride"
);
assert.equal(
    iconRules.descriptor({ kind: resourceKinds.File, iconName: "", resolvedIconPath: "" }).iconType,
    "material"
);

// Four providers get four separately positioned badges; a fifth cannot overflow the icon.
const coloredBadges = ["red", "green", "yellow", "purple", "orange"].map((color) =>
    readFixture("colored-icon.svg").replace("FILL", color)
);
const badgePaths = coloredBadges.map((_, index) => "/tmp/badge" + index + ".svg");
const multiple = decodeURIComponent(
    render({
        kind: resourceKinds.File,
        iconName: "text-x-generic",
        resolvedPath: "/tmp/base.svg",
        badgePaths,
        baseSvg: sampleSvg,
        contents: coloredBadges
    }).icon
);
for (const color of ["red", "green", "yellow", "purple"]) assert.ok(multiple.includes('fill="' + color + '"'));
assert.ok(!multiple.includes('fill="orange"'));
for (const position of ['x="2" y="2"', 'x="34" y="2"', 'x="2" y="34"', 'x="34" y="34"'])
    assert.ok(multiple.includes(position));
// Adjacent surfaces stay separate in both directions.
assert.equal(RIGHT_CORNER_POSITION - (2 + BADGE_SIZE), BADGE_GAP);
assert.match(multiple, /width="28" height="28" rx="6"[^>]*fill-opacity="0\.6"/);
const multipleRepository = decodeURIComponent(
    render({
        kind: resourceKinds.Repository,
        iconName: "folder",
        resolvedPath: "/tmp/base.svg",
        badgePaths: badgePaths.slice(0, MAXIMUM_BADGE_COUNT),
        baseSvg: sampleSvg,
        contents: coloredBadges
    }).icon
);
assert.ok(!multipleRepository.includes('d="M42 44v11'));

// Badge order stays on the right first, followed by the left, for every badge count.
const expectedPositions = ["35 3", "35 35", "3 3", "3 35"];
for (let count = 2; count <= MAXIMUM_BADGE_COUNT; count++) {
    const rendered = decodeURIComponent(
        render({
            kind: resourceKinds.File,
            iconName: "text-x-generic",
            resolvedPath: "/tmp/base.svg",
            badgePaths: badgePaths.slice(0, count),
            baseSvg: sampleSvg,
            contents: coloredBadges.slice(0, count)
        }).icon
    );
    for (let index = 0; index < count; index++) {
        const escaped = expectedPositions[index].replace(" ", "\\s+");
        assert.match(
            rendered,
            new RegExp(
                'transform="translate\\(' +
                    escaped +
                    '\\)[^>]*><rect fill="' +
                    ["red", "green", "yellow", "purple"][index] +
                    '"'
            )
        );
    }
}

// A repository's Git badge occupies the next free corner at the same size as its IDE badges.
for (const [count, position] of [
    [2, "2 2"],
    [THREE_BADGE_COUNT, "2 34"]
]) {
    const rendered = decodeURIComponent(
        render({
            kind: resourceKinds.Repository,
            iconName: "folder",
            resolvedPath: "/tmp/base.svg",
            badgePaths: badgePaths.slice(0, count),
            baseSvg: sampleSvg,
            contents: coloredBadges.slice(0, count)
        }).icon
    );
    assert.ok(
        rendered.includes('transform="translate(' + position + ') scale(0.9333333333333333) translate(-34 -34)"'),
        "Git marker must occupy the next corner at full badge size"
    );
    assert.ok(!rendered.includes("translate(7 7) scale(0.5)"), "Git marker must not overlap the icon center");
}
// Four IDE badges occupy all corners; a fifth marker cannot fit without overlapping.
assert.ok(!multipleRepository.includes("translate(-34 -34)"));

// A remote item without IDE badges still gets its base icon and the globe marker, so it reads differently from a local item.
const remoteAlone = decodeURIComponent(
    render({
        kind: resourceKinds.Folder,
        iconName: "folder",
        resolvedPath: "/tmp/base.svg",
        badgePaths: [],
        baseSvg: sampleSvg,
        contents: [],
        remote: true
    }).icon
);
assert.match(remoteAlone, /<ellipse cx="49.5"/);
assert.match(
    remoteAlone,
    new RegExp(String.raw`translate\(${RIGHT_CORNER_POSITION} ${RIGHT_CORNER_POSITION}\) scale`),
    "a lone remote marker takes the bottom-right corner when nothing else is there"
);
assert.equal(
    decodeURIComponent(
        render({
            kind: resourceKinds.Folder,
            iconName: "folder",
            resolvedPath: "/tmp/base.svg",
            badgePaths: [],
            baseSvg: sampleSvg,
            contents: []
        }).icon
    ).includes("<ellipse"),
    false,
    "a local item gets no remote marker"
);

// A repository with one IDE badge keeps its Git marker in the bottom-right corner, and the remote marker takes the next free corner.
const remoteRepository = decodeURIComponent(
    render({
        kind: resourceKinds.Repository,
        iconName: "folder",
        resolvedPath: "/tmp/base.svg",
        badgePaths: ["/tmp/badge.svg"],
        baseSvg: sampleSvg,
        contents: [sampleSvg],
        remote: true
    }).icon
);
assert.match(remoteRepository, /<ellipse cx="49.5"/);
assert.match(remoteRepository, /M42 44v11/, "the Git marker is still drawn");
assert.match(remoteRepository, /translate\(2 2\) scale/, "the remote marker avoids the badge and Git corners");

// The composed-icon memo keeps every recent key, and drops the oldest key once the limit is passed.
const memo = {};
const memoOrder = [];
for (let index = 0; index < MEMO_ENTRY_COUNT; index++)
    memoModule.rememberBounded({
        memo,
        order: memoOrder,
        key: "key" + index,
        value: { icon: "icon" + index },
        limit: MEMO_LIMIT
    });
assert.deepEqual(Object.keys(memo).sort(), ["key2", "key3", "key4"], "only the newest three keys stay");
assert.equal(memoOrder.length, MEMO_LIMIT);
memoModule.rememberBounded({ memo, order: memoOrder, key: "key4", value: { icon: "changed" }, limit: MEMO_LIMIT });
assert.equal(memo.key4.icon, "changed", "a known key is replaced in place");
assert.equal(memoOrder.length, MEMO_LIMIT, "replacing a key does not grow the memo");

// Badge pieces are built ahead of time, so a composition only reads them: a piece that was never built leaves its badge out and marks the icon incomplete.
const readyPieces = piecesFor(["/tmp/badge.svg"], [sampleSvg]);
const readyIcon = iconRules.descriptor({
    kind: resourceKinds.File,
    iconName: "text-x-generic",
    resolvedIconPath: "/tmp/base.svg",
    badgeIconPath: ["/tmp/badge.svg"],
    baseSvg: sampleSvg,
    remote: false,
    pieces: readyPieces
});
assert.equal(readyIcon.complete, true, "an icon whose pieces were built is complete");
assert.equal(
    readyIcon.icon,
    render({
        kind: resourceKinds.File,
        iconName: "text-x-generic",
        resolvedPath: "/tmp/base.svg",
        badgePaths: ["/tmp/badge.svg"],
        baseSvg: sampleSvg,
        contents: [sampleSvg]
    }).icon
);
const missingIcon = iconRules.descriptor({
    kind: resourceKinds.File,
    iconName: "text-x-generic",
    resolvedIconPath: "/tmp/base.svg",
    badgeIconPath: ["/tmp/unbuilt.svg"],
    baseSvg: sampleSvg,
    remote: false,
    pieces: { values: {} }
});
assert.equal(missingIcon.complete, false, "a missing piece makes the icon incomplete, so it is not remembered");
assert.equal(decodeURIComponent(missingIcon.icon).includes("<rect"), true, "the base icon is still drawn");
assert.equal(
    decodeURIComponent(missingIcon.icon).includes('href="/tmp/unbuilt.svg"'),
    false,
    "the unbuilt badge is left out, not built on demand"
);
// Removing a badge's pieces leaves the other badges and the markers in place.
iconPieces.dropBadge(readyPieces, "/tmp/badge.svg");
assert.equal(
    Object.keys(readyPieces.values).some((key) => key.endsWith("|/tmp/badge.svg")),
    false
);
assert.ok(
    Object.keys(readyPieces.values).some((key) => key.startsWith("git|")),
    "the markers stay after a badge is dropped"
);
