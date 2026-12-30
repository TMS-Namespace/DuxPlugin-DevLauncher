// FolderScanningHelper.test.js - Check the find command (time, depth, excluded folders) and the repository roots read from its output.
// Rules: Test: the scan command must be bounded, shell-free and skip excluded folders only below the root. The real find runs on a temporary tree that is removed afterwards.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const source = require("../../../../Helpers/LoadSource.cjs");
const resourceKinds = source("Contracts/Values/ResourceKind.js");
const defaults = source("Helpers/Constants.js");
const helper = source("Providers/LocalGit/JS/FolderScanningHelper.js");
// A root limit above the number of distinct roots in the first fixture, so the limit does not cut the list.
const ROOT_LIST_LIMIT = 5;
// A scan depth inside the default depth, which the command must carry as its maximum depth.
const SCAN_DEPTH = 4;
// A scan depth beyond the default, which the command must cap at the default depth.
const DEPTH_BEYOND_DEFAULT = 99;
// A root limit above the number of repositories in the temporary tree, so every root is kept.
const TREE_ROOT_LIMIT = 20;

// The find output is parsed into one record per repository root, listed once, capped at the limit.
const roots = helper.repositoryRoots("/tmp/one/.git\u0000/tmp/one/.git\u0000/tmp/two/.git\u0000", ROOT_LIST_LIMIT);
assert.equal(roots.length, 2);
assert.equal(roots[0].path, "/tmp/one");
assert.equal(roots[0].kind, resourceKinds.Repository);
assert.equal(helper.repositoryRoots("/tmp/a/.git\u0000/tmp/b/.git\u0000/tmp/c/.git\u0000", 2).length, 2);

// The command runs under timeout and passes every value as its own argument, never through a shell.
const command = helper.findCommand("/tmp/projects", SCAN_DEPTH);
assert.equal(command[0], "timeout");
assert.equal(command[1], defaults.repositoryScanTimeout);
assert.equal(command[2], "find");
assert.equal(command[command.indexOf("-maxdepth") + 1], "4");
assert.equal(command[command.indexOf("-mindepth") + 1], "1");
assert.equal(
    helper.findCommand("/tmp/projects", DEPTH_BEYOND_DEFAULT)[command.indexOf("-maxdepth") + 1],
    String(defaults.defaultRepositoryDepth)
);
// Dependency and build folders are pruned, so their .git markers are never reported.
for (const folderName of ["node_modules", ".venv", "venv", "dist", "build", "target", ".cache"])
    assert.ok(command.includes(folderName), folderName + " must be excluded from the repository scan");
// Pruning stops the walk, and results are NUL-separated.
assert.ok(command.includes("-print0"));
assert.ok(command.indexOf("-prune") < command.indexOf("-print0"));
assert.equal(command[command.length - 1], "-prune");

// A scan root whose own name is an excluded folder is still searched: the pruning applies only below the root.
// This runs the real find on a temporary tree; the excluded folder inside the root must still be skipped.
const tree = fs.mkdtempSync(path.join(os.tmpdir(), "folder-scan-"));
try {
    const scanRoot = path.join(tree, "build");
    fs.mkdirSync(path.join(scanRoot, "app", ".git"), { recursive: true });
    fs.mkdirSync(path.join(scanRoot, "node_modules", "lib", ".git"), { recursive: true });
    const names = ["Värmland 日本語 😀", "quote'and\"$`", "line\nbreak\t", "back\\slash", " leading trailing "];
    for (const name of names) fs.mkdirSync(path.join(scanRoot, name, ".git"), { recursive: true });
    const rootCommand = helper.findCommand(scanRoot, SCAN_DEPTH);
    const scan = spawnSync(rootCommand[0], rootCommand.slice(1), { encoding: "utf8" });
    const found = scan.stdout.split("\u0000").filter(Boolean);
    assert.ok(
        found.includes(path.join(scanRoot, "app", ".git")),
        "the repository below a scan root named build must be found"
    );
    const records = helper.repositoryRoots(scan.stdout, TREE_ROOT_LIMIT);
    for (const name of names) assert.ok(records.some((record) => record.path === path.join(scanRoot, name)));
    assert.ok(
        !found.some((entry) => entry.includes("node_modules")),
        "excluded folders below the root must stay pruned"
    );
} finally {
    fs.rmSync(tree, { recursive: true, force: true });
}
