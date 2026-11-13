"""Hidden items for PixelParfait.

Hidden photos and videos are moved into a private vault inside the app's own settings folder and get
neutral names (no photo or video file extension), so file browsers and other gallery apps don't show
them. They are moved, not encrypted.

Safety rules, in order of importance:
  * A file is never deleted until a complete copy has been checked byte for byte (or it was renamed in
    one step on the same drive, which can't leave half a file behind).
  * Every move is written down in vault.json before any file is touched. If the app or the computer
    stops half way, the next start finishes the move or undoes it, so nothing is lost or left half done.
  * The code (4 to 6 digits) and the backup code are only stored as slow, salted hashes.
  * After 5 wrong tries in a row there is a wait that grows with every further wrong try, and it
    survives restarting the app.
  * The vault locks itself after a few minutes without use, and whenever the app closes.
"""
import hashlib
import json
import math
import os
import secrets
import shutil
import threading
import time

import backend as B

EXT = ".ppv"                   # neutral extension: nothing else will open or preview these files
ITERATIONS = 200_000
BACKUP_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"   # no 0/O, 1/I/L mix-ups
FREE_TRIES = 5
MAX_WAIT = 300
AUTO_LOCK = 5 * 60
THUMB_SIZES = (64, 96, 120, 180, 240, 320, 360, 480, 720, 1024)


def _hash(secret, salt):
    return hashlib.pbkdf2_hmac("sha256", secret.encode("utf-8"), bytes.fromhex(salt), ITERATIONS).hex()


def _record(secret):
    salt = secrets.token_hex(16)
    return {"salt": salt, "hash": _hash(secret, salt)}


def _matches(rec, secret):
    return bool(rec) and secrets.compare_digest(_hash(secret, rec["salt"]), rec["hash"])


def clean_code(code):
    code = str(code or "").strip()
    if not 4 <= len(code) <= 6 or any(c not in "0123456789" for c in code):
        raise B.AppError("The code must be 4 to 6 digits.")
    return code


def clean_backup(text):
    return "".join(c for c in str(text or "").upper() if c.isalnum())


def make_backup():
    raw = "".join(secrets.choice(BACKUP_ALPHABET) for _ in range(12))
    return "-".join(raw[i:i + 4] for i in range(0, 12, 4))


def _remove(path):
    try:
        os.remove(path)
    except FileNotFoundError:
        pass


transfer = B.transfer   # the shared safe move: one step on the same drive, else copy, check, remove


def _sniff(path):
    """Guess what a vault file is from its first bytes (only needed if vault.json was ever lost)."""
    try:
        with open(path, "rb") as fh:
            head = fh.read(64)
    except OSError:
        return None, None
    if head[:3] == b"\xff\xd8\xff":
        return "image", ".jpg"
    if head[:8] == b"\x89PNG\r\n\x1a\n":
        return "image", ".png"
    if head[:4] == b"GIF8":
        return "image", ".gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image", ".webp"
    if head[:2] == b"BM":
        return "image", ".bmp"
    if head[4:8] == b"ftyp":
        return "video", ".mov" if head[8:10] == b"qt" else ".mp4"
    if head[:4] == b"\x1a\x45\xdf\xa3":
        return "video", ".webm" if b"webm" in head else ".mkv"
    return None, None


