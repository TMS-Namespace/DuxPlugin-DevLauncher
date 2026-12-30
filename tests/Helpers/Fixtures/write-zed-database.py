# Create a Zed database from the SQL script named on the command line.
import sqlite3
import sys

database = sqlite3.connect(sys.argv[1])
with open(sys.argv[2], encoding="utf-8") as script:
    database.executescript(script.read())
database.commit()
