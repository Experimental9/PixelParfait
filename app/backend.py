"""PixelParfait engine (internal folders keep the old PixelPret / pixel-pret names so data carries over): library index, folders, thumbnails, favorites, albums,
trash, rename, move, crop and trim. Standard library only; Pillow and ffmpeg
are used when present and everything degrades gracefully without them."""
import datetime
import hashlib
import json
import io
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.parse
import wallpaper as WALL

try:
    from PIL import Image, ImageOps
    HAVE_PIL = True
except Exception:  # Pillow missing: thumbnails fall back to the original file
    HAVE_PIL = False

WIN = sys.platform.startswith("win")
IMG = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}
VID = {".mp4", ".mkv", ".webm", ".mov", ".m4v"}
MIME = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
        ".gif": "image/gif", ".bmp": "image/bmp", ".mp4": "video/mp4", ".m4v": "video/mp4",
        ".mov": "video/mp4", ".webm": "video/webm", ".mkv": "video/x-matroska"}
SKIP_DIRS = {"node_modules", "__pycache__", "site-packages", "venv", "env", "snap", "appdata",
             "application data", "$recycle.bin", "system volume information", "windows",
             "program files", "program files (x86)", "programdata", "lost+found", "proc", "sys",
             "dev", "timeshift", "steamapps"}
MIN_INDEX_BYTES = 4 * 1024  # skips icons and UI graphics in the Library index
HOME = os.path.expanduser("~")
APP_DIR = os.path.dirname(os.path.abspath(__file__))   # PixelParfait's own program files
VAULT = None  # the Hidden vault (vault.Vault), set when the app starts
VERSION = "2.0"
BUILD = "2.0"          # from 2.0 on the public version and the build number are the same (2.0.1 fixes, 2.1 features)


def under(path, root):
    """True if path is root itself or anything inside it."""
    p, r = os.path.normcase(os.path.normpath(path)), os.path.normcase(os.path.normpath(root))
    return p == r or p.startswith(r.rstrip("\\/") + os.sep)


def win_label(drive):
    """A Windows drive's own name ("ZESTY"), or "" if it has none."""
    try:
        import ctypes
        buf = ctypes.create_unicode_buffer(261)
        if ctypes.windll.kernel32.GetVolumeInformationW(drive, buf, 261, None, None, None, None, 0):
            return buf.value
    except Exception:
        pass
    return ""


class AppError(Exception):
    """An error whose message is safe and useful to show to the user."""


def _dirs():
    if WIN:
        cfg = os.path.join(os.environ.get("APPDATA", HOME), "PixelPret")
        cache = os.path.join(os.environ.get("LOCALAPPDATA", HOME), "PixelPret", "cache")
    else:
        cfg = os.path.join(os.environ.get("XDG_CONFIG_HOME", os.path.join(HOME, ".config")), "pixel-pret")
        cache = os.path.join(os.environ.get("XDG_CACHE_HOME", os.path.join(HOME, ".cache")), "pixel-pret")
    os.makedirs(cfg, exist_ok=True)
    os.makedirs(os.path.join(cache, "thumbs"), exist_ok=True)
    return cfg, cache


CONFIG_DIR, CACHE_DIR = _dirs()
_NO_FF = bool(os.environ.get("PIXELPRET_NO_FFMPEG"))  # lets the no-ffmpeg paths be tested


def _find_tool(name):
    """ffmpeg and ffprobe: on the PATH, or where winget puts them on Windows (a fresh
    winget install isn't on the PATH of programs that were already open)."""
    found = shutil.which(name)
    if found or not WIN:
        return found
    local = os.environ.get("LOCALAPPDATA", "")
    cands = [os.path.join(os.environ.get("PROGRAMFILES", ""), "WinGet", "Links", name + ".exe")]
    if not local:
        return next((c for c in cands if os.path.isfile(c)), None)
    cands.insert(0, os.path.join(local, "Microsoft", "WinGet", "Links", name + ".exe"))
    pkgs = os.path.join(local, "Microsoft", "WinGet", "Packages")
    try:
        for pkg in sorted(os.listdir(pkgs)):
            if pkg.lower().startswith("gyan.ffmpeg"):
                for sub in sorted(os.listdir(os.path.join(pkgs, pkg)), reverse=True):
                    cands.append(os.path.join(pkgs, pkg, sub, "bin", name + ".exe"))
    except OSError:
        pass
    return next((c for c in cands if os.path.isfile(c)), None)


FFMPEG = None if _NO_FF else _find_tool("ffmpeg")
FFPROBE = None if _NO_FF else _find_tool("ffprobe")
_NOWIN = {"creationflags": 0x08000000} if WIN else {}  # no console flashes on Windows


def win_hidden(path_or_stat):
    """True for hidden or system entries on Windows (AppData, 'My Documents' junctions and so on)."""
    if not WIN:
        return False
    try:
        st = os.lstat(path_or_stat) if isinstance(path_or_stat, str) else path_or_stat
        return bool(getattr(st, "st_file_attributes", 0) & 0x6)  # HIDDEN | SYSTEM
    except OSError:
        return True


def kind_of(path):
    ext = os.path.splitext(path)[1].lower()
    if ext == ".ppv":
        return VAULT.kind(path) if VAULT is not None else None
    return "image" if ext in IMG else "video" if ext in VID else None


def in_vault(path):
    return VAULT is not None and VAULT.contains(path)


def mime_of(path):
    if in_vault(path):
        return VAULT.mime(path)
    return MIME.get(os.path.splitext(path)[1].lower())


def not_hidden(path):
    if in_vault(path):
        raise AppError("Unhide it first.")
    return path


def norm(path):
    if not path or not os.path.isabs(path):
        raise AppError("That location is not valid.")
    return os.path.normpath(path)


def media_path(path):
    path = norm(path)
    if in_vault(path):
        VAULT.require_open()   # hidden items are only reachable while Hidden is unlocked
    if not kind_of(path):
        raise AppError("That file is not a photo or video.")
    return path


def unique(path):
    """Return a free file name next to `path`: name.ext, name (2).ext, ..."""
    if not os.path.exists(path):
        return path
    base, ext = os.path.splitext(path)
    n = 2
    while os.path.exists("%s (%d)%s" % (base, n, ext)):
        n += 1
    return "%s (%d)%s" % (base, n, ext)


