// RunAll.js - Exercise pure rules and real offscreen QML entry points.
// Rules: Runs every node unit test and the offscreen QML harnesses; any failed command, missing pass marker, or diagnostic fails the run.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { encodeShada } = require("./Helpers/ShadaFixture.cjs");
const { copyScript, fixtureRoot, readFixture } = require("./Helpers/Fixtures.cjs");

// The number of folders under the many-root fixture, which is the repository cap, so the folder after them is reported.
const REPOSITORY_CAP_FIXTURE_FOLDER_COUNT = 500;
// The fixture time stamp of the NeoVim ShaDa header entry, which is only a value the reader accepts.
const NEOVIM_HEADER_TIMESTAMP = 1700000000;
// The ShaDa entry type that stores a file mark, as NeoVim's ShaDa format defines it.
const NEOVIM_FILE_MARK_ENTRY_TYPE = 10;
// The fixture time stamp of the NeoVim file mark for the project's main file.
const NEOVIM_MAIN_FILE_MARK_TIMESTAMP = 1700000100;
// The fixture time stamp of the NeoVim file mark for the project folder.
const NEOVIM_FOLDER_MARK_TIMESTAMP = 1700000200;
// The fixture time stamp of the NeoVim file mark for a path that no longer exists.
const NEOVIM_MISSING_MARK_TIMESTAMP = 1700000300;
// The fixture time stamp of the NeoVim file mark for a remote path.
const NEOVIM_REMOTE_MARK_TIMESTAMP = 1700000400;
// The milliseconds a real QML harness may run before the runner stops it.
const QML_HARNESS_TIMEOUT_MILLISECONDS = 12000;
// The milliseconds a live QML harness may run before the runner stops it.
const LIVE_HARNESS_TIMEOUT_MILLISECONDS = 8000;
// How many times the runner checks for the stand-in terminal's launch file, each check followed by a short sleep.
const NEOVIM_LAUNCH_WAIT_ATTEMPTS = 50;

// Run one command with its output passed through to the console, and throw if it exits non-zero.
function run(command, argumentsList, options = {}) {
    const result = spawnSync(command, argumentsList, { encoding: "utf8", stdio: "inherit", ...options });
    if (result.status !== 0) throw new Error(command + " failed: " + String(result.error || result.status));
}

// Run one Quickshell harness and fail on its pass marker, any diagnostic, or a non-zero exit.
function runShell(request) {
    const { shellFile, environment, timeout, passMarker, label } = request;
    const result = spawnSync("quickshell", ["-p", shellFile], {
        cwd: path.resolve(__dirname, ".."),
        env: environment,
        encoding: "utf8",
        timeout: timeout
    });
    const output = (result.stdout || "") + (result.stderr || "");
    for (const line of output.split("\n")) if (/T:|WARN|Error|Failed|qml:/.test(line)) console.log(line);
    const diagnostics = output
        .split("\n")
        .filter(
            (line) =>
                /WARN|Failed|T:FAIL|T:ERROR/.test(line) &&
                !line.includes(passMarker) &&
                !line.includes("quickshell.ipc: Failed to start IPC server")
        );
    if (result.status !== 0 || !output.includes(passMarker) || diagnostics.length)
        throw new Error(label + " failed: " + output);
}

