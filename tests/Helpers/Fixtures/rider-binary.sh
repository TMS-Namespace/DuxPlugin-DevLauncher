#!/bin/sh
# rider-binary.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
printf called > "$DEV_LAUNCHER_RIDER_PROBE_FILE"
