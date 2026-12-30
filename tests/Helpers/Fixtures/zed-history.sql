CREATE TABLE workspaces(workspace_id INTEGER, paths TEXT, timestamp TEXT, remote_connection_id INTEGER);
CREATE TABLE editors(workspace_id INTEGER, path BLOB);
CREATE TABLE recent_navigation_history(workspace_id INTEGER, path BLOB);
CREATE TABLE remote_connections(id INTEGER, kind TEXT, host TEXT, port INTEGER, user TEXT);
INSERT INTO remote_connections VALUES(9, 'ssh', 'example.test', 2222, 'dev');
INSERT INTO workspaces VALUES(2, '/home/dev/remote-project', '2026-11-17 09:00:00', 9);
INSERT INTO editors VALUES(2, CAST('/home/dev/remote-project/file.js' AS BLOB));
INSERT INTO workspaces VALUES(1, '/tmp/zed-project', '2026-11-17 10:00:00', NULL);
INSERT INTO editors VALUES(1, CAST('/tmp/zed-project/日本語.js' AS BLOB));
