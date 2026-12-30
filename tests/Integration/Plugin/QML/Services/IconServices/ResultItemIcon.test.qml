// ResultItemIcon.test.qml - Check executable icon miss cache invalidation.
// Rules: Runs in the offscreen shell with fixture SVGs and fake handlers; a cached icon miss must clear when the desktop list changes, and badges must stay within the four-badge limit.
import "../../../../../../src/Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
import "../../../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../../../src/Plugin/QML" as Plugin
import QtQuick
import Quickshell
import Quickshell.Io

QtObject {
    id: checks

    // The shared colored icon fixture, loaded at once so the test never waits on a file read.
    property FileView coloredIconFile
    required property var fixture
    readonly property var root: fixture
    readonly property var expect: fixture.expect
    // The desktop entry count that the test sets, which differs from the count the miss was cached under.
    readonly property int changedDesktopEntryCount: -7
    // How long in milliseconds the cached file type stays fresh during the badge checks.
    readonly property int cacheLifetimeMilliseconds: 60000
    // The length of the "svg:" prefix that an icon value starts with, which the checks strip before decoding the image.
    readonly property int svgPrefixLength: 4
    // The most reporting IDE badges that one shared result may show.
    readonly property int maximumBadgeCount: 4

    // A desktop lookup miss is cached, and a change in the desktop entry list clears that cache.
    function checkIconMissCache() {
        const missingExecutable = "regression-missing-executable";
        const service = root.iconService;
        const iconCache = service.executableIcons;
        const configuration = Object.assign({
        }, Plugin.ProvidersManager.defaultConfigurations()[0], {
            "iconPath": "/tmp/IDE 日本語.svg"
        });
        const facade = Plugin.ProvidersManager.candidate(configuration);
        const savedIcon = facade.iconPath;
        facade.properties.destroy();
        facade.destroy();
        if (!expect(savedIcon === configuration.iconPath, "provider facade lost its saved icon override"))
            return false;

        if (!expect(service.providerIconPath("zed", "/usr/bin/flatpak").endsWith("/icons/dev.zed.Zed.svg"), "the Flatpak provider did not use its declared IDE icon"))
            return false;

        if (!expect(service.executableIconPath(missingExecutable) === "", "unknown executable returned an icon"))
            return false;

        if (!expect(service.executableIcons[missingExecutable] === "", "desktop lookup miss was not cached"))
            return false;

        service.desktopLookup.entryCount = checks.changedDesktopEntryCount;
        service.executableIconPath("regression-other-executable");
        return expect(service.executableIcons[missingExecutable] === undefined && iconCache === service.executableIcons, "miss cache was not cleared when the desktop entry list changed");
    }

    // A shared file shows both IDEs, while a folder provider and a fifth IDE add no badge.
    function checkMultipleSources() {
        const service = root.iconService;
        const handlersBefore = Plugin.ProvidersManager.handlers;
        const svgBefore = service.svgContents;
        const iconsBefore = service.executableIcons;
        const lookupBefore = service.desktopLookup.entryCount;
        const cacheBefore = Plugin.FileMetadataService.cache;
        const base = root.fixtureRoot + "/icons/text-x-javascript.svg";
        const code = root.fixtureRoot + "/icons/vscode.svg";
        const zed = root.fixtureRoot + "/icons/dev.zed.Zed.svg";
        const folder = root.fixtureRoot + "/icons/folder.svg";
        const custom = root.fixtureRoot + "/icons/custom.svg";
        // Returns a 64 by 64 SVG string containing one rectangle filled with the given colour, read from the shared fixture.
        function icon(fill) {
            return checks.coloredIconFile.text().replace("FILL", fill);
        }
        // Returns a fake launchable native provider handler that reports the given provider type and executable.
        function provider(type, executable) {
            return {
                "launchable": true,
                "providerType": function() {
                    return type;
                },
                "installationType": function() {
                    return InstallationType.Native;
                },
                "executable": function() {
                    return executable;
                }
            };
        }
        try {
            service.desktopLookup.entryCount = DesktopEntries.applications.values.length;
            service.executableIcons = {
                "/usr/bin/code": code
            };
            const svg = {
            };
            svg[base] = icon("#aaaaaa");
            svg[folder] = icon("#aaaaaa");
            svg[code] = icon("#1188dd");
            svg[zed] = icon("#cc4455");
            svg[custom] = icon("#00ff00");
            const riderIcon = "/opt/Rider/bin/rider.svg";
            svg[riderIcon] = icon("#ff00ff");
            service.svgContents = svg;
            if (!expect(service.providerIconPath("rider", "/opt/Rider/bin/rider", InstallationType.Native) === riderIcon, "Rider did not use the icon next to its launcher"))
                return false;

            if (!expect(service.providerIconPath("rider", "/opt/Rider/bin/rider", InstallationType.Native, custom) === custom, "custom Rider icon did not override the detected icon"))
                return false;

            Plugin.FileMetadataService.cache = {
                "type:js": {
                    "iconName": "text-x-javascript",
                    "expiresAt": Date.now() + checks.cacheLifetimeMilliseconds
                }
            };
            Plugin.ProvidersManager.handlers = {
                "first": provider("vscode", "/usr/bin/code"),
                "second": provider("zed", "/usr/bin/flatpak"),
                "folder": {
                    "launchable": false
                },
                "third": provider("zed", "/usr/bin/flatpak"),
                "fourth": provider("zed", "/usr/bin/flatpak"),
                "fifth": provider("zed", "/usr/bin/flatpak")
            };
            service.refreshBadges();
            const result = service.iconFor({
                "path": "/tmp/shared.js",
                "kind": ResourceKind.File,
                "sourceProviders": ["first", "folder", "second", "third", "fourth", "fifth"]
            });
            const content = decodeURIComponent(result.icon.slice(checks.svgPrefixLength));
            if (!expect(content.includes('fill="#1188dd"') && content.includes('fill="#cc4455"') && (content.match(/width="28" height="28"/g) || []).length === checks.maximumBadgeCount, "shared result did not show exactly four reporting IDE badges"))
                return false;

            Plugin.ProvidersManager.handlers.first.iconPath = custom;
            service.refreshBadges();
            const overridden = decodeURIComponent(service.iconFor({
                "path": "/tmp/shared.js",
                "kind": ResourceKind.File,
                "sourceProviders": ["first"]
            }).icon.slice(checks.svgPrefixLength));
            if (!expect(overridden.includes('fill="#00ff00"') && !overridden.includes('fill="#1188dd"'), "custom IDE icon did not replace its badge"))
                return false;

            if (!expect(service.providerIconPath("vscode", "/usr/bin/code", InstallationType.Native, custom) === custom, "custom IDE icon did not replace the settings icon"))
                return false;

            const noBadges = service.iconFor({
                "path": "/tmp/shared.js",
                "kind": ResourceKind.File,
                "sourceProviders": ["first"]
            }, false);
            if (!expect(!noBadges.icon.startsWith("svg:data:"), "disabling badges did not remove the IDE badge"))
                return false;

            const plainRepository = service.iconFor({
                "path": "/tmp/repo",
                "kind": ResourceKind.Repository,
                "sourceProviders": ["first"]
            }, false);
            if (!expect(!plainRepository.icon.startsWith("svg:data:"), "disabling badges did not remove the Git badge"))
                return false;

            const repository = service.iconFor({
                "path": "/tmp/repo",
                "kind": ResourceKind.Repository,
                "sourceProviders": ["first", "second"]
            });
            const repositoryContent = decodeURIComponent(repository.icon.slice(checks.svgPrefixLength));
            return expect(repositoryContent.includes('transform="translate(2 2) scale(0.9333333333333333) translate(-34 -34)"') && repositoryContent.includes('d="M42 44v11'), "repository Git badge did not occupy the top-left corner at the IDE badge size");
        } finally {
            Plugin.ProvidersManager.handlers = handlersBefore;
            Plugin.FileMetadataService.cache = cacheBefore;
            service.svgContents = svgBefore;
            service.executableIcons = iconsBefore;
            service.desktopLookup.entryCount = lookupBefore;
        }
    }

    // A source's badge is remembered under a key of its inputs, and a new icon revision resolves it again.
    function checkBadgeMemoInvalidates() {
        const service = root.iconService;
        const handlersBefore = Plugin.ProvidersManager.handlers;
        const revisionBefore = service.revision;
        try {
            Plugin.ProvidersManager.handlers = {
                "memo": {
                    "launchable": true,
                    "providerType": function() {
                        return "vscode";
                    },
                    "installationType": function() {
                        return InstallationType.Native;
                    },
                    "executable": function() {
                        return "/usr/bin/code";
                    }
                }
            };
            service.iconFor({
                "path": "/tmp/memo.js",
                "kind": ResourceKind.File,
                "sourceProviders": ["memo"]
            });
            const firstKey = service.badgeMemo.memo ? service.badgeMemo.memo.key : "";
            if (!expect(firstKey !== "", "the badge was not remembered for its source"))
                return false;

            service.iconFor({
                "path": "/tmp/memo-other.js",
                "kind": ResourceKind.File,
                "sourceProviders": ["memo"]
            });
            if (!expect(service.badgeMemo.memo.key === firstKey, "the remembered badge key changed without a change to its inputs"))
                return false;

            service.revision = revisionBefore + 1;
            service.iconFor({
                "path": "/tmp/memo.js",
                "kind": ResourceKind.File,
                "sourceProviders": ["memo"]
            });
            return expect(service.badgeMemo.memo.key !== firstKey, "a new icon revision did not resolve the badge again");
        } finally {
            Plugin.ProvidersManager.handlers = handlersBefore;
            service.revision = revisionBefore;
        }
    }

    coloredIconFile: FileView {
        path: Qt.resolvedUrl("../../../../../Helpers/Fixtures/colored-icon.svg")
        blockLoading: true
        printErrors: false
    }

}
