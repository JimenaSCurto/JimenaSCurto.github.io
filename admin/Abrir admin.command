#!/bin/bash
# ──────────────────────────────────────────────────────────────────────
#  Double-click this file to open the portfolio admin.
#
#  It starts the little local server (admin/servidor.py) and opens the
#  console in your browser. The console has to be *served* like this:
#  opening admin/edit.html straight from Finder gives you an empty page,
#  because a page on file:// is not allowed to read data/projects.json.
#
#  Leave this Terminal window open while you work. Closing it, or
#  pressing Ctrl+C in it, stops the server (your saved files stay).
# ──────────────────────────────────────────────────────────────────────

cd "$(dirname "$0")/.." || exit 1

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 was not found on this Mac."
  echo "Install the Xcode command line tools with:  xcode-select --install"
  echo
  read -r -p "Press Return to close this window. "
  exit 1
fi

clear
echo "Portfolio admin"
echo "Folder: $(pwd)"
echo

python3 admin/servidor.py

echo
echo "The admin server has stopped. You can close this window."
read -r -p "Press Return to close. "
