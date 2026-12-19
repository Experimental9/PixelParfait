"""Make a video: join clips into one new video.

Each clip is a video with its own trim (start and end) and speed. Between clips there is a straight
cut or a short fade. The originals are never changed: the result is a new MP4 next to the first clip,
named "<first clip> (joined).mp4".

Two ways to build it, chosen automatically:
- Quick join: when every clip is whole, at normal speed, joined with cuts, and they all came out of the
  same camera settings (same codec, size, frame rate, sound format), ffmpeg just strings the files
  together without re-encoding. That takes seconds, even for long videos.
- Full join: anything else is re-encoded. Every clip is fitted into the first clip's size (black bars,
  never stretched) and frame rate, so clips from different phones and cameras can be mixed. This takes
  time: roughly the length of the result divided by 3 to 10, depending on the PC and the size.

One join runs at a time, in the background, with progress and Cancel. While it runs, the result is
written to "<name>.mp4.part", so a cancelled or failed join never leaves a half video that looks finished.
"""
import json
import os
import shutil
import subprocess
import tempfile
import threading
import time

MAX_CLIPS = 100
SPEEDS = (0.5, 1.0, 1.5, 2.0)
FADE = 0.5          # seconds of fade between clips
MIN_PART = 0.2      # the shortest part of a clip that can be kept
QUICK_VIDEO = ("h264", "hevc")
QUICK_AUDIO = ("aac",)


class JoinError(Exception):
    pass