// Build a temporary fixture of fake IDE tools, history databases, and icons, then run the QML harnesses against it and check the launch files.
function runQml() {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "dev-launcher-"));
    try {
        const runtime = path.join(fixture, "runtime");
        const bin = path.join(fixture, "bin");
        const project = path.join(fixture, "sample");
        const secondProject = path.join(fixture, "other-root", "second-sample");
        const recentFile = path.join(fixture, "example.js");
        const dataFolder = path.join(fixture, "Code");
        const secondDataFolder = path.join(fixture, "Code2");
        const launchFile = path.join(fixture, "launch-arguments.txt");
        const systemLaunchFile = path.join(fixture, "system-launch.txt");
        fs.mkdirSync(runtime, { mode: 0o700 });
        fs.mkdirSync(bin);
        fs.mkdirSync(path.join(fixture, "icons"));
        for (const [iconName, color] of [
            ["folder-special", "#2277bb"],
            ["text-x-javascript", "#ddaa11"],
            ["text-x-yaml", "#cc4477"],
            ["text-x-generic", "#666688"],
            ["vscode", "#1188dd"],
            ["folder", "#2277bb"]
        ])
            fs.writeFileSync(
                path.join(fixture, "icons", iconName + ".svg"),
                readFixture("plain-icon.svg").replace("COLOR", color)
            );
        fs.mkdirSync(path.join(project, ".git"), { recursive: true });
        fs.mkdirSync(path.join(secondProject, ".git"), { recursive: true });
        fs.mkdirSync(path.join(fixture, "unreadable"), { mode: 0o000 });
        fs.mkdirSync(path.join(fixture, "private-stat"), { mode: 0o000 });
        // A folder with exactly the repository cap lets the regression harness prove that the next folder is reported.
        for (let index = 0; index < REPOSITORY_CAP_FIXTURE_FOLDER_COUNT; index++)
            fs.mkdirSync(path.join(fixture, "many-root", "repo-" + index, ".git"), { recursive: true });
        fs.writeFileSync(recentFile, "export const fixture = true;\n");
        // Injected launcher items must exist, because a stat refresh drops the items whose files are missing.
        for (const name of [
            "second-example.js",
            "icon-fixture-one.yaml",
            "icon-fixture-two.yaml",
            "history-capped.js",
            "history-expired.js",
            "sort-older.js",
            "sort-newer.js",
            "workspace.code-workspace"
        ])
            fs.writeFileSync(path.join(fixture, name), "fixture\n");
        fs.mkdirSync(path.join(dataFolder, "User", "globalStorage"), { recursive: true });
        fs.mkdirSync(path.join(secondDataFolder, "User", "globalStorage"), { recursive: true });
        fs.mkdirSync(path.join(fixture, "UnreadableHistory", "User", "globalStorage"), { recursive: true });
        fs.writeFileSync(
            path.join(fixture, "UnreadableHistory", "User", "globalStorage", "state.vscdb"),
            "unreadable",
            { mode: 0o000 }
        );
        const code = path.join(bin, "code");
        const otherCode = path.join(bin, "othercode");
        const codeInsiders = path.join(bin, "code-insiders");
        const snap = path.join(bin, "snap");
        const snapLaunchFile = path.join(fixture, "snap-launch.txt");
        const systemOpen = path.join(bin, "xdg-open");
        const find = path.join(bin, "find");
        run("python3", [
            "-c",
            "import sqlite3,sys,json; database=sqlite3.connect(sys.argv[1]); database.execute('CREATE TABLE ItemTable (key TEXT PRIMARY KEY, value TEXT)'); database.execute('INSERT INTO ItemTable VALUES (?, ?)', ('history.recentlyOpenedPathsList', json.dumps({'entries':[{'folderUri':sys.argv[2]},{'fileUri':sys.argv[3]}]}))); database.commit()",
            path.join(dataFolder, "User", "globalStorage", "state.vscdb"),
            "file://" + project,
            "file://" + recentFile
        ]);
        // A history database under a path with an apostrophe checks that the SQLite path quoting keeps the read working.
        fs.mkdirSync(path.join(fixture, "it's"), { recursive: true });
        run("python3", [path.join(fixtureRoot, "write-vscode-state.py"), path.join(fixture, "it's", "state.vscdb")]);
        run("python3", [
            path.join(fixtureRoot, "write-vscode-state.py"),
            path.join(secondDataFolder, "User", "globalStorage", "state.vscdb"),
            "file://" + secondProject
        ]);
        copyScript("ide-code.sh", code);
        copyScript("ide-snap.sh", snap);
        copyScript("ide-code-version.sh", otherCode);
        copyScript("ide-insiders.sh", codeInsiders);
        copyScript("system-open.sh", systemOpen);
        copyScript("find-blocked.sh", find);
        fs.mkdirSync(path.join(fixture, "absent", "db", "0-stable"), { recursive: true });
        const riderConfig = path.join(fixture, "RiderConfigs", "Rider2025.2", "options");
        const riderOlder = path.join(fixture, "RiderConfigs", "Rider2024.1", "options");
        const riderBroken = path.join(fixture, "BrokenRider", "options");
        const riderBinary = path.join(fixture, "Rider Install", "bin", "rider");
        fs.mkdirSync(riderConfig, { recursive: true });
        fs.mkdirSync(riderOlder, { recursive: true });
        fs.mkdirSync(riderBroken, { recursive: true });
        fs.mkdirSync(path.dirname(riderBinary), { recursive: true });
        fs.writeFileSync(
            path.join(riderConfig, "recentSolutions.xml"),
            readFixture("rider-recent-solutions-compact.xml")
        );
        fs.writeFileSync(path.join(riderOlder, "recentSolutions.xml"), readFixture("rider-recent-solutions-older.xml"));
        fs.writeFileSync(path.join(riderBroken, "recentSolutions.xml"), readFixture("rider-broken.xml"));
        // A mixed configuration: one valid version folder and one truncated version folder, for the per-file skipping check.
        const riderMixedValid = path.join(fixture, "RiderMixed", "Rider2025.2", "options");
        const riderMixedBroken = path.join(fixture, "RiderMixed", "Rider2024.1", "options");
        fs.mkdirSync(riderMixedValid, { recursive: true });
        fs.mkdirSync(riderMixedBroken, { recursive: true });
        fs.writeFileSync(
            path.join(riderMixedValid, "recentSolutions.xml"),
            fs.readFileSync(path.join(riderConfig, "recentSolutions.xml"))
        );
        fs.writeFileSync(path.join(riderMixedBroken, "recentSolutions.xml"), readFixture("rider-broken.xml"));
        fs.writeFileSync(path.join(fixture, "Rider Install", "product-info.json"), '{"productCode":"RD"}');
        copyScript("rider-binary.sh", riderBinary);
        const zedDatabase = path.join(fixture, "Zed", "db", "0-stable", "db.sqlite");
        fs.mkdirSync(path.dirname(zedDatabase), { recursive: true });
        run("python3", [
            path.join(fixtureRoot, "write-zed-database.py"),
            zedDatabase,
            path.join(fixtureRoot, "zed-history.sql")
        ]);
        const unicodeRoot = path.join(fixture, "Unicode 日本語 العربية 😀 '\"$`\\\n\t ");
        fs.mkdirSync(unicodeRoot);
        fs.copyFileSync(code, path.join(unicodeRoot, "code"));
        fs.chmodSync(path.join(unicodeRoot, "code"), 0o755);
        fs.copyFileSync(path.join(fixture, "it's", "state.vscdb"), path.join(unicodeRoot, "state.vscdb"));
        fs.writeFileSync(path.join(unicodeRoot, "file\nname\t "), "fixture");
        // A NeoVim ShaDa file with a folder, a file, a marked path that is gone, and a remote mark, read by the real NeoVim reader.
        const neovimState = path.join(fixture, "NeoVim", "state");
        const neovimProject = path.join(fixture, "NeoVim", "project");
        fs.mkdirSync(path.join(neovimState, "shada"), { recursive: true });
        fs.mkdirSync(neovimProject, { recursive: true });
        fs.writeFileSync(path.join(neovimProject, "main.lua"), "print('fixture')\n");
        fs.writeFileSync(
            path.join(neovimState, "shada", "main.shada"),
            encodeShada([
                { type: 1, timestamp: NEOVIM_HEADER_TIMESTAMP, data: { generator: "nvim", version: "NVIM v0.12.6" } },
                {
                    type: NEOVIM_FILE_MARK_ENTRY_TYPE,
                    timestamp: NEOVIM_MAIN_FILE_MARK_TIMESTAMP,
                    data: { f: path.join(neovimProject, "main.lua") }
                },
                {
                    type: NEOVIM_FILE_MARK_ENTRY_TYPE,
                    timestamp: NEOVIM_FOLDER_MARK_TIMESTAMP,
                    data: { f: neovimProject }
                },
                {
                    type: NEOVIM_FILE_MARK_ENTRY_TYPE,
                    timestamp: NEOVIM_MISSING_MARK_TIMESTAMP,
                    data: { f: path.join(neovimProject, "missing.md") }
                },
                {
                    type: NEOVIM_FILE_MARK_ENTRY_TYPE,
                    timestamp: NEOVIM_REMOTE_MARK_TIMESTAMP,
                    data: { f: "scp://dev@example.test/home/dev/remote.md" }
                }
            ])
        );
        // A stand-in terminal records the arguments that NeoVim's launch hands it, so the real detached launch is checked without a window.
        const neovimLaunchFile = path.join(fixture, "neovim-launch.txt");
        copyScript("terminal.sh", path.join(bin, "gnome-terminal"));
        // A stand-in systemd-run records each scoped launch line, then drops its own options and runs the IDE command, so the real detached launch is checked without a window.
        const scopeLaunchFile = path.join(fixture, "scope-launch.txt");
        copyScript("systemd-run.sh", path.join(bin, "systemd-run"));
        const environment = {
            ...process.env,
            // A systemd user service sets INVOCATION_ID, so the launches must be placed in scopes.
            INVOCATION_ID: "harness-invocation",
            DEV_LAUNCHER_SCOPE_LAUNCH_FILE: scopeLaunchFile,
            DEV_LAUNCHER_NEOVIM_LAUNCH_FILE: neovimLaunchFile,
            DEV_LAUNCHER_UNICODE_ROOT: unicodeRoot,
            QT_QPA_PLATFORM: "offscreen",
            XDG_RUNTIME_DIR: runtime,
            XDG_CACHE_HOME: path.join(fixture, "cache"),
            XDG_DATA_HOME: path.join(fixture, "data"),
            DEV_LAUNCHER_FIXTURE: fixture,
            DEV_LAUNCHER_RIDER_PATH: riderBinary,
            DEV_LAUNCHER_RIDER_PROBE_FILE: path.join(fixture, "rider-was-started"),
            DEV_LAUNCHER_SNAP_PATH: snap,
            DEV_LAUNCHER_SNAP_LAUNCH_FILE: snapLaunchFile,
            DEV_LAUNCHER_CODE_PATH: code,
            DEV_LAUNCHER_CODE_INSIDERS_PATH: codeInsiders,
            DEV_LAUNCHER_PLUGIN_ROOT: path.resolve(__dirname, ".."),
            DEV_LAUNCHER_LAUNCH_FILE: launchFile,
            DEV_LAUNCHER_SYSTEM_LAUNCH_FILE: systemLaunchFile,
            PATH: bin + ":" + process.env.PATH,
            NO_COLOR: "1"
        };
        for (const name of ["DISPLAY", "WAYLAND_DISPLAY", "QT_QPA_PLATFORMTHEME", "QT_QPA_PLATFORMTHEME_QT6"])
            delete environment[name];
        runShell({
            shellFile: "tests/Helpers/Harness/shell.qml",
            environment,
            timeout: QML_HARNESS_TIMEOUT_MILLISECONDS,
            passMarker: "T:PASS QML entry points",
            label: "QML integration"
        });
        runShell({
            shellFile: "tests/Helpers/Harness/regression.qml",
            environment,
            timeout: QML_HARNESS_TIMEOUT_MILLISECONDS,
            passMarker: "T:PASS regression fixes",
            label: "QML regression checks"
        });
        if (fs.existsSync(path.join(fixture, "absent", "db", "0-stable", "db.sqlite")))
            throw new Error("Zed reader created a missing database");
        // The detached launch may finish after the harness exits, so the stand-in terminal's file is awaited for a short time.
        for (let attempt = 0; attempt < NEOVIM_LAUNCH_WAIT_ATTEMPTS && !fs.existsSync(neovimLaunchFile); attempt++)
            spawnSync("sleep", ["0.1"]);
        const neovimArguments = fs.existsSync(neovimLaunchFile)
            ? fs.readFileSync(neovimLaunchFile, "utf8").trimEnd().split("\n")
            : [];
        const neovimExpected = ["--", "nvim", path.join(neovimProject, "main.lua")];
        if (JSON.stringify(neovimArguments) !== JSON.stringify(neovimExpected))
            throw new Error("NeoVim launch arguments differ: " + JSON.stringify(neovimArguments));
        const snapLaunches = fs.readFileSync(snapLaunchFile, "utf8").trimEnd().split("\n");
        if (
            JSON.stringify(snapLaunches) !==
            JSON.stringify([
                "run",
                "code",
                "/tmp/snap-code-item",
                "run",
                "zed",
                "/tmp/snap-zed-item",
                "run",
                "rider",
                "/tmp/snap-rider-item"
            ])
        )
            throw new Error("Snap providers did not launch their selected packages: " + JSON.stringify(snapLaunches));
        if (fs.existsSync(path.join(fixture, "rider-was-started")))
            throw new Error("Rider validation launched the IDE");
        const actual = fs.readFileSync(launchFile, "utf8").trimEnd().split("\n");
        const expected = ["--reuse-window", "--profile", "Work", project];
        if (JSON.stringify(actual) !== JSON.stringify(expected))
            throw new Error("Provider launch arguments differ: " + JSON.stringify(actual));
        // Every IDE launch must start inside its own scope, and the VS Code launch keeps its arguments after the scope options.
        const scopeLines = fs.existsSync(scopeLaunchFile)
            ? fs.readFileSync(scopeLaunchFile, "utf8").trimEnd().split("\n")
            : [];
        const scopePrefix = "--user --scope --collect --quiet --unit=app-dev-launcher-";
        if (!scopeLines.length || !scopeLines.every((line) => line.startsWith(scopePrefix)))
            throw new Error("IDE launches did not all start in their own scope: " + JSON.stringify(scopeLines));
        if (
            !scopeLines.some(
                (line) => line.startsWith(scopePrefix + "vscode-") && line.endsWith(" " + expected.join(" "))
            )
        )
            throw new Error("VS Code launch was not placed in its scope: " + JSON.stringify(scopeLines));
        const systemPaths = fs.readFileSync(systemLaunchFile, "utf8").trimEnd().split("\n");
        if (!systemPaths.includes(fixture) || !systemPaths.includes(project))
            throw new Error(
                "System default did not open the selected item and its location: " + JSON.stringify(systemPaths)
            );
    } finally {
        fs.rmSync(fixture, { recursive: true, force: true });
    }
}

