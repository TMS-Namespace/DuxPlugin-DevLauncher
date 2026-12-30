#!/bin/sh
# ide-snap.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
case "$1" in
 list) printf "Name Version Revision\n%s 1.0 1\n" "$2";;
 run) printf "%s\n" "$@" >> "$DEV_LAUNCHER_SNAP_LAUNCH_FILE";;
 *) exit 1;;
esac
