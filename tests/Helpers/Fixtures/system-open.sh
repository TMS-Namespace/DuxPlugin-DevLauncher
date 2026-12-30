#!/bin/sh
# system-open.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
printf "%s\n" "$@" >> "$DEV_LAUNCHER_SYSTEM_LAUNCH_FILE"
