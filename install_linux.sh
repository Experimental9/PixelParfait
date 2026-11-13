#!/bin/bash
# PixelParfait installer for Linux. Helpers are offered through apt on Mint, Ubuntu, Debian and the like;
# on other systems it says which ones to add with your own package manager.
# Copies the app into your home folder and adds it to the menu. Nothing is installed
# system-wide unless you say yes to the optional helpers below.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.local/share/pixel-pret"

if ! command -v python3 >/dev/null; then
  echo "Python 3 is missing. Install it with:  sudo apt install python3"
  exit 1
fi

NEED=""
python3 -c "import PIL" 2>/dev/null || NEED="$NEED python3-pil"
command -v ffmpeg >/dev/null || NEED="$NEED ffmpeg"
HAVE_BROWSER=""
for b in chromium chromium-browser google-chrome google-chrome-stable brave-browser microsoft-edge vivaldi; do
  if command -v "$b" >/dev/null; then HAVE_BROWSER="$b"; break; fi
done
[ -z "$HAVE_BROWSER" ] && NEED="$NEED chromium"
# Japanese characters (the 009ヤンン byline) need a CJK font
if command -v fc-list >/dev/null && ! fc-list :lang=ja | grep -q .; then NEED="$NEED fonts-noto-cjk"; fi

if [ -n "$NEED" ]; then
  echo "PixelParfait works best with these helpers, which are not installed yet:$NEED"
  echo "  python3-pil  fast thumbnails and the crop tool"
  echo "  ffmpeg       video thumbnails and video trimming"
  echo "  fonts-noto-cjk  shows the Japanese name in the top bar"
  echo "  chromium     shows PixelParfait in its own app window"
  echo "               (without it, PixelParfait opens as a tab in your web browser)"
  if command -v apt >/dev/null; then
    read -r -p "Install them now with apt? This asks for your password. [Y/n] " ans
    if [ -z "$ans" ] || [ "$ans" = "y" ] || [ "$ans" = "Y" ]; then
      # shellcheck disable=SC2086
      sudo apt update && sudo apt install -y $NEED || echo "Some helpers could not be installed. PixelParfait will still run without them."
    fi
  else
    echo "Add them with your system's own package manager (names can differ a little, for example"
    echo "python-pillow, ffmpeg, chromium and noto-fonts-cjk). PixelParfait runs without them too."
  fi
fi

mkdir -p "$DEST" "$HOME/.local/share/applications"
# Replace any older copy of the app (settings, favorites and albums live elsewhere and are kept).
python3 -c "import shutil, sys; shutil.rmtree(sys.argv[1], ignore_errors=True)" "$DEST/app"
cp -r "$HERE/app" "$DEST/app"

cat > "$HOME/.local/share/applications/pixel-pret.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=PixelParfait
Comment=Photo and video gallery by 009Yann
Exec=python3 "$DEST/app/pixelpret.py" %f
Icon=$DEST/app/icon.png
Terminal=false
Categories=Graphics;Viewer;Photography;
StartupWMClass=PixelPret
MimeType=application/x-pixelparfait-mod;
Actions=nomods;

[Desktop Action nomods]
Name=Start without mods
Exec=python3 "$DEST/app/pixelpret.py" --no-mods
EOF
chmod +x "$HOME/.local/share/applications/pixel-pret.desktop"
# .ppmod mod files open in PixelParfait when double-clicked
mkdir -p "$HOME/.local/share/mime/packages"
cat > "$HOME/.local/share/mime/packages/pixelparfait-ppmod.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
  <mime-type type="application/x-pixelparfait-mod">
    <comment>PixelParfait mod</comment>
    <sub-class-of type="application/zip"/>
    <glob pattern="*.ppmod" weight="80"/>
  </mime-type>
</mime-info>
XML
if command -v update-mime-database >/dev/null; then
  update-mime-database "$HOME/.local/share/mime" 2>/dev/null || true
fi
if command -v update-desktop-database >/dev/null; then
  update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
fi
if command -v xdg-mime >/dev/null; then
  xdg-mime default pixel-pret.desktop application/x-pixelparfait-mod 2>/dev/null || true
fi

echo
echo "Done. PixelParfait is in your menu under Graphics. You can also start it with:"
echo "  python3 \"$DEST/app/pixelpret.py\""
