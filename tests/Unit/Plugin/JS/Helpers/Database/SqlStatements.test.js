// SqlStatements.test.js - Check that each named statement is picked out of a multi-statement SQL file.
// Rules: Runs in plain node; a missing name yields an empty statement, and the last statement runs to the end of the file.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const { readFixture } = require("../../../../../Helpers/Fixtures.cjs");
const statements = source("Helpers/Database/SqlStatements.js");

const text = readFixture("named-statements.sql");
// The body line under each marker line of the fixture, so the expected statements come from the file itself.
const lines = text.split("\n");
const firstBodyLine = lines[lines.indexOf("-- @query first") + 1];
const secondBodyLine = lines[lines.indexOf("-- @query second") + 1];
assert.equal(statements.statementNamed(text, "first"), firstBodyLine.trim());
assert.equal(statements.statementNamed(text, "second"), secondBodyLine.trim());
assert.equal(statements.statementNamed(text, "missing"), "");
assert.equal(statements.statementNamed("", "first"), "");
console.log("SQL statement picker tests passed");
