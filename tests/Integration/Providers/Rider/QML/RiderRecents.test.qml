// RiderRecents.test.qml - Exercise versioned Rider XML discovery with real processes.
// Rules: Runs in the offscreen shell against fixture XML; a damaged history must report failure, and one damaged version must not hide a readable one.
import "../../../../../src/Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
import "../../../../../src/Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../../../src/Providers/Rider/JS/RiderApi.js" as Api
import "../../../../../src/Providers/Rider/JS/RiderProperties.js" as Properties
import "../../../../../src/Providers/Rider/QML/Integration" as Entry
import QtQuick

QtObject {
    id: checks

    required property var fixture
    // The time, in epoch milliseconds, at which the fixture's Rider solution was last opened. It is a real, not an int, because it is above the 32-bit int range.
    readonly property real fixtureOpenedAtMilliseconds: 1700000000000
    readonly property var entry: Entry.RiderProvider {
    }

    property var reader: null

    // A valid history preserves dates and Unicode; a damaged source reports failure rather than clearing the cache.
    function start(next) {
        reader = entry.readerType.createObject(null);
        const properties = Properties.create({
            "installationType": InstallationType.Native,
            "id": fixture.thirdIdentifier,
            "name": "Rider",
            "executable": "rider",
            "config": fixture.fixtureRoot + "/RiderConfigs",
            "extraArguments": []
        });
        reader.read(Api.create(), properties, function(records, message, details, succeeded) {
            if (!checks.fixture.expect(succeeded && records.length === 2 && records.some(function(record) {
                return record.path === "/tmp/Rider & 日本語" && record.openedAt === checks.fixtureOpenedAtMilliseconds;
            }) && records.some(function(record) {
                return record.path.endsWith("/project.sln") && record.kind === ResourceKind.File;
            }), "Rider history read failed: " + message + " " + details + " " + JSON.stringify(records)))
                return ;

            const broken = Properties.create({
                "installationType": InstallationType.Native,
                "id": checks.fixture.thirdIdentifier,
                "name": "Rider",
                "executable": "rider",
                "config": checks.fixture.fixtureRoot + "/BrokenRider",
                "extraArguments": []
            });
            checks.reader.read(Api.create(), broken, function(ignored, error, detail, success) {
                if (!checks.fixture.expect(!success && !!error, "damaged Rider history looked successful"))
                    return ;

                checks.reader.destroy();
                checks.reader = null;
                checks.checkMixedVersions(next);
            });
        });
    }

    // One damaged version folder is reported and skipped; the readable version still supplies its items and the read succeeds.
    function checkMixedVersions(next) {
        const mixed = Properties.create({
            "installationType": InstallationType.Native,
            "id": fixture.thirdIdentifier,
            "name": "Rider",
            "executable": "rider",
            "config": fixture.fixtureRoot + "/RiderMixed",
            "extraArguments": []
        });
        const mixedReader = entry.readerType.createObject(null);
        mixedReader.read(Api.create(), mixed, function(records, message, details, succeeded) {
            mixedReader.destroy();
            if (!fixture.expect(succeeded && message === "" && records.some(function(record) {
                return record.path.endsWith("/project.sln");
            }) && !!details, "a damaged version folder discarded the readable one: " + message + " " + details + " " + JSON.stringify(records)))
                return ;

            next();
        });
    }

}
