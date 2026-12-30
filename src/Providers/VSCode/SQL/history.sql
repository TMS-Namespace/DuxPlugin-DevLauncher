-- VS Code history statements. Each statement starts at a line `-- @query <name>` and runs to the next such line.
-- @query query-only
PRAGMA query_only=ON
-- @query attach
ATTACH DATABASE ? AS ideHistory
-- @query detach
DETACH DATABASE ideHistory
-- @query item-value
SELECT value FROM ideHistory.ItemTable WHERE key=? LIMIT 1
