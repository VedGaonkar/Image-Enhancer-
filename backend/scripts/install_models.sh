#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(dirname "$SCRIPT_DIR")"
VENV_PYTHON="$BACKEND_DIR/.venv/bin/python"

if [ ! -x "$VENV_PYTHON" ]; then
  echo "Backend virtual environment not found at $VENV_PYTHON"
  exit 1
fi

if [ "${1:-}" = "--all" ]; then
  "$VENV_PYTHON" "$SCRIPT_DIR/download_models.py" --models all
else
  "$VENV_PYTHON" "$SCRIPT_DIR/download_models.py" --models realesrgan_x4plus realesrgan_x2plus realesrgan_anime_6b realesr_general_x4v3 swinir_realsr_x4
fi
