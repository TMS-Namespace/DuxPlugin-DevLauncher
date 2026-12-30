-- Zed history statements. Each statement starts at a line `-- @query <name>` and runs to the next such line.
-- @query query-only
PRAGMA query_only=ON
-- @query attach
ATTACH DATABASE ? AS zedHistory
-- @query detach
DETACH DATABASE zedHistory
-- @query has-remote-connections
SELECT name FROM zedHistory.sqlite_master WHERE type='table' AND name='remote_connections'
-- @query remote-connections
SELECT id, kind, host, port, user FROM zedHistory.remote_connections
-- @query workspaces
SELECT paths, timestamp, remote_connection_id AS remoteId FROM zedHistory.workspaces WHERE paths IS NOT NULL ORDER BY timestamp DESC LIMIT ?
-- @query editor-files
SELECT CAST(editors.path AS TEXT) AS path, workspaces.timestamp AS timestamp, workspaces.remote_connection_id AS remoteId FROM zedHistory.editors JOIN zedHistory.workspaces USING(workspace_id) WHERE editors.path IS NOT NULL ORDER BY workspaces.timestamp DESC LIMIT ?
-- @query navigation-files
SELECT CAST(recent_navigation_history.path AS TEXT) AS path, workspaces.timestamp AS timestamp, workspaces.remote_connection_id AS remoteId FROM zedHistory.recent_navigation_history JOIN zedHistory.workspaces USING(workspace_id) WHERE recent_navigation_history.path IS NOT NULL ORDER BY workspaces.timestamp DESC LIMIT ?
