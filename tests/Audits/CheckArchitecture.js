// CheckArchitecture.js - Keep QML registration and resource access in the intended layers.
// Rules: Audit only; it fails when qmldir registration, singleton pragmas, provider imports, or concrete IDE names break the layering, and it never starts the QML shell.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Lists the QML files beneath a folder as paths relative to it, so a root registration can be compared with them.
function qmlFilesBeneath(directory, prefix) {
    return fs.readdirSync(path.join(directory, prefix), { withFileTypes: true }).flatMap((entry) => {
        const relative = prefix ? prefix + "/" + entry.name : entry.name;
        if (entry.isDirectory()) return qmlFilesBeneath(directory, relative);
        return entry.name.endsWith(".qml") ? [relative] : [];
    });
}

// Visit all QML folders, checking registration and single resource doors.
function check(directory) {
    const entries = fs.readdirSync(directory, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".qml"));
    if (files.length) {
        const registrations = fs.readFileSync(path.join(directory, "qmldir"), "utf8");
        const declared = registrations
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith("#") && !line.startsWith("module "));
        const registeredFiles = declared.map((line) => line.split(/\s+/).pop()).filter((name) => name.endsWith(".qml"));
        // A registration that names subfolder paths is the plugin root, which must cover every QML file beneath it.
        const listsSubfolders = registeredFiles.some((name) => name.includes("/"));
        assert.deepEqual(
            registeredFiles.slice().sort(),
            (listsSubfolders ? qmlFilesBeneath(directory, "") : files.map((file) => file.name)).sort(),
            directory + " must register exactly its QML files"
        );
        // Tells whether a relative QML path is a provider's Recents reader, the only provider QML file that runs processes or calls the provider API.
        const isProviderReader = (name) => /^Providers\/[A-Za-z]+\/QML\/[A-Za-z]+Recents\.qml$/.test(name);
        for (const file of files) {
            assert.match(
                registrations,
                new RegExp(
                    "\\b" + file.name.replace(".qml", "") + "\\s+[^\\n]*" + file.name.replace(".", "\\.") + "\\b"
                )
            );
            const source = fs.readFileSync(path.join(directory, file.name), "utf8");
            const relative = path.relative(path.resolve(__dirname, "../../src"), path.join(directory, file.name));
            const registration = declared.find((line) => line.split(/\s+/).pop() === file.name) || "";
            assert.equal(
                registration.startsWith("singleton "),
                /^\s*pragma Singleton\s*$/m.test(source),
                relative + " singleton registration differs from its pragma"
            );
            if (source.includes("Process {"))
                assert.ok(relative.startsWith("Plugin/QML/BackgroundWorkers/") || isProviderReader(relative), relative);
            if (source.includes("QtQuick.LocalStorage"))
                assert.ok(
                    ["Providers/VSCode/QML/HistoryDatabase.qml", "Providers/Zed/QML/ZedRecents.qml"].includes(relative),
                    relative
                );
            if (
                source.includes("HistoryPayload") ||
                source.includes("historyDatabase") ||
                source.includes("VSCodeReadCommands")
            )
                assert.ok(relative.startsWith("Providers/VSCode/QML/"), relative);
            if (source.includes("api.sources(") || source.includes("api.parseHistory("))
                assert.ok(isProviderReader(relative), relative);
            if (relative === "Plugin/QML/Services/ScanServices/ScanOrchestrator.qml") {
                assert.ok(!source.includes(".sources("), "orchestrator must not read provider sources");
                assert.ok(!source.includes(".parseHistory("), "orchestrator must not parse provider payloads");
            }
            if (source.includes("execDetached("))
                assert.ok(
                    [
                        "Plugin/QML/Services/ProviderServices/ProviderHandler.qml",
                        "Plugin/QML/Services/LaunchServices/SystemOpener.qml"
                    ].includes(relative),
                    relative
                );
            if (source.includes("Host.files"))
                assert.equal(relative, "Plugin/QML/Services/CacheServices/FileMetadataService.qml");
            if (source.includes("DesktopEntries.applications") || source.includes("svgReaderType"))
                assert.equal(relative, "Plugin/QML/Services/IconServices/ResultItemIcon.qml");
            if (source.includes("setPluginData(") || source.includes("getPluginData("))
                assert.equal(relative, "Plugin/QML/Services/StorageServices/DataStorage.qml");
            if (source.includes("VSCodeApi.js") || source.includes("VSCodeProperties.js"))
                assert.equal(relative, "Plugin/QML/Services/ProviderServices/ProvidersManager.qml");
            if (relative !== "Plugin/QML/Services/ProviderServices/ProviderHandler.qml" && !isProviderReader(relative))
                assert.ok(
                    !/\b(?:api|parts\.api)\.(?:sources|parseHistory|launchArgs|validationArgs|validationPaths|validateExecutable|validateArguments|validateHistory)\s*\(/.test(
                        source
                    ),
                    relative + " reaches around the provider facade"
                );
        }
    }
    for (const entry of entries) if (entry.isDirectory()) check(path.join(directory, entry.name));
}

