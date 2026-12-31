"""Use an installed Quinn like a new user on a clean PC (a GitHub runner): look, click, type, look again.
drive.py OUT_FOLDER INSTALL_FOLDER   needs: pip install pywinauto pillow psutil"""
import json, subprocess, sys, time
from pathlib import Path
import psutil
from PIL import ImageGrab
from pywinauto import Desktop, keyboard
OUT, APP = Path(sys.argv[1]), Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
T0, n, report = time.time(), 0, []
def say(*a): line = f"{time.time() - T0:6.1f} s  " + " ".join(map(str, a)); print(line, flush=True); report.append(line); (OUT / "report.txt").write_text("\n".join(report), "utf-8")
def procs(): return [p for p in psutil.process_iter(["name", "exe", "pid"]) if str(p.info["exe"] or "").lower().startswith(str(APP).lower())]
def shot(name):
    global n; n += 1; ImageGrab.grab().save(OUT / f"{n:02d}-{name}.png")
def windows():
    ids = {p.pid for p in procs()}; return [w for w in Desktop(backend="uia").windows() if w.process_id() in ids]
def tree(name):
    lines = []
    for w in windows():
        r = w.rectangle(); lines.append(f"## {w.window_text()!r} {r} visible={w.is_visible()}")
        try:
            for d in w.descendants():
                q = d.rectangle(); lines.append(f"  {d.element_info.control_type:<10} {d.window_text()!r} auto={d.element_info.automation_id!r} ({q.left},{q.top},{q.right},{q.bottom}) on={d.is_enabled()}")
        except Exception as e: lines.append(f"  !! {e!r}")
    (OUT / f"{n:02d}-{name}.txt").write_text("\n".join(lines), "utf-8"); return "\n".join(lines)
def look(name): shot(name); return tree(name)
def find(word, kinds=("Button", "Edit", "MenuItem", "CheckBox")):
    for w in windows():
        for d in w.descendants():
            if d.element_info.control_type in kinds and word.lower() in (d.window_text() or "").lower() and d.is_enabled(): return d
def state(): return [(p.info["name"], round(p.memory_info().rss / 1e6), "MB") for p in procs()]
say("start"); q = subprocess.Popen([str(APP / "python/pythonw.exe"), "-E", "-s", str(APP / "Quinn.pyw")], cwd=APP)
end = time.time() + 120
while time.time() < end and not windows(): time.sleep(1)
say("first window after", round(time.time() - T0, 1)); time.sleep(4); look("first-window"); say(state())
time.sleep(60); look("after-a-minute"); say(state(), "alive:", q.poll() is None)
b = find("Enable microphone"); say("Enable microphone:", bool(b))
if b: b.click_input(); time.sleep(6); look("microphone-clicked")
e = OUT / "steps.json"
for line in Path(__file__).with_name("steps.txt").read_text("utf-8").splitlines():
    if not line.strip() or line.startswith("#"): continue
    kind, _, rest = line.partition(" ")
    try:
        if kind == "click": t = find(rest); say("click", rest, bool(t)); t and t.click_input()
        elif kind == "type": keyboard.send_keys(rest, with_spaces=True, pause=0.02); say("typed", rest)
        elif kind == "wait": time.sleep(float(rest))
        elif kind == "look": look(rest); say("look", rest, state())
    except Exception as x: say("FAILED", line, repr(x))
say("alive at the end:", q.poll() is None)
log = APP / "output/start-error.log"; say("start-error.log:", log.read_text("utf-8")[-3000:] if log.exists() else "none")
