"""Copying and moving photos, videos and folders, in the background, with progress.

Rules (the same everywhere):
- Nothing is ever overwritten: a name that is taken gets " (2)", " (3)", ...
- Every copy is read back and checked against the original before it counts.
- A move to another drive is a checked copy first; the original is removed only after that.
- Cancel stops cleanly: a half-made file or folder is removed, finished items stay.
- Your home folder, drives themselves, system folders and PixelParfait's own folders are never
  copied or moved as a whole, and a folder can't go into itself.
- Favorites, albums, pinned folders, per-page sizes and Hidden's "put back here" follow moved items.
"""
import hashlib
import os
import shutil
import threading
import time

import backend as B

CHUNK = 1 << 20


class Cancelled(Exception):
    pass


def _same_drive(a, b):
    if B.WIN:
        return os.path.splitdrive(os.path.abspath(a))[0].lower() == os.path.splitdrive(os.path.abspath(b))[0].lower()
    try:
        return os.stat(a).st_dev == os.stat(b).st_dev
    except OSError:
        return False


def unique_dir(path):
    """A free folder name: Holiday, Holiday (2), ... (dots in folder names are kept as they are)."""
    if not os.path.lexists(path):
        return path
    n = 2
    while os.path.lexists("%s (%d)" % (path, n)):
        n += 1
    return "%s (%d)" % (path, n)


def _system_folder(path):
    p = os.path.normcase(os.path.normpath(path))
    if B.WIN:
        drive = os.path.splitdrive(os.path.abspath(B.HOME))[0]
        if os.path.normcase(drive) == os.path.normcase(os.path.splitdrive(p)[0]) and not B.under(p, B.HOME):
            return True                       # the Windows drive, outside the home folder
        return False
    return not (B.under(p, B.HOME) or any(p.startswith(b) for b in ("/media/", "/run/media/", "/mnt/")))


def check_folder(path):
    """A folder that may be copied or moved as a whole, or AppError saying why not."""
    path = B.norm(path)
    if not os.path.isdir(path) or os.path.islink(path):
        raise B.AppError("That folder no longer exists.")
    name = os.path.basename(path) or path
    if B.in_vault(path) or any(B.under(path, d) or B.under(d, path) for d in (B.CONFIG_DIR, B.CACHE_DIR, B.APP_DIR)):
        raise B.AppError("\"%s\" holds PixelParfait's own files, so it stays where it is." % name)
    if os.path.normcase(path) == os.path.normcase(os.path.normpath(B.HOME)) or B.under(B.HOME, path):
        raise B.AppError("Your home folder stays where it is.")
    if os.path.ismount(path) or os.path.dirname(path) == path:
        raise B.AppError("\"%s\" is a whole drive. Open it and choose what's inside instead." % name)
    if _system_folder(path):
        raise B.AppError("\"%s\" is a system folder, so it stays where it is." % name)
    return path


def check_dest(dest):
    dest = B.norm(dest)
    if not os.path.isdir(dest):
        raise B.AppError("That folder no longer exists.")
    if B.in_vault(dest) or any(B.under(dest, d) for d in (B.CONFIG_DIR, B.CACHE_DIR, B.APP_DIR)):
        raise B.AppError("That is PixelParfait's own folder. Choose another one.")
    return dest


def drop_kind(paths, dest):
    """What a plain drag does: 'move' on the same drive, 'copy' to another drive."""
    try:
        dest = B.norm(dest)
        return "move" if all(_same_drive(p, dest) for p in paths[:20]) else "copy"
    except B.AppError:
        return "move"