check(path.resolve(__dirname, "../../src"));

// Keep every current-provider dependency in the registry or its provider folder.
const helpers = path.resolve(__dirname, "../../src/Plugin/JS/Helpers");
for (const name of fs.readdirSync(helpers).filter((name) => name.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(helpers, name), "utf8");
    assert.ok(!source.includes("../Providers/"), name + " imports a concrete provider");
}
for (const contract of [
    "src/Plugin/JS/Contracts/Providers/ProviderProperties.js",
    "src/Plugin/QML/Contracts/ProviderProperties.qml"
]) {
    const source = fs.readFileSync(path.resolve(__dirname, "../..", contract), "utf8");
    assert.ok(
        !source.includes("configDirectory") && !source.includes("sharedStorageDirectory"),
        contract + " contains VS Code settings"
    );
}

// Plugin code outside the provider folders must not name a concrete IDE, its folders, or its icons.
// Each provider declares those names through its own descriptor, so the plugin reads them from there.
const concreteIdeTerms = ["VS Code", "vscode", ".config/Code", ".vscode-shared", "code-workspace"];
// Walks a source folder recursively, skipping the Providers folders, and asserts that no QML or JS file there names a concrete IDE.
function scanForConcreteIde(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const location = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            if (entry.name !== "Providers") scanForConcreteIde(location);
            continue;
        }
        if (!/\.(qml|js)$/.test(entry.name)) continue;
        const source = fs.readFileSync(location, "utf8");
        for (const term of concreteIdeTerms)
            assert.ok(
                !source.includes(term),
                path.relative(path.resolve(__dirname, "../.."), location) +
                    " names a concrete IDE (" +
                    term +
                    "); declare it in the provider's descriptor instead"
            );
    }
}
scanForConcreteIde(path.resolve(__dirname, "../../src/Plugin/QML"));
scanForConcreteIde(path.resolve(__dirname, "../../src/Plugin/JS"));

// Provider boundary. Plugin code reaches a provider only through its Integration folder.
// A provider reaches only its own folder and the shared tools (Contracts and Helpers), never the plugin or another provider.
const sourceRoot = path.resolve(__dirname, "../../src");
const sharedToolFolders = ["Plugin/JS/Contracts", "Plugin/JS/Helpers", "Plugin/QML/Contracts"];
const providerFolder = /^Providers\/[A-Za-z]+/;
const entryPointFile = /^Providers\/[A-Za-z]+\/(JS|QML)\/Integration(\/[A-Za-z]+\.js)?$/;
// Lists every QML and JS file under a directory, searching subfolders recursively.
function sourceFiles(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(function (entry) {
        const location = path.join(directory, entry.name);
        return entry.isDirectory() ? sourceFiles(location) : /\.(qml|js)$/.test(entry.name) ? [location] : [];
    });
}
for (const file of sourceFiles(sourceRoot)) {
    const relativeFile = path.relative(sourceRoot, file);
    // Ownership is by provider name, so a provider's QML and JavaScript files count as one provider.
    const owner = (relativeFile.match(providerFolder) || [""])[0];
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/^\s*\.?import\s+"([^"]+)"/gm)) {
        const target = match[1];
        if (!target.startsWith(".")) continue;
        const resolved = path.relative(sourceRoot, path.resolve(path.dirname(file), target));
        const ownerPath = resolved;
        const insideOwner = owner !== "" && (ownerPath === owner || ownerPath.startsWith(owner + "/"));
        if (owner) {
            // A provider may use its own folder or a shared tool, but no plugin code and no other provider.
            const shared = sharedToolFolders.some(function (folder) {
                return resolved === folder || resolved.startsWith(folder + "/");
            });
            assert.ok(
                insideOwner || shared,
                relativeFile + " imports " + target + "; a provider may use only its own folder and shared tools"
            );
        } else if (providerFolder.test(resolved)) {
            assert.ok(
                entryPointFile.test(resolved),
                relativeFile +
                    " imports " +
                    target +
                    "; plugin code may reach a provider only through its Integration folder"
            );
        }
    }
}

// Dux global memory is not used for shared state or signals; shared state lives in a singleton service instead.
for (const file of sourceFiles(sourceRoot)) {
    assert.doesNotMatch(
        fs.readFileSync(file, "utf8"),
        /GlobalVar\(/,
        path.relative(sourceRoot, file) + " uses Dux global memory; use a shared singleton service"
    );
}
