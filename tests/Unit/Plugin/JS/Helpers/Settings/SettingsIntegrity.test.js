// SettingsIntegrity.test.js - Check list damage detection before saved data is replaced.
// Rules: Runs in plain node; damaged saved values must be detected and kept in the backup, never silently replaced.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const installationTypes = source("Contracts/Values/InstallationType.js");
const integrity = source("Helpers/Settings/SettingsIntegrity.js");

// The recent launch time stored with a launch count entry.
const RECENT_LAUNCH_TIME = 5;
// A valid age filter value, which is saved as it is.
const VALID_AGE_FILTER_VALUE = 3;
// A valid results limit, which is saved as it is.
const VALID_RESULTS_LIMIT = 50;
// A repository depth above the largest depth the plugin keeps, so it is out of range.
const OUT_OF_RANGE_REPOSITORY_DEPTH = 21;

// Folder settings are entries with their own identifier and source type. Plain path strings from the old format are damaged.
const folderId = "7b65f5c6-7284-47cf-9ce2-9a4a71a16571";
assert.equal(integrity.damaged("folders", ["/tmp/one", "/tmp/one/sub"]), true);
assert.equal(integrity.damaged("folders", ["/tmp/one", "/tmp/two"]), true);
assert.equal(
    integrity.damaged("folders", [
        { installationType: installationTypes.Native, id: folderId, type: "localgit", folder: "/tmp/one" }
    ]),
    false
);
assert.equal(
    integrity.damaged("folders", [
        { installationType: installationTypes.Native, id: folderId, type: "localgit", folder: "/tmp/one" },
        { id: folderId, type: "localgit", folder: "/tmp/two" }
    ]),
    true
);
assert.equal(integrity.damaged("folders", "invalid"), true);
assert.equal(integrity.damaged("providers", [{ id: "one" }, null]), true);
assert.equal(integrity.damaged("providers", [{ id: "one" }]), false);
assert.equal(integrity.damaged("folders", undefined), false);
assert.equal(integrity.damaged("folders", null), true);
assert.equal(integrity.damaged("usage", null), true);
// Launch counts are keyed by GUID: a GUID-keyed map is intact, and a path-keyed map is the older format, so it is damaged.
assert.equal(
    integrity.damaged("usage", { "4f2f7b8e-1c3a-4d5e-8f90-123456789abc": { count: 2, recent: RECENT_LAUNCH_TIME } }),
    false
);
assert.equal(integrity.damaged("usage", { "/tmp/file": { count: 2, recent: RECENT_LAUNCH_TIME } }), true);
assert.equal(integrity.damaged("ageFilter", { value: VALID_AGE_FILTER_VALUE, unit: "months" }), false);
assert.equal(integrity.damaged("ageFilter", { value: 0, unit: "months" }), true);
assert.equal(integrity.damaged("resultsLimit", VALID_RESULTS_LIMIT), false);
assert.equal(integrity.damaged("repositoryDepth", OUT_OF_RANGE_REPOSITORY_DEPTH), true);
assert.equal(integrity.damaged("trigger", "a2"), true);
assert.equal(integrity.damaged("searchPaths", "yes"), true);
assert.equal(integrity.damaged("showBadges", false), false);
assert.equal(integrity.damaged("showBadges", "no"), true);

// Compare plain data by its JSON form, because the loader evaluates modules in another JS realm.
// Asserts that two values are equal when compared by their JSON form.
const same = (actual, expected) => assert.equal(JSON.stringify(actual), JSON.stringify(expected));

// A damaged value is added to the backup under its key, and earlier copies stay in place.
const firstBackup = integrity.withBackup({}, "folders", ["/tmp/one", "/tmp/one/sub"]);
same(firstBackup.folders, [["/tmp/one", "/tmp/one/sub"]]);
const secondBackup = integrity.withBackup(firstBackup, "folders", "invalid");
same(secondBackup.folders, [["/tmp/one", "/tmp/one/sub"], "invalid"]);
same(firstBackup.folders, [["/tmp/one", "/tmp/one/sub"]]);

// A backup container that is not an object is kept under "unreadable" instead of refusing the save.
const corruptContainer = integrity.withBackup("corrupt text", "providers", [{ id: "one" }, null]);
same(corruptContainer.unreadable, ["corrupt text"]);
same(corruptContainer.providers, [[{ id: "one" }, null]]);

// A backup entry under a known key that is not a list is kept under "unreadable" before the new copy is added.
const corruptEntry = integrity.withBackup({ folders: "not a list" }, "folders", ["/tmp/two"]);
same(corruptEntry.unreadable, ["not a list"]);
same(corruptEntry.folders, [["/tmp/two"]]);

// With no earlier backup container there is nothing to keep under "unreadable".
assert.equal(integrity.withBackup(undefined, "folders", ["/tmp/three"]).unreadable, undefined);
