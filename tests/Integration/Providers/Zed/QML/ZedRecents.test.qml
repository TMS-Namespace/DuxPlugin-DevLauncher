// ZedRecents.test.qml - Read actual SQLite workspace, editor, and navigation data through the provider entry point.
// Rules: Runs in the offscreen shell against a fixture SQLite database; a missing database must fail rather than look successful.
import "../../../../../src/Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
import "../../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../../src/Plugin/QML" as Plugin
import "../../../../../src/Providers/Zed/JS/ZedApi.js" as Api
import "../../../../../src/Providers/Zed/JS/ZedProperties.js" as Properties
import "../../../../../src/Providers/Zed/QML/Integration" as Entry
import QtQuick

QtObject {
    id: checks

    required property var fixture
    readonly property var entry: Entry.ZedProvider {
    }

    property var reader: null

    // A real database supplies timestamps and file/folder records; failed reads retain cached results.
    function start(next) {
        reader = entry.readerType.createObject(null);
        const properties = Properties.create({
            "installationType": InstallationType.Flatpak,
            "id": fixture.thirdIdentifier,
            "name": "Zed",
            "executable": "/usr/bin/flatpak",
            "config": fixture.fixtureRoot + "/Zed",
            "extraArguments": []
        });
        reader.read(Api.create(), properties, function(records, message, details, succeeded) {
            if (!checks.fixture.expect(succeeded && records.some(function(record) {
                return record.path === "/tmp/zed-project" && record.kind === ResourceKind.Folder && record.openedAt > 0;
            }) && records.some(function(record) {
                return record.path === "/tmp/zed-project/日本語.js" && record.kind === ResourceKind.File;
            }), "Zed history read failed: " + message + " " + details + " " + JSON.stringify(records)))
                return ;

            if (!checks.fixture.expect(records.some(function(record) {
                return record.path === "ssh://dev@example.test:2222/home/dev/remote-project" && record.kind === ResourceKind.Folder;
            }) && records.some(function(record) {
                return record.path === "ssh://dev@example.test:2222/home/dev/remote-project/file.js" && record.kind === ResourceKind.File;
            }), "Zed remote history was discarded"))
                return ;

            const missing = Properties.create({
                "installationType": InstallationType.Flatpak,
                "id": checks.fixture.thirdIdentifier,
                "name": "Zed",
                "executable": "/usr/bin/flatpak",
                "config": checks.fixture.fixtureRoot + "/absent",
                "extraArguments": []
            });
            checks.reader.read(Api.create(), missing, function(ignored, error, detail, success) {
                if (!checks.fixture.expect(!success && !!error, "missing Zed database looked successful"))
                    return ;

                checks.reader.destroy();
                checks.reader = null;
                next();
            }, Plugin.FileMetadataService.statPath);
        }, Plugin.FileMetadataService.statPath);
    }

}
