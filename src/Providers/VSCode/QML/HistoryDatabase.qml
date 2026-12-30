// HistoryDatabase.qml - Read one VS Code history value through Qt's SQLite support.
// Rules: Callers must check that the database file exists, because attaching a missing file creates it. The database is read in query-only mode and detached afterwards.
import "../../../Plugin/JS/Helpers/Database/SqlStatements.js" as SqlStatements
import QtQuick
import QtQuick.LocalStorage
import Quickshell.Io

// The SQLite reader used by the VS Code history reader.
QtObject {
    // The estimated size in bytes that Qt reserves for the history database when it is opened.
    readonly property int databaseEstimatedSize: 1024
    // The provider's SQL file, which holds every statement this reader runs. It is loaded at once, so a read never waits.
    property FileView statementFile

    // Attach an existing database only for a query, then release it.
    function read(path, key) {
        if (!path.startsWith("/") || path.indexOf("\u0000") >= 0)
            return "";

        const database = LocalStorage.openDatabaseSync("DevLauncherHistory", "1.0", "Read IDE history", databaseEstimatedSize);
        let attached = false;
        let value = "";
        try {
            database.transaction(function(transaction) {
                transaction.executeSql(statement("query-only"));
                transaction.executeSql(statement("attach"), [path]);
                attached = true;
                const result = transaction.executeSql(statement("item-value"), [key]);
                if (result.rows.length)
                    value = result.rows.item(0).value || "";

            });
        } finally {
            if (attached)
                database.transaction(function(transaction) {
                transaction.executeSql(statement("detach"));
            });
        }
        return value;
    }

    // Return one named statement from the provider's SQL file, so the query text stays in its own file.
    function statement(name) {
        return SqlStatements.statementNamed(statementFile.text(), name);
    }

    statementFile: FileView {
        path: Qt.resolvedUrl("../SQL/history.sql")
        blockLoading: true
        printErrors: false
    }

}
