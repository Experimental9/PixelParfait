"""Set as wallpaper.

PixelParfait never points the desktop at the photo itself: it keeps its own copy in the settings folder
(`wallpaper/`), so moving, renaming or deleting the photo later can't leave the desktop blank. Each new
wallpaper gets a new file name, because some desktops ignore a change to a picture with the same name;
older copies are removed once the new one is in place.

Windows: one system call, plus the "fit" in the registry.
Linux: every desktop does it differently. Supported: Cinnamon, GNOME (and Ubuntu, Budgie, Unity),
MATE, XFCE and KDE Plasma. Any other desktop gets a plain reason instead of a button that does nothing.
"""
import glob
import json
import os
import shutil
import subprocess
import sys
import time

WIN = sys.platform.startswith("win")
FITS = ("fill", "fit", "center", "stretch")
EXTS = (".jpg", ".jpeg", ".png", ".bmp", ".webp", ".gif")

# The same four choices in each desktop's own words.
GSET_OPT = {"fill": "zoom", "fit": "scaled", "center": "centered", "stretch": "stretched"}
XFCE_STYLE = {"center": 1, "stretch": 3, "fit": 4, "fill": 5}
KDE_FILL = {"stretch": 0, "fit": 1, "fill": 2, "center": 6}
WIN_STYLE = {"fill": "10", "fit": "6", "stretch": "2", "center": "0"}
GNOMEISH = ("gnome", "ubuntu", "unity", "budgie", "pantheon")


class WallpaperError(Exception):
    pass


def desktop():
    """Which desktop this is, in lower case words: 'cinnamon', 'gnome', 'mate', 'xfce', 'kde' or ''."""
    if WIN:
        return "windows"
    words = (os.environ.get("XDG_CURRENT_DESKTOP", "") + ":" + os.environ.get("DESKTOP_SESSION", "")).lower()
    for name in ("cinnamon", "mate", "xfce", "kde", "plasma"):
        if name in words:
            return "kde" if name == "plasma" else name
    if any(w in words for w in GNOMEISH):
        return "gnome"
    return ""


def _qdbus():
    for tool in ("qdbus6", "qdbus", "qdbus-qt5"):
        if shutil.which(tool):
            return tool
    return None


def support():
    """{"ok": bool, "desktop": name, "why": reason when not ok}. Cheap: reads the environment only."""
    d = desktop()
    if d == "windows":
        return {"ok": True, "desktop": "Windows"}
    if sys.platform == "darwin":
        return {"ok": False, "desktop": "macOS", "why": "Setting the wallpaper isn't supported on this system."}
    need = {"cinnamon": "gsettings", "gnome": "gsettings", "mate": "gsettings", "xfce": "xfconf-query"}
    names = {"cinnamon": "Cinnamon", "gnome": "GNOME", "mate": "MATE", "xfce": "XFCE", "kde": "KDE Plasma"}
    if not d:
        return {"ok": False, "desktop": "", "why": "Your desktop isn't one PixelParfait knows how to set a wallpaper on "
                "(it knows Cinnamon, GNOME, KDE Plasma, XFCE and MATE)."}
    tool = _qdbus() if d == "kde" else shutil.which(need[d])
    if not tool:
        return {"ok": False, "desktop": names[d], "why": "The %s tool that sets the wallpaper on %s is missing."
                % ("qdbus" if d == "kde" else need[d], names[d])}
    return {"ok": True, "desktop": names[d]}


def _keep_copy(path, folder):
    """Copies the photo into PixelParfait's wallpaper folder, the right way up, in a format every desktop
    reads. Returns the copy's path."""
    os.makedirs(folder, exist_ok=True)
    ext = os.path.splitext(path)[1].lower()
    stamp = time.strftime("%Y%m%d-%H%M%S") + "-%03d" % (int(time.time() * 1000) % 1000)
    try:
        from PIL import Image, ImageOps
    except ImportError:
        Image = None
    if Image is not None:
        with Image.open(path) as im:
            turned = (im.getexif() or {}).get(0x0112, 1) not in (0, 1)   # a phone photo stored sideways
            if turned or ext not in (".jpg", ".jpeg", ".png"):
                im = ImageOps.exif_transpose(im)
                out = os.path.join(folder, "wallpaper-%s.png" % stamp)
                im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB").save(out, "PNG")
                return out
    elif ext not in (".jpg", ".jpeg", ".png", ".bmp"):
        raise WallpaperError("This kind of picture needs Pillow to become a wallpaper. Try a JPEG or PNG.")
    out = os.path.join(folder, "wallpaper-%s%s" % (stamp, ".jpg" if ext == ".jpeg" else ext))
    shutil.copy2(path, out)
    return out


