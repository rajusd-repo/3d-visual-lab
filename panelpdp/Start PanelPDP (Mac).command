#!/bin/bash
# PanelPDP helper starter for Mac — v1 (2026-12-24).
# Double-click (or run with bash) to start the PanelPDP helper on port 5186. Keep this window open while you work.
# It copies itself to ~/panelpdp first if it is in Downloads/Desktop/Documents (macOS blocks Terminal there),
# keeps an existing Answerly token, finds Node.js and opens the quick page.

PORT=5186
PAGE="http://127.0.0.1:$PORT/quick.html"
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/panelpdp"

echo ""
echo "  PanelPDP helper (Mac)"
echo "  ---------------------"

# 1. Run from ~/panelpdp
if [ "$HERE" != "$DEST" ]; then
  echo "  Copying PanelPDP to $DEST ..."
  mkdir -p "$DEST" && cp -R "$HERE/." "$DEST/" || { echo "  [FAIL] Could not copy. Move the panelpdp folder to your home folder and try again."; read -r -p "  Press Enter to close."; exit 1; }
  exec bash "$DEST/Start PanelPDP (Mac).command"
fi
cd "$DEST" || exit 1
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null

# 2. Find Node.js (Finder does not load your shell settings, so look in the usual places)
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.volta/bin:$PATH"
for d in "$HOME"/.nvm/versions/node/*/bin "$HOME"/node*/bin "$HOME"/Downloads/node*/bin; do [ -x "$d/node" ] && PATH="$d:$PATH"; done
if ! command -v node >/dev/null 2>&1; then
  echo "  [FAIL] Node.js is not installed."
  echo "         Install the LTS version from https://nodejs.org (opening it now), then run this again."
  open "https://nodejs.org/en/download"
  read -r -p "  Press Enter to close."; exit 1
fi
echo "  Node.js $(node -v) found."

# 3. Already running?
if curl -s --max-time 2 "http://127.0.0.1:$PORT/answerly/health" | grep -q answerly-bridge; then
  echo "  The helper is already running. Opening $PAGE"
  open "$PAGE"; sleep 2; exit 0
fi
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "  [FAIL] Another program is using port $PORT:"; lsof -nP -iTCP:$PORT -sTCP:LISTEN
  read -r -p "  Close it and press Enter to try again (or Ctrl+C to stop)."; exec bash "$0"
fi

# 4. Start (the page opens a few seconds later)
echo "  Starting the helper. KEEP THIS WINDOW OPEN while you use PanelPDP."
echo "  To stop it: press Ctrl+C or close this window."
echo ""
( for i in $(seq 1 30); do sleep 1; curl -s --max-time 1 "http://127.0.0.1:$PORT/answerly/health" | grep -q answerly-bridge && { open "$PAGE"; break; }; done ) &
node bridge/answerly-server.js
echo ""
read -r -p "  The helper stopped. Press Enter to close."
