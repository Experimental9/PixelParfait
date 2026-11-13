#!/bin/bash
# Removes the app and its menu entry. Your photos are never touched.
python3 - <<'EOF'
import os, shutil
home = os.path.expanduser("~")
shutil.rmtree(os.path.join(home, ".local", "share", "pixel-pret"), ignore_errors=True)
entry = os.path.join(home, ".local", "share", "applications", "pixel-pret.desktop")
if os.path.exists(entry):
    os.remove(entry)
mime = os.path.join(home, ".local", "share", "mime", "packages", "pixelparfait-ppmod.xml")
if os.path.exists(mime):
    os.remove(mime)
EOF
if command -v update-mime-database >/dev/null; then
  update-mime-database "$HOME/.local/share/mime" 2>/dev/null || true
fi
echo "PixelParfait removed."
echo "Your favorites, albums and Hidden items are kept in ~/.config/pixel-pret."
echo "If you use Hidden, unhide everything before you ever delete that folder."
