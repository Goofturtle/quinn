"""Runs an installed Quinn's own screen loop, with its real hands and eyes, in real apps on a clean Windows PC.
The one thing that is not local is the reply of the AI model: it comes over link.py from the PC that holds the key, and
is played back at the pace at which Claude really sent it. The time the relay itself takes is kept apart ("cut").
stage.py QUINN_FOLDER OUT_FOLDER RUN REMOTE JOBS.json"""
import base64, ctypes, json, os, re, subprocess, sys, threading, time, traceback, inspect
from pathlib import Path
HERE = Path(__file__).resolve().parent
APP, OUT, RUN, REMOTE = Path(sys.argv[1]), Path(sys.argv[2]).resolve(), sys.argv[3], sys.argv[4]
JOBS = json.loads(Path(sys.argv[5]).read_text("utf-8"))
OUT.mkdir(parents=True, exist_ok=True)
sys.path[:0] = [str(HERE), str(APP)]
from link import Line  # noqa: E402

line = Line(OUT.parent / "line", REMOTE, RUN, "vm", "pc"); line.hello(first=True, timeout=1200)
if json.loads((HERE / "target.json").read_text("utf-8")).get("pack"):  # a newer Quinn than the installed one: it comes sealed
    got = line.receive(timeout=400)
    for name, data in got["files"].items():
        path = (APP / name).resolve()
        if APP.resolve() not in path.parents: raise SystemExit("a file outside Quinn's folder")
        path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(base64.b64decode(data))
    print("newer Quinn:", got["name"], len(got["files"]), "files", flush=True)
os.chdir(APP)
from quinn_start import use_source  # noqa: E402
SRC = use_source(APP)
from quinn.computer_use import ComputerUseSession, plan_scope  # noqa: E402
from quinn.cu_brains import ClaudeBrain  # noqa: E402
from quinn.desktop import CaptureLease, WindowsLoopDesktop  # noqa: E402
from quinn.apps import StartApps  # noqa: E402
from quinn.models import ModelError, ModelCancelled  # noqa: E402
from PIL import ImageGrab  # noqa: E402
from owl import Scene, window_loop  # noqa: E402

T0 = time.perf_counter()
now = lambda: round(time.perf_counter() - T0, 4)
LOG = (OUT / "stage.log").open("a", encoding="utf-8")


def say(*parts):
    text = f"{now():8.2f}  " + " ".join(str(p) for p in parts)
    print(text, flush=True); LOG.write(text + "\n"); LOG.flush()


class Relay:
    """ClaudeBrain's stream_fn. paused() is the clock the session reads: it stands still while the relay carries."""

    def __init__(self, line):
        self.line, self.n, self.cuts, self._lost, self._since, self.task, self.calls = line, 0, [], 0.0, None, "", []
        self._book, self._turn, self._owner, self._began = threading.Lock(), threading.Lock(), None, 0.0

    def clock(self):
        with self._book: return (self._since if self._since is not None else time.monotonic()) - self._lost

    def _carry(self, n):
        """The clock stands still from here for request n; None: it runs on. Only the newest request holds it."""
        with self._book:
            at = time.monotonic()
            if self._since is not None: self._lost += at - self._since; self.cuts.append([self._began, now()])
            self._since, self._owner, self._began = (at if n else None), n, now()

    def stream(self, payload, *, timeout=90, cancel_event=None, **_):
        self.n += 1; n, back = self.n, []
        self._carry(n)

        def exchange():  # a request he cut short still gets its answer over the line: the next one waits for that
            try:
                with self._turn:
                    self.line.send({"n": n, "task": self.task, "payload": payload}); got = self.line.receive(timeout=400)
                back.append(got if got.get("n") == n else {"events": [], "ms": 0, "error": f"answer {got.get('n')} to request {n}"})
            except Exception as error: back.append({"events": [], "ms": 0, "error": repr(error)[:200]})
        threading.Thread(target=exchange, daemon=True).start()
        while not back:
            if cancel_event is not None and cancel_event.is_set(): break
            time.sleep(0.005)
        if self._owner == n: self._carry(None)
        if not back: raise ModelCancelled("cancelled")
        got = back[0]
        self.calls.append({"asked": now(), "ms": got["ms"], "events": len(got["events"])})
        start = time.perf_counter()
        for ms, event in got["events"]:
            left = ms / 1000 - (time.perf_counter() - start)
            if left > 0: time.sleep(left)
            if cancel_event is not None and cancel_event.is_set(): raise ModelCancelled("cancelled")
            yield event
        if got.get("error"):
            failure = ModelError(got["error"]); failure.kind = got.get("kind", "other"); raise failure


