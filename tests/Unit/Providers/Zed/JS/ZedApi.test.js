// ZedApi.test.js - Check history normalization and native/Flatpak launch arguments.
// Rules: Runs in plain node; launch and validation arguments must follow the declared installation type, not the executable's name.

const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const installationTypes = source("Contracts/Values/InstallationType.js");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const api = source("Providers/Zed/JS/ZedApi.js").create();
const propertiesModule = source("Providers/Zed/JS/ZedProperties.js");
const properties = propertiesModule.create(propertiesModule.defaultConfiguration());
// The number of rows in the local history fixture below.
const FIXTURE_RECORD_COUNT = 3;
// The remote connection ID that the folder row in the remote fixture uses.
const REMOTE_FOLDER_CONNECTION_ID = 7;
// The SSH port that the remote folder connection uses: not the default, so the port must be reported.
const NON_DEFAULT_SSH_PORT = 2222;
// The remote connection ID that the file row in the remote fixture uses.
const REMOTE_FILE_CONNECTION_ID = 8;
// The remote connection ID of the endpoint checks, which vary only the host.
const ENDPOINT_CONNECTION_ID = 3;
// The default SSH port, which the URL leaves out when the connection uses it.
const DEFAULT_SSH_PORT = 22;
const records = api.parseHistory(
    {
        rows: [
            { path: "/tmp/日本語", kind: resourceKinds.Folder, timestamp: "2026-11-17 10:00:00" },
            { path: "/tmp/file.js", kind: resourceKinds.File, timestamp: "2026-11-17 10:00:00" },
            { path: "ssh://remote/file", kind: resourceKinds.File }
        ]
    },
    properties
);
assert.equal(records.length, FIXTURE_RECORD_COUNT);
assert.equal(records[2].path, "ssh://remote/file");
assert.equal(records[0].openedAt, Date.parse("2026-11-17T10:00:00Z"));
assert.deepEqual(Array.from(api.launchArgs("/tmp/日本語", properties, "/home/test")), [
    "/usr/bin/flatpak",
    "run",
    "dev.zed.Zed",
    "/tmp/日本語"
]);
assert.deepEqual(Array.from(api.validationArgs(properties, "/home/test")), [
    "/usr/bin/flatpak",
    "info",
    "--show-ref",
    "dev.zed.Zed"
]);
assert.equal(api.validateExecutable("app/dev.zed.Zed/x86_64/stable\n", properties), true);
assert.throws(() => api.validateExecutable("app/other/x86_64/stable", properties));
properties.executable = "/usr/bin/zed";
properties.installationType = installationTypes.Native;
properties.extraArguments = ["--new"];
assert.deepEqual(Array.from(api.launchArgs("/tmp/file.js", properties, "/home/test")), [
    "/usr/bin/zed",
    "--new",
    "/tmp/file.js"
]);
assert.equal(api.validateExecutable("Zed 1.28.1", properties), true);
assert.throws(() => api.validateHistory([], properties));

const repeated = api.parseHistory(
    {
        rows: [
            { path: "/tmp/item", kind: resourceKinds.Folder, timestamp: "2026-11-17 10:00:00" },
            { path: "/tmp/item", kind: resourceKinds.File, timestamp: "2026-10-17 10:00:00" }
        ]
    },
    properties
);
assert.equal(repeated.length, 1);
assert.equal(repeated[0].kind, resourceKinds.File);
assert.equal(repeated[0].openedAt, Date.parse("2026-11-17T10:00:00Z"));

// The declared installation type, not the executable's name, determines the launch command.
properties.installationType = installationTypes.Flatpak;
properties.executable = "/opt/custom-flatpak";
assert.deepEqual(Array.from(api.launchArgs("/tmp/project", properties, "/home/test")), [
    "/opt/custom-flatpak",
    "run",
    "dev.zed.Zed",
    "--new",
    "/tmp/project"
]);
const snap = propertiesModule.create({
    id: properties.providerId,
    name: "Zed",
    installationType: installationTypes.Snap,
    executable: "/usr/bin/snap",
    config: "/tmp/data",
    extraArguments: ["--new"]
});
assert.deepEqual(Array.from(api.launchArgs("/tmp/my project", snap, "/home/test")), [
    "/usr/bin/snap",
    "run",
    "zed",
    "--new",
    "/tmp/my project"
]);
assert.deepEqual(Array.from(api.validationArgs(snap, "/home/test")), ["/usr/bin/snap", "list", "zed"]);
assert.equal(api.validateExecutable("Name Version Rev Tracking\nzed 1.0 5 stable\n", snap), true);
assert.throws(() => api.validateExecutable("Name Version\nother 1.0", snap));
assert.equal(
    source("Providers/Zed/JS/ZedDescriptor.js")
        .create()
        .installations.find((option) => option.type === installationTypes.Snap).config,
    "~/.local/share/zed"
);

// Remote workspace paths retain their connection identity and can be opened without probing the host.
const remoteRecords = api.parseHistory(
    {
        rows: [
            {
                path: "/work/project",
                kind: resourceKinds.Folder,
                remoteId: REMOTE_FOLDER_CONNECTION_ID,
                connection: { kind: "ssh", host: "server", user: "dev", port: NON_DEFAULT_SSH_PORT }
            },
            { path: "/work/other", kind: resourceKinds.File, remoteId: REMOTE_FILE_CONNECTION_ID }
        ]
    },
    properties
);
assert.equal(remoteRecords[0].path, "ssh://dev@server:2222/work/project");
assert.equal(remoteRecords.length, 1, "unlaunchable remote entries must not be reported");

assert.throws(
    () => api.launchArgs("zed-remote://connection-8/work/other", properties, "/home/test"),
    /remote connection/
);

assert.equal(
    api.parseHistory({ rows: [{ path: "other-scheme://host/file", kind: resourceKinds.File }] }, properties).length,
    0
);

const badEndpoint = api.parseHistory(
    {
        rows: [
            {
                path: "/work",
                remoteId: ENDPOINT_CONNECTION_ID,
                connection: { kind: "ssh", host: "host name", port: DEFAULT_SSH_PORT }
            }
        ]
    },
    properties
);
assert.equal(badEndpoint.length, 0);
const ipv6 = api.parseHistory(
    {
        rows: [
            {
                path: "/work",
                remoteId: ENDPOINT_CONNECTION_ID,
                connection: { kind: "ssh", host: "2001:db8::1", port: DEFAULT_SSH_PORT }
            }
        ]
    },
    properties
);
assert.equal(ipv6[0].path, "ssh://[2001:db8::1]:22/work");
