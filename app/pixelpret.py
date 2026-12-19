#!/usr/bin/env python3
"""PixelParfait by 009Yann: starts the local engine and opens the app window."""
import json
import mimetypes
mimetypes.add_type('font/ttf', '.ttf')   # Windows' own list may not know it
import os
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import backend as B  # noqa: E402
import vault as VAULTMOD  # noqa: E402
import mods as MODSMOD  # noqa: E402
import jobs as JOBSMOD  # noqa: E402
import joiner as JOINMOD  # noqa: E402

WEB = os.path.join(HERE, "web")
TOKEN = secrets.token_urlsafe(18)
STORE = None
VAULT = None
MODS = None
JOBS = None
JOIN = None
# The window's own security rules: nothing on the page may reach the internet, and only scripts that
# PixelParfait itself serves can run. Script mods get even stricter rules in their sealed frames.
CSP_PAGE = ("default-src 'self'; script-src 'self' 'nonce-%s'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; "
            "frame-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
CSP_FRAME = ("default-src 'none'; script-src 'nonce-%s'; style-src 'unsafe-inline'; img-src blob: data:; "
             "media-src blob: data:; font-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; "
             "object-src 'none'; base-uri 'none'; form-action 'none'")
LAST_PING = [time.time()]
LOCK_FILE = os.path.join(B.CONFIG_DIR, "running.json")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "PixelParfait"

    def log_message(self, *args):
        pass

    # ---- helpers
    def send_json(self, data, code=200):
        body = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def fail(self, message, code=400):
        self.send_json({"error": str(message)}, code)

    def authed(self, query):
        host = (self.headers.get("Host") or "").split(":")[0]
        if host not in ("127.0.0.1", "localhost"):
            return False
        given = self.headers.get("X-PP-Token") or (query.get("t") or [""])[0]
        return secrets.compare_digest(given, TOKEN)

    def send_file(self, path, ctype=None, cache=True, share=False):
        # The file is opened only while each piece is read and closed again straight away. A video the
        # window is still streaming must not stay open: Windows refuses to move, rename or delete a file
        # while anything has it open, so Hide, Trash, Move and Rename would all fail on it.
        try:
            size = os.path.getsize(path)
            with open(path, "rb"):
                pass
        except OSError:
            return self.fail("Not found", 404)
        start, end, code = 0, size - 1, 200
        rng = self.headers.get("Range")
        if rng and rng.startswith("bytes="):
            try:
                a, b = rng[6:].split(",")[0].split("-")
                if a == "":
                    start = max(0, size - int(b))
                else:
                    start = int(a)
                    if b:
                        end = min(size - 1, int(b))
                if start > end or start >= size:
                    raise ValueError
                code = 206
            except ValueError:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % size)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
        length = end - start + 1
        self.send_response(code)
        self.send_header("Content-Type", ctype or mimetypes.guess_type(path)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        if code == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        self.send_header("Cache-Control", "private, max-age=86400" if cache else "no-store")
        if share:   # a mod's own files: readable from its sealed frame, so its errors show line numbers
            self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        pos = start
        try:
            while length > 0:
                try:
                    with open(path, "rb") as fh:
                        fh.seek(pos)
                        chunk = fh.read(min(524288, length))
                except OSError:           # moved or hidden while streaming: stop this stream
                    self.close_connection = True
                    return
                if not chunk:
                    break
                self.wfile.write(chunk)
                pos += len(chunk)
                length -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            self.close_connection = True

    # ---- routes
    def do_GET(self):
        try:
            url = urllib.parse.urlsplit(self.path)
            query = urllib.parse.parse_qs(url.query)
            route = url.path
            if route in ("/", "/index.html"):
                if not self.authed(query):
                    return self.fail("Open PixelParfait from its launcher.", 403)
                nonce = secrets.token_urlsafe(12)
                with open(os.path.join(WEB, "index.html"), encoding="utf-8") as fh:
                    body = fh.read().replace("__TOKEN__", TOKEN).replace("__NONCE__", nonce).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Security-Policy", CSP_PAGE % nonce)
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return self.wfile.write(body)
            if route == "/api/ping":
                LAST_PING[0] = time.time()
                return self.send_json({"app": "pixel-pret"})
            if route.startswith(("/mod/", "/modstage/")):
                parts = route.split("/", 3)
                if len(parts) == 4:
                    path, ctype = MODS.file_for(parts[1], parts[2], urllib.parse.unquote(parts[3]))
                    if path:
                        return self.send_file(path, ctype, cache=False, share=True)
                return self.fail("Not found", 404)
            if route.startswith("/modframe/"):
                nonce = secrets.token_urlsafe(12)
                with open(os.path.join(WEB, "mod-bridge.js"), encoding="utf-8") as fh:
                    bridge = fh.read()
                body = MODS.frame_page(route[len("/modframe/"):], nonce, bridge).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Security-Policy", CSP_FRAME % nonce)
                self.end_headers()
                return self.wfile.write(body)
            if route.startswith("/static/"):
                rel = os.path.normpath(route[len("/static/"):]).replace("\\", "/")
                if rel.startswith("..") or rel.startswith("/"):
                    return self.fail("Not found", 404)
                return self.send_file(os.path.join(WEB, rel), cache=False)
            if not self.authed(query):
                return self.fail("Not allowed", 403)
            arg = lambda k, d="": (query.get(k) or [d])[0]  # noqa: E731
            if route == "/api/state":
                return self.send_json(STORE.state())
            if route == "/api/library":
                return self.send_json(STORE.library(arg("filter", "all"), arg("sort", "new"), arg("q"),
                                                    int(arg("offset", "0")), int(arg("limit", "200"))))
            if route == "/api/folder":
                return self.send_json(STORE.folder(arg("path") or B.HOME))
            if route == "/api/details":
                return self.send_json(STORE.details(arg("p")))
            if route == "/api/trashlist":
                return self.send_json({"items": B.trash_list(), "total": len(B.trash_list())})
            if route == "/api/join":
                return self.send_json(JOIN.status())
            if route == "/api/job":
                return self.send_json(STORE.jobs.get(arg("id"), {"state": "error", "error": "Unknown job"}))
            if route == "/api/mods":
                out = MODS.listing()
                out["guide"] = os.path.join(HERE, "MODDING.txt")
                return self.send_json(out)
            if route == "/api/mods/data":
                return self.send_json({"value": MODS.data_get(arg("id"))})
            if route == "/api/storage":
                return self.send_json(STORE.storage())
            if route == "/api/pageviews":
                return self.send_json(STORE.pageviews())
            if route == "/api/drives":
                return self.send_json(STORE.drives())
            if route == "/api/transfer":
                return self.send_json(JOBS.status())
            if route == "/api/hidden/status":
                return self.send_json(VAULT.status())
            if route == "/api/hidden/list":
                return self.send_json(VAULT.listing(arg("filter", "all"), arg("sort", "new"), arg("q")))
            if route == "/file":
                path = B.media_path(arg("p"))
                # Videos are never kept in the window's cache: Chromium would otherwise copy pieces of every
                # video watched into its profile folder, which is extra disk work that only grows.
                keep = not B.in_vault(path) and B.kind_of(path) != "video"
                return self.send_file(path, B.mime_of(path), cache=keep)
            if route == "/thumb":
                path = B.media_path(arg("p"))
                at = arg("at")
                made = B.thumb(STORE, path, int(arg("s", "360")), float(at) if at else None)
                private = not B.in_vault(path)  # nothing hidden is kept in the window's own cache
                if made:
                    return self.send_file(made, "image/jpeg", cache=private)
                if B.kind_of(path) == "image":
                    return self.send_file(path, B.mime_of(path), cache=private)
                return self.fail("No preview", 404)
            self.fail("Not found", 404)
        except B.AppError as exc:
            self.fail(exc)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except FileNotFoundError:
            self.fail("That file no longer exists.", 404)
        except Exception as exc:  # keep serving whatever happens
            print("GET error:", repr(exc), file=sys.stderr)
            try:
                self.fail("Something went wrong: %s" % exc, 500)
            except Exception:
                pass

    def do_POST(self):
        try:
            url = urllib.parse.urlsplit(self.path)
            if not self.authed({}):
                return self.fail("Not allowed", 403)
            length = int(self.headers.get("Content-Length") or 0)
            if url.path == "/api/thumbput":
                query = urllib.parse.parse_qs(url.query)
                if length > 2 * 1024 * 1024:
                    return self.fail("Too large")
                B.thumb_put(STORE, (query.get("p") or [""])[0], self.rfile.read(length),
                            float((query.get("dur") or ["0"])[0] or 0))
                return self.send_json({"ok": True})
            if url.path in ("/api/mods/inspect", "/api/modcopy"):
                query = urllib.parse.parse_qs(url.query)
                if length > MODSMOD.MAX_ZIP + 1024 * 1024 * 40:
                    return self.fail("That is too big.")
                raw = self.rfile.read(length)
                if url.path == "/api/mods/inspect":
                    return self.send_json(MODS.inspect(raw))
                return self.send_json({"path": STORE.save_copy((query.get("p") or [""])[0], raw, (query.get("suffix") or [""])[0])})
            data = json.loads(self.rfile.read(length) or b"{}") if length else {}
            route, S = url.path, STORE
            if route.startswith("/api/hidden/"):
                return self.hidden_post(route[len("/api/hidden/"):], data)
            if route.startswith("/api/mods/"):
                return self.mods_post(route[len("/api/mods/"):], data)
            if route == "/api/vlog":
                video_log(data)
                return self.send_json({"ok": True})
            if route == "/api/favorite":
                S.favorite(data["paths"], bool(data.get("on")))
                return self.send_json({"ok": True})
            if route == "/api/trash":
                return self.send_json(S.trash(data["paths"]))
            if route == "/api/restore":
                return self.send_json(B.trash_restore(S, data["names"]))
            if route == "/api/rename":
                return self.send_json({"path": S.rename(data["path"], data["name"], bool(data.get("free")))})
            if route == "/api/move":
                return self.send_json(S.move(data["paths"], data["dest"]))
            if route == "/api/transfer/start":
                return self.send_json(JOBS.start(data.get("paths") or [], data.get("dest"), data.get("mode") or "auto"))
            if route == "/api/transfer/cancel":
                return self.send_json(JOBS.cancel())
            if route == "/api/dropkind":
                return self.send_json({"mode": JOBSMOD.drop_kind(list(data.get("paths") or []), data.get("dest"))})
            if route == "/api/pageview":
                S.set_pageview(data.get("key"), data.get("size"), data.get("sort"), bool(data.get("clear")))
                return self.send_json({"ok": True})
            if route == "/api/pageviews/reset":
                S.reset_pageviews()
                return self.send_json({"ok": True})
            if route == "/api/album/create":
                album = S.album_create(data.get("name"))
                if data.get("paths"):
                    S.album_add(album, data["paths"])
                return self.send_json({"id": album})
            if route == "/api/album/rename":
                S.album_rename(data["id"], data.get("name"))
                return self.send_json({"ok": True})
            if route == "/api/album/delete":
                S.album_delete(data["id"])
                return self.send_json({"ok": True})
            if route == "/api/album/add":
                S.album_add(data["id"], data["paths"])
                return self.send_json({"ok": True})
            if route == "/api/album/used":
                S.album_used(data["id"])
                return self.send_json({"ok": True})
            if route == "/api/album/remove":
                S.album_remove(data["id"], data["paths"])
                return self.send_json({"ok": True})
            if route == "/api/tag/create":
                tag = S.tag_create(data.get("name"), data.get("color"))
                if data.get("paths"):
                    S.tag_add(tag, data["paths"])
                return self.send_json({"id": tag})
            if route == "/api/tag/rename":
                S.tag_rename(data["id"], data.get("name"))
                return self.send_json({"ok": True})
            if route == "/api/tag/color":
                S.tag_color(data["id"], data.get("color"))
                return self.send_json({"ok": True})
            if route == "/api/tag/delete":
                S.tag_delete(data["id"])
                return self.send_json({"ok": True})
            if route == "/api/tag/add":
                S.tag_add(data["id"], data["paths"])
                return self.send_json({"ok": True})
            if route == "/api/tag/remove":
                S.tag_remove(data["id"], data["paths"])
                return self.send_json({"ok": True})
            if route == "/api/tag/of":
                return self.send_json({"tags": S.tags_of(list(data.get("paths") or []))})
            if route == "/api/crop":
                return self.send_json({"path": S.crop(data["path"], data["x"], data["y"], data["w"], data["h"],
                                                      data.get("rot", 0), bool(data.get("flip")))})
            if route == "/api/trim":
                return self.send_json({"job": S.trim(data["path"], data["start"], data["end"], data.get("speed", 1))})
            if route == "/api/settings":
                return self.send_json(S.save_settings(data))
            if route == "/api/scan":
                S.start_scan()
                return self.send_json({"ok": True})
            if route == "/api/open":
                B.open_external(B.norm(data["path"]))
                return self.send_json({"ok": True})
            if route == "/api/storage/clear":
                STORE.clear_thumbs()
                return self.send_json(STORE.storage())
            if route == "/api/join/start":
                clips = []
                for c in data.get("clips") or []:
                    path = B.not_hidden(B.media_path(c["path"]))
                    if B.kind_of(path) != "video":
                        raise B.AppError("Only videos can be joined.")
                    clips.append({"path": path, "start": c.get("start"), "end": c.get("end"), "speed": c.get("speed", 1)})
                try:
                    return self.send_json(JOIN.start(clips, data.get("fade"), data.get("sound", True)))
                except JOINMOD.JoinError as exc:
                    raise B.AppError(str(exc))
            if route == "/api/join/cancel":
                return self.send_json(JOIN.cancel())
            if route == "/api/wallpaper":
                path = B.norm(data["path"])
                if B.in_vault(path):
                    raise B.AppError("Hidden photos can't be a wallpaper.")
                if B.kind_of(path) != "image":
                    raise B.AppError("Only photos can be a wallpaper.")
                try:
                    return self.send_json(B.WALL.set_wallpaper(path, data.get("fit", "fill"), os.path.join(B.CONFIG_DIR, "wallpaper")))
                except B.WALL.WallpaperError as exc:
                    raise B.AppError(str(exc))
            if route == "/api/reveal":
                path = B.norm(data["path"])
                if B.in_vault(path):
                    raise B.AppError("Hidden items can't be shown in the file manager.")
                return self.send_json(B.reveal_in_file_manager(path))
            if route == "/api/opentrash":
                B.open_system_trash()
                return self.send_json({"ok": True})
            self.fail("Not found", 404)
        except B.AppError as exc:
            self.fail(exc)
        except (KeyError, ValueError, TypeError) as exc:
            self.fail("Bad request: %s" % exc)
        except Exception as exc:
            print("POST error:", repr(exc), file=sys.stderr)
            try:
                self.fail("Something went wrong: %s" % exc, 500)
            except Exception:
                pass


    def mods_post(self, what, data):
        M = MODS
        if what == "install":
            return self.send_json({"id": M.install(data.get("token"))})
        if what == "folder":
            return self.send_json(M.install_folder(data.get("path")))
        if what == "staged":
            return self.send_json(M.staged_card(data.get("token")))
        if what == "discard":
            M.discard(data.get("token"))
        elif what == "set":
            M.set(data.get("id"), bool(data.get("on")), bool(data.get("approve")))
        elif what == "remove":
            M.remove(data.get("id"))
        elif what == "options":
            M.options(data)
        elif what == "error":
            M.report(data.get("id"), data.get("message"), bool(data.get("off")))
        elif what == "loading":
            M.loading(str(data.get("id")))
        elif what == "ready":
            M.ready()
        elif what == "unsafe":
            M.unsafe()
        elif what == "data":
            M.data_set(data.get("id"), data.get("value"))
        else:
            return self.fail("Not found", 404)
        return self.send_json({"ok": True})

    def hidden_post(self, what, data):
        V = VAULT
        if what == "setup":
            return self.send_json({"backup": V.setup(data.get("code"))})
        if what == "unlock":
            return self.send_json(V.unlock(data.get("code")))
        if what == "recover":
            return self.send_json(V.recover(data.get("backup"), data.get("code")))
        if what == "lock":
            V.lock_now()
            return self.send_json({"ok": True})
        if what == "touch":
            V.touch()
            return self.send_json(V.status())
        if what == "change":
            V.change(data.get("code"))
            return self.send_json({"ok": True})
        if what == "autolock":
            V.set_auto_lock(data.get("seconds"))
            return self.send_json(V.status())
        if what == "newbackup":
            return self.send_json({"backup": V.new_backup()})
        if what == "hide":
            return self.send_json(V.hide(data["paths"]))
        if what == "unhide":
            return self.send_json(V.unhide(data["paths"]))
        return self.fail("Not found", 404)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def find_browser():
    """A Chromium-family browser, which can show the app in its own window."""
    names = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "brave-browser",
             "microsoft-edge", "microsoft-edge-stable", "vivaldi"]
    for name in names:
        found = shutil.which(name)
        if found:
            return found
    if B.WIN:
        bases = [os.environ.get(k, "") for k in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA")]
        for base in bases:
            for rel in (r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe",
                        r"BraveSoftware\Brave-Browser\Application\brave.exe"):
                cand = os.path.join(base, rel)
                if base and os.path.exists(cand):
                    return cand
    return None


def video_log(data):
    """Notes a video the viewer had trouble starting, so a rare problem can be looked into later.
    Only the file name and the window's error are written, to video-problems.log in the settings folder."""
    line = "%s  %s  %s  code %s  %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), str(data.get("what", ""))[:20],
                                          str(data.get("name", ""))[:160], str(data.get("code", ""))[:4],
                                          str(data.get("msg", ""))[:300].replace("\n", " "))
    path = os.path.join(B.CONFIG_DIR, "video-problems.log")
    try:
        if os.path.exists(path) and os.path.getsize(path) > 65536:   # keep it small: drop the older half
            with open(path, encoding="utf-8", errors="replace") as fh:
                keep = fh.read()[-32768:]
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(keep[keep.find("\n") + 1:])
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(line)
    except OSError:
        pass


