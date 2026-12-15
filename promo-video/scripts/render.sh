#!/usr/bin/env bash
# Usage: scripts/render.sh preview|final [16x9|9x16|1x1 ...]
# preview: 0.25x scale (480p-class) into renders/previews/
# final:   2x scale (4K) into renders/
set -euo pipefail
cd "$(dirname "$0")/.."
MODE=${1:-preview}; shift || true
IDS=${*:-16x9 9x16 1x1}
BROWSER=${REMOTION_BROWSER:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
EXTRA=()
[ -x "$BROWSER" ] && EXTRA+=(--browser-executable "$BROWSER")
python3 scripts/check_footage.py
for id in $IDS; do
  if [ "$MODE" = final ]; then
    npx remotion render src/index.ts "TOP-$id" "renders/TOP-Commercial-$id.mp4" --scale=2 --crf=16 --audio-codec=aac --audio-bitrate=320k --concurrency=${CONCURRENCY:-4} "${EXTRA[@]}"
  else
    mkdir -p renders/previews
    npx remotion render src/index.ts "TOP-$id" "renders/previews/TOP-preview-$id.mp4" --scale=0.5 --crf=26 --concurrency=${CONCURRENCY:-4} "${EXTRA[@]}"
  fi
done
