// ActionRules.test.js - Check per-result actions and details.
// Rules: Test: actions and details must match the item's kind and reporting IDEs, and remote items get no local file actions. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const actionOperations = source("Contracts/Values/ActionOperation.js");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const { codeId, codiumId, configured } = require("../../../../../Helpers/ProviderFixture.cjs");
const rules = source("Helpers/Launch/LauncherRules.js");

// The date of the project's cache entry, which is the date that the VS Code source gives.
const CACHE_ENTRY_DATE = 100;
// The time that VS Code last opened the project.
const CODE_OPENED_AT = 100;
// The time that VSCodium last opened the project, which is earlier than VS Code.
const CODIUM_OPENED_AT = 50;
// The result limit that the launcher applies to the item search.
const ITEM_LIMIT = 10;
// The fixed current time, in milliseconds, that the details text is built at.
const DETAILS_NOW_MILLISECONDS = 1700000000000;
// The modified time of the project, as the details text writes it in ISO form.
const MODIFIED_TEXT = "2023-11-14T22:13:20.000Z";
// The provider history date of the project, as the details text writes it in ISO form.
const PROVIDER_HISTORY_DATE_TEXT = "1970-01-01T00:00:00.100Z";

// A project that VS Code reported and a repository scan also found: one cache entry with both sources, ordered by date.
const cacheEntry = {
    path: "/tmp/project",
    name: "project",
    kind: resourceKinds.Repository,
    date: CACHE_ENTRY_DATE,
    count: 0,
    lastIde: "",
    modifiedAt: 0,
    statAt: 0,
    datedAt: Date.now(),
    launchedAt: 0,
    scannedAt: Date.now(),
    sources: [
        { id: codeId, name: "Code", openedAt: CODE_OPENED_AT },
        { id: codiumId, name: "VSCodium", openedAt: CODIUM_OPENED_AT }
    ]
};
const entries = rules.items([cacheEntry], "project @VSCodium", {
    limit: ITEM_LIMIT,
    providers: configured,
    defaultProvider: codeId,
    cutoff: 0,
    searchPaths: false,
    now: Date.now()
});
const actionRules = source("Helpers/Launch/ActionRules.js");
assert.deepEqual(
    Array.from(actionRules.actions(entries[0], configured), (action) => action.operation),
    [
        actionOperations.Provider,
        actionOperations.Provider,
        actionOperations.System,
        actionOperations.Location,
        actionOperations.Copy,
        actionOperations.Details
    ]
);
assert.equal(actionRules.actions(entries[0], configured)[1].provider, codiumId);
assert.deepEqual(
    Array.from(
        actionRules.actions(entries[0], configured).filter((action) => action.operation === actionOperations.Provider),
        (action) => action.text
    ),
    ["Open with Code", "Open with VSCodium"]
);
const folderAction = actionRules
    .actions(entries[0], configured)
    .find((action) => action.operation === actionOperations.Location);
assert.equal(folderAction.text, "Open folder");
assert.equal(folderAction.path, "/tmp/project");
for (const kind of [resourceKinds.File, resourceKinds.Workspace]) {
    const location = actionRules
        .actions({ path: "/tmp/file", kind }, [])
        .find((action) => action.operation === actionOperations.Location);
    assert.equal(location.text, "Open containing folder");
    assert.equal(location.path, "/tmp");
}
assert.equal(
    actionRules
        .actions({ path: "/tmp/project", kind: resourceKinds.Folder }, [])
        .find((action) => action.operation === actionOperations.Location).path,
    "/tmp/project"
);
assert.match(
    actionRules.details(entries[0], DETAILS_NOW_MILLISECONDS),
    new RegExp(String.raw`Path: \/tmp\/project\nSource: Code, VSCodium\nModified: ${MODIFIED_TEXT}`)
);
assert.match(
    actionRules.details(entries[0], DETAILS_NOW_MILLISECONDS),
    new RegExp(String.raw`Provider history date \(approx\.\): ${PROVIDER_HISTORY_DATE_TEXT}`)
);
assert.match(actionRules.details(entries[0], Infinity), /Modified: Unavailable/);

// Remote actions name only the IDE installations that actually reported the item.
const remote = {
    path: "vscode-remote://ssh-remote+host/work/file",
    kind: resourceKinds.File,
    sourceProviders: [codeId]
};
const remoteActions = actionRules.actions(remote, configured);
assert.deepEqual(
    Array.from(remoteActions, (action) => action.operation),
    [actionOperations.Provider, actionOperations.Copy, actionOperations.Details]
);
assert.equal(remoteActions[0].provider, codeId);
remote.sourceProviders = [codeId, codiumId];
assert.equal(
    actionRules.actions(remote, configured).filter((action) => action.operation === actionOperations.Provider).length,
    2
);
