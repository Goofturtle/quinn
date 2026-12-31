"""Which recorder keeps up on this PC, and which program keeps opening a WSL console?"""
import ctypes, math, os, subprocess, sys, threading, time
from collections import Counter
from pathlib import Path
import psutil
FF = sys.argv[1]; PROBE = str(Path(FF).with_name("ffprobe.exe")); OUT = Path("out"); OUT.mkdir(exist_ok=True); u = ctypes.windll.user32; ctypes.windll.winmm.timeBeginPeriod(1)
print("cores", psutil.cpu_count(), "arch", os.environ.get("PROCESSOR_ARCHITECTURE"), flush=True)
seen, log = {p.pid for p in psutil.process_iter()}, []


def watch():
    while True:
        for p in psutil.process_iter(["pid", "name", "ppid", "cmdline"]):
            if p.pid in seen: continue
            seen.add(p.pid)
            if (p.info["name"] or "").lower() in ("wsl.exe", "windowsterminal.exe", "openconsole.exe", "wslservice.exe", "bash.exe"):
                chain, q = [], p
                try:
                    while q and len(chain) < 7: chain.append(f"{q.name()} {' '.join(q.cmdline())[:110]}"); q = q.parent()
                except Exception as e: chain.append(repr(e)[:60])
                log.append(f"{time.strftime('%X')} " + "  <-  ".join(chain)); print("NEW", log[-1], flush=True)
        time.sleep(0.15)


threading.Thread(target=watch, daemon=True).start()
os.startfile("mspaint.exe"); time.sleep(8)
h = u.GetForegroundWindow(); u.ShowWindow(h, 3); time.sleep(2)


def draw(seconds):
    """A line drawn at 120 moves a second, as the hands do."""
    x0, y0 = 480, 420; u.SetCursorPos(x0, y0); time.sleep(0.1); u.mouse_event(2, 0, 0, 0, 0); t = time.perf_counter()
    while (s := time.perf_counter() - t) < seconds:
        u.SetCursorPos(int(x0 + 900 * s / seconds), int(y0 + 200 + 200 * math.sin(s * 5))); u.mouse_event(1, 0, 0, 0, 0); time.sleep(1 / 120)
    u.mouse_event(4, 0, 0, 0, 0)


X = ["-c:v", "libx264", "-preset", "ultrafast"]
SETS = {
    "gdi 60 444 qp12": ["-f", "gdigrab", "-framerate", "60", "-draw_mouse", "0", "-i", "desktop", *X, "-qp", "12", "-pix_fmt", "yuv444p"],
    "gdi 60 420 qp14": ["-f", "gdigrab", "-framerate", "60", "-draw_mouse", "0", "-i", "desktop", *X, "-qp", "14", "-pix_fmt", "yuv420p"],
    "gdi 60 rgb qp0": ["-f", "gdigrab", "-framerate", "60", "-draw_mouse", "0", "-i", "desktop", "-c:v", "libx264rgb", "-preset", "ultrafast", "-qp", "0"],
    "gdi 60 ffvhuff": ["-f", "gdigrab", "-framerate", "60", "-draw_mouse", "0", "-i", "desktop", "-c:v", "ffvhuff", "-pix_fmt", "bgra"],
    "dda 60 444": ["-f", "lavfi", "-i", "ddagrab=framerate=60:draw_mouse=0,hwdownload,format=bgra", *X, "-qp", "12", "-pix_fmt", "yuv444p"],
    "gfx 60 444": ["-f", "lavfi", "-i", "gfxcapture=monitor_idx=0:capture_cursor=0:max_framerate=60,hwdownload,format=bgra", *X, "-qp", "12", "-pix_fmt", "yuv444p"],
    "gdi 30 444": ["-f", "gdigrab", "-framerate", "30", "-draw_mouse", "0", "-i", "desktop", *X, "-qp", "12", "-pix_fmt", "yuv444p"],
}
for name, args in SETS.items():
    f = OUT / (name.replace(" ", "-") + ".mkv")
    p = subprocess.Popen([FF, "-hide_banner", "-loglevel", "error", "-y", *args, "-t", "7", str(f)], stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    time.sleep(1.5); psutil.cpu_percent(); draw(4.0); cpu = psutil.cpu_percent()
    try: err = p.communicate(timeout=25)[1].decode("utf-8", "replace")[-200:].replace("\n", " ")
    except subprocess.TimeoutExpired: p.kill(); err = "hung"
    o = subprocess.run([PROBE, "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", str(f)], capture_output=True, text=True).stdout.split()
    t = [float(x.strip(",")) for x in o if x.strip(",") not in ("", "N/A")]; g = [round((b - a) * 1000) for a, b in zip(t, t[1:])]
    size = f.stat().st_size // 1000 if f.exists() else 0
    print(f"{name:18} frames {len(t):4} in {t[-1] if t else 0:.1f} s = {len(t) / t[-1] if t and t[-1] else 0:.1f} a second, gaps {Counter(g).most_common(4)}, longest {sorted(g)[-3:]}, cpu {cpu}, {size} KB {err}", flush=True)
    u.keybd_event(0x11, 0, 0, 0); u.keybd_event(0x5A, 0, 0, 0); u.keybd_event(0x5A, 0, 2, 0); u.keybd_event(0x11, 0, 2, 0)
    if f.exists(): f.unlink()
os.startfile("notepad.exe"); time.sleep(15)
print("CONSOLES\n" + "\n".join(log), flush=True); (OUT / "log.txt").write_text("\n".join(log) or "none", "utf-8")