def gpu_video_on():
    """Settings > Viewer > "Use the graphics card for videos" (on unless switched off)."""
    try:
        with open(os.path.join(B.CONFIG_DIR, "settings.json"), encoding="utf-8") as fh:
            return json.load(fh).get("gpuVideo", True) is not False
    except Exception:
        return True


# On Windows the window always decodes video on the graphics card. On Linux, Chromium only does that by
# itself on Wayland; on X11 (Linux Mint's normal desktop) every frame is decoded by the CPU, which makes
# long viewing hot, loud and less smooth. These ask for the graphics card (VA-API). If the driver can't
# do it, Chromium quietly goes back to the CPU, so nothing breaks.
LINUX_GPU_VIDEO = "--enable-features=AcceleratedVideoDecodeLinuxGL,AcceleratedVideoDecodeLinuxZeroCopyGL,VaapiVideoDecoder"


def open_window(url):
    """Returns a process to wait on, or None when the window is not ours to track."""
    browser = find_browser()
    if browser:
        profile = os.path.join(B.CONFIG_DIR, "window")
        args = [browser, "--app=" + url, "--user-data-dir=" + profile, "--no-first-run",
                "--no-default-browser-check", "--autoplay-policy=no-user-gesture-required",
                "--window-size=1320,860", "--class=PixelPret", "--disable-features=Translate"]
        if sys.platform.startswith("linux") and gpu_video_on():
            args.append(LINUX_GPU_VIDEO)
        try:
            return subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError:
            pass
    try:
        import webview  # pywebview, if the user has it
        webview.create_window("PixelParfait", url, width=1320, height=860, min_size=(900, 600))
        webview.start()
        return "closed"
    except ImportError:
        pass
    except Exception as exc:
        print("pywebview failed:", exc, file=sys.stderr)
    webbrowser.open(url)
    return None


