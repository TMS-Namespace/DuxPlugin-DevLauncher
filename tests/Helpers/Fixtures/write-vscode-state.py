# Create a VS Code state database whose recent-folder list holds one folder URI.
import json
import sqlite3
import sys

database_path = sys.argv[1]
folder_uri = sys.argv[2] if len(sys.argv) > 2 else "file:///apostrophe-marker"
database = sqlite3.connect(database_path)
database.execute("CREATE TABLE ItemTable (key TEXT PRIMARY KEY, value TEXT)")
recent = {"entries": [{"folderUri": folder_uri}]}
database.execute("INSERT INTO ItemTable VALUES (?, ?)", ("history.recentlyOpenedPathsList", json.dumps(recent)))
database.commit()