def _even(n):
    return max(2, int(n) // 2 * 2)


class Joiner:
    def __init__(self, ffmpeg, ffprobe, unique, on_done, popen_flags=None):
        self.ffmpeg, self.ffprobe, self.unique, self.on_done = ffmpeg, ffprobe, unique, on_done
        self.flags = popen_flags or {}
        self.lock = threading.Lock()
        self.st = {"state": "idle"}
        self.proc = None
        self.cancelled = False

    # ------------------------------------------------------------ public
    def status(self):
        with self.lock:
            return dict(self.st)

    def cancel(self):
        with self.lock:
            if self.st.get("state") not in ("planning", "running"):
                return dict(self.st)
            self.cancelled = True
            proc = self.proc
        if proc and proc.poll() is None:
            proc.terminate()
        return self.status()

    def start(self, clips, fade=False, sound=True):
        """clips: [{"path", "start", "end" (None = to the end), "speed"}], already checked to be videos
        outside Hidden by the caller."""
        if not self.ffmpeg:
            raise JoinError("Making a video needs ffmpeg. Install it and try again.")
        if not self.ffprobe:
            raise JoinError("Making a video needs ffprobe, which comes with ffmpeg. Install ffmpeg again and try again.")
        if not clips:
            raise JoinError("Add at least one video.")
        if len(clips) > MAX_CLIPS:
            raise JoinError("A video can be made from up to %d clips." % MAX_CLIPS)
        norm = []
        for c in clips:
            speed = float(c.get("speed") or 1)
            if speed not in SPEEDS:
                raise JoinError("That speed is not supported.")
            start = max(0.0, float(c.get("start") or 0))
            end = c.get("end")
            norm.append({"path": c["path"], "start": start, "end": None if end in (None, "") else float(end), "speed": speed})
        with self.lock:
            if self.st.get("state") in ("planning", "running"):
                raise JoinError("A video is already being made. Wait for it, or cancel it first.")
            self.cancelled = False
            self.proc = None
            self.st = {"state": "planning", "count": len(norm), "pct": 0, "name": ""}
        threading.Thread(target=self._work, args=(norm, bool(fade), bool(sound)), daemon=True).start()
        return self.status()

    # ------------------------------------------------------------ probing
    def probe(self, path):
        out = subprocess.run([self.ffprobe, "-v", "error", "-show_streams", "-show_format", "-of", "json", path],
                             capture_output=True, text=True, timeout=30, **self.flags)
        try:
            data = json.loads(out.stdout or "{}")
        except ValueError:
            data = {}
        streams = data.get("streams") or []
        v = next((s for s in streams if s.get("codec_type") == "video" and not (s.get("disposition") or {}).get("attached_pic")), None)
        a = next((s for s in streams if s.get("codec_type") == "audio"), None)
        if not v:
            raise JoinError("%s has no picture that can be read." % os.path.basename(path))
        w, h = int(v.get("width") or 0), int(v.get("height") or 0)
        rot = 0
        for sd in v.get("side_data_list") or []:
            if "rotation" in sd:
                rot = int(float(sd["rotation"]))
        rot = rot or int(float((v.get("tags") or {}).get("rotate", 0) or 0))
        if abs(rot) % 180 == 90:            # a phone video filmed upright: ffmpeg turns it, so swap
            w, h = h, w
        fps = 30.0
        for key in ("avg_frame_rate", "r_frame_rate"):
            try:
                num, den = (v.get(key) or "0/0").split("/")
                if float(den) > 0 and 1 <= float(num) / float(den) <= 240:
                    fps = float(num) / float(den)
                    break
            except ValueError:
                pass
        dur = 0.0
        for src in (data.get("format") or {}, v):
            try:
                dur = float(src.get("duration") or 0)
            except (TypeError, ValueError):
                dur = 0.0
            if dur > 0:
                break
        if dur <= 0:
            raise JoinError("%s's length can't be read." % os.path.basename(path))
        return {"w": w, "h": h, "rot": rot, "fps": fps, "dur": dur, "vcodec": v.get("codec_name"),
                "pix": v.get("pix_fmt"), "fpsraw": v.get("r_frame_rate"), "audio": bool(a),
                "acodec": a.get("codec_name") if a else None, "arate": a.get("sample_rate") if a else None,
                "ach": a.get("channels") if a else None, "size": os.path.getsize(path)}

    # ------------------------------------------------------------ work
    def _set(self, **kw):
        with self.lock:
            self.st.update(kw)

    def _work(self, clips, fade, sound):
        part = None
        try:
            for i, c in enumerate(clips):
                if self.cancelled:
                    return self._set(state="cancelled")
                self._set(name="Reading clip %d of %d" % (i + 1, len(clips)))
                c["info"] = self.probe(c["path"])
                end = c["info"]["dur"] if c["end"] is None else min(c["end"], c["info"]["dur"])
                c["end"] = end
                c["seg"] = (end - c["start"]) / c["speed"]
                if end - c["start"] < MIN_PART:
                    raise JoinError("The kept part of %s is too short." % os.path.basename(c["path"]))
            first = clips[0]
            quick = self._quick_ok(clips, fade, sound)
            fades = [min(FADE, clips[i - 1]["seg"] / 2, clips[i]["seg"] / 2) for i in range(1, len(clips))] if fade else []
            total = sum(c["seg"] for c in clips) - sum(fades)
            W, H = _even(first["info"]["w"]), _even(first["info"]["h"])
            fps = round(min(60.0, max(10.0, first["info"]["fps"])), 3)
            folder = os.path.dirname(first["path"])
            out = self.unique(os.path.join(folder, os.path.splitext(os.path.basename(first["path"]))[0] + " (joined).mp4"))
            # free space: a quick join is about the size of the clips; a full one about 5 Mbit/s per 1080p30
            need = sum(c["info"]["size"] for c in clips) if quick else total * (W * H * fps * 0.08 / 8 + 24000)
            free = shutil.disk_usage(folder).free
            if free < need * 1.2 + 50e6:
                mb = max(1, round(need * 1.2 / 1e6))
                amount = "%.1f GB" % (mb / 1000) if mb >= 1000 else "%d MB" % mb
                raise JoinError("Not enough free space in %s: about %s is needed." % (os.path.basename(folder) or folder, amount))
            part = out + ".part"
            self._set(state="running", name=os.path.basename(out), total=total, quick=quick, pct=0, left=None)
            cmd, listfile = (self._quick_cmd(clips, part) if quick else (self._full_cmd(clips, fades, sound, W, H, fps, part), None))
            try:
                self._run(cmd, total)
            finally:
                if listfile:
                    os.remove(listfile)
            if self.cancelled:
                raise JoinError("cancelled")
            if not os.path.exists(part) or os.path.getsize(part) == 0:
                raise JoinError("ffmpeg made no video.")
            out = self.unique(out)                 # in case that name was taken meanwhile
            os.replace(part, out)
            part = None
            self.on_done(out)
            self._set(state="done", path=out, name=os.path.basename(out), pct=100, left=0)
        except Exception as exc:
            if part and os.path.exists(part):
                try:
                    os.remove(part)
                except OSError:
                    pass
            if self.cancelled:
                self._set(state="cancelled")
            else:
                self._set(state="error", error=str(exc)[:300])
        finally:
            with self.lock:
                self.proc = None

    def _quick_ok(self, clips, fade, sound):
        if fade or not sound:
            return False
        a = clips[0]["info"]
        for c in clips:
            i = c["info"]
            whole = c["start"] < 0.01 and c["end"] >= i["dur"] - 0.05 and c["speed"] == 1.0
            same = (i["vcodec"] in QUICK_VIDEO and i["vcodec"] == a["vcodec"] and (i["w"], i["h"], i["rot"]) == (a["w"], a["h"], a["rot"])
                    and i["pix"] == a["pix"] and i["fpsraw"] == a["fpsraw"]
                    and i["audio"] == a["audio"] and (not i["audio"] or (i["acodec"] in QUICK_AUDIO and
                                                                          (i["acodec"], i["arate"], i["ach"]) == (a["acodec"], a["arate"], a["ach"]))))
            if not (whole and same):
                return False
        return True

    def _quick_cmd(self, clips, part):
        fd, listfile = tempfile.mkstemp(suffix=".txt", prefix="pp-join-")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            for c in clips:
                fh.write("file '%s'\n" % c["path"].replace("'", "'\\''"))
        cmd = [self.ffmpeg, "-y", "-v", "error", "-nostats", "-progress", "pipe:1", "-f", "concat", "-safe", "0",
               "-i", listfile, "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-movflags", "+faststart", "-f", "mp4", part]
        return cmd, listfile

    def _full_cmd(self, clips, fades, sound, W, H, fps, part):
        cmd = [self.ffmpeg, "-y", "-v", "error", "-nostats", "-progress", "pipe:1"]
        for c in clips:
            cmd += ["-ss", "%.3f" % c["start"], "-t", "%.3f" % (c["end"] - c["start"]), "-i", c["path"]]
        g = []
        for i, c in enumerate(clips):
            sp, seg = c["speed"], c["seg"]
            g.append("[%d:v:0]setpts=(PTS-STARTPTS)/%g,scale=%d:%d:force_original_aspect_ratio=decrease,"
                     "pad=%d:%d:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=%g,format=yuv420p,trim=duration=%.3f,setpts=PTS-STARTPTS[v%d]"
                     % (i, sp, W, H, W, H, fps, seg, i))
            if sound:
                if c["info"]["audio"]:
                    g.append("[%d:a:0]atempo=%g,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,"
                             "asetpts=PTS-STARTPTS,apad,atrim=duration=%.3f[a%d]" % (i, sp, seg, i))
                else:                                # a clip without sound gets silence, so the rest stays in step
                    g.append("anullsrc=r=48000:cl=stereo,atrim=duration=%.3f[a%d]" % (seg, i))
        n = len(clips)
        if not fades:
            ins = "".join("[v%d]%s" % (i, "[a%d]" % i if sound else "") for i in range(n))
            g.append("%sconcat=n=%d:v=1:a=%d[v]%s" % (ins, n, 1 if sound else 0, "[a]" if sound else ""))
        else:
            vcur, acur, acc = "v0", "a0", clips[0]["seg"]
            for i in range(1, n):
                fd = fades[i - 1]
                vn, an = ("v" if i == n - 1 else "xv%d" % i), ("a" if i == n - 1 else "xa%d" % i)
                g.append("[%s][v%d]xfade=transition=fade:duration=%.3f:offset=%.3f[%s]" % (vcur, i, fd, acc - fd, vn))
                if sound:
                    g.append("[%s][a%d]acrossfade=d=%.3f[%s]" % (acur, i, fd, an))
                vcur, acur, acc = vn, an, acc + clips[i]["seg"] - fd
        cmd += ["-filter_complex", ";".join(g), "-map", "[v]"]
        cmd += ["-map", "[a]", "-c:a", "aac", "-b:a", "192k"] if sound else ["-an"]
        cmd += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart", "-f", "mp4", part]
        return cmd

    def _run(self, cmd, total):
        err = tempfile.TemporaryFile(mode="w+")
        with self.lock:
            if self.cancelled:
                return
            self.proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=err, text=True, **self.flags)
            proc = self.proc
        began = time.time()
        for line in proc.stdout:
            if line.startswith("out_time_us=") or line.startswith("out_time_ms="):
                try:
                    done = int(line.split("=", 1)[1]) / 1e6
                except ValueError:
                    continue
                pct = max(0.0, min(99.0, done / total * 100)) if total > 0 else 0
                spent = time.time() - began
                left = spent / pct * (100 - pct) if pct > 2 else None
                self._set(pct=round(pct, 1), left=None if left is None else round(left))
        proc.wait()
        if proc.returncode != 0 and not self.cancelled:
            err.seek(0)
            last = [l for l in err.read().strip().splitlines() if l.strip()][-1:] or ["ffmpeg stopped"]
            raise JoinError("ffmpeg couldn't make the video: " + last[0][:200])
