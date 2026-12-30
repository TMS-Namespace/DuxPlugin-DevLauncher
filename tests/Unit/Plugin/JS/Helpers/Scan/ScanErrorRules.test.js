// ScanErrorRules.test.js - Check the scan error text, the limit message, and the error an IDE row shows.
// Rules: Test: scan failures must give readable messages naming the folder, and an IDE row shows only its own error. Runs in plain node.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const scanErrors = source("Helpers/Scan/ScanErrorRules.js");
// The exit status that the timeout command gives when a scan runs out of time.
const TIMEOUT_EXIT_STATUS = 124;
// The number of repositories that one folder scan lists before it stops.
const REPOSITORY_LIMIT = 500;
assert.match(scanErrors.repository(TIMEOUT_EXIT_STATUS, ""), /timed out/);
assert.match(scanErrors.repository(1, "find: Permission denied"), /permission denied/);
assert.match(scanErrors.repository(1, "No such file or directory"), /no longer exists/);
assert.match(
    scanErrors.forFolder("/home/test/projects", 1, "Permission denied"),
    /Repository folder \/home\/test\/projects:.*permission denied/
);
assert.match(
    scanErrors.limitReached("/home/test/later", REPOSITORY_LIMIT),
    new RegExp(
        String.raw`Repository folder \/home\/test\/later has more than ${REPOSITORY_LIMIT} repositories.*only the first ${REPOSITORY_LIMIT}`
    )
);
// An IDE's row shows only the error recorded for that IDE.
assert.equal(
    scanErrors.forProvider("id-one", [{ providerId: "id-one", message: "History read failed." }]),
    "History read failed."
);
assert.equal(scanErrors.forProvider("id-two", [{ providerId: "id-one", message: "History read failed." }]), "");
