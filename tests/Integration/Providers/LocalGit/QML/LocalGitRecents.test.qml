// LocalGitRecents.test.qml - Check the folder source's reader through its entry point: repository records, the per-folder limit, and an unreadable folder.
// Rules: Runs in the offscreen shell against real fixture folders; the per-folder limit and the unreadable-folder message must hold before the pass marker prints.
import "../../../../../src/Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
import "../../../../../src/Plugin/JS/Helpers/Constants.js" as SharedConstants
import "../../../../../src/Providers/LocalGit/JS/LocalGitApi.js" as LocalGitApi
import "../../../../../src/Providers/LocalGit/JS/LocalGitProperties.js" as LocalGitProperties
import "../../../../../src/Providers/LocalGit/QML/Integration" as Entry
import QtQuick

QtObject {
    required property var fixture
    readonly property var entry: Entry.LocalGitProvider {
    }
    // The depth of the folder scan that each fixture folder is read with.

    readonly property int folderScanDepth: 3

    // Scan the many-repository folder, then an unreadable folder; each step continues only when its callback runs.
    // The pass marker is printed last, after both answers matched.
    function startReaderCheck() {
        const reader = entry.readerType.createObject(null);
        const manyProperties = LocalGitProperties.create({
            "installationType": InstallationType.Native,
            "id": fixture.secondIdentifier,
            "name": "Folder 7b65f5",
            "folder": fixture.fixtureRoot + "/many-root",
            "depth": folderScanDepth
        });
        reader.read(LocalGitApi.create(), manyProperties, function(records, message) {
            if (!fixture.expect(records.length === SharedConstants.maxRepositories && message.includes("only the first " + SharedConstants.maxRepositories), "the per-folder limit did not apply: " + records.length + " " + message))
                return ;

            const blockedProperties = LocalGitProperties.create({
                "installationType": InstallationType.Native,
                "id": fixture.thirdIdentifier,
                "name": "Folder 8c76a6",
                "folder": fixture.fixtureRoot + "/blocked-root",
                "depth": folderScanDepth
            });
            reader.read(LocalGitApi.create(), blockedProperties, function(blockedRecords, blockedMessage) {
                if (!fixture.expect(blockedRecords.length === 0 && blockedMessage.includes("permission denied"), "an unreadable folder was not reported: " + blockedMessage))
                    return ;

                console.warn("T:PASS regression fixes");
                Qt.quit();
            });
        });
    }

}