def running_info():
    """Port and token of a PixelParfait that is already running, or None."""
    try:
        with open(LOCK_FILE, encoding="utf-8") as fh:
            info = json.load(fh)
        with urllib.request.urlopen("http://127.0.0.1:%d/api/ping" % info["port"], timeout=1.5) as resp:
            if json.load(resp).get("app") == "pixel-pret":
                return info
    except Exception:
        pass
    return None


def mod_argument():
    """A .ppmod file PixelParfait was asked to open (double-click, or "Open with")."""
    for arg in sys.argv[1:]:
        if not arg.startswith("--") and arg.lower().endswith((".ppmod", ".zip")):
            return arg
    return None


def stage_mod(path, inspect):
    """Unpacks a double-clicked .ppmod for the install card. Returns what to add to the window's
    address: &mod=<token>, or &moderr=<why> so the window can say what went wrong."""
    try:
        if os.path.getsize(path) > MODSMOD.MAX_ZIP:
            raise B.AppError("That mod can't be installed: it is over 60 MB.")
        with open(path, "rb") as fh:
            raw = fh.read()
    except B.AppError as exc:
        return "&moderr=" + urllib.parse.quote(str(exc)[:300])
    except OSError:
        return "&moderr=" + urllib.parse.quote("That mod file couldn't be opened.")
    try:
        return "&mod=" + inspect(raw)["token"]
    except Exception as exc:
        why = "That mod can't be installed: " + (str(exc) or "it isn't a PixelParfait mod.")
    return "&moderr=" + urllib.parse.quote(why[:300])


