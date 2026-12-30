// ZedRecents.qml - Read Zed's workspace and file history through its own SQLite database.
// Rules: The database file is checked with a Dux stat before it is attached, so SQLite never creates an empty file, and only one read runs at a time.
import "../../../Plugin/JS/Contracts/Values/ResourceKind.js" as ResourceKind
import "../../../Plugin/JS/Helpers/Database/SqlStatements.js" as SqlStatements
import "../../../Plugin/JS/Helpers/Files/PathRules.js" as PathRules
import QtQuick
import QtQuick.LocalStorage
import Quickshell
import Quickshell.Io

// The Zed history reader: it checks the database file exists, then reads its workspace and file rows in one query-only pass.
QtObject {
    id: root

    // The most rows that each history query returns.
    readonly property int maxHistoryRows: 500
    // The estimated size in bytes that Qt reserves for the Zed history database when it is opened.
    readonly property int databaseEstimatedSize: 1024
    property bool running: false
    property var currentApi: null
    property var currentProperties: null
    // The callback that receives the records once the read finishes.
    property var completed: null
    // The expanded path of the Zed database for the current read.
    property string databasePath: ""
    // The plugin's file service stat, which checks the database is a file before the read starts.
    property var statPath: null
    // The provider's SQL file, which holds every statement this reader runs. It is loaded at once, so a read never waits.
    property FileView statementFile

    // Check the database exists before attaching it, because SQLite otherwise creates a missing file.
    function read(api, properties, callback, statFunction) {
        if (running)
            return false;

        running = true;
        currentApi = api;
        currentProperties = properties;
        completed = callback;
        statPath = statFunction;
        databasePath = PathRules.expand(api.sources(properties)[0].path, Quickshell.env("HOME"), Quickshell.env("XDG_CONFIG_HOME"));
        if (!statPath) {
            finish(null);
            return true;
        }
        statPath(databasePath, function(result) {
            root.finish(result);
        });
        return true;
    }

    // A file answer is the only one that opens the database; a missing, unreadable, or directory path is a failed source,
    // so the previous cache remains intact.
    function finish(result) {
        const entry = result && !result.error ? (result.entry || result) : null;
        if (!entry || entry.isDir) {
            running = false;
            completed([], "Could not read Zed history. Check its data folder.", "Zed history database is unavailable", false);
            return ;
        }
        let records;
        try {
            records = currentApi.parseHistory({
                "rows": readDatabase(databasePath)
            }, currentProperties);
        } catch (caughtError) {
            running = false;
            completed([], "Could not read Zed history. Check its data folder.", String(caughtError), false);
            return ;
        }
        running = false;
        completed(records, "", "", true);
    }

    // Return one named statement from the provider's SQL file, so the query text stays in its own file.
    function statement(name) {
        return SqlStatements.statementNamed(statementFile.text(), name);
    }

    // Attach with SQLite query-only mode for the duration of the query and release it even if the schema is unsupported.
    function readDatabase(path) {
        if (!path.startsWith("/") || path.includes("\u0000"))
            return [];

        const database = LocalStorage.openDatabaseSync("DevLauncherZedHistory", "1.0", "Read Zed history", databaseEstimatedSize);
        let attached = false;
        const records = [];
        try {
            database.transaction(function(transaction) {
                transaction.executeSql(statement("query-only"));
                transaction.executeSql(statement("attach"), [path]);
                attached = true;
                const connections = {
                };
                const tables = transaction.executeSql(statement("has-remote-connections"));
                if (tables.rows.length) {
                    const rows = transaction.executeSql(statement("remote-connections"));
                    for (let i = 0; i < rows.rows.length; i++) {
                        const connection = rows.rows.item(i);
                        connections[connection.id] = connection;
                    }
                }
                const workspaces = transaction.executeSql(statement("workspaces"), [maxHistoryRows]);
                for (let i = 0; i < workspaces.rows.length; i++) {
                    const workspace = workspaces.rows.item(i);
                    for (const entry of String(workspace.paths || "").split("\n")) if (entry) {
                        records.push({
                            "path": entry,
                            "kind": ResourceKind.Folder,
                            "timestamp": workspace.timestamp,
                            "remoteId": workspace.remoteId,
                            "connection": connections[workspace.remoteId]
                        });
                    }
                }
                const files = transaction.executeSql(statement("editor-files"), [maxHistoryRows]);
                for (let i = 0; i < files.rows.length; i++) {
                    const file = files.rows.item(i);
                    records.push({
                        "path": file.path,
                        "kind": ResourceKind.File,
                        "timestamp": file.timestamp,
                        "remoteId": file.remoteId,
                        "connection": connections[file.remoteId]
                    });
                }
                const navigation = transaction.executeSql(statement("navigation-files"), [maxHistoryRows]);
                for (let i = 0; i < navigation.rows.length; i++) {
                    const file = navigation.rows.item(i);
                    records.push({
                        "path": file.path,
                        "kind": ResourceKind.File,
                        "timestamp": file.timestamp,
                        "remoteId": file.remoteId,
                        "connection": connections[file.remoteId]
                    });
                }
            });
        } finally {
            if (attached)
                database.transaction(function(transaction) {
                transaction.executeSql(statement("detach"));
            });
        }
        return records;
    }

    statementFile: FileView {
        path: Qt.resolvedUrl("../SQL/history.sql")
        blockLoading: true
        printErrors: false
    }

}
