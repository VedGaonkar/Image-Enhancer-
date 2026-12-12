#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
VENV_PYTHON="$BACKEND_DIR/.venv/bin/python"

if [ ! -x "$VENV_PYTHON" ]; then
  echo "Backend venv missing at $VENV_PYTHON. See README.md for setup instructions."
  exit 1
fi

trap 'kill 0' EXIT

(cd "$BACKEND_DIR" && "$VENV_PYTHON" -m uvicorn app.main:app --host 127.0.0.1 --port 8000) &
(cd "$FRONTEND_DIR" && npm run dev -- --host 127.0.0.1 --port 5173) &

echo "RESOLVE running at http://127.0.0.1:5173 (API: http://127.0.0.1:8000)"
wait
