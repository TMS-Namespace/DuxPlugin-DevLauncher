// Lint.test.js - Reject an explicitly configured Qt 5 linter instead of reporting a false pass.
// Rules: Test: lint must fail when QMLLINT reports a Qt 5 version. The fake linter lives in a temporary folder that is removed afterwards.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// The Qt major version named in the message that lint prints when no Qt 6 linter exists.
const REQUIRED_QT_MAJOR_VERSION = 6;

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "dev-launcher-qt-version-"));
try {
    const fakeLint = path.join(fixture, "qmllint");
    fs.writeFileSync(fakeLint, '#!/bin/sh\nprintf "qmllint 1.0\\n"\n', { mode: 0o755 });
    const result = spawnSync(process.execPath, [path.resolve(__dirname, "./Lint.js")], {
        encoding: "utf8",
        env: { ...process.env, QMLLINT: fakeLint }
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, new RegExp(`Qt ${REQUIRED_QT_MAJOR_VERSION} qmllint was not found`));
} finally {
    fs.rmSync(fixture, { recursive: true, force: true });
}
