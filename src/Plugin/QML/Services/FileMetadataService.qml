// FileMetadataService.qml - Verify result paths and cache Dux file metadata by path and type.
import "../../JS/Helpers/CacheRules.js" as CacheRules
import "../../JS/Helpers/Constants.js" as Constants
import "../../JS/Helpers/FileMetadataRules.js" as FileMetadataRules
import "../../JS/Helpers/FileStatusRules.js" as FileStatusRules
import "../../JS/Helpers/PathRules.js" as PathRules
import QtQml
pragma Singleton
import QtQuick
import qs.DCommon.Common

QtObject {
    id: root

    property var cache: ({
    })
    property var pathCache: ({
    })
    property var pending: ({
    })
    property var wanted: ({
    })
    property var queue: []
    property int activeLookups: 0
    property int connectionChecks: 0
    // Entry counts kept beside the caches, so trimming never has to count keys.
    property int pathCount: 0
    property int iconCount: 0
    property Component timeoutType
    property Timer refreshTimer
    property Timer connectionTimer

    signal metadataChanged()

    // Verify displayed paths while sharing icons by type. Redraws may load new paths but cannot retry cached ones.
    function request(items, refreshCached) {
        const visible = {
        };
        for (const item of items.slice(0, Constants.maxResults)) visible[item.path] = true
        wanted = visible;
        const remaining = [];
        for (const task of queue) {
            if (visible[task.path])
                remaining.push(task);
            else
                delete pending[task.path];
        }
        queue = remaining;
        if (!Host.files || !Host.files.connected || typeof Host.files.stat !== "function") {
            if (!connectionTimer.running && connectionChecks < Constants.maxFileServiceReconnectAttempts)
                connectionTimer.start();

            return ;
        }
        connectionChecks = 0;
        const now = Date.now();
        for (const item of items.slice(0, Constants.maxResults)) {
            const path = item.path;
            if (PathRules.resourceType(path) === "remote")
                continue;

            if ((pathCache[path] && (refreshCached === false || pathCache[path].expiresAt > now)) || pending[path] || queue.length + activeLookups >= Constants.maxIconQueue)
                continue;

            pending[path] = true;
            queue = queue.concat([{
                "path": path,
                "kind": item.kind
            }]);
        }
        startNext();
    }

    // Query a few paths at a time and publish confirmed missing paths.
    function startNext() {
        if (!Host.files || !Host.files.connected)
            return ;

        while (activeLookups < Constants.maxIconLookups && queue.length) {
            const task = queue.shift();
            const path = task.path;
            const key = FileMetadataRules.cacheKey(path, task.kind);
            activeLookups++;
            let settled = false;
            const timeout = timeoutType.createObject(root, {
                "interval": Constants.iconLookupTimeoutMilliseconds
            });
            // A missing backend answer must not occupy a queue slot forever.
            function complete(result) {
                if (settled)
                    return ;

                settled = true;
                timeout.stop();
                timeout.destroy();
                activeLookups = Math.max(0, activeLookups - 1);
                delete pending[path];
                const entry = result && !result.error ? (result.entry || result) : null;
                const isMissing = FileStatusRules.missing(result);
                const now = Date.now();
                // The cache is updated in place and trimmed by evicting its oldest entries, so no copy is made per lookup.
                const isNewPath = !Object.prototype.hasOwnProperty.call(pathCache, path);
                pathCache[path] = {
                    "exists": !isMissing,
                    "modifiedAt": entry ? Number(entry.mtimeMs) || 0 : 0,
                    "expiresAt": now + (isMissing ? Constants.missingPathRetryMilliseconds : entry ? Constants.iconCacheMilliseconds : Constants.iconLookupTimeoutMilliseconds)
                };
                if (isNewPath)
                    pathCount++;

                if (pathCount > Constants.maxMetadataEntries)
                    pathCount -= CacheRules.evictOldest(pathCache, pathCount - Constants.maxMetadataEntries);

                if (entry) {
                    const iconName = String(entry.iconName || "");
                    if (!cache[key] || cache[key].expiresAt <= now)
                        storeIconName(key, iconName, now + (iconName ? Constants.iconCacheMilliseconds : Constants.iconLookupTimeoutMilliseconds));

                }
                if (wanted[path])
                    refreshTimer.restart();

                startNext();
            }
            timeout.triggered.connect(function() {
                complete({
                    "error": "timeout"
                });
            });
            timeout.start();
            try {
                Host.files.stat(path, complete);
            } catch (caughtError) {
                // An unavailable host file service leaves the item usable with its fallback icon.
                Logger.error("metadata", "Could not read file metadata: " + String(caughtError));
                complete({
                    "error": "unavailable"
                });
            }
        }
    }

    // Return the last icon name read for this item's type or path, even when that read is older than the refresh interval.
    // The name stays in use until a newer read replaces it; with no name read yet, the result gets the generic icon.
    function iconNameFor(path, kind) {
        const cached = cache[FileMetadataRules.cacheKey(path, kind)];
        return cached ? cached.iconName : "";
    }

    // Store one icon name under its key, and trim the oldest keys when more than the limit are stored.
    function storeIconName(key, iconName, expiresAt) {
        const isNewIcon = !Object.prototype.hasOwnProperty.call(cache, key);
        cache[key] = {
            "iconName": iconName,
            "expiresAt": expiresAt
        };
        if (isNewIcon)
            iconCount++;

        if (iconCount > Constants.maxIconEntries)
            iconCount -= CacheRules.evictOldest(cache, iconCount - Constants.maxIconEntries);

    }

    // Show an icon name saved by an earlier run. It is stored as already expired, so the next read of its type replaces it,
    // and it is shown until then. A name read in this run is never replaced by a saved one.
    function rememberIconName(path, kind, iconName) {
        const key = FileMetadataRules.cacheKey(path, kind);
        if (!iconName || cache[key] !== undefined)
            return ;

        storeIconName(key, iconName, 0);
    }

    // Stat one path through the Dux file service for a provider's reader. The answer is the Dux stat result, or an error when the
    // service is not connected or cannot answer; a missing path reports ENOENT.
    function statPath(path, callback) {
        if (!Host.files || !Host.files.connected || typeof Host.files.stat !== "function") {
            callback({
                "error": "The Dux file service is not connected.",
                "code": "EUNAVAILABLE"
            });
            return ;
        }
        try {
            Host.files.stat(path, callback);
        } catch (caughtError) {
            Logger.error("metadata", "Could not stat a history file: " + String(caughtError));
            callback({
                "error": String(caughtError),
                "code": "EUNAVAILABLE"
            });
        }
    }

    // Read one path's actual modification time for the result details action.
    function modifiedAt(path, callback) {
        if (PathRules.resourceType(path) === "remote") {
            callback(0);
            return ;
        }
        const status = pathCache[path];
        if (status && status.expiresAt > Date.now()) {
            callback(status.modifiedAt);
            return ;
        }
        if (!Host.files || !Host.files.connected || typeof Host.files.stat !== "function") {
            callback(0);
            return ;
        }
        try {
            Host.files.stat(path, function(result) {
                const entry = result && (result.entry || result);
                callback(result && !result.error && entry ? Number(entry.mtimeMs) || 0 : 0);
            });
        } catch (caughtError) {
            // Details remain available when the Dux file service cannot answer.
            Logger.error("metadata", "Could not read file metadata: " + String(caughtError));
            callback(0);
        }
    }

    timeoutType: Component {
        Timer {
            repeat: false
        }

    }

    refreshTimer: Timer {
        interval: Constants.iconRefreshDebounceMilliseconds
        repeat: false
        onTriggered: root.metadataChanged()
    }
    // Retry a few times when Dux's file service connects after the launcher opens.

    connectionTimer: Timer {
        interval: Constants.fileServiceReconnectMilliseconds
        repeat: false
        onTriggered: {
            if (Host.files && Host.files.connected) {
                root.connectionChecks = 0;
                root.metadataChanged();
            } else if (++root.connectionChecks < Constants.maxFileServiceReconnectAttempts) {
                restart();
            }
        }
    }

}
