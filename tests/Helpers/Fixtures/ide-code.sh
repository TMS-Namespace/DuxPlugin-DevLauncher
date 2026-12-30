#!/bin/sh
# ide-code.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
for argument do
  if [ "$argument" = "--bad-switch" ]; then printf "Warning: bogus-switch is not in the list of known options\n" >&2; fi
  if [ "$argument" = "--version" ]; then printf "1.99.0\n"; exit 0; fi
done
printf "%s\n" "$@" > "$DEV_LAUNCHER_LAUNCH_FILE"
