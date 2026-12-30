// LoadSource.cjs - Load one production QML JavaScript module for Node assertions.
// Rules: Test helper: paths starting with Providers/ resolve under src, all others under src/Plugin/JS; each call loads with a fresh module cache.
const path = require("node:path");
const { load } = require("../Audits/LoadQmlJs.js");
// Load the module at the given source path and return its context.
module.exports = relativePath => {
    const base = relativePath.startsWith("Providers/") ? "../../src" : "../../src/Plugin/JS";
    return load(path.resolve(__dirname, base, relativePath));
};
