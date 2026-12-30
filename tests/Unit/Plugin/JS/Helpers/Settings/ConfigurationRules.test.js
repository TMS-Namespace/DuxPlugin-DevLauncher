// ConfigurationRules.test.js - Check folder, provider, and editor configuration.
// Rules: Runs in plain node; folder entries need an ID and type, covered or duplicate folders are refused, and out-of-range depths fall back to 3.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const installationTypes = source("Contracts/Values/InstallationType.js");
const configuration = source("Helpers/Settings/ConfigurationRules.js");
const defaultConfiguration = source("Providers/VSCode/JS/VSCodeProperties.js").defaultConfiguration();
// The repository depth that the plugin falls back to when a depth is out of range.
const DEFAULT_REPOSITORY_DEPTH = 3;
// A repository depth above the largest depth the plugin keeps, so it is out of range.
const OUT_OF_RANGE_REPOSITORY_DEPTH = 21;
// The largest repository depth the plugin keeps as it is.
const LARGEST_REPOSITORY_DEPTH = 20;
// A repository depth that the scan bundle is given, and which the plugin keeps as it is.
const GIVEN_REPOSITORY_DEPTH = 12;
// A saved folder is an entry with its own identifier and source type; the folder path alone is not enough.
const folderId = "7b65f5c6-7284-47cf-9ce2-9a4a71a16571";
// Builds a saved LocalGit folder entry for the given path, using the given identifier or the default test identifier.
const entry = function (folder, id) {
    return { id: id || folderId, type: "localgit", folder: folder };
};
const folderIds = [
    "6a54e4b5-6173-46bf-8bd1-8f3960905460",
    "7b65f5c6-7284-47cf-9ce2-9a4a71a16571",
    "8c76a6d7-8395-48d0-8df3-ab5b82b27682"
];
assert.deepEqual(
    Array.from(
        configuration.folderEntries([
            entry("/tmp/one", folderIds[0]),
            entry("/tmp/two", folderIds[1]),
            entry("/tmp/one", folderIds[2])
        ]),
        (folderEntry) => folderEntry.folder
    ),
    ["/tmp/one", "/tmp/two"]
);
// Strings from the old folder format are dropped, so the saved list is reported and replaced rather than read as folders.
assert.equal(configuration.folderEntries(["/tmp/one"]).length, 0);
// Entries without a valid identifier or a source type are dropped.
assert.equal(
    configuration.folderEntries([
        { installationType: installationTypes.Native, id: "not-a-guid", type: "localgit", folder: "/tmp/x" }
    ]).length,
    0
);
assert.equal(configuration.folderEntries([{ id: folderIds[0], folder: "/tmp/x" }]).length, 0);
assert.deepEqual(
    { ...configuration.folderAddition("/tmp/one/./", [entry("/tmp/one")]) },
    { path: "", error: "This folder is already being scanned: /tmp/one" }
);
assert.match(
    configuration.folderAddition("/tmp/one/sub", [entry("/tmp/one")]).error,
    /covered by the scanned folder \/tmp\/one/
);
assert.match(
    configuration.folderAddition("/tmp", [entry("/tmp/one")]).error,
    /Remove it before adding the parent folder/
);
assert.equal(configuration.folderAddition("/tmp/one-more", [entry("/tmp/one")]).path, "/tmp/one-more");
// The alias of a scanned folder is generated from its own identifier.
assert.equal(configuration.folderName(entry("/tmp/one", folderIds[1])), "Folder 7b65f5");
assert.deepEqual(Array.from(configuration.providers([defaultConfiguration])), [defaultConfiguration]);
assert.equal(
    configuration.providers([{ installationType: installationTypes.Native, type: "vscode", name: "Old IDE" }]).length,
    1
);

assert.equal(configuration.indexAfterRemoval(1, 0), 0, "a removed row above the editor moves the editor up");
assert.equal(configuration.indexAfterRemoval(1, 2), 1, "a removed row below the editor leaves the editor in place");
assert.equal(configuration.indexAfterRemoval(1, 1), -1, "removing the edited row closes the editor");
assert.equal(configuration.indexAfterRemoval(-1, 0), -1, "an add-IDE editor is never moved by a removal");
// The repository depth is kept in its range, and the scan bundle carries the depth it was given.
const depthRules = source("Helpers/Settings/ConfigurationRules.js");
assert.equal(configuration.repositoryDepth(0), DEFAULT_REPOSITORY_DEPTH);
assert.equal(configuration.repositoryDepth(OUT_OF_RANGE_REPOSITORY_DEPTH), DEFAULT_REPOSITORY_DEPTH);
assert.equal(configuration.repositoryDepth(LARGEST_REPOSITORY_DEPTH), LARGEST_REPOSITORY_DEPTH);
assert.equal(configuration.scan([], [], GIVEN_REPOSITORY_DEPTH).depth, GIVEN_REPOSITORY_DEPTH);