def inspect_in(info):
    """Inspects a mod in the PixelParfait that is already running."""
    def inspect(raw):
        req = urllib.request.Request("http://127.0.0.1:%d/api/mods/inspect" % info["port"], data=raw,
                                     headers={"X-PP-Token": info["token"],
                                              "Content-Type": "application/octet-stream"})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as exc:
            try:
                raise B.AppError(json.load(exc).get("error") or "That mod can't be installed.")
            except ValueError:
                raise B.AppError("That mod can't be installed.")
    return inspect


def main():
    global STORE, VAULT, MODS, JOBS, JOIN
    nomods = "--no-mods" in sys.argv
    modfile = mod_argument()
    existing = running_info()
    if existing and "--no-window" not in sys.argv:
        url = "http://127.0.0.1:%d/?t=%s" % (existing["port"], existing["token"])
        if nomods:
            url += "&nomods=1"
        if modfile:
            url += stage_mod(modfile, inspect_in(existing))
        open_window(url)
        return
    port = 0
    for arg in sys.argv[1:]:
        if arg.startswith("--port="):
            port = int(arg.split("=", 1)[1])
    STORE = B.Store()
    VAULT = VAULTMOD.Vault(STORE)
    MODS = MODSMOD.Mods(safe=nomods)
    JOBS = JOBSMOD.Jobs(STORE)
    JOIN = JOINMOD.Joiner(B.FFMPEG, B.FFPROBE, B.unique, STORE.ensure, B._NOWIN)
    server = Server(("127.0.0.1", port), Handler)
    port = server.server_address[1]
    url = "http://127.0.0.1:%d/?t=%s" % (port, TOKEN)
    with open(LOCK_FILE, "w", encoding="utf-8") as fh:
        json.dump({"port": port, "token": TOKEN}, fh)
    try:
        os.chmod(LOCK_FILE, 0o600)
    except OSError:
        pass
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if STORE.settings.get("scanOnStart", True) or not STORE.q("SELECT 1 FROM media LIMIT 1"):
        STORE.start_scan()
    print("PixelParfait is running at", url, flush=True)
    try:
        if "--no-window" in sys.argv:
            while True:
                time.sleep(3600)
        proc = open_window(url + (stage_mod(modfile, MODS.inspect) if modfile else ""))
        started = time.time()
        if proc == "closed":
            return
        while True:
            time.sleep(1.0)
            if proc is not None and proc.poll() is not None:
                if time.time() - started > 8:
                    break  # our own window was closed
                proc = None  # the browser handed the window to another process
            if proc is None and time.time() - LAST_PING[0] > 150 and time.time() - started > 60:
                break  # no window has checked in for a while
    except KeyboardInterrupt:
        pass
    finally:
        try:
            os.remove(LOCK_FILE)
        except OSError:
            pass
        server.shutdown()


if __name__ == "__main__":
    main()
