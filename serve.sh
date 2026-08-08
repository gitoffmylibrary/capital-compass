#!/bin/bash
# Dev server launcher. Node lives in ~/.local/node (no system install on this machine).
export PATH="$HOME/.local/node/bin:$PATH"
cd "$(dirname "$0")"
exec caffeinate -i npx ng serve --port 4200 "$@"
