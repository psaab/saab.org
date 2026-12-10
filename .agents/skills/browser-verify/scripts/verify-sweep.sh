#!/usr/bin/env bash
# Build-checked browser sweep runner: ensures CDP is up, serves the static export
# (npm run build) as production does, on a free port, runs scripts/browser-sweep.mjs against the Docker
# gateway (172.18.0.1:3100), and cleans up any server it launched.
#
# Usage:
#   bash .agents/skills/browser-verify/scripts/verify-sweep.sh <ids|presets> <outdir> [--home] [--dark]
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "Usage: $0 <ids|presets> <outdir> [--home] [--dark]" >&2
  exit 2
fi

IDS="$1"
OUTDIR="$2"
shift 2

PORT="${SAAB_PORT:-}"
GATEWAY="${SAAB_GATEWAY:-172.18.0.1}"

if ! curl -sf http://127.0.0.1:9222/json/version >/dev/null; then
  echo "ERROR: headless Chrome CDP is not reachable at http://127.0.0.1:9222" >&2
  exit 1
fi

# Always start a fresh server on a free port.
if [ -z "$PORT" ]; then
  PORT=$(node -e 'const s = require("net").createServer(); s.listen(0, "0.0.0.0", () => { console.log(s.address().port); s.close(); });')
fi

STARTED_PID=""
cleanup() {
  if [ -n "$STARTED_PID" ]; then
    kill "$STARTED_PID" 2>/dev/null || true
    wait "$STARTED_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

npx tsc -p tsconfig.test.json
node .test-build/scripts/serve-static.js "$PORT" 0.0.0.0 >/tmp/saab-verify-server.log 2>&1 &
STARTED_PID=$!
for _ in $(seq 1 40); do
  if curl -sf "http://127.0.0.1:${PORT}/" >/dev/null 2>&1; then break; fi
  sleep 0.25
done
if ! curl -sf "http://127.0.0.1:${PORT}/" >/dev/null 2>&1; then
  echo "ERROR: the static server failed to start on port ${PORT}:" >&2
  cat /tmp/saab-verify-server.log >&2
  exit 1
fi

node scripts/browser-sweep.mjs "http://${GATEWAY}:${PORT}" "$IDS" "$OUTDIR" "$@"
