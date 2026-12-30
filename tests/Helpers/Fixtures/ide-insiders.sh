#!/bin/sh
# ide-insiders.sh - Test stand-in command that RunAll.js copies into a temporary folder.
# Rules: Prints or records only what the test expects; it never touches the real system.
for argument do
  if [ "$argument" = "--bad-switch" ]; then printf "Warning: bogus-switch is not in the list of known options\n" >&2; fi
done
printf "1.99.0\n"
