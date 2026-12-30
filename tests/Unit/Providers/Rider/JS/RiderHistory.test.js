// RiderHistory.test.js - Parse Rider's XML, local paths, timestamps, and malformed histories.
// Rules: Runs in plain node; malformed XML must be refused, and only Rider's own recent-projects component may supply paths.

const assert = require("node:assert/strict");
const source = require("../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const { readFixture } = require("../../../../Helpers/Fixtures.cjs");
const history = source("Providers/Rider/JS/RiderHistory.js");
const properties = { providerId: "provider", name: "Rider" };
// The time, in epoch milliseconds, at which the first fixture solution was last opened.
const FIXTURE_OPENED_AT_MILLISECONDS = 1700000000000;
// The opened time of the newer of two entries for the same path, which the merge keeps.
const NEWER_DUPLICATE_OPENED_AT = 200;
// The opened time of the older of two entries for the same path, which the merge drops.
const OLDER_DUPLICATE_OPENED_AT = 100;
// The opened time of an entry for a different path, which the merge keeps as it is.
const OTHER_PATH_OPENED_AT = 10;
const xml = readFixture("rider-recent-solutions.xml");
const rows = history.records(xml, "/home/user", properties);
assert.equal(rows.length, 2);
assert.equal(rows[0].path, "/home/user/Project & 日本語");
assert.equal(rows[0].openedAt, FIXTURE_OPENED_AT_MILLISECONDS);
assert.equal(rows[1].path, "/tmp/a b.sln");
assert.equal(rows[1].kind, resourceKinds.File);
assert.throws(() => history.records(readFixture("rider-missing-entry-end.xml"), "/home/user", properties));
assert.throws(() => history.records(xml.replace("&amp;", "&unknown;"), "/home/user", properties));
assert.throws(() => history.records(xml.replace('key="/tmp/a&#x20;b.sln"', "key=/broken"), "/home/user", properties));
assert.throws(() => history.records(readFixture("rider-doctype.xml"), "/home/user", properties));
assert.throws(() => history.records(readFixture("rider-empty-application.xml"), "/home/user", properties));

assert.throws(() => history.records(xml.replace("&amp;", "&broken"), "/home/user", properties));
const merged = history.merge([
    { path: "/same", openedAt: NEWER_DUPLICATE_OPENED_AT },
    { path: "/same", openedAt: OLDER_DUPLICATE_OPENED_AT },
    { path: "/other", openedAt: OTHER_PATH_OPENED_AT }
]);
assert.equal(merged.length, 2);
assert.equal(merged.find((entry) => entry.path === "/same").openedAt, NEWER_DUPLICATE_OPENED_AT);

// An unrelated JetBrains component must not leak its paths into Rider history.
const unrelated = readFixture("rider-other-component.xml");
assert.equal(history.records(unrelated, "/home/user", properties).length, 0);

// Rider's launcher cannot reopen an IDE-only remote URI, so the provider does not report it.
const remoteXml = xml.replace("$USER_HOME$/Project &amp; 日本語", "ssh://server/work/project");
assert.equal(history.records(remoteXml, "/home/user", properties).length, 1);