class Vault:
    def __init__(self, store, root=None):
        self.store = store
        self.root = os.path.normpath(root or os.path.join(B.CONFIG_DIR, "vault"))
        self.files = os.path.join(self.root, "files")
        self.thumbs = os.path.join(self.root, "thumbs")
        os.makedirs(self.files, exist_ok=True)
        os.makedirs(self.thumbs, exist_ok=True)
        self.index = os.path.join(self.root, "vault.json")
        self.lock = threading.RLock()        # guards self.data
        self.moving = threading.Lock()       # one move at a time
        self.open_until = 0.0
        self.data = self._load()
        B.VAULT = self
        store.after_scan.append(self.purge_originals)
        with self.moving:
            self._recover()

    # ------------------------------------------------------------ storage
    def _blank(self):
        return {"version": 1, "code": None, "len": 0, "backup": None, "fails": 0, "wait_until": 0, "items": {}}

    def _load(self):
        for path in (self.index, self.index + ".bak"):
            try:
                with open(path, encoding="utf-8") as fh:
                    data = json.load(fh)
                if isinstance(data, dict) and isinstance(data.get("items"), dict):
                    out = self._blank()
                    out.update(data)
                    return out
            except FileNotFoundError:
                continue
            except Exception as exc:
                print("vault index unreadable (%s): %s" % (os.path.basename(path), exc))
        return self._blank()

    def repath_origins(self, old, new):
        """A folder that hidden items came from was moved or renamed: Unhide puts them back there."""
        sep = os.sep
        with self.lock:
            changed = False
            for e in self.data["items"].values():
                o = e.get("orig") or ""
                if o.startswith(old + sep):
                    e["orig"] = new + o[len(old):]
                    changed = True
            if changed:
                self._save()

    def _save(self):
        tmp = self.index + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(self.data, fh, indent=1)
            fh.flush()
            os.fsync(fh.fileno())
        if os.path.exists(self.index):
            try:
                shutil.copyfile(self.index, self.index + ".bak")
            except OSError:
                pass
        os.replace(tmp, self.index)

    # -------------------------------------------------------------- paths
    def file_of(self, hid):
        return os.path.join(self.files, hid + EXT)

    def contains(self, path):
        try:
            p = os.path.normcase(os.path.normpath(path))
        except (TypeError, ValueError):
            return False
        root = os.path.normcase(self.root)
        return p == root or p.startswith(root + os.sep)

    def id_of(self, path):
        try:
            path = os.path.normpath(path)
        except (TypeError, ValueError):
            return None
        if os.path.normcase(os.path.dirname(path)) != os.path.normcase(self.files):
            return None
        base = os.path.basename(path)
        if not base.endswith(EXT):
            return None
        hid = base[:-len(EXT)]
        return hid if hid in self.data["items"] else None

    def entry(self, path):
        hid = self.id_of(path)
        return self.data["items"].get(hid) if hid else None

    def kind(self, path):
        e = self.entry(path)
        return e["kind"] if e and e.get("state") == "in" else None

    def mime(self, path):
        e = self.entry(path)
        return B.MIME.get(e["ext"]) if e else None

    def _fallback_folder(self, kind):
        for name in (("Pictures",) if kind == "image" else ("Videos",)):
            cand = os.path.join(B.HOME, name)
            if os.path.isdir(cand):
                return cand
        return B.HOME

    # --------------------------------------------------------------- code
    def is_open(self):
        return bool(self.data["code"]) and time.time() < self.open_until

    @property
    def auto_lock(self):
        return int(self.data.get("autolock") or AUTO_LOCK)

    def set_auto_lock(self, seconds):
        seconds = int(seconds)
        if seconds not in (60, 300, 900):
            raise B.AppError("Choose 1, 5 or 15 minutes.")
        with self.lock:
            self.require_open()
            self.data["autolock"] = seconds
            self._save()

    def touch(self):
        if self.is_open():
            self.open_until = time.time() + self.auto_lock

    def require_open(self):
        if not self.is_open():
            raise B.AppError("Hidden items are locked.")
        self.touch()

    def lock_now(self):
        self.open_until = 0.0

    def _wait_left(self):
        left = self.data["wait_until"] - time.time()
        if left > MAX_WAIT:                   # the clock was moved back: don't make anyone wait for ages
            self.data["wait_until"] = time.time() + MAX_WAIT
            left = MAX_WAIT
        return max(0, int(math.ceil(left)))

    def _wrong(self):
        d = self.data
        d["fails"] = int(d.get("fails") or 0) + 1
        extra = d["fails"] - FREE_TRIES
        if extra >= 0:
            d["wait_until"] = time.time() + min(MAX_WAIT, 30 * 2 ** extra)
        self._save()
        return {"ok": False, "wait": self._wait_left(), "left": max(0, FREE_TRIES - d["fails"])}

    def status(self):
        with self.lock:
            out = {"set": bool(self.data["code"]), "open": self.is_open(), "len": int(self.data.get("len") or 0),
                   "autolock": self.auto_lock,
                   "wait": self._wait_left() if self.data["code"] else 0}
            if out["open"]:
                out["count"] = sum(1 for e in self.data["items"].values() if e.get("state") == "in")
            return out

    def setup(self, code):
        code = clean_code(code)
        with self.lock:
            if self.data["code"]:
                raise B.AppError("A code is already set for Hidden.")
            backup = make_backup()
            self.data.update(code=_record(code), len=len(code), backup=_record(clean_backup(backup)), fails=0, wait_until=0)
            self._save()
            self.open_until = time.time() + self.auto_lock
            return backup

    def unlock(self, code):
        with self.lock:
            if not self.data["code"]:
                raise B.AppError("No code has been set for Hidden yet.")
            wait = self._wait_left()
            if wait:
                return {"ok": False, "wait": wait, "left": 0}
            if _matches(self.data["code"], str(code or "")):
                self.data.update(fails=0, wait_until=0)
                self._save()
                self.open_until = time.time() + self.auto_lock
                return {"ok": True}
            return self._wrong()

    def recover(self, backup, code=None):
        """Check the backup code; with a new code as well, set it and unlock."""
        if code is not None:
            code = clean_code(code)
        with self.lock:
            if not self.data["code"]:
                raise B.AppError("No code has been set for Hidden yet.")
            wait = self._wait_left()
            if wait:
                return {"ok": False, "wait": wait, "left": 0}
            if not _matches(self.data["backup"], clean_backup(backup)):
                return self._wrong()
            self.data.update(fails=0, wait_until=0)
            if code is not None:
                self.data.update(code=_record(code), len=len(code))
                self.open_until = time.time() + self.auto_lock
            self._save()
            return {"ok": True}

    def change(self, code):
        code = clean_code(code)
        with self.lock:
            self.require_open()
            self.data.update(code=_record(code), len=len(code))
            self._save()

    def new_backup(self):
        with self.lock:
            self.require_open()
            backup = make_backup()
            self.data["backup"] = _record(clean_backup(backup))
            self._save()
            return backup

    # -------------------------------------------------------------- items
    def listing(self, flt="all", sort="new", q=""):
        self.require_open()
        prefix = os.path.normcase(self.files + os.sep)
        favs = {r[0] for r in self.store.q("SELECT path FROM fav") if os.path.normcase(r[0]).startswith(prefix)}
        q = (q or "").lower()
        out = []
        with self.lock:
            for hid, e in self.data["items"].items():
                if e.get("state") != "in":
                    continue
                p = self.file_of(hid)
                it = {"p": p, "n": e["name"], "k": e["kind"], "m": e["mtime"], "s": e["size"], "d": e.get("dur"),
                      "f": p in favs, "a": e.get("hidden") or e["mtime"], "o": os.path.dirname(e["orig"])}
                if flt == "photos" and it["k"] != "image" or flt == "videos" and it["k"] != "video":
                    continue
                if flt == "favs" and not it["f"]:
                    continue
                if q and q not in it["n"].lower():
                    continue
                out.append(it)
        keys = {"new": (lambda i: -i["m"]), "old": (lambda i: i["m"]), "added": (lambda i: -i["a"]),
                "name": (lambda i: i["n"].lower()), "big": (lambda i: -i["s"])}
        if sort == "namez":
            out.sort(key=lambda i: i["n"].lower(), reverse=True)
        else:
            out.sort(key=keys.get(sort, keys["new"]))
        return {"items": out, "total": len(out)}

    def details(self, path):
        e = self.entry(path)
        if not e:
            raise B.AppError("That item is not in Hidden.")
        return {"name": e["name"], "folder": os.path.dirname(e["orig"]), "hidden": e.get("hidden")}

    def hide(self, paths):
        with self.lock:
            if not self.data["code"]:
                raise B.AppError("Set a code for Hidden first.")
        done, errors = [], []
        for path in paths:
            try:
                path = B.media_path(path)
                if self.contains(path):
                    continue
                if not os.path.isfile(path):
                    raise B.AppError("it no longer exists")
                with self.moving:
                    self._hide_one(path)
                done.append(path)
            except Exception as exc:
                errors.append("%s: %s" % (os.path.basename(str(path)), getattr(exc, "strerror", None) or exc))
        return {"done": done, "errors": errors}

    def _hide_one(self, path):
        st = os.stat(path)
        row = self.store.q("SELECT dur, added FROM media WHERE path=?", (path,))
        dur, added = row[0] if row else (None, None)
        with self.lock:
            hid = secrets.token_hex(8)
            while hid in self.data["items"] or os.path.lexists(self.file_of(hid)):
                hid = secrets.token_hex(8)
            entry = {"state": "moving", "orig": path, "name": os.path.basename(path), "kind": B.kind_of(path),
                     "ext": os.path.splitext(path)[1].lower(), "size": st.st_size, "mtime": st.st_mtime,
                     "dur": dur, "added": added or max(st.st_ctime, st.st_mtime), "hidden": time.time()}
            self.data["items"][hid] = entry
            self._save()                                  # written down before anything moves
        dest = self.file_of(hid)
        try:
            transfer(path, dest)
        except BaseException:
            with self.lock:                               # nothing moved: the original is still in place
                self.data["items"].pop(hid, None)
                self._save()
            raise
        with self.lock:
            entry["state"] = "in"
            self._save()
        self._after_hide(path, dest, st)

    def _after_hide(self, orig, dest, st=None):
        self.store.repath(orig, dest)                     # favorites and albums go along with the file
        self.store.run("DELETE FROM media WHERE path=?", (dest,))
        self.store.run("DELETE FROM media WHERE path=?", (orig,))
        if st is not None:                                # previews of it no longer sit in the shared cache
            for size in THUMB_SIZES:
                _remove(B._thumb_file(orig, st, size, None))

    def unhide(self, paths):
        self.require_open()
        done, restored, errors = [], [], []
        for path in paths:
            hid = self.id_of(path)
            name = (self.data["items"].get(hid) or {}).get("name") or os.path.basename(str(path))
            try:
                if not hid:
                    raise B.AppError("it is not in Hidden")
                with self.moving:
                    target = self._unhide_one(hid)
                done.append(path)
                restored.append(target)
            except Exception as exc:
                errors.append("%s: %s" % (name, getattr(exc, "strerror", None) or exc))
        return {"done": done, "restored": restored, "errors": errors}

    def _unhide_one(self, hid):
        e = self.data["items"][hid]
        if e.get("state") != "in":
            raise B.AppError("it is busy, try again")
        src = self.file_of(hid)
        folders = [os.path.dirname(e["orig"]), self._fallback_folder(e["kind"])]
        if not os.path.isdir(folders[0]):                  # its drive is unplugged, or the folder is gone
            folders = folders[1:]
        last = None
        for folder in folders:
            target = B.unique(os.path.join(folder, e["name"]))
            with self.lock:
                e.update(state="restoring", to=target)
                self._save()
            try:
                transfer(src, target)
            except Exception as exc:
                with self.lock:
                    e["state"] = "in"
                    e.pop("to", None)
                    self._save()
                last = exc
                continue
            self._finish_restore(hid)
            return target
        raise last

    def _finish_restore(self, hid):
        e = self.data["items"][hid]
        target, src = e["to"], self.file_of(hid)
        s = self.store
        try:
            st = os.stat(target)
            with s.lock:
                s.upsert(target, st, 0, e.get("added"))
                if e.get("dur"):
                    s.db.execute("UPDATE media SET dur=? WHERE path=?", (e["dur"], target))
                s.db.commit()
            s.repath(src, target)
        except Exception as exc:                          # the file is back; only its library entry failed
            print("unhide bookkeeping:", exc)
        try:
            for name in os.listdir(self.thumbs):
                if name.startswith(hid + "-"):
                    _remove(os.path.join(self.thumbs, name))
        except OSError:
            pass
        with self.lock:
            self.data["items"].pop(hid, None)
            self._save()

    def trash(self, paths):
        """Deleting a hidden item: it goes back to its folder and from there into the system Trash."""
        r = self.unhide(paths)
        done, errors = [], list(r["errors"])
        for path, target in zip(r["done"], r["restored"]):
            try:
                B.send_to_trash(target)
                self.store.forget(target)
                done.append(path)
            except Exception as exc:
                errors.append("%s: unhidden, but it could not go to the Trash (%s)" % (os.path.basename(target), exc))
        return {"done": done, "errors": errors}

    def purge_originals(self):
        """A scan that ran while something was being hidden may have listed it again: take it out."""
        with self.lock:
            origs = [e["orig"] for e in self.data["items"].values()]
        for orig in origs:
            if not os.path.exists(orig):
                self.store.run("DELETE FROM media WHERE path=?", (orig,))

    # ----------------------------------------------------------- recovery
    def _recover(self):
        items, changed = self.data["items"], False
        for hid, e in list(items.items()):
            vf, state = self.file_of(hid), e.get("state")
            try:
                if state == "moving":
                    changed = True
                    orig = e.get("orig")
                    if orig and os.path.exists(orig):     # the move never finished: the original is still there
                        _remove(vf + ".part")
                        _remove(vf)
                        items.pop(hid)
                    elif os.path.exists(vf):              # the move finished; finish the bookkeeping
                        e["state"] = "in"
                        self._after_hide(orig, vf)
                    else:
                        items.pop(hid)
                elif state == "restoring":
                    changed = True
                    to = e.get("to")
                    if os.path.exists(vf):
                        if to and os.path.exists(to):     # a checked copy was already in place
                            os.remove(vf)
                            self._finish_restore(hid)
                        else:
                            if to:
                                _remove(to + ".part")
                            e["state"] = "in"
                            e.pop("to", None)
                    elif to and os.path.exists(to):
                        self._finish_restore(hid)
                    else:
                        items.pop(hid)
                elif not os.path.exists(vf):
                    changed = True
                    items.pop(hid)
            except Exception as exc:
                print("vault recovery:", hid, exc)
        # Files the index doesn't know (only if vault.json was lost): keep them, under a plain name.
        try:
            names = os.listdir(self.files)
        except OSError:
            names = []
        for name in names:
            hid = name[:-len(EXT)] if name.endswith(EXT) else None
            if not hid or hid in items or len(hid) != 16 or any(c not in "0123456789abcdef" for c in hid):
                continue
            kind, ext = _sniff(os.path.join(self.files, name))
            if not kind:
                continue
            st = os.stat(os.path.join(self.files, name))
            label = "Recovered %s%s" % (hid[:6], ext)
            items[hid] = {"state": "in", "orig": os.path.join(self._fallback_folder(kind), label), "name": label,
                          "kind": kind, "ext": ext, "size": st.st_size, "mtime": st.st_mtime, "dur": None,
                          "added": st.st_mtime, "hidden": st.st_mtime}
            changed = True
        if changed:
            with self.lock:
                self._save()
