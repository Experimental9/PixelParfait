"""Mods for PixelParfait.

Two kinds, as agreed:
  * look packs  ("type": "look")   - CSS, pictures, fonts and sounds. No code.
  * script mods ("type": "script") - JavaScript that runs sealed off in a sandboxed frame inside the
    window. It can only ask PixelParfait for things its permissions allow (checked in the window,
    see web/mods.js); it can never reach the internet, Hidden, or delete permanently.
Engine (Python) mods are not supported on purpose.

A mod is a folder in <config>/mods/<id>/ with a mod.json, or a .ppmod file (a zip of that folder).
Every .ppmod is checked before anything is unpacked into the mods folder.
"""
import difflib
import io
import json
import os
import re
import secrets
import shutil
import threading
import time
import zipfile

import backend as B

PERMS = {
    "ui": "Add buttons and panels to the window",
    "photos": "See the photos you are looking at (names, dates, sizes)",
    "details": "Read photo details (camera, lens, exposure)",
    "pixels": "Look at the photos themselves, for filters and effects",
    "copies": "Save edited copies (new files; the originals are never changed)",
    "organize": "Favorite, add to albums, tag, rename and move",
    "trash": "Send to the Trash",
}
NEVER = ["Use the internet", "Open Hidden", "Delete anything for good, or touch files that are not photos or videos"]
SOUND_ORDER = ["startup", "open", "click", "hover", "favorite", "trash", "switch", "hide", "unlock"]
SOUNDS = set(SOUND_ORDER)
SERVE_EXT = {".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
             ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".wav": "audio/wav",
             ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".woff2": "font/woff2", ".woff": "font/woff",
             ".ttf": "font/ttf", ".otf": "font/otf", ".js": "text/javascript", ".json": "application/json"}
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")
MAX_ZIP = 60 * 1024 * 1024          # the .ppmod file itself
MAX_UNPACKED = 200 * 1024 * 1024    # everything inside it
MAX_FILE = 60 * 1024 * 1024
MAX_FILES = 500
MAX_DATA = 64 * 1024                # what one mod may store with PP.store
HERE = os.path.dirname(os.path.abspath(__file__))
EXAMPLES = os.path.join(HERE, "mods_examples")


def _slug(text):
    s = re.sub(r"[^a-z0-9]+", "-", str(text).lower()).strip("-")[:40]
    return s or "mod"


def _text(v, limit):
    return re.sub(r"[\x00-\x1f\x7f]", " ", str(v or "")).strip()[:limit]


def _inside(root, rel):
    """The real path of rel inside root, or None if it would leave root."""
    if not isinstance(rel, str) or not rel or "\\" in rel or rel.startswith("/") or ":" in rel:
        return None
    path = os.path.realpath(os.path.join(root, rel))
    root = os.path.realpath(root)
    return path if path.startswith(root + os.sep) else None


JUNK = ("__macosx/", ".ds_store", "thumbs.db", "desktop.ini")   # left in zips by the Mac, Windows Explorer


def _is_junk(rel):
    low = rel.lower()
    return low.startswith(JUNK[0]) or "/" + JUNK[0] in "/" + low or low.rsplit("/", 1)[-1] in JUNK[1:]


def _files_in(folder):
    out = []
    for cur, _d, files in os.walk(folder):
        for f in files:
            out.append(os.path.relpath(os.path.join(cur, f), folder).replace(os.sep, "/"))
    return out