class Jobs:
    """One copy or move at a time, run in the background. The window asks for its progress."""

    def __init__(self, store):
        self.store = store
        self.lock = threading.Lock()
        self.job = None
        self.cancel_flag = threading.Event()

    # ---------------------------------------------------------------- public
    def status(self):
        with self.lock:
            return dict(self.job) if self.job else {"state": "idle"}

    def cancel(self):
        self.cancel_flag.set()
        return self.status()

    def start(self, paths, dest, mode="auto"):
        if mode not in ("auto", "copy", "move"):
            raise B.AppError("Choose copy or move.")
        dest = check_dest(dest)
        items = []
        for p in paths or []:
            p = B.norm(str(p))
            if B.in_vault(p):
                raise B.AppError("Hidden items can't be copied or moved. Unhide them first.")
            if os.path.isdir(p):
                p = check_folder(p)
                if B.under(dest, p):
                    raise B.AppError("A folder can't go inside itself.")
                items.append((p, "dir"))
            elif os.path.isfile(p):
                B.media_path(p)
                items.append((p, "file"))
            else:
                raise B.AppError("\"%s\" is no longer there." % os.path.basename(p))
        if not items:
            raise B.AppError("Nothing to copy or move.")
        with self.lock:
            if self.job and self.job["state"] in ("planning", "running"):
                raise B.AppError("Another copy or move is still running. Wait for it to finish, or cancel it.")
            self.cancel_flag.clear()
            self.job = {"id": int(time.time() * 1000), "state": "planning", "mode": mode, "dest": dest,
                        "destName": os.path.basename(dest.rstrip("\\/")) or dest, "count": len(items),
                        "done": 0, "bytes": 0, "total": 0, "current": "", "copied": 0, "moved": 0,
                        "errors": [], "results": [], "action": ""}
        threading.Thread(target=self._run, args=(items, dest, mode), daemon=True).start()
        return self.status()

    # -------------------------------------------------------------- running
    def _set(self, **kw):
        with self.lock:
            self.job.update(kw)

    def _tick(self, n):
        if self.cancel_flag.is_set():
            raise Cancelled()
        with self.lock:
            self.job["bytes"] += n

    def _run(self, items, dest, mode):
        try:
            plan, total, kinds = [], 0, set()
            for path, typ in items:
                op = mode if mode != "auto" else ("move" if _same_drive(path, dest) else "copy")
                fast = op == "move" and _same_drive(path, dest)          # a rename: no bytes to copy
                size = 0 if fast else self._size(path, typ)
                plan.append((path, typ, op, fast, size))
                total += size * 2                                        # copy + the check
                kinds.add(op)
            need = sum(p[4] for p in plan)
            if need:
                try:
                    free = shutil.disk_usage(dest).free
                except OSError:
                    free = None
                if free is not None and need > free - 16 * 1024 * 1024:
                    raise B.AppError("Not enough space in \"%s\": it needs %s, and %s is free."
                                     % (os.path.basename(dest) or dest, _size_text(need), _size_text(free)))
            self._set(state="running", total=total, action="copy" if kinds == {"copy"} else "move" if kinds == {"move"} else "mixed")
            for path, typ, op, fast, size in plan:
                if self.cancel_flag.is_set():
                    raise Cancelled()
                self._set(current=os.path.basename(path))
                try:
                    if typ == "file":
                        out = self._file(path, dest, op, fast)
                    else:
                        out = self._dir(path, dest, op, fast)
                    with self.lock:
                        self.job["results"].append({"from": path, "to": out, "op": op})
                        self.job["copied" if op == "copy" else "moved"] += 1
                except Cancelled:
                    raise
                except Exception as exc:
                    with self.lock:
                        self.job["errors"].append("%s: %s" % (os.path.basename(path), _why(exc)))
                with self.lock:
                    self.job["done"] += 1
            self._set(state="done", current="")
        except Cancelled:
            self._set(state="cancelled", current="")
        except Exception as exc:
            self._set(state="failed", current="", errors=self.job["errors"] + [_why(exc)])

    def _size(self, path, typ):
        if typ == "file":
            return os.path.getsize(path)
        total = 0
        for cur, dirs, files in os.walk(path):
            for f in files:
                try:
                    total += os.lstat(os.path.join(cur, f)).st_size
                except OSError:
                    pass
        return total

    def _copy_checked(self, src, dst):
        """Copy one file to dst (which must be free), read it back and compare. On any failure or
        cancel, dst does not exist afterwards."""
        part = dst + ".part"
        if os.path.lexists(part):
            part = B.unique(part)
        try:
            h = hashlib.sha256()
            with open(src, "rb") as fi, open(part, "wb") as fo:
                while True:
                    chunk = fi.read(CHUNK)
                    if not chunk:
                        break
                    h.update(chunk)
                    fo.write(chunk)
                    self._tick(len(chunk))
                fo.flush()
                os.fsync(fo.fileno())
            try:
                shutil.copystat(src, part)
            except OSError:
                pass
            h2 = hashlib.sha256()
            with open(part, "rb") as fc:
                while True:
                    chunk = fc.read(CHUNK)
                    if not chunk:
                        break
                    h2.update(chunk)
                    self._tick(len(chunk))
            if os.path.getsize(part) != os.path.getsize(src) or h2.digest() != h.digest():
                raise B.AppError("the copy did not match the original")
            if os.path.lexists(dst):
                raise B.AppError("something appeared in the way")
            os.replace(part, dst)
        except BaseException:
            B._unlink_quiet(part)
            raise

    def _file(self, path, dest, op, fast):
        if op == "move" and os.path.dirname(path) == dest:
            return path
        target = B.unique(os.path.join(dest, os.path.basename(path)))
        if fast:
            try:
                B.retry_busy(os.rename, path, target)
            except OSError as exc:
                raise B.AppError(B.BUSY if B.is_busy(exc) else (exc.strerror or str(exc)))
        else:
            self._copy_checked(path, target)
            if op == "move":
                try:
                    B.retry_busy(os.remove, path)
                except OSError as exc:
                    B._unlink_quiet(target)
                    raise B.AppError("nothing was moved: " + (B.BUSY if B.is_busy(exc) else "the original could not be removed"))
        if op == "move":
            self.store.repath(path, target)
            self.store.run("UPDATE media SET added=? WHERE path=?", (time.time(), target))
        self.store.index_new(target)
        return target

    def _dir(self, path, dest, op, fast):
        if op == "move" and os.path.dirname(path) == dest:
            return path
        target = unique_dir(os.path.join(dest, os.path.basename(path)))
        if fast:
            try:
                B.retry_busy(os.rename, path, target)
            except OSError as exc:
                raise B.AppError(B.BUSY if B.is_busy(exc) else (exc.strerror or str(exc)))
            self._follow(path, target)
            return target
        made = []
        try:
            os.makedirs(target)
            for cur, dirs, files in os.walk(path):
                dirs[:] = sorted(d for d in dirs if not os.path.islink(os.path.join(cur, d)))
                rel = os.path.relpath(cur, path)
                here = target if rel == "." else os.path.join(target, rel)
                os.makedirs(here, exist_ok=True)
                for f in sorted(files):
                    src = os.path.join(cur, f)
                    if os.path.islink(src):
                        continue
                    dst = os.path.join(here, f)
                    self._copy_checked(src, dst)
                    made.append((src, dst))
        except BaseException:
            shutil.rmtree(target, ignore_errors=True)     # only ever the folder made just now
            raise
        if op == "move":
            left = []
            for src, _dst in made:
                try:
                    B.retry_busy(os.remove, src)
                except OSError:
                    left.append(src)
            for cur, dirs, files in os.walk(path, topdown=False):
                try:
                    os.rmdir(cur)
                except OSError:
                    pass
            self._follow(path, target)
            if left:
                raise B.AppError("everything was copied, but %d original file%s could not be removed (still in \"%s\")"
                                 % (len(left), "" if len(left) == 1 else "s", os.path.basename(path)))
        else:
            self.store.index_folder(target)
        return target

    def _follow(self, old, new):
        s = self.store
        s.repath(old, new)
        s._fix_pins(old, new)
        s._repath_pages(old, new)
        if B.VAULT is not None:
            B.VAULT.repath_origins(old, new)
        s.index_folder(new)


def _why(exc):
    if isinstance(exc, B.AppError):
        return str(exc)
    if isinstance(exc, OSError):
        return B.BUSY if B.is_busy(exc) else (exc.strerror or str(exc))
    return str(exc) or exc.__class__.__name__


def _size_text(n):
    for unit in ("bytes", "KB", "MB", "GB", "TB"):
        if n < 1024 or unit == "TB":
            return ("%d %s" % (n, unit)) if unit == "bytes" else ("%.1f %s" % (n, unit))
        n /= 1024.0
