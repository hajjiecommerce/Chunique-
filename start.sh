#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

(
  sleep 2
  if command -v open >/dev/null 2>&1; then
    open "http://localhost:3000"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
  fi
) &

exec npm run dev