// Run the opt-in live checks (VS Code, Zed, Rider) against the user's real local data, using temporary copies where files are read.
function runLive() {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "dev-launcher-live-"));
    try {
        const runtime = path.join(fixture, "runtime");
        fs.mkdirSync(runtime, { mode: 0o700 });
        const environment = {
            ...process.env,
            QT_QPA_PLATFORM: "offscreen",
            XDG_RUNTIME_DIR: runtime,
            XDG_DATA_HOME: path.join(fixture, "data"),
            DEV_LAUNCHER_PLUGIN_ROOT: path.resolve(__dirname, "..")
        };
        for (const name of ["DISPLAY", "WAYLAND_DISPLAY", "QT_QPA_PLATFORMTHEME", "QT_QPA_PLATFORMTHEME_QT6"])
            delete environment[name];
        const result = spawnSync(
            "quickshell",
            ["-p", "tests/Integration/Live/Providers/VSCode/QML/HistoryDatabase.test.qml"],
            {
                cwd: path.resolve(__dirname, ".."),
                env: environment,
                encoding: "utf8",
                timeout: LIVE_HARNESS_TIMEOUT_MILLISECONDS
            }
        );
        const output = (result.stdout || "") + (result.stderr || "");
        for (const line of output.split("\n")) if (line.includes("T:")) console.log(line);
        if (result.status !== 0 || !output.includes("T:PASS live VS Code history") || output.includes("T:FAIL"))
            throw new Error("Live VS Code history check failed: " + output);
        const zedSource = path.join(os.homedir(), ".var/app/dev.zed.Zed/data/zed/db/0-stable/db.sqlite");
        if (fs.existsSync(zedSource)) {
            // SQLite may need sidecar files even for a read; allow those only beside a temporary snapshot.
            const zedCopy = path.join(fixture, "zed-history.sqlite");
            for (const suffix of ["", "-wal", "-shm"])
                if (fs.existsSync(zedSource + suffix)) fs.copyFileSync(zedSource + suffix, zedCopy + suffix);
            environment.DEV_LAUNCHER_LIVE_ZED_HISTORY = zedCopy;
            runShell({
                shellFile: "tests/Integration/Live/Providers/Zed/QML/ZedRecents.test.qml",
                environment,
                timeout: LIVE_HARNESS_TIMEOUT_MILLISECONDS,
                passMarker: "T:PASS live Zed history",
                label: "Live Zed history"
            });
        }
        run("node", ["tests/Integration/Live/Providers/Rider/JS/RiderHistory.test.js"]);
    } finally {
        fs.rmSync(fixture, { recursive: true, force: true });
    }
}

// Return every *.test.js file under the given directory, searching subfolders, so each can run in its own process.
function testFiles(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(function (entry) {
        const location = path.join(directory, entry.name);
        return entry.isDirectory() ? testFiles(location) : entry.name.endsWith(".test.js") ? [location] : [];
    });
}
for (const directory of ["Audits", "Unit"]) {
    for (const testFile of testFiles(path.join(__dirname, directory)).sort()) run("node", [testFile]);
}
runQml();
if (process.argv.includes("--live")) runLive();
console.log("All tests passed");