# ---------------------------------------------------------------- storage
class Store:
    def __init__(self):
        self.lock = threading.RLock()
        self.db = sqlite3.connect(os.path.join(CONFIG_DIR, "library.db"), check_same_thread=False)
        self.db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS media(path TEXT PRIMARY KEY, dir TEXT, name TEXT, kind TEXT,
                size INTEGER, mtime REAL, dur REAL, seen INTEGER);
            CREATE INDEX IF NOT EXISTS media_mtime ON media(mtime);
            CREATE TABLE IF NOT EXISTS fav(path TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS album(id INTEGER PRIMARY KEY, name TEXT);
            CREATE TABLE IF NOT EXISTS album_item(album INTEGER, path TEXT, PRIMARY KEY(album, path));
            CREATE TABLE IF NOT EXISTS pageview(key TEXT PRIMARY KEY, size INTEGER, sort TEXT);
            CREATE TABLE IF NOT EXISTS tag(id INTEGER PRIMARY KEY, name TEXT, color TEXT, used REAL);
            CREATE TABLE IF NOT EXISTS tag_item(tag INTEGER, path TEXT, PRIMARY KEY(tag, path));
            CREATE INDEX IF NOT EXISTS tag_item_path ON tag_item(path);
        """)
        for col in ("media ADD COLUMN added REAL",     # when the file first turned up
                    "album ADD COLUMN changed REAL",   # when photos were last added to or taken out of it
                    "album ADD COLUMN used REAL"):     # when it was last opened or changed (Recent albums)
            try:
                self.db.execute("ALTER TABLE " + col)
            except sqlite3.OperationalError:
                pass
        self.settings_file = os.path.join(CONFIG_DIR, "settings.json")
        self.settings = {"theme": "light", "volume": 60, "muted": False, "pinned": [], "tile": 180}
        try:
            with open(self.settings_file, encoding="utf-8") as fh:
                self.settings.update(json.load(fh))
        except Exception:
            pass
        self.scan = {"scanning": False, "found": 0, "last": 0}
        self.jobs = {}
        self.thumb_gate = threading.Semaphore(4)
        self.after_scan = []
        self.scan_again = False

    def q(self, sql, args=()):
        with self.lock:
            return self.db.execute(sql, args).fetchall()

    def run(self, sql, args=()):
        with self.lock:
            cur = self.db.execute(sql, args)
            self.db.commit()
            return cur

    SETTINGS = {"theme", "volume", "muted", "pinned", "tile", "tabs", "activeTab", "albumSort", "tagSort", "sideW", "videoVolume", "videoMuted", "videoLoop",
                "videoNext", "followSystem", "themeAnim", "bubbles", "reduceMotion", "names", "groups", "sndOff",
                "rootsOff", "rootsExtra", "skip", "scanOnStart", "slideSec", "film", "realSize", "startMuted", "skipSec",
                "hiddenSide", "gpuVideo", "wallFit", "joinFade", "joinSound"}
    PLACES = ("rootsOff", "rootsExtra", "skip")       # changing these means looking through the folders again

    def save_settings(self, patch):
        patch = {k: v for k, v in patch.items() if k in self.SETTINGS}
        for k in self.PLACES:
            if k in patch:
                v = patch[k] if isinstance(patch[k], list) else []
                patch[k] = list(dict.fromkeys(norm(x) for x in v if isinstance(x, str) and x.strip()))
        rescan = any(k in patch and patch[k] != self.settings.get(k, []) for k in self.PLACES)
        dropped = set(self.settings.get("rootsExtra", [])) - set(patch.get("rootsExtra", self.settings.get("rootsExtra", [])))
        with self.lock:
            self.settings.update(patch)
            tmp = self.settings_file + ".tmp"
            with open(tmp, "w", encoding="utf-8") as fh:
                json.dump(self.settings, fh)
            os.replace(tmp, self.settings_file)
        if dropped:      # a folder taken off the list: its photos leave the Library (favorites and albums stay)
            places = self.scan_places()
            for (path,) in self.q("SELECT path FROM media"):
                if any(under(path, d) for d in dropped) and not any(p["on"] and under(path, p["path"]) for p in places):
                    self.run("DELETE FROM media WHERE path=?", (path,))
        if rescan:
            self.start_scan()
        return self.settings

    # ------------------------------------------------------------ indexing
    def roots(self):
        """Places the Folders view offers as starting points."""
        out = [{"name": "Home", "path": HOME}]
        if WIN:
            for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
                drive = letter + ":\\"
                if os.path.isdir(drive):
                    out.append({"name": "Drive " + letter + ":", "path": drive})
        else:
            out.append({"name": "Computer", "path": "/"})
            user = os.path.basename(HOME)
            for base in ("/media/" + user, "/run/media/" + user, "/mnt"):
                try:
                    for entry in sorted(os.scandir(base), key=lambda e: e.name.lower()):
                        if entry.is_dir() and os.path.ismount(entry.path):
                            out.append({"name": entry.name, "path": entry.path})
                except OSError:
                    pass
        return out

    def scan_places(self):
        """The places the Library looks in: home, plugged-in drives and folders the user added, each on or off."""
        s = self.settings
        out = [{"path": HOME, "name": "Your home folder", "kind": "home"}]
        for root in self.roots():
            path = root["path"]
            if path in (HOME, "/"):
                continue
            if WIN and os.path.splitdrive(HOME)[0].lower() == path[:2].lower():
                continue  # the system drive: only the home folder is looked through
            name = root["name"]
            if WIN:
                label = win_label(path)
                name = "%s (%s)" % (label, path[:2]) if label else "Drive " + path[:2]
            out.append({"path": path, "name": name, "kind": "drive"})
        known = {os.path.normcase(p["path"]) for p in out}
        for path in s.get("rootsExtra", []):
            if os.path.normcase(path) not in known:
                out.append({"path": path, "name": os.path.basename(path.rstrip("\\/")) or path, "kind": "extra"})
        off = {os.path.normcase(p) for p in s.get("rootsOff", [])}
        for p in out:
            p["on"] = os.path.normcase(p["path"]) not in off
            p["here"] = os.path.isdir(p["path"])
        return out

    def index_roots(self):
        roots = sorted((p["path"] for p in self.scan_places() if p["on"] and p["here"]), key=len)
        out = []
        for r in roots:                        # a place inside another one is looked through only once
            if not any(under(r, o) for o in out):
                out.append(r)
        return out

    def unwanted(self, path, places=None, skips=None):
        """In a skipped folder, or in a place that is switched off."""
        places = self.scan_places() if places is None else places
        skips = self.settings.get("skip", []) if skips is None else skips
        if any(under(path, k) for k in skips):
            return True
        holder = max((p for p in places if under(path, p["path"])), key=lambda p: len(p["path"]), default=None)
        return bool(holder) and not holder["on"]

    def offline(self, path, places=None):
        """The file's drive or folder place isn't there right now (unplugged, offline, not mounted)."""
        places = self.scan_places() if places is None else places
        holder = max((p for p in places if under(path, p["path"])), key=lambda p: len(p["path"]), default=None)
        if holder and not holder["here"]:
            return True
        if WIN:
            drive = os.path.splitdrive(path)[0]
            return bool(drive) and not os.path.exists(drive + "\\")
        for base, depth in (("/media/", 2), ("/run/media/", 2), ("/mnt/", 1)):
            if path.startswith(base):
                mount = base + "/".join(path[len(base):].split("/")[:depth])
                return not os.path.ismount(mount)
        return False

    def _purge_unwanted(self):
        """Skipped or switched-off places leave the Library. Favorites and albums are kept, so switching
        a place back on brings everything back as it was."""
        places, skips = self.scan_places(), self.settings.get("skip", [])
        gone = [p for (p,) in self.q("SELECT path FROM media") if self.unwanted(p, places, skips)]
        with self.lock:
            for p in gone:
                self.db.execute("DELETE FROM media WHERE path=?", (p,))
            self.db.commit()

    def upsert(self, path, st=None, seen=0, added=None):
        """`added` is only used for a file not seen before (or one from before this was tracked)."""
        st = st or os.stat(path)
        if added is None:
            added = time.time()
        self.db.execute(
            "INSERT INTO media(path,dir,name,kind,size,mtime,seen,added) VALUES(?,?,?,?,?,?,?,?) "
            "ON CONFLICT(path) DO UPDATE SET size=excluded.size, mtime=excluded.mtime, seen=excluded.seen, "
            "added=COALESCE(media.added, excluded.added)",
            (path, os.path.dirname(path), os.path.basename(path), kind_of(path), st.st_size, st.st_mtime, seen, added))

    def start_scan(self):
        with self.lock:
            if self.scan["scanning"]:
                self.scan_again = True   # settings changed mid-scan: look once more when this one ends
                return
            self.scan.update(scanning=True, found=0)
        threading.Thread(target=self._scan, daemon=True).start()

    def _scan(self):
        # Every look gets its own number, even two in the same second, so missing files are always noticed.
        with self.lock:
            last = self.q("SELECT MAX(seen) FROM media")[0][0] or 0
            stamp = max(int(time.time()), int(last) + 1)
        try:
            batch = 0
            first_run = not self.q("SELECT 1 FROM media LIMIT 1")
            skips = list(self.settings.get("skip", []))
            for root in self.index_roots():
                if any(under(root, k) for k in skips):
                    continue
                for cur, dirs, files in os.walk(root):
                    dirs[:] = [d for d in dirs if not d.startswith(".") and d.lower() not in SKIP_DIRS
                               and not win_hidden(os.path.join(cur, d))
                               and not any(under(os.path.join(cur, d), k) for k in skips)]
                    for name in files:
                        if name.startswith(".") or not kind_of(name):
                            continue
                        path = os.path.join(cur, name)
                        try:
                            st = os.stat(path)
                        except OSError:
                            continue
                        if st.st_size < MIN_INDEX_BYTES and kind_of(name) == "image":
                            continue
                        with self.lock:
                            # New since the last look: it was just added. Otherwise go by the file's own dates.
                            known = first_run or self.db.execute("SELECT 1 FROM media WHERE path=?", (path,)).fetchone()
                            self.upsert(path, st, stamp, max(st.st_ctime, st.st_mtime) if known else time.time())
                            batch += 1
                            self.scan["found"] += 1
                            if batch >= 400:
                                self.db.commit()
                                batch = 0
            with self.lock:
                self.db.commit()
            # Forget files that have gone; keep ones the user added from outside the indexed places.
            # Gone files are forgotten, but a drive that is only unplugged (or a network drive that is
            # offline) is not the same as deleted: its files just leave the Library and keep their
            # favorites and albums, so they come back as they were when the drive is back.
            places = self.scan_places()
            for (path,) in self.q("SELECT path FROM media WHERE seen<>?", (stamp,)):
                if os.path.exists(path):
                    continue
                if self.offline(path, places):
                    self.run("DELETE FROM media WHERE path=?", (path,))
                else:
                    self.forget(path)
            self._purge_unwanted()
        except Exception as exc:  # never let the scanner take the app down
            print("scan error:", exc, file=sys.stderr)
        finally:
            with self.lock:
                self.db.commit()
                self.scan.update(scanning=False, last=time.time())
        for hook in self.after_scan:
            try:
                hook()
            except Exception as exc:
                print("after scan:", exc, file=sys.stderr)
        self._probe_durations()
        with self.lock:                      # settings changed during the scan: look again, with no gap
            again, self.scan_again = self.scan_again, False
            if again:
                self.scan.update(scanning=True, found=0)
        if again:
            threading.Thread(target=self._scan, daemon=True).start()

    def _probe_durations(self):
        if not FFPROBE:
            return
        for (path,) in self.q("SELECT path FROM media WHERE kind='video' AND dur IS NULL LIMIT 3000"):
            dur = video_info(path).get("duration") or 0
            self.run("UPDATE media SET dur=? WHERE path=?", (dur, path))

    def forget(self, path):
        with self.lock:
            for table in ("media", "fav", "album_item", "tag_item"):
                self.db.execute("DELETE FROM %s WHERE path=?" % table, (path,))
            self.db.commit()

    def repath(self, old, new):
        """Follow a renamed or moved file or folder through every table."""
        with self.lock:
            sep = os.sep
            rows = [r[0] for r in self.db.execute("SELECT path FROM media WHERE path=? OR substr(path,1,?)=?",
                                                    (old, len(old) + 1, old + sep))]
            others = set()
            for table in ("fav", "album_item", "tag_item"):
                others.update(r[0] for r in self.db.execute("SELECT path FROM %s" % table))
            for path in set(rows) | {p for p in others if p == old or p.startswith(old + sep)}:
                if path != old and not path.startswith(old + sep):
                    continue
                target = new + path[len(old):]
                self.db.execute("UPDATE OR REPLACE media SET path=?, dir=?, name=? WHERE path=?",
                                (target, os.path.dirname(target), os.path.basename(target), path))
                self.db.execute("UPDATE OR REPLACE fav SET path=? WHERE path=?", (target, path))
                self.db.execute("UPDATE OR REPLACE album_item SET path=? WHERE path=?", (target, path))
                self.db.execute("UPDATE OR REPLACE tag_item SET path=? WHERE path=?", (target, path))
            self.db.commit()

    def index_new(self, path):
        """A file that just arrived (copied or moved here) shows up in the Library right away,
        if it is in a place the Library looks through."""
        self.index_folder(path)

    def index_folder(self, path):
        """Adds the photos and videos in a file or folder that just arrived to the Library."""
        roots, places, skips = self.index_roots(), self.scan_places(), self.settings.get("skip", [])
        if not any(under(path, r) for r in roots):
            return
        found = [path] if os.path.isfile(path) else [os.path.join(c, f) for c, _d, fs in os.walk(path) for f in fs]
        with self.lock:
            for f in found:
                if kind_of(f) and not in_vault(f) and not self.unwanted(f, places, skips):
                    try:
                        self.upsert(f)
                    except OSError:
                        pass
            self.db.commit()

    def ensure(self, path):
        with self.lock:
            self.upsert(path)
            self.db.commit()

    # -------------------------------------------------------------- queries
    def item(self, row):
        return {"p": row[0], "n": row[1], "k": row[2], "m": row[3], "s": row[4], "d": row[5], "f": bool(row[6]),
                "a": row[7] if len(row) > 7 and row[7] else row[3]}

    def library(self, flt="all", sort="new", q="", offset=0, limit=200):
        where, args = ["1=1"], []
        if flt == "photos":
            where.append("m.kind='image'")
        elif flt == "videos":
            where.append("m.kind='video'")
        elif flt == "favphotos":
            where.append("m.kind='image' AND f.path IS NOT NULL")
        elif flt == "favvideos":
            where.append("m.kind='video' AND f.path IS NOT NULL")
        elif flt.startswith("album:"):
            where.append("m.path IN (SELECT path FROM album_item WHERE album=?)")
            args.append(int(flt[6:]))
        elif flt.startswith("tags:"):        # photos and videos with ANY of these tags
            ids = [int(x) for x in flt[5:].split(",") if x.strip().isdigit()][:50] or [0]
            where.append("m.path IN (SELECT path FROM tag_item WHERE tag IN (%s))" % ",".join("?" * len(ids)))
            args.extend(ids)
        if q.startswith("#") and len(q) > 1:  # #summer: items with a tag whose name has "summer" in it
            where.append("m.path IN (SELECT i.path FROM tag_item i JOIN tag t ON t.id=i.tag WHERE t.name LIKE ? ESCAPE '\\')")
            args.append("%" + q[1:].strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
        elif q:
            where.append("m.name LIKE ? ESCAPE '\\'")
            args.append("%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
        order = {"new": "m.mtime DESC", "old": "m.mtime ASC", "added": "COALESCE(m.added, m.mtime) DESC",
                 "name": "m.name COLLATE NOCASE ASC", "namez": "m.name COLLATE NOCASE DESC",
                 "big": "m.size DESC"}.get(sort, "m.mtime DESC")
        base = "FROM media m LEFT JOIN fav f ON f.path=m.path WHERE " + " AND ".join(where)
        total = self.q("SELECT COUNT(*) " + base, args)[0][0]
        rows = self.q("SELECT m.path,m.name,m.kind,m.mtime,m.size,m.dur,f.path,m.added " + base +
                      " ORDER BY " + order + " LIMIT ? OFFSET ?", args + [int(limit), int(offset)])
        items = [self.item(r) for r in rows]
        self.add_tags(items)
        return {"items": items, "total": total}

    def add_tags(self, items):
        """Each item gets "t": its tag ids, oldest first (the first one is shown on the thumbnail)."""
        paths = [it["p"] for it in items]
        got = {}
        for i in range(0, len(paths), 500):
            chunk = paths[i:i + 500]
            for path, tag in self.q("SELECT path, tag FROM tag_item WHERE path IN (%s) ORDER BY rowid" %
                                    ",".join("?" * len(chunk)), chunk):
                got.setdefault(path, []).append(tag)
        for it in items:
            it["t"] = got.get(it["p"], [])
        return items

    def counts(self):
        row = self.q("""SELECT COUNT(*), SUM(m.kind='image'), SUM(m.kind='video'),
            SUM(m.kind='image' AND f.path IS NOT NULL), SUM(m.kind='video' AND f.path IS NOT NULL)
            FROM media m LEFT JOIN fav f ON f.path=m.path""")[0]
        keys = ("all", "photos", "videos", "favphotos", "favvideos")
        out = {k: int(v or 0) for k, v in zip(keys, row)}
        out["trash"] = len(trash_list()) if not WIN else None
        return out

    def albums(self):
        """Every album with its photo count, up to 4 cover photos (the newest added first)
        and when it was last changed and used. Hidden and unplugged items don't count."""
        rows = self.q("""SELECT a.id, a.name, COUNT(m.path), COALESCE(a.changed, 0), COALESCE(a.used, 0)
            FROM album a LEFT JOIN album_item i ON i.album=a.id LEFT JOIN media m ON m.path=i.path
            GROUP BY a.id ORDER BY a.name COLLATE NOCASE""")
        covers = {}
        for album, path in self.q("""SELECT i.album, i.path FROM album_item i JOIN media m ON m.path=i.path
                                     ORDER BY i.album, i.rowid DESC"""):
            got = covers.setdefault(album, [])
            if len(got) < 4:
                got.append(path)
        out = []
        for r in rows:
            c = covers.get(r[0], [])
            out.append({"id": r[0], "name": r[1], "count": r[2], "cover": c[0] if c else None, "covers": c,
                        "changed": r[3], "used": r[4]})
        return out

    def album_used(self, album):
        self.run("UPDATE album SET used=? WHERE id=?", (time.time(), int(album)))

    # ----------------------------------------------------------------- tags
    TAG_COLORS = ("#ffa43a", "#3fb8f0", "#f0679a", "#5cc85a", "#a98be0", "#f2c94c",
                  "#2ec4b6", "#ef5b5b", "#8f9bc4", "#c08457")

    def tags(self):
        """Every tag with its colour, how many photos and videos have it (Hidden and unplugged ones
        don't count), up to 4 cover photos and when it was last used."""
        rows = self.q("""SELECT t.id, t.name, t.color, COUNT(m.path), COALESCE(t.used, 0)
            FROM tag t LEFT JOIN tag_item i ON i.tag=t.id LEFT JOIN media m ON m.path=i.path
            GROUP BY t.id ORDER BY t.name COLLATE NOCASE""")
        covers = {}
        for tag, path in self.q("""SELECT i.tag, i.path FROM tag_item i JOIN media m ON m.path=i.path
                                   ORDER BY i.tag, i.rowid DESC"""):
            got = covers.setdefault(tag, [])
            if len(got) < 4:
                got.append(path)
        return [{"id": r[0], "name": r[1], "color": r[2], "count": r[3], "covers": covers.get(r[0], []),
                 "used": r[4]} for r in rows]

    def _tag_name(self, name, skip=None):
        name = " ".join((name or "").replace("#", " ").split())[:40]
        if not name:
            raise AppError("Give the tag a name.")
        for tid, other in self.q("SELECT id, name FROM tag"):
            if other.lower() == name.lower() and tid != skip:
                raise AppError('There is already a tag called "%s".' % other)
        return name

    def tag_create(self, name, color=None):
        name = self._tag_name(name)
        if not (isinstance(color, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", color)):
            used = {}
            for (c,) in self.q("SELECT color FROM tag"):
                used[c] = used.get(c, 0) + 1
            color = min(self.TAG_COLORS, key=lambda c: (used.get(c, 0), self.TAG_COLORS.index(c)))
        return self.run("INSERT INTO tag(name, color, used) VALUES(?,?,?)", (name, color.lower(), time.time())).lastrowid

    def tag_find(self, name):
        """The id of the tag with this name (any letter case), made if it doesn't exist yet."""
        want = " ".join((name or "").replace("#", " ").split())[:40].lower()
        for tid, other in self.q("SELECT id, name FROM tag"):
            if other.lower() == want:
                return tid
        return self.tag_create(name)

    def _tag_id(self, tag):
        tid = int(tag)
        if not self.q("SELECT 1 FROM tag WHERE id=?", (tid,)):
            raise AppError("That tag no longer exists.")
        return tid

    def tag_rename(self, tag, name):
        tid = self._tag_id(tag)
        self.run("UPDATE tag SET name=? WHERE id=?", (self._tag_name(name, skip=tid), tid))

    def tag_color(self, tag, color):
        if not (isinstance(color, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", color)):
            raise AppError("That isn't a colour.")
        self.run("UPDATE tag SET color=? WHERE id=?", (color.lower(), self._tag_id(tag)))

    def tag_delete(self, tag):
        """Takes the tag off everything and forgets it. The photos and videos themselves stay."""
        with self.lock:
            self.db.execute("DELETE FROM tag_item WHERE tag=?", (int(tag),))
            self.db.execute("DELETE FROM tag WHERE id=?", (int(tag),))
            self.db.commit()

    def tag_add(self, tag, paths):
        tid = self._tag_id(tag)
        with self.lock:
            for path in paths:
                path = not_hidden(media_path(path))
                if os.path.exists(path):
                    self.upsert(path)
                    self.db.execute("INSERT OR IGNORE INTO tag_item(tag,path) VALUES(?,?)", (tid, path))
            self.db.execute("UPDATE tag SET used=? WHERE id=?", (time.time(), tid))
            self.db.commit()

    def tag_remove(self, tag, paths):
        with self.lock:
            for path in paths:
                self.db.execute("DELETE FROM tag_item WHERE tag=? AND path=?", (int(tag), path))
            self.db.execute("UPDATE tag SET used=? WHERE id=?", (time.time(), int(tag)))
            self.db.commit()

    def tags_of(self, paths):
        """Tag ids per path, for the Tag picker's ✓ (on all) and – (on some)."""
        out = {}
        for p in paths[:5000]:
            out[p] = [r[0] for r in self.q("SELECT tag FROM tag_item WHERE path=? ORDER BY rowid", (p,))]
        return out

    # ------------------------------------------------- per-page size and sort
    SORTS = ("new", "old", "added", "name", "namez", "big")

    def pageviews(self):
        """Every page's own thumbnail size and sort order ('lib:photos', 'dir:/home/me/Pictures', ...)."""
        return {k: {"size": z, "sort": o} for k, z, o in self.q("SELECT key, size, sort FROM pageview")}

    def set_pageview(self, key, size=None, sort=None, clear=False):
        key = str(key or "")
        if not key or len(key) > 4096 or not (key.startswith("lib:") or key.startswith("dir:")):
            raise AppError("That page can't be remembered.")
        with self.lock:
            if clear:
                self.db.execute("DELETE FROM pageview WHERE key=?", (key,))
            else:
                row = self.db.execute("SELECT size, sort FROM pageview WHERE key=?", (key,)).fetchone() or (None, None)
                z = row[0] if size is None else max(80, min(400, int(size)))
                o = row[1] if sort is None else (sort if sort in self.SORTS else None)
                self.db.execute("INSERT OR REPLACE INTO pageview(key, size, sort) VALUES(?,?,?)", (key, z, o))
            self.db.commit()

    def reset_pageviews(self):
        self.run("DELETE FROM pageview")

    def _repath_pages(self, old, new):
        """A moved or renamed folder keeps its own size and sort, and so do the folders inside it."""
        with self.lock:
            for (key,) in self.db.execute("SELECT key FROM pageview WHERE key LIKE 'dir:%'").fetchall():
                path = key[4:]
                if path == old or path.startswith(old + os.sep):
                    self.db.execute("UPDATE OR REPLACE pageview SET key=? WHERE key=?", ("dir:" + new + path[len(old):], key))
            self.db.commit()

    # --------------------------------------------------------------- drives
    def drives(self):
        """Plugged-in and other drives, by name, for the Folders sidebar. Network drives get no size
        (asking a slow network drive could stall), and nothing here is ever written to."""
        out = []
        if WIN:
            try:
                import ctypes
                gdt = ctypes.windll.kernel32.GetDriveTypeW
            except Exception:
                gdt = None
            for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
                root = letter + ":\\"
                kind = gdt(root) if gdt else 3
                if kind in (0, 1, 5) or not os.path.isdir(root):     # unknown, no root, CD/DVD
                    continue
                label = win_label(root)
                d = {"path": root, "name": "%s (%s:)" % (label, letter) if label else "Drive %s:" % letter,
                     "kind": {2: "usb", 4: "network"}.get(kind, "drive")}
                out.append(d)
        else:
            user = os.path.basename(HOME)
            mounts = {}
            try:
                with open("/proc/self/mounts", encoding="utf-8", errors="replace") as fh:
                    for line in fh:
                        part = line.split()
                        if len(part) >= 2:
                            mp = re.sub(r"\\([0-7]{3})", lambda m: chr(int(m.group(1), 8)), part[1])
                            mounts[mp] = part[0]
            except OSError:
                pass
            for base in ("/media/" + user, "/run/media/" + user, "/mnt"):
                try:
                    entries = sorted(os.scandir(base), key=lambda e: e.name.lower())
                except OSError:
                    continue
                for e in entries:
                    if not (e.is_dir() and os.path.ismount(e.path)):
                        continue
                    dev, kind = mounts.get(e.path, ""), "drive"
                    if dev.startswith("/dev/"):
                        try:
                            if "/usb" in os.path.realpath("/sys/class/block/" + os.path.basename(dev)):
                                kind = "usb"
                        except OSError:
                            pass
                    elif dev and ":" in dev or dev.startswith("//"):
                        kind = "network"
                    out.append({"path": e.path, "name": e.name, "kind": kind})
        for d in out:
            if d["kind"] != "network":
                try:
                    u = shutil.disk_usage(d["path"])
                    d["total"], d["free"] = u.total, u.free
                except OSError:
                    pass
        return out

    def state(self):
        return {"settings": self.settings, "counts": self.counts(), "albums": self.albums(), "tags": self.tags(),
                "hidden": VAULT.status() if VAULT is not None else None,
                "scan": dict(self.scan), "home": HOME, "roots": self.roots(), "drives": self.drives(), "sep": os.sep,
                "caps": {"pil": HAVE_PIL, "ffmpeg": bool(FFMPEG), "trashList": not WIN, "win": WIN, "wallpaper": WALL.support()}, "version": VERSION, "build": BUILD}

    def storage(self):
        size = 0
        for cur, _dirs, files in os.walk(os.path.join(CACHE_DIR, "thumbs")):
            for f in files:
                try:
                    size += os.path.getsize(os.path.join(cur, f))
                except OSError:
                    pass
        return {"thumbs": size, "config": CONFIG_DIR, "cache": CACHE_DIR, "places": self.scan_places()}

    def save_copy(self, path, data, suffix):
        """A mod's edited copy: always a new file next to the original, which is never changed."""
        path = not_hidden(media_path(path))
        if kind_of(path) != "image":
            raise AppError("Edited copies are for photos.")
        if not HAVE_PIL:
            raise AppError("Saving edited copies needs Pillow.")
        suffix = re.sub(r"[^a-z0-9-]+", "-", str(suffix or "edited").lower()).strip("-")[:20] or "edited"
        try:
            with Image.open(io.BytesIO(data)) as im:
                fmt = im.format
                im.verify()
        except Exception:
            raise AppError("The edited copy is not a picture.")
        ext = {"PNG": ".png", "JPEG": ".jpg", "WEBP": ".webp"}.get(fmt)
        if not ext:
            raise AppError("Edited copies must be PNG, JPEG or WebP.")
        base = os.path.splitext(os.path.basename(path))[0]
        target = unique(os.path.join(os.path.dirname(path), "%s_%s%s" % (base, suffix, ext)))
        with open(target, "xb") as fh:
            fh.write(data)
        self.ensure(target)
        return target

    def clear_thumbs(self):
        """Previews are made again when needed. Hidden items' previews live in the vault and stay."""
        folder = os.path.join(CACHE_DIR, "thumbs")
        for f in os.listdir(folder):
            try:
                os.remove(os.path.join(folder, f))
            except OSError:
                pass

    def folder(self, path):
        path = norm(path)
        if in_vault(path):
            raise AppError("That folder is private.")
        if not os.path.isdir(path):
            raise AppError("That folder no longer exists.")
        dirs, items = [], []
        favs = {r[0] for r in self.q("SELECT path FROM fav WHERE substr(path,1,?)=?", (len(path), path))}
        known = {r[0]: r for r in self.q("SELECT path, dur, added FROM media WHERE dir=?", (path,))}
        try:
            entries = list(os.scandir(path))
        except PermissionError:
            raise AppError("You don't have permission to open that folder.")
        except OSError as exc:
            raise AppError("That folder could not be opened: %s" % exc.strerror)
        for entry in entries:
            if entry.name.startswith(".") or entry.name.startswith("$"):
                continue
            try:
                if WIN and win_hidden(entry.stat(follow_symlinks=False)):
                    continue
                if entry.is_dir():
                    dirs.append({"name": entry.name, "path": entry.path})
                elif kind_of(entry.name):
                    st = entry.stat()
                    row = known.get(entry.path)
                    items.append({"p": entry.path, "n": entry.name, "k": kind_of(entry.name), "m": st.st_mtime,
                                  "s": st.st_size, "d": row[1] if row else None, "f": entry.path in favs,
                                  "a": (row[2] if row and row[2] else max(st.st_ctime, st.st_mtime))})
            except OSError:
                continue
        dirs.sort(key=lambda d: d["name"].lower())
        crumbs, cur = [], path
        while True:
            parent = os.path.dirname(cur)
            name = "Home" if cur == HOME else (os.path.basename(cur) or cur)
            crumbs.append({"name": "Computer" if cur == "/" else name, "path": cur})
            if parent == cur or cur == HOME:
                break
            cur = parent
        crumbs.reverse()
        parent = os.path.dirname(path)
        self.add_tags(items)
        return {"path": path, "parent": None if parent == path else parent, "crumbs": crumbs,
                "dirs": dirs, "items": items}

    def details(self, path):
        path = media_path(path)
        st = os.stat(path)
        out = {"name": os.path.basename(path), "folder": os.path.dirname(path), "size": st.st_size,
               "mtime": st.st_mtime, "kind": kind_of(path), "width": None, "height": None, "taken": None,
               "albums": [r[0] for r in self.q(
                   "SELECT a.name FROM album a JOIN album_item i ON i.album=a.id WHERE i.path=?", (path,))],
               "tags": [{"id": r[0], "name": r[1], "color": r[2]} for r in self.q(
                   "SELECT t.id, t.name, t.color FROM tag t JOIN tag_item i ON i.tag=t.id WHERE i.path=? ORDER BY i.rowid", (path,))]}
        if out["kind"] == "image" and HAVE_PIL:
            try:
                with Image.open(path) as im:
                    width, height = im.size
                    exif = im.getexif()
                    if exif.get(0x0112) in (5, 6, 7, 8):
                        width, height = height, width
                    out.update(width=width, height=height)
                    taken = exif.get_ifd(0x8769).get(0x9003) or exif.get(0x0132)
                    if taken:
                        out["taken"] = str(taken)
                    ex = exif.get_ifd(0x8769)
                    cam = " ".join(str(x).strip() for x in (exif.get(0x010F), exif.get(0x0110)) if x).strip()
                    if cam:
                        out["camera"] = cam[:80]
                    if ex.get(0xA434):
                        out["lens"] = str(ex.get(0xA434)).strip()[:80]
                    t = ex.get(0x829A)
                    if t:
                        t = float(t)
                        out["exposure"] = ("1/%d s" % round(1 / t)) if 0 < t < 1 else ("%g s" % t)
                    if ex.get(0x829D):
                        out["aperture"] = "f/%g" % round(float(ex.get(0x829D)), 1)
                    if ex.get(0x8827):
                        out["iso"] = int(ex.get(0x8827) if not isinstance(ex.get(0x8827), tuple) else ex.get(0x8827)[0])
            except Exception:
                pass
        elif out["kind"] == "video":
            info = video_info(path)
            out.update(width=info.get("width"), height=info.get("height"), duration=info.get("duration"))
        if in_vault(path):
            out.update(VAULT.details(path))
            out["mtime"] = (VAULT.entry(path) or {}).get("mtime", out["mtime"])
        return out

    # ------------------------------------------------------------ mutations
    def favorite(self, paths, on):
        with self.lock:
            for path in paths:
                path = media_path(path)
                if on:
                    if in_vault(path):
                        self.db.execute("INSERT OR IGNORE INTO fav(path) VALUES(?)", (path,))
                    elif os.path.exists(path):
                        self.upsert(path)
                        self.db.execute("INSERT OR IGNORE INTO fav(path) VALUES(?)", (path,))
                else:
                    self.db.execute("DELETE FROM fav WHERE path=?", (path,))
            self.db.commit()

    def album_create(self, name):
        name = (name or "").strip()[:80]
        if not name:
            raise AppError("Give the album a name.")
        now = time.time()
        return self.run("INSERT INTO album(name, changed, used) VALUES(?,?,?)", (name, now, now)).lastrowid

    def album_rename(self, album, name):
        name = (name or "").strip()[:80]
        if not name:
            raise AppError("Give the album a name.")
        self.run("UPDATE album SET name=? WHERE id=?", (name, int(album)))

    def album_delete(self, album):
        self.run("DELETE FROM album_item WHERE album=?", (int(album),))
        self.run("DELETE FROM album WHERE id=?", (int(album),))

    def album_add(self, album, paths):
        with self.lock:
            for path in paths:
                path = not_hidden(media_path(path))
                if os.path.exists(path):
                    self.upsert(path)
                    self.db.execute("INSERT OR IGNORE INTO album_item(album,path) VALUES(?,?)", (int(album), path))
            now = time.time()
            self.db.execute("UPDATE album SET changed=?, used=? WHERE id=?", (now, now, int(album)))
            self.db.commit()

    def album_remove(self, album, paths):
        with self.lock:
            for path in paths:
                self.db.execute("DELETE FROM album_item WHERE album=? AND path=?", (int(album), path))
            now = time.time()
            self.db.execute("UPDATE album SET changed=?, used=? WHERE id=?", (now, now, int(album)))
            self.db.commit()

    def trash(self, paths):
        done, errors = [], []
        hidden = [p for p in paths if in_vault(p)]
        if hidden:
            r = VAULT.trash(hidden)
            done, errors = r["done"], r["errors"]
            paths = [p for p in paths if not in_vault(p)]
        for path in paths:
            try:
                path = media_path(path)
                if os.path.exists(path):
                    send_to_trash(path)
                self.forget(path)
                done.append(path)
            except Exception as exc:
                errors.append("%s: %s" % (os.path.basename(str(path)), exc))
        return {"done": done, "errors": errors}

    def rename(self, path, name, free=False):
        """free=True: if the name is taken, use the next free one ("name (2).jpg") instead of refusing."""
        path = not_hidden(norm(path))
        name = (name or "").strip()
        if not name or name in (".", "..") or any(c in name for c in '/\\:*?"<>|'):
            raise AppError("That name can't be used. Avoid / \\ : * ? \" < > |")
        if not os.path.exists(path):
            raise AppError("That item no longer exists.")
        if path == HOME or os.path.dirname(path) == path:
            raise AppError("That folder can't be renamed.")
        if os.path.isfile(path):
            media_path(path)
            ext = os.path.splitext(path)[1]
            if os.path.splitext(name)[1].lower() != ext.lower():
                name += ext
        target = os.path.join(os.path.dirname(path), name)
        if target == path:
            return target
        if os.path.exists(target) and os.path.normcase(target) != os.path.normcase(path):
            if not free:
                raise AppError("Something with that name is already there.")
            target = unique(target)
        try:
            retry_busy(os.rename, path, target)
        except OSError as exc:
            raise AppError("Could not rename: %s." % (BUSY if is_busy(exc) else exc.strerror))
        self.repath(path, target)
        self._fix_pins(path, target)
        if os.path.isdir(target):
            self._repath_pages(path, target)
            if VAULT is not None:
                VAULT.repath_origins(path, target)
        return target

    def _fix_pins(self, old, new):
        pins = [new + p[len(old):] if p == old or p.startswith(old + os.sep) else p for p in self.settings.get("pinned", [])]
        if pins != self.settings.get("pinned"):
            self.save_settings({"pinned": pins})

    def move(self, paths, dest):
        dest = not_hidden(norm(dest))
        if not os.path.isdir(dest):
            raise AppError("That folder no longer exists.")
        moved, errors = [], []
        for path in paths:
            try:
                path = not_hidden(media_path(path))
                if os.path.dirname(path) == dest:
                    continue
                target = unique(os.path.join(dest, os.path.basename(path)))
                transfer(path, target)
                self.repath(path, target)
                self.run("UPDATE media SET added=? WHERE path=?", (time.time(), target))
                moved.append(target)
            except Exception as exc:
                errors.append("%s: %s" % (os.path.basename(str(path)), getattr(exc, "strerror", None) or exc))
        return {"moved": moved, "errors": errors}

    # ---------------------------------------------------------------- edits
    def crop(self, path, x, y, w, h, rot=0, flip=False):
        if not HAVE_PIL:
            raise AppError("Cropping needs the Pillow library. Run the installer again to add it.")
        path = not_hidden(media_path(path))
        if kind_of(path) != "image":
            raise AppError("Only photos can be cropped.")
        with Image.open(path) as im:
            icc = im.info.get("icc_profile")
            im = ImageOps.exif_transpose(im)
            rot = int(rot) % 360
            if rot:
                im = im.rotate(-rot, expand=True)
            if flip:
                im = ImageOps.mirror(im)
            width, height = im.size
            left = max(0, min(width - 1, round(float(x) * width)))
            top = max(0, min(height - 1, round(float(y) * height)))
            right = max(left + 1, min(width, round((float(x) + float(w)) * width)))
            bottom = max(top + 1, min(height, round((float(y) + float(h)) * height)))
            out = im.crop((left, top, right, bottom))
            base, ext = os.path.splitext(path)
            if ext.lower() in (".gif", ".bmp"):
                ext = ".png"
            target = unique(base + "_crop" + ext)
            params = {}
            if ext.lower() in (".jpg", ".jpeg"):
                out = out.convert("RGB")
                params = {"quality": 95, "subsampling": 0}
            elif ext.lower() == ".webp":
                params = {"quality": 95}
            if icc:
                params["icc_profile"] = icc
            out.save(target, **params)
        self.ensure(target)
        return target

    def trim(self, path, start, end, speed=1.0):
        if not FFMPEG:
            raise AppError("Trimming needs ffmpeg. Install it and try again.")
        path = not_hidden(media_path(path))
        if kind_of(path) != "video":
            raise AppError("Only videos can be trimmed.")
        start, end, speed = max(0.0, float(start)), float(end), float(speed)
        if end - start < 0.1:
            raise AppError("The part to keep is too short.")
        if speed not in (0.5, 1.0, 1.5, 2.0):
            raise AppError("That speed is not supported.")
        target = unique(os.path.splitext(path)[0] + "_trim.mp4")
        cmd = [FFMPEG, "-y", "-v", "error", "-ss", "%.3f" % start, "-to", "%.3f" % end, "-i", path]
        if speed != 1.0:
            cmd += ["-filter:v", "setpts=PTS/%g" % speed, "-filter:a", "atempo=%g" % speed]
        cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", target]
        job = "j%d" % (time.time() * 1000)
        self.jobs[job] = {"state": "running"}

        def work():
            try:
                proc = subprocess.run(cmd, capture_output=True, text=True, **_NOWIN)
                if proc.returncode != 0 or not os.path.exists(target):
                    if os.path.exists(target):
                        os.remove(target)
                    last = (proc.stderr or "").strip().splitlines()[-1:] or ["ffmpeg failed"]
                    self.jobs[job] = {"state": "error", "error": last[0][:200]}
                    return
                self.ensure(target)
                self.jobs[job] = {"state": "done", "path": target}
            except Exception as exc:
                self.jobs[job] = {"state": "error", "error": str(exc)[:200]}

        threading.Thread(target=work, daemon=True).start()
        return job


# ------------------------------------------------------------- thumbnails
def video_info(path):
    if not FFPROBE:
        return {}
    try:
        out = subprocess.run([FFPROBE, "-v", "error", "-select_streams", "v:0", "-show_entries",
                              "stream=width,height:format=duration", "-of", "json", path],
                             capture_output=True, text=True, timeout=20, **_NOWIN).stdout
        data = json.loads(out or "{}")
        stream = (data.get("streams") or [{}])[0]
        return {"width": stream.get("width"), "height": stream.get("height"),
                "duration": float(data.get("format", {}).get("duration") or 0)}
    except Exception:
        return {}


def _thumb_file(path, st, size, at):
    if in_vault(path):  # previews of hidden items stay inside the vault
        hid = os.path.splitext(os.path.basename(path))[0]
        return os.path.join(VAULT.thumbs, "%s-%s-%s.jpg" % (hid, size, "x" if at is None else "%.2f" % float(at)))
    key = hashlib.sha1(("%s|%s|%s|%s|%s" % (path, st.st_mtime, st.st_size, size, at)).encode("utf-8", "replace")).hexdigest()
    return os.path.join(CACHE_DIR, "thumbs", key + ".jpg")


def thumb_put(store, path, data, dur=None):
    """Keep a video frame that the app window captured itself (used when ffmpeg is missing)."""
    path = media_path(path)
    if kind_of(path) != "video" or not os.path.exists(path):
        raise AppError("That file is not a video.")
    if not data.startswith(b"\xff\xd8") or len(data) > 2 * 1024 * 1024:
        raise AppError("That preview is not valid.")
    out = _thumb_file(path, os.stat(path), 360, None)
    tmp = out + ".put.tmp"
    with open(tmp, "wb") as fh:
        fh.write(data)
    os.replace(tmp, out)
    if dur and dur > 0 and not in_vault(path):
        store.ensure(path)
        store.run("UPDATE media SET dur=? WHERE path=? AND (dur IS NULL OR dur=0)", (float(dur), path))


def thumb(store, path, size=360, at=None):
    """Return the path of a cached JPEG thumbnail, or None when one can't be made."""
    path = media_path(path)
    st = os.stat(path)
    size = max(64, min(1024, int(size)))
    out = _thumb_file(path, st, size, at)
    if os.path.exists(out) and os.path.getsize(out) > 0:
        return out
    if kind_of(path) == "video" and not FFMPEG:
        # No ffmpeg: use the frame the app window captured for this video, whatever size was asked.
        captured = _thumb_file(path, st, 360, None)
        return captured if at is None and os.path.exists(captured) else None
    with store.thumb_gate:
        if os.path.exists(out) and os.path.getsize(out) > 0:
            return out
        tmp = out + ".%d.tmp.jpg" % threading.get_ident()
        try:
            if kind_of(path) == "image":
                if not HAVE_PIL:
                    return None
                with Image.open(path) as im:
                    im.draft("RGB", (size * 2, size * 2))
                    im = ImageOps.exif_transpose(im)
                    im.thumbnail((size * 2, size), Image.LANCZOS)
                    if im.mode in ("RGBA", "LA", "P"):
                        im = im.convert("RGBA")
                        back = Image.new("RGBA", im.size, (232, 240, 247, 255))
                        im = Image.alpha_composite(back, im)
                    im.convert("RGB").save(tmp, "JPEG", quality=84)
            else:
                if not FFMPEG:
                    return None
                for seek in ([at] if at is not None else [1.0, 0.0]):
                    subprocess.run([FFMPEG, "-y", "-v", "error", "-ss", "%.2f" % float(seek), "-i", path,
                                    "-frames:v", "1", "-vf", "scale=-2:%d" % size, "-q:v", "4", tmp],
                                   capture_output=True, timeout=30, **_NOWIN)
                    if os.path.exists(tmp) and os.path.getsize(tmp) > 0:
                        break
            if os.path.exists(tmp) and os.path.getsize(tmp) > 0:
                os.replace(tmp, out)
                return out
        except Exception:
            pass
        finally:
            if os.path.exists(tmp):
                try:
                    os.remove(tmp)
                except OSError:
                    pass
    return None


# ------------------------------------------------------------------ trash
def _home_trash():
    base = os.path.join(os.environ.get("XDG_DATA_HOME", os.path.join(HOME, ".local", "share")), "Trash")
    return os.path.join(base, "files"), os.path.join(base, "info")


def _xdg_trash(path):
    """Freedesktop trash, used when `gio` is not available."""
    files, info = _home_trash()
    if os.stat(path).st_dev != os.stat(HOME).st_dev:
        top = path
        while not os.path.ismount(top):
            top = os.path.dirname(top)
        base = os.path.join(top, ".Trash-%d" % os.getuid())
        files, info = os.path.join(base, "files"), os.path.join(base, "info")
        stored = os.path.relpath(path, top)
    else:
        stored = path
    os.makedirs(files, exist_ok=True)
    os.makedirs(info, exist_ok=True)
    name, n = os.path.basename(path), 1
    while os.path.exists(os.path.join(files, name)) or os.path.exists(os.path.join(info, name + ".trashinfo")):
        n += 1
        stem, ext = os.path.splitext(os.path.basename(path))
        name = "%s.%d%s" % (stem, n, ext)
    with open(os.path.join(info, name + ".trashinfo"), "w", encoding="utf-8") as fh:
        fh.write("[Trash Info]\nPath=%s\nDeletionDate=%s\n" % (
            urllib.parse.quote(stored), datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")))
    try:
        os.rename(path, os.path.join(files, name))
    except OSError:
        os.remove(os.path.join(info, name + ".trashinfo"))
        raise


class Busy(OSError):
    """Windows says a program has the file open right now."""


BUSY = "it is open in another program right now. Close that program and try again"


def is_busy(exc):
    # 32/33: sharing or lock violation; 5: access denied, which Windows also gives while a file is in use
    return isinstance(exc, Busy) or getattr(exc, "winerror", None) in (5, 32, 33)


def retry_busy(fn, *args, wait=4.0):
    """Windows won't move or delete a file while any program has it open, even for a split second
    (this app streaming a video, antivirus, the search indexer). Try again for a few seconds."""
    delay, end = 0.05, time.time() + wait
    while True:
        try:
            return fn(*args)
        except OSError as exc:
            if not is_busy(exc) or time.time() >= end:
                raise
        time.sleep(delay)
        delay = min(0.4, delay * 2)


def _sha_of(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.digest()


def _unlink_quiet(path):
    try:
        os.remove(path)
    except OSError:
        pass


def transfer(src, dst):
    """Move one file so that at every moment at least one complete copy exists.
    Afterwards exactly one of src and dst exists; on any failure src is untouched and dst absent."""
    if os.path.lexists(dst):
        raise AppError("Something is already in the way, so nothing was moved.")
    try:
        retry_busy(os.rename, src, dst)       # same drive: one step, nothing can be left half done
        return
    except OSError as exc:
        if is_busy(exc):
            raise AppError("Nothing was moved: " + BUSY + ".")
        if not os.path.exists(src):
            raise
    # Another drive: copy, check the copy, put it in place, and only then remove the original.
    part = dst + ".part"
    try:
        h = hashlib.sha256()
        with open(src, "rb") as fi, open(part, "wb") as fo:
            for chunk in iter(lambda: fi.read(1 << 20), b""):
                h.update(chunk)
                fo.write(chunk)
            fo.flush()
            os.fsync(fo.fileno())
        try:
            shutil.copystat(src, part)
        except OSError:
            pass
        if os.path.getsize(part) != os.path.getsize(src) or _sha_of(part) != h.digest():
            raise AppError("The copy did not match the original, so nothing was moved.")
        os.replace(part, dst)
    except BaseException:
        _unlink_quiet(part)
        raise
    try:
        retry_busy(os.remove, src)
    except OSError as exc:
        _unlink_quiet(dst)
        raise AppError("Nothing was moved: " + (BUSY if is_busy(exc) else "the original could not be removed (%s)" % (exc.strerror or exc)) + ".")


def _win_trash(path):
    import ctypes
    from ctypes import wintypes

    class SHFILEOPSTRUCTW(ctypes.Structure):
        _fields_ = [("hwnd", wintypes.HWND), ("wFunc", wintypes.UINT), ("pFrom", ctypes.c_void_p),
                    ("pTo", ctypes.c_void_p), ("fFlags", ctypes.c_ushort),
                    ("fAnyOperationsAborted", wintypes.BOOL), ("hNameMappings", ctypes.c_void_p),
                    ("lpszProgressTitle", wintypes.LPCWSTR)]

    buf = ctypes.create_unicode_buffer(path + "\0", len(path) + 2)  # double-null terminated list
    op = SHFILEOPSTRUCTW()
    op.wFunc = 3  # FO_DELETE
    op.pFrom = ctypes.cast(buf, ctypes.c_void_p)
    op.fFlags = 0x0040 | 0x0010 | 0x0004 | 0x0400  # ALLOWUNDO | NOCONFIRMATION | SILENT | NOERRORUI
    result = ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
    if result in (5, 32, 33):
        raise Busy(13, "in use")
    if result != 0 or op.fAnyOperationsAborted:
        raise AppError("Windows could not move it to the Recycle Bin (code %d)." % result)


def send_to_trash(path):
    try:
        retry_busy(_send_to_trash, path)
    except OSError as exc:
        if is_busy(exc):
            raise AppError(BUSY[0].upper() + BUSY[1:] + ".")
        raise


def _send_to_trash(path):
    try:
        import send2trash
        send2trash.send2trash(path)
        return
    except ImportError:
        pass
    if WIN:
        _win_trash(path)
        return
    gio = shutil.which("gio")
    if gio:
        proc = subprocess.run([gio, "trash", "--", path], capture_output=True, text=True)
        if proc.returncode == 0:
            return
    _xdg_trash(path)
    if os.path.exists(path):
        raise AppError("It could not be moved to the Trash.")


def trash_list():
    """Photos and videos in the home Trash (Linux)."""
    files, info = _home_trash()
    out = []
    try:
        names = os.listdir(info)
    except OSError:
        return out
    for entry in names:
        if not entry.endswith(".trashinfo"):
            continue
        name = entry[:-len(".trashinfo")]
        stored = os.path.join(files, name)
        if not kind_of(name) or not os.path.isfile(stored):
            continue
        orig, when = "", ""
        try:
            with open(os.path.join(info, entry), encoding="utf-8", errors="replace") as fh:
                for line in fh:
                    if line.startswith("Path="):
                        orig = urllib.parse.unquote(line[5:].strip())
                    elif line.startswith("DeletionDate="):
                        when = line[13:].strip()
        except OSError:
            continue
        st = os.stat(stored)
        out.append({"p": stored, "n": os.path.basename(orig) or name, "k": kind_of(name), "m": st.st_mtime,
                    "s": st.st_size, "d": None, "f": False, "orig": orig, "when": when, "tn": name})
    out.sort(key=lambda i: i["when"], reverse=True)
    return out


def trash_restore(store, names):
    files, info = _home_trash()
    restored, errors = [], []
    for name in names:
        try:
            if os.sep in name or name in (".", ".."):
                raise AppError("Bad name.")
            stored, meta = os.path.join(files, name), os.path.join(info, name + ".trashinfo")
            orig = ""
            with open(meta, encoding="utf-8", errors="replace") as fh:
                for line in fh:
                    if line.startswith("Path="):
                        orig = urllib.parse.unquote(line[5:].strip())
            if not orig or not os.path.isabs(orig):
                raise AppError("Its original place is unknown.")
            os.makedirs(os.path.dirname(orig), exist_ok=True)
            target = unique(orig)
            shutil.move(stored, target)
            os.remove(meta)
            store.ensure(target)
            restored.append(target)
        except Exception as exc:
            errors.append("%s: %s" % (name, getattr(exc, "strerror", None) or exc))
    return {"restored": restored, "errors": errors}


def open_external(path):
    """Open a file or folder with the system's own app."""
    if WIN:
        os.startfile(path)  # noqa: only exists on Windows
    else:
        subprocess.Popen(["xdg-open", path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def reveal_in_file_manager(path):
    """Open the system's file manager at the item's folder with the item selected.
    Windows: Explorer /select. Linux: the freedesktop FileManager1 service (Nemo, Nautilus, Dolphin,
    Caja and Thunar answer it); if nothing answers, the folder is opened without a selection."""
    if not os.path.exists(path):
        raise AppError("That file is no longer there.")
    if WIN:
        subprocess.Popen('explorer /select,"%s"' % path)
        return {"selected": True}
    if sys.platform == "darwin":
        subprocess.Popen(["open", "-R", path])
        return {"selected": True}
    uri = "file://" + urllib.parse.quote(path)
    try:
        r = subprocess.run(["gdbus", "call", "--session", "--dest", "org.freedesktop.FileManager1",
                            "--object-path", "/org/freedesktop/FileManager1",
                            "--method", "org.freedesktop.FileManager1.ShowItems", "['%s']" % uri, ""],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=6)
        if r.returncode == 0:
            return {"selected": True}
    except (OSError, subprocess.TimeoutExpired):
        pass
    folder = path if os.path.isdir(path) else os.path.dirname(path)
    try:
        subprocess.Popen(["xdg-open", folder], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError:
        raise AppError("No file manager could be opened on this system.")
    return {"selected": False}


def open_system_trash():
    if WIN:
        subprocess.Popen(["explorer", "shell:RecycleBinFolder"])
    else:
        subprocess.Popen(["xdg-open", "trash:///"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