def _find(folder, rel, exts, what):
    """The path of a file mod.json names, as it really is in the folder. Letter case is forgiven
    (a mod made on Windows, where Click.wav and click.wav are the same file, works on Linux too).
    Otherwise raises AppError with a plain reason and, if there is one, the file that was probably meant."""
    shown = _text(rel, 60)
    if not isinstance(rel, str) or not rel.strip():
        raise B.AppError("Its %s is empty in mod.json." % what)
    rel = rel.strip().replace("\\", "/")
    while rel.startswith("./"):
        rel = rel[2:]
    if os.path.splitext(rel)[1].lower() not in exts:
        raise B.AppError("Its %s \"%s\" must be a %s file." % (what, shown, " or ".join(exts)))
    p = _inside(folder, rel)
    if p and os.path.isfile(p):
        return rel
    files = [f for f in _files_in(folder) if os.path.splitext(f)[1].lower() in exts]
    same = [f for f in files if f.lower() == rel.lower()]
    if len(same) == 1:
        return same[0]
    near = difflib.get_close_matches(rel.lower(), [f.lower() for f in files], n=1, cutoff=0.6)
    if near:
        real = next(f for f in files if f.lower() == near[0])
        raise B.AppError("mod.json says its %s is \"%s\", but the file is called \"%s\". Rename one of "
                         "them so they match." % (what, shown, _text(real, 60)))
    raise B.AppError("mod.json names \"%s\" as its %s, but there is no such file in the mod." % (shown, what))


def read_manifest(folder):
    """mod.json, checked and tidied. Raises AppError with a plain reason."""
    try:
        with open(os.path.join(folder, "mod.json"), encoding="utf-8") as fh:
            raw = json.load(fh)
    except FileNotFoundError:
        for other in ("manifest.json", "Mod.json", "MOD.json", "mod.JSON", "mod.json.txt", "mod.txt"):
            if os.path.isfile(os.path.join(folder, other)) and other != "mod.json":
                raise B.AppError("It has \"%s\", but PixelParfait needs the file to be called mod.json. "
                                 "Rename it to mod.json." % other)
        raise B.AppError("It has no mod.json.")
    except (ValueError, UnicodeDecodeError) as exc:
        raise B.AppError("Its mod.json is not valid JSON (%s)." % exc)
    if not isinstance(raw, dict):
        raise B.AppError("Its mod.json must be an object, like { \"name\": ... }.")
    m = {"id": _text(raw.get("id"), 40) or _slug(raw.get("name") or os.path.basename(folder)),
         "name": _text(raw.get("name"), 40), "version": _text(raw.get("version") or "1.0", 16),
         "author": _text(raw.get("author") or "unknown", 40), "description": _text(raw.get("description"), 300),
         "type": raw.get("type")}
    if not ID_RE.match(m["id"]):
        raise B.AppError("Its id must be lowercase letters, numbers and dashes (like \"my-mod\").")
    if not m["name"]:
        raise B.AppError("It needs a name.")
    if m["type"] not in ("look", "script"):
        raise B.AppError("Its type must be \"look\" (colors, pictures and sounds, even a sound pack) or \"script\".")
    icon = raw.get("icon")
    if icon:
        m["icon"] = _find(folder, icon, (".png", ".jpg", ".jpeg", ".webp", ".svg"), "icon")
    if m["type"] == "look":
        style = raw.get("style")
        if style:
            m["style"] = _find(folder, style, (".css",), "style")
        sounds = raw.get("sounds") or {}
        if not isinstance(sounds, dict):
            raise B.AppError("Its sounds must be a list like { \"click\": \"sounds/click.wav\" }.")
        m["sounds"] = {}
        for k, v in sounds.items():
            if k not in SOUNDS:
                raise B.AppError("\"%s\" is not one of PixelParfait's sounds. The nine sounds are: %s."
                                 % (_text(k, 30), ", ".join(SOUND_ORDER)))
            m["sounds"][k] = _find(folder, v, (".wav", ".mp3", ".ogg"), "\"%s\" sound" % k)
        if not m.get("style") and not m["sounds"]:
            raise B.AppError("A look pack needs a style, sounds, or both.")
        m["permissions"] = []
    else:
        scripts = raw.get("script")
        scripts = [scripts] if isinstance(scripts, str) else scripts
        if not isinstance(scripts, list) or not scripts or len(scripts) > 10:
            raise B.AppError("A script mod needs \"script\": the .js file (or a list of up to 10).")
        m["script"] = [_find(folder, one, (".js",), "script") for one in scripts]
        perms = raw.get("permissions") or []
        if not isinstance(perms, list) or any(p not in PERMS for p in perms):
            raise B.AppError("Its permissions must come from: %s." % ", ".join(PERMS))
        m["permissions"] = [p for p in PERMS if p in perms]
    return m