class Eye(threading.Thread):
    """Where the pointer is, about 200 times a second, and whether the left button is down (for the film)."""

    def __init__(self):
        super().__init__(daemon=True); self.rows = []

    def run(self):
        class P(ctypes.Structure): _fields_ = [("x", ctypes.c_long), ("y", ctypes.c_long)]
        p, last = P(), None
        ctypes.windll.winmm.timeBeginPeriod(1)
        while True:
            ctypes.windll.user32.GetCursorPos(ctypes.byref(p)); down = bool(ctypes.windll.user32.GetAsyncKeyState(1) & 0x8000)
            if (p.x, p.y, down) != last:
                last = (p.x, p.y, down); self.rows.append([now(), p.x, p.y, int(down)])
            time.sleep(0.004)


def record(name, rate=30):
    """ffmpeg on the whole screen; the pointer is left out and drawn later from Eye's rows."""
    tool = os.environ.get("STAGE_FFMPEG")
    if not tool: return None
    p = subprocess.Popen([tool, "-hide_banner", "-loglevel", "info", "-nostats", "-y", "-f", "gdigrab", "-framerate", str(rate), "-draw_mouse", "0", "-i", "desktop",
                          "-c:v", "libx264", "-preset", "ultrafast", "-qp", "12", "-pix_fmt", "yuv444p", str(OUT / f"{name}.mkv")], stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    began, first = [now()], threading.Event()

    def read():  # the recorder says at which moment its first picture was taken
        for row in p.stderr:
            hit = re.search(rb"start: (\d{9,}\.\d+)", row)
            if hit and not first.is_set(): began[0] = round(now() - (time.time() - float(hit[1])), 4); first.set()
    threading.Thread(target=read, daemon=True).start(); first.wait(5)
    return p, began[0]


say("source", SRC)
SAMPLES = []  # what each look compared: [time, same?, where it differed] and [time, "busy", the busy pointer]
import quinn.desktop as D  # noqa: E402
if hasattr(D, "_same_picture") and hasattr(WindowsLoopDesktop, "_app_starting"):
    same_0, busy_0 = D._same_picture, WindowsLoopDesktop._app_starting

    def same_1(a, b):
        got = same_0(a, b); box = None
        if not got:
            try:
                from PIL import ImageChops
                if a[0].size == b[0].size: box = ImageChops.difference(a[0].convert("RGB"), b[0].convert("RGB")).getbbox()
            except Exception as error: box = repr(error)[:80]
        SAMPLES.append([now(), bool(got), box, b[2]]); return got

    def busy_1():
        got = busy_0(); SAMPLES.append([now(), "busy", bool(got)]); return got
    D._same_picture, WindowsLoopDesktop._app_starting = same_1, staticmethod(busy_1)
relay, eye, apps = Relay(line), Eye(), StartApps(); eye.start()
names = apps.names(); say(len(names), "apps:", ", ".join(names)[:600])
results = []


def probe_apps(names_wanted):
    """No AI: opens each app twice and writes down every 40 ms what Windows says about it (is it ready?)."""
    import comtypes.client, psutil, win32gui, win32process
    from ctypes import wintypes
    comtypes.client.GetModule("UIAutomationCore.dll"); from comtypes.gen import UIAutomationClient as U
    uia = comtypes.client.CreateObject(U.CUIAutomation, interface=U.IUIAutomation)
    yes = lambda prop, value: uia.CreatePropertyCondition(prop, value)
    focusable = yes(U.UIA_IsKeyboardFocusablePropertyId, True)
    for kind in (U.UIA_WindowControlTypeId, U.UIA_PaneControlTypeId, U.UIA_TitleBarControlTypeId): focusable = uia.CreateAndCondition(focusable, uia.CreateNotCondition(yes(U.UIA_ControlTypePropertyId, kind)))
    busy_pointers, out = {win32gui.LoadCursor(0, 32514), win32gui.LoadCursor(0, 32650)}, []
    desk = WindowsLoopDesktop(CaptureLease(lambda on, label: True), start_apps=apps)
    for name in names_wanted:
        for turn in (1, 2):
            old = set(); win32gui.EnumWindows(lambda h, _: old.add(h) or True, None)
            t0 = time.perf_counter(); rows, last, hwnd = [], None, None
            try: apps.launch(apps.resolve(name))
            except Exception as error: say("probe cannot open", name, repr(error)[:160]); break
            while time.perf_counter() - t0 < 6:
                if hwnd is None or not win32gui.IsWindowVisible(hwnd):
                    new = []; win32gui.EnumWindows(lambda h, _: (win32gui.IsWindowVisible(h) and h not in old and win32gui.GetWindowText(h) and new.append(h)) or True, None)
                    hwnd = new[0] if new else None
                t = time.perf_counter() - t0; row = {"t": round(t, 3), "busy": win32gui.GetCursorInfo()[1] in busy_pointers}
                if hwnd:
                    a = time.perf_counter()
                    try: row["filled"] = bool(uia.ElementFromHandle(hwnd).FindFirst(U.TreeScope_Descendants, focusable))
                    except Exception as error: row["filled"] = None
                    row["uia_ms"] = round((time.perf_counter() - a) * 1000); row["title"] = win32gui.GetWindowText(hwnd)[:40]
                    box = win32gui.GetWindowRect(hwnd)
                    try:
                        pic = ImageGrab.grab(bbox=box).convert("L").resize((320, 200)); now_ = pic.tobytes()
                        row["moved"] = None if last is None or len(last) != len(now_) else sum(abs(x - y) > 24 for x, y in zip(last, now_)); last = now_
                    except Exception: pass
                rows.append(row); time.sleep(0.03)
            out.append({"app": name, "turn": turn, "rows": rows}); say("probe", name, turn, len(rows))
            if hwnd:
                win32gui.PostMessage(hwnd, 0x10, 0, 0)
            time.sleep(2.0)
    (OUT / "probe.json").write_text(json.dumps(out), "utf-8")


class Script:
    """No AI: the replies stand in the job, one row of steps after the other. For what only a real desktop can show."""
    watches, model, label = True, "script", "a script"

    def __init__(self, replies): self.replies, self.heard = [*replies], []

    def decide(self, obs, results, *, cancel_event=None):
        from quinn.computer_use import BrainTurn
        self.heard.append([now(), obs.app, obs.title[:60], [f"{r.kind} {r.status}: {r.message}"[:1500] for r in results]])
        reply = self.replies.pop(0) if self.replies else [{"kind": "done", "evidence": "The script is through."}]
        return BrainTurn(tuple({"id": f"s{len(self.heard)}-{n}", **step} for n, step in enumerate(reply)))


PAGE = {"free": None, "asked": 0, "at": None}  # the practice page: free = the moment from which it says that a place is free


def serve():
    """The practice pages on this PC itself, at http://riverside-pool.localhost/ (a browser takes every name ending in .localhost for this PC)."""
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    class Pages(SimpleHTTPRequestHandler):
        def __init__(self, *a, **k): super().__init__(*a, directory=str(HERE / "pages" / "pool"), **k)

        def do_GET(self):
            if self.path.split("?")[0].strip("/") != "free": return super().do_GET()
            PAGE["asked"] += 1; yes = PAGE["free"] is not None and time.perf_counter() >= PAGE["free"]
            if yes and PAGE["at"] is None: PAGE["at"] = now()
            data = b"yes" if yes else b"no"
            self.send_response(200); self.send_header("Content-Length", str(len(data))); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(data)

        def log_message(self, *a): pass
    threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 80), Pages).serve_forever, daemon=True).start()


