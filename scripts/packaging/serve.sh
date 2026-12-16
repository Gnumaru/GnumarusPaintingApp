#!/bin/sh
# Serve the directory containing this script as static files.
# Uses python3 when available, then php; errors out when neither is in PATH.
set -eu

PORT="${PORT:-8000}"

case "$0" in
  */*) SCRIPT_DIR="${0%/*}" ;;
  *) SCRIPT_DIR="." ;;
esac
cd "$SCRIPT_DIR"

if command -v python3 >/dev/null 2>&1; then
  printf 'Serving %s at http://localhost:%s/ (Press Ctrl+C to stop)\n' "$(pwd)" "$PORT"
  exec python3 -m http.server "$PORT"
fi

if command -v php >/dev/null 2>&1; then
  printf 'Serving %s at http://localhost:%s/ (Press Ctrl+C to stop)\n' "$(pwd)" "$PORT"
  exec php -S "localhost:$PORT" -t .
fi

printf 'Error: no supported static HTTP server found in PATH (tried python3 and php).\n' >&2
printf 'Install Python 3 or PHP, or serve this directory with any static web server.\n' >&2
exit 1