def _run(args):
    r = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10, text=True)
    if r.returncode != 0:
        raise WallpaperError("The desktop didn't accept the wallpaper (%s)." % (r.stderr.strip()[:200] or args[0]))
    return r.stdout


def _file_uri(path):
    import urllib.parse
    return "file://" + urllib.parse.quote(path)


def _apply_linux(d, pic, fit):
    if d in ("cinnamon", "gnome"):
        schema = "org.cinnamon.desktop.background" if d == "cinnamon" else "org.gnome.desktop.background"
        _run(["gsettings", "set", schema, "picture-options", GSET_OPT[fit]])
        _run(["gsettings", "set", schema, "picture-uri", _file_uri(pic)])
        if d == "gnome":                       # GNOME 42+ keeps a separate picture for dark style
            try:
                _run(["gsettings", "set", schema, "picture-uri-dark", _file_uri(pic)])
            except WallpaperError:
                pass                           # older GNOME has no such key
    elif d == "mate":
        _run(["gsettings", "set", "org.mate.background", "picture-options", GSET_OPT[fit]])
        _run(["gsettings", "set", "org.mate.background", "picture-filename", pic])
    elif d == "xfce":
        props = [p for p in _run(["xfconf-query", "-c", "xfce4-desktop", "-l"]).split() if p.endswith("/last-image")]
        if not props:
            raise WallpaperError("XFCE didn't list any screens to set the wallpaper on.")
        for prop in props:                     # every monitor and workspace
            _run(["xfconf-query", "-c", "xfce4-desktop", "-p", prop, "-s", pic])
            style = prop[: -len("last-image")] + "image-style"
            _run(["xfconf-query", "-c", "xfce4-desktop", "-p", style, "-n", "-t", "int", "-s", str(XFCE_STYLE[fit])])
    elif d == "kde":
        script = ("var all = desktops(); for (var i = 0; i < all.length; i++) { var d = all[i];"
                  " d.wallpaperPlugin = 'org.kde.image';"
                  " d.currentConfigGroup = ['Wallpaper', 'org.kde.image', 'General'];"
                  " d.writeConfig('Image', %s); d.writeConfig('FillMode', %d); }"
                  % (json.dumps(_file_uri(pic)), KDE_FILL[fit]))
        _run([_qdbus(), "org.kde.plasmashell", "/PlasmaShell", "org.kde.PlasmaShell.evaluateScript", script])


def _apply_windows(pic, fit):
    import ctypes
    import winreg
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Control Panel\Desktop", 0, winreg.KEY_SET_VALUE) as key:
        winreg.SetValueEx(key, "WallpaperStyle", 0, winreg.REG_SZ, WIN_STYLE[fit])
        winreg.SetValueEx(key, "TileWallpaper", 0, winreg.REG_SZ, "0")
    # SPI_SETDESKWALLPAPER = 20; save it (1) and tell open windows (2)
    if not ctypes.windll.user32.SystemParametersInfoW(20, 0, pic, 3):
        raise WallpaperError("Windows didn't accept the wallpaper.")


def set_wallpaper(path, fit, folder):
    """Makes the photo at `path` the desktop wallpaper. `folder` is where PixelParfait keeps its copy."""
    if fit not in FITS:
        raise WallpaperError("Unknown fit.")
    if not os.path.isfile(path):
        raise WallpaperError("That photo is no longer there.")
    if os.path.splitext(path)[1].lower() not in EXTS:
        raise WallpaperError("Only photos can be a wallpaper.")
    sup = support()
    if not sup["ok"]:
        raise WallpaperError(sup["why"])
    pic = _keep_copy(path, folder)
    try:
        if WIN:
            _apply_windows(pic, fit)
        else:
            _apply_linux(desktop(), pic, fit)
    except subprocess.TimeoutExpired:
        os.remove(pic)
        raise WallpaperError("The desktop didn't answer in time.")
    except Exception:
        os.remove(pic)                         # the old wallpaper stays as it was
        raise
    for old in glob.glob(os.path.join(folder, "wallpaper-*")):
        if os.path.abspath(old) != os.path.abspath(pic):
            try:
                os.remove(old)
            except OSError:
                pass
    return {"ok": True, "desktop": sup["desktop"], "copy": pic}