def _zip_name(info):
    """A zip entry's path with / between folders. Zips made by Windows PowerShell 5.1
    (Compress-Archive) use backslashes, so both are read as folder separators."""
    return info.filename.replace("\\", "/")


def _check_zip(data):
    """Opens a .ppmod (or .zip) and works out where its mod.json is. Refuses anything unsafe.
    Returns the zip and the folder inside it that holds mod.json ("" for the top)."""
    if len(data) > MAX_ZIP:
        raise B.AppError("That mod is too big (over 60 MB).")
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise B.AppError("That is not a mod file. A mod is a zip of the mod's folder, ending in .ppmod or .zip.")
    infos = z.infolist()
    if len(infos) > MAX_FILES:
        raise B.AppError("That mod has too many files.")
    total = 0
    for i in infos:
        name = _zip_name(i)
        parts = name.split("/")
        if name.startswith("/") or ":" in name or ".." in parts:
            raise B.AppError("That mod has a file that would land outside its own folder.")
        mode = (i.external_attr >> 16) & 0o170000
        if mode == 0o120000:
            raise B.AppError("That mod has a link in it, which is not allowed.")
        if i.file_size > MAX_FILE:
            raise B.AppError("A file in that mod is too big.")
        total += i.file_size
    if total > MAX_UNPACKED:
        raise B.AppError("That mod is too big once unpacked.")
    names = [_zip_name(i) for i in infos if not i.is_dir() and not _zip_name(i).endswith("/")]
    names = [n for n in names if not _is_junk(n)]
    homes = sorted({n[:-len("mod.json")] for n in names if n == "mod.json" or n.endswith("/mod.json")},
                   key=lambda b: (b.count("/"), b))
    if not homes:
        others = [n for n in names if n.lower().rsplit("/", 1)[-1] in ("manifest.json", "mod.json", "mod.json.txt")]
        if others:
            raise B.AppError("It has \"%s\", but PixelParfait needs the file to be called mod.json. Rename it to "
                             "mod.json." % _text(others[0].rsplit("/", 1)[-1], 40))
        raise B.AppError("That mod has no mod.json.")
    if len(homes) > 1 and homes[1].count("/") == homes[0].count("/"):
        raise B.AppError("That zip holds more than one mod. Put each mod in its own .ppmod.")
    return z, homes[0]