def comes_free(session, seconds):
    """The place comes free this long after the program that watches it has started."""
    from quinn import watch
    while not watch.is_open(session): time.sleep(0.05)
    PAGE["free"] = time.perf_counter() + seconds


def work(shop=None):
    try:  # the app loads these while its card is up (ready.py), so the first job does not pay for them
        from quinn.ready import warm
        warm()
    except ImportError: pass
    for exe in ("wsl.exe", "SystemPropertiesPerformance.exe"): subprocess.run(["taskkill", "/f", "/im", exe], capture_output=True)
    for job in JOBS:
        name = relay.task = job["name"]
        if job.get("probe"): probe_apps(job["probe"]); continue
        if job.get("typetest"):
            import typetest
            getattr(typetest, job["typetest"])(OUT, say); continue
        if job.get("facts"):
            from typetest import facts
            facts(OUT, say, apps, WindowsLoopDesktop(CaptureLease(lambda on, label: True), start_apps=apps), job["facts"] if isinstance(job["facts"], list) else ()); continue
        for exe in job.get("close", ["mspaint", "notepad", "win32calc", "CalculatorApp", "chrome", "msedge", "firefox"]):
            subprocess.run(["taskkill", "/f", "/im", exe + ".exe"], capture_output=True)
        if job.get("setup"): subprocess.run(["powershell", "-NoProfile", "-Command", job["setup"]], capture_output=True, timeout=60)
        if job.get("start"): os.startfile(job["start"]); time.sleep(4)
        if job.get("page"):  # the practice page, open in the browser before he asks
            if not PAGE.get("up"): serve(); PAGE["up"] = True
            PAGE.update(free=None, asked=0, at=None)
            os.startfile("msedge.exe", arguments="--new-window --start-maximized --no-first-run http://riverside-pool.localhost/" + (job["page"] if isinstance(job["page"], str) else "")); time.sleep(8)
        if job.get("file"):  # a text file of the person's, already open
            note = Path.home() / "Documents" / job["file"][0]; note.write_text(job["file"][1], "utf-8"); os.startfile(note); time.sleep(5)
        subprocess.run(["taskkill", "/f", "/fi", "WINDOWTITLE eq C:\\Windows\\system32\\wsl.exe*"], capture_output=True)
        time.sleep(1.5)
        cancel, cards, steps = threading.Event(), [], []
        scene = Scene(shop, now, job["scene"], job["goal"]) if shop is not None and job.get("scene") else None
        desktop = WindowsLoopDesktop(CaptureLease(lambda on, label: True), research_profile=OUT.parent / "chrome-research", start_apps=apps, cancel_event=cancel)
        named = {}
        if job.get("needs") and "needs" in inspect.signature(plan_scope).parameters:  # what the chat model names beside its request (track reach)
            from quinn.needs import checked
            needs = checked(job["needs"], apps)
            if getattr(needs, "here", False):  # decision 890: the window he has open now
                from dataclasses import replace
                with desktop.lease.allow("stage"): needs = replace(needs, window=desktop.open_window())
                say(name, "the open window:", needs.window)
            named = {"needs": needs}
        scope = plan_scope(job["goal"], catalog=names, **named)
        if hasattr(desktop, "fast_look"): desktop.fast_look = True
        brain = ClaudeBrain(scope, model=job.get("model", "claude-opus-5-5"), stream=True, stream_fn=relay.stream, **({"speed": "fast"} if "speed" in inspect.signature(ClaudeBrain.__init__).parameters else {}), **({"watches": True} if "watches" in inspect.signature(ClaudeBrain.__init__).parameters else {}))
        if hasattr(brain, "code"):
            from quinn.steer import new_code
            brain.code = new_code()
        if job.get("script"): brain = Script(job["script"])
        if hasattr(desktop, "hand_stays"): desktop.hand_stays = True
        if hasattr(desktop, "real_keys"): desktop.real_keys = True
        ahead_ms = 0  # what the app asks for while its card waits: asked now, and what the relay needs for it is cut out
        if callable(getattr(brain, "prepare", None)):
            before = len(relay.calls); brain.prepare(); brain._ahead.done.wait(300); ahead_ms = sum(c["ms"] for c in relay.calls[before:])
            say(name, "asked while the card waits:", ahead_ms, "ms,", [m.get("kind") for m in getattr(brain._ahead, "moves", ())])

        def approve(summary, lines, job=job):
            yes = bool(job.get("allow") and re.search(job["allow"], summary + " " + " ".join(lines), re.I))
            cards.append({"at": now(), "summary": summary, "lines": list(lines), "yes": yes})
            if scene: scene.asks(summary, lines, yes)
            return yes
        session = ComputerUseSession(scope, brain, desktop, approve=approve, cancel_event=cancel, clock=relay.clock,
                                     on_progress=lambda r: (steps.append([now(), r["step"], r["doing"]]), scene and scene.step(r["doing"])))
        session.settle = True
        if hasattr(session, "steer"):  # he may change the task while it works
            from quinn.steer import Box
            session.box = Box()
        film = record(name, job.get("fps", 30))
        if job.get("free_after") is not None: threading.Thread(target=comes_free, args=(session, job["free_after"]), daemon=True).start()
        if scene: scene.opening(scope, getattr(brain, "label", "") or "Claude"); scene.go(); scene.interrupt(session, relay.clock)
        read = (job["scene"].get("yes_after", 1.1) + job["scene"].get("yes", ["", 0.45])[1]) if scene else job.get("card", 1.5)  # seconds the card is on screen
        SAMPLES.clear()
        cut0, began, clock0 = len(relay.cuts), now(), relay.clock()
        if ahead_ms / 1000 > read: time.sleep(ahead_ms / 1000 - read)  # the answer would not have been there yet at his yes
        row = {"name": name, "goal": job["goal"], "apps": scope.apps, "sites": scope.sites, "ahead_ms": ahead_ms, "card_s": read, "began": began, "film_from": film[1] if film else None}
        try:
            with desktop.lease.allow("stage"):
                result = session.run()
                if callable(getattr(desktop, "hand_home", None)): desktop.hand_home()
            row.update(status=result.status, message=result.message[:400], evidence=result.evidence[:300], steps=result.steps, calls=result.calls, cost=round(result.cost, 4),
                       blocked=[str(b)[:200] for b in result.blocked][:20], look_ms=result.look_ms, act_ms=result.act_ms, check_ms=result.check_ms, answer_ms=getattr(result, "answer_ms", []),
                       first_action_ms=result.first_action_ms, reply_first_ms=result.reply_first_ms, reply_end_ms=result.reply_end_ms, reply_done=result.reply_done,
                       check_stops=result.check_stops, actions=[str(a)[:160] for a in result.actions][:160])
        except Exception as error:
            row.update(status="crash", message=repr(error)[:400]); say(traceback.format_exc())
        row.update(ended=now(), quinn_seconds=round(relay.clock() - clock0, 2), cuts=relay.cuts[cut0:], cards=cards, doing=steps, samples=[list(s) for s in SAMPLES])
        if job.get("page"): row["page"] = {"free_at": PAGE["at"], "asked": PAGE["asked"]}
        if job.get("script"): row["heard"] = brain.heard
        if getattr(session, "watching", None) is not None: row["watch_ms"] = [round(w * 1000) for w in session.watching.waits]
        if scene:
            scene.close(row["status"], job["scene"].get("last") or ("Done. " + row.get("evidence", "") if row["status"] == "done" else row.get("message", ""))[:240])
            row["said"] = scene.rows
        time.sleep(1.0); ImageGrab.grab().save(OUT / f"{name}-end.png")
        if film:
            film[0].stdin.write(b"q"); film[0].stdin.flush(); film[0].wait(timeout=60)
        results.append(row); (OUT / "results.json").write_text(json.dumps(results, indent=1, ensure_ascii=False), "utf-8")
        say(name, row["status"], "Quinn needed", row["quinn_seconds"], "s, steps", row.get("steps"), "calls", row.get("calls"), "|", row.get("message", "")[:120])
    (OUT / "pointer.json").write_text(json.dumps(eye.rows), "utf-8")
    line.send({"kind": "bye"}); time.sleep(3); line.close(); say("done")


if any(j.get("scene") for j in JOBS): window_loop(work, dark=any(j.get("dark") for j in JOBS), say=say)
else: work()
os._exit(0)
