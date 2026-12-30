#!/bin/sh
# find-blocked.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
case "$1" in */blocked-root) printf "find: %s: Permission denied\n" "$1" >&2; exit 1;; esac
exec /usr/bin/find "$@"