class Mods:
    def __init__(self, safe=False):
        self.root = os.path.join(B.CONFIG_DIR, "mods")
        self.stage = os.path.join(B.CONFIG_DIR, "mods-staging")
        self.datadir = os.path.join(B.CONFIG_DIR, "mods-data")
        for d in (self.root, self.stage, self.datadir):
            os.makedirs(d, exist_ok=True)
        self.file = os.path.join(B.CONFIG_DIR, "mods.json")
        self.lock = threading.RLock()
        self.staged = {}              # install cards waiting for a window (double-clicked .ppmod files)
        self.data = self._load()
        self.safe = None              # why this session runs without mods, if it does
        self._clear_stage()
        self._examples()
        self._boot(safe)

    # ---------------------------------------------------------------- state
    def _load(self):
        try:
            with open(self.file, encoding="utf-8") as fh:
                d = json.load(fh)
            if isinstance(d, dict):
                d.setdefault("mods", {})
                return d
        except (OSError, ValueError):
            pass
        return {"mods": {}, "ask": True, "dev": False, "examples": [], "boot": {}}

    def _save(self):
        tmp = self.file + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(self.data, fh, indent=1)
        os.replace(tmp, self.file)

    def _st(self, mid):
        return self.data["mods"].setdefault(mid, {"on": False, "approved": [], "error": None, "order": time.time()})

    def _clear_stage(self):
        for name in os.listdir(self.stage):
            shutil.rmtree(os.path.join(self.stage, name), ignore_errors=True)

    def _examples(self):
        """The two example mods are copied in once, switched off. Removing them sticks."""
        done = set(self.data.setdefault("examples", []))
        if not os.path.isdir(EXAMPLES):
            return
        for name in sorted(os.listdir(EXAMPLES)):
            src = os.path.join(EXAMPLES, name)
            if name in done or not os.path.isfile(os.path.join(src, "mod.json")):
                continue
            dst = os.path.join(self.root, name)
            if not os.path.exists(dst):
                shutil.copytree(src, dst)
            done.add(name)
        self.data["examples"] = sorted(done)
        self._save()

    # ------------------------------------------------------------ safe start
    def _boot(self, safe):
        boot = self.data.setdefault("boot", {})
        if safe:
            self.safe = {"why": "shortcut"}
        elif boot.get("pending") and boot.get("loading"):
            # The window started loading this mod last time and never said it was ready.
            bad = boot["loading"]
            st = self._st(bad)
            st.update(on=False, error="It stopped PixelParfait from starting, so it was switched off.")
            self.safe = {"why": "crash", "mod": bad, "name": self._name(bad)}
        boot.update(pending=not self.safe, loading=None)
        self._save()

    def _name(self, mid):
        try:
            return read_manifest(os.path.join(self.root, mid))["name"]
        except Exception:
            return mid

    def loading(self, mid):
        with self.lock:
            self.data["boot"].update(pending=True, loading=mid)
            self._save()

    def ready(self):
        with self.lock:
            self.data["boot"].update(pending=False, loading=None)
            self._save()

    def unsafe(self):
        """"Turn the others on": this session goes back to loading mods."""
        self.safe = None

    # ----------------------------------------------------------------- list
    def _folders(self):
        out = []
        for name in sorted(os.listdir(self.root)):
            folder = os.path.join(self.root, name)
            if os.path.isdir(folder) and not name.startswith("."):
                out.append((name, folder))
        return out

    def listing(self):
        with self.lock:
            mods, seen = [], set()
            for name, folder in self._folders():
                try:
                    m = read_manifest(folder)
                    if m["id"] != name:      # the folder name is the id
                        m["id"] = name
                except B.AppError as exc:
                    mods.append({"id": name, "name": name, "broken": str(exc), "on": False, "type": "?", "permissions": []})
                    continue
                seen.add(name)
                st = self._st(name)
                newp = [p for p in m["permissions"] if p not in st.get("approved", [])]
                if newp and st.get("seen") and not self.data.get("ask", True):
                    st["approved"] = list(m["permissions"])
                    newp = []
                on = bool(st.get("on")) and not newp
                m.update(on=on, error=st.get("error"), newPermissions=newp, order=st.get("order", 0),
                         onAt=st.get("onAt") or st.get("order", 0),
                         approvedBefore=bool(st.get("seen")),
                         icon=("/mod/%s/%s" % (name, m["icon"])) if m.get("icon") else None,
                         stamp=self._stamp(folder))
                mods.append(m)
            mods.sort(key=lambda x: x.get("order", 0))
            for gone in [k for k in self.data["mods"] if k not in seen and not os.path.isdir(os.path.join(self.root, k))]:
                self.data["mods"].pop(gone, None)
            return {"mods": mods, "safe": self.safe, "ask": self.data.get("ask", True), "dev": self.data.get("dev", False),
                    "perms": PERMS, "never": NEVER, "folder": self.root}

    def _stamp(self, folder):
        newest = 0
        for cur, _d, files in os.walk(folder):
            for f in files:
                try:
                    newest = max(newest, os.path.getmtime(os.path.join(cur, f)))
                except OSError:
                    pass
        return int(newest)

    # -------------------------------------------------------------- install
    def inspect(self, data):
        """Unpacks a .ppmod into a waiting area and describes it for the install card."""
        z, base = _check_zip(data)
        token = secrets.token_hex(8)
        folder = os.path.join(self.stage, token)
        os.makedirs(folder)
        try:
            for info in z.infolist():
                name = _zip_name(info)
                if info.is_dir() or name.endswith("/") or not name.startswith(base) or _is_junk(name):
                    continue
                rel = name[len(base):]
                if not rel:
                    continue
                dest = _inside(folder, rel)
                if not dest:
                    raise B.AppError("That mod has a file that would land outside its own folder.")
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                with z.open(info) as src, open(dest, "wb") as out:
                    shutil.copyfileobj(src, out)
            m = read_manifest(folder)
        except Exception:
            shutil.rmtree(folder, ignore_errors=True)
            raise
        old = None
        if os.path.isdir(os.path.join(self.root, m["id"])):
            try:
                old = read_manifest(os.path.join(self.root, m["id"]))
            except B.AppError:
                old = {"version": "?"}
        approved = self._st(m["id"])["approved"] if old else []
        m.update(token=token, update=bool(old), oldVersion=(old or {}).get("version"),
                 newPermissions=[p for p in m["permissions"] if p not in approved] if old else [],
                 icon=("/modstage/%s/%s" % (token, m["icon"])) if m.get("icon") else None)
        with self.lock:
            self.staged[token] = m
        return m

    def staged_card(self, token):
        """The install card of a .ppmod that was opened from outside (double-click)."""
        with self.lock:
            m = self.staged.get(str(token or ""))
        if not m or not os.path.isdir(os.path.join(self.stage, m["token"])):
            raise B.AppError("That install has expired. Open the mod again.")
        return m

    def discard(self, token):
        if re.fullmatch(r"[0-9a-f]{16}", str(token or "")):
            with self.lock:
                self.staged.pop(token, None)
            shutil.rmtree(os.path.join(self.stage, token), ignore_errors=True)

    def install(self, token):
        if not re.fullmatch(r"[0-9a-f]{16}", str(token or "")):
            raise B.AppError("That install has expired. Drop the mod in again.")
        folder = os.path.join(self.stage, token)
        if not os.path.isdir(folder):
            raise B.AppError("That install has expired. Drop the mod in again.")
        m = read_manifest(folder)
        dest = os.path.join(self.root, m["id"])
        with self.lock:
            self.staged.pop(token, None)
            if os.path.exists(dest):            # an update: the old version goes to the Trash
                try:
                    B.send_to_trash(dest)
                except Exception:
                    shutil.rmtree(dest, ignore_errors=True)
            shutil.move(folder, dest)
            st = self._st(m["id"])
            if not st.get("on"):
                st["onAt"] = time.time()
            st.update(on=True, approved=list(m["permissions"]), error=None, seen=True)
            self._save()
        return m["id"]

    def install_folder(self, path):
        """Install straight from a folder, without zipping it first (same checks as a .ppmod)."""
        path = os.path.abspath(str(path or ""))
        if not os.path.isdir(path):
            raise B.AppError("That folder can't be found.")
        if not os.path.isfile(os.path.join(path, "mod.json")):
            try:
                read_manifest(path)                 # says if mod.json just has the wrong name
            except B.AppError as exc:
                if "no mod.json" not in str(exc):
                    raise
            raise B.AppError("That folder has no mod.json. Choose the folder that has mod.json in it.")
        buf, count, total = io.BytesIO(), 0, 0
        with zipfile.ZipFile(buf, "w") as z:
            for cur, dirs, files in os.walk(path):
                dirs[:] = [d for d in dirs if not d.startswith(".")]
                for f in files:
                    full = os.path.join(cur, f)
                    rel = os.path.relpath(full, path).replace(os.sep, "/")
                    if _is_junk(rel) or os.path.islink(full):
                        continue
                    count += 1
                    total += os.path.getsize(full)
                    if count > MAX_FILES or total > MAX_UNPACKED:
                        raise B.AppError("That folder is too big to be a mod (over %d files or %d MB)."
                                         % (MAX_FILES, MAX_UNPACKED // (1024 * 1024)))
                    z.write(full, rel)
        return self.inspect(buf.getvalue())

    # --------------------------------------------------------------- switch
    def set(self, mid, on, approve=False):
        with self.lock:
            folder = os.path.join(self.root, str(mid))
            if not ID_RE.match(str(mid)) or not os.path.isdir(folder):
                raise B.AppError("That mod is not installed.")
            m = read_manifest(folder)
            st = self._st(mid)
            if on:
                need = [p for p in m["permissions"] if p not in st["approved"]]
                if need and not approve:
                    raise B.AppError("This mod needs your OK for: " + ", ".join(PERMS[p] for p in need))
                if approve:
                    st["approved"] = list(m["permissions"])
                st["seen"] = True
            if on and not st.get("on"):
                st["onAt"] = time.time()     # look packs: the one switched on last wins where two change the same thing
            st.update(on=bool(on), error=None if on else st.get("error"))
            self._save()

    def report(self, mid, message, off):
        with self.lock:
            if mid in self.data["mods"]:
                st = self.data["mods"][mid]
                st["error"] = _text(message, 300)
                if off:
                    st["on"] = False
                self._save()

    def remove(self, mid):
        with self.lock:
            folder = os.path.join(self.root, str(mid))
            if not ID_RE.match(str(mid)) or not os.path.isdir(folder):
                raise B.AppError("That mod is not installed.")
            try:
                B.send_to_trash(folder)
            except Exception:
                shutil.rmtree(folder)
            self.data["mods"].pop(mid, None)
            self._save()
            data = os.path.join(self.datadir, mid + ".json")
            if os.path.exists(data):
                os.remove(data)

    def options(self, patch):
        with self.lock:
            for k in ("ask", "dev"):
                if k in patch:
                    self.data[k] = bool(patch[k])
            self._save()

    # ----------------------------------------------------- data for PP.store
    def data_get(self, mid):
        try:
            with open(os.path.join(self.datadir, mid + ".json"), encoding="utf-8") as fh:
                return json.load(fh)
        except (OSError, ValueError):
            return None

    def data_set(self, mid, value):
        if not ID_RE.match(str(mid)) or not os.path.isdir(os.path.join(self.root, mid)):
            raise B.AppError("That mod is not installed.")
        text = json.dumps(value)
        if len(text) > MAX_DATA:
            raise B.AppError("A mod can keep up to 64 KB.")
        with open(os.path.join(self.datadir, mid + ".json"), "w", encoding="utf-8") as fh:
            fh.write(text)

    # ------------------------------------------------------- serving files
    def file_for(self, prefix, mid, rel):
        """A file a mod may show: only from its own folder, only allowed kinds."""
        root = self.root if prefix == "mod" else self.stage
        pat = ID_RE if prefix == "mod" else re.compile(r"^[0-9a-f]{16}$")
        if not pat.match(mid or ""):
            return None, None
        path = _inside(os.path.join(root, mid), rel)
        ext = os.path.splitext(path or "")[1].lower()
        if not path or ext not in SERVE_EXT or not os.path.isfile(path):
            return None, None
        return path, SERVE_EXT[ext]

    def frame_page(self, mid, nonce, bridge):
        """The sealed page a script mod runs in. Its own rules forbid any network use."""
        folder = os.path.join(self.root, mid)
        m = read_manifest(folder)
        if m["type"] != "script":
            raise B.AppError("Not a script mod.")
        stamp = self._stamp(folder)
        tags = "".join('<script nonce="%s" crossorigin="anonymous" src="/mod/%s/%s?v=%d"></script>' % (nonce, mid, s, stamp) for s in m["script"])
        return ("<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body>"
                "<script nonce=\"%s\">%s</script>%s<script nonce=\"%s\">PP._started();</script></body></html>"
                % (nonce, bridge, tags, nonce))
