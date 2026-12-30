// FileMetadataRules.test.js - Check metadata cache and missing-path rules.
// Rules: Test: only a confirmed absence counts as missing, and cache keys group files by type while keeping folders and special file names apart.

const assert = require("node:assert/strict");
const source = require("../../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const fileMetadataRules = source("Helpers/Files/FileMetadataRules.js");
const fileStatusRules = source("Helpers/Files/FileStatusRules.js");
assert.equal(fileStatusRules.missing({ code: "ENOENT", error: "No such file or directory" }), true);
assert.equal(fileStatusRules.missing({ code: "EACCES", error: "Permission denied" }), false);
assert.equal(
    fileMetadataRules.cacheKey("/tmp/compose.yaml", resourceKinds.File),
    fileMetadataRules.cacheKey("/tmp/compose1.YAML", resourceKinds.File)
);
assert.notEqual(
    fileMetadataRules.cacheKey("/tmp/one", resourceKinds.Folder),
    fileMetadataRules.cacheKey("/tmp/two", resourceKinds.Folder)
);
assert.notEqual(
    fileMetadataRules.cacheKey("/tmp/Makefile", resourceKinds.File),
    fileMetadataRules.cacheKey("/tmp/Dockerfile", resourceKinds.File)
);
