#!/bin/sh
# systemd-run.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
printf "%s\n" "$*" >> "$DEV_LAUNCHER_SCOPE_LAUNCH_FILE"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --user|--scope|--collect|--quiet|--unit=*) shift ;;
    *) break ;;
  esac
done
exec "$@"
