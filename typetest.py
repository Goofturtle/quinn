"""No AI, no cost: which way of typing loses letters? Types the same texts into Notepad and into a web page's text box, reads
them back and compares. Called by stage.py for a job {"name": ..., "typetest": true}."""
import ctypes, json, os, subprocess, time
from ctypes import wintypes
from pathlib import Path

TEXTS = ["15% of 86 = 12.9", "CN Tower height: 553.33 m (1,815 ft 5 in)", "Shopping list: milk, eggs, bread and apples.",
         "Hi Sam, thanks for the photos! I'll send you the plan for Grindelwald on Tuesday, OK?",
         "Trip: 3 nights, 2 people, CHF 1,240 (train incl.) - book before 14 March; ask for the lake side."]
user32 = ctypes.WinDLL("user32", use_last_error=True)
ULONG_PTR = ctypes.c_size_t


class KI(ctypes.Structure): _fields_ = [("vk", wintypes.WORD), ("scan", wintypes.WORD), ("flags", wintypes.DWORD), ("time", wintypes.DWORD), ("extra", ULONG_PTR)]
class MI(ctypes.Structure): _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("data", wintypes.DWORD), ("flags", wintypes.DWORD), ("time", wintypes.DWORD), ("extra", ULONG_PTR)]
class U(ctypes.Union): _fields_ = [("ki", KI), ("mi", MI)]
class INPUT(ctypes.Structure): _fields_ = [("type", wintypes.DWORD), ("u", U)]


user32.VkKeyScanExW.argtypes, user32.VkKeyScanExW.restype = [wintypes.WCHAR, wintypes.HKL], ctypes.c_short
user32.MapVirtualKeyExW.argtypes, user32.MapVirtualKeyExW.restype = [wintypes.UINT, wintypes.UINT, wintypes.HKL], wintypes.UINT
user32.GetKeyboardLayout.argtypes, user32.GetKeyboardLayout.restype = [wintypes.DWORD], wintypes.HKL
user32.GetForegroundWindow.restype = wintypes.HWND
user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]


def send(rows):
    a = (INPUT * len(rows))()
    for i, (vk, scan, flags) in enumerate(rows): a[i].type = 1; a[i].u.ki = KI(vk, scan, flags, 0, 0)
    if user32.SendInput(len(rows), a, ctypes.sizeof(INPUT)) != len(rows): raise OSError("SendInput")


def packet(ch): return [(0, ord(ch), 4), (0, ord(ch), 4 | 2)]


def real(ch, hkl):
    code = user32.VkKeyScanExW(ch, hkl)
    vk, shift = code & 0xFF, (code >> 8) & 0xFF
    if code == -1 or shift & ~1 or user32.MapVirtualKeyExW(vk, 2, hkl) & 0x80000000: return packet(ch)
    scan = user32.MapVirtualKeyExW(vk, 0, hkl)
    row = [(vk, scan, 0), (vk, scan, 2)]
    return [(0x10, 0x2A, 0)] + row + [(0x10, 0x2A, 2)] if shift else row


def layout():
    return user32.GetKeyboardLayout(user32.GetWindowThreadProcessId(user32.GetForegroundWindow(), None))


def slow(text, make, gap, factor=1.0):
    due = time.perf_counter()
    for i, ch in enumerate(text):
        send(make(ch)); due = max(due + gap(text[i - 1] if i else "", ch) * factor, time.perf_counter() + 0.002)
        time.sleep(max(0.0, due - time.perf_counter()))


def run(out, say):
    from quinn.hand import key_gap
    from pywinauto.controls.uiawrapper import UIAWrapper
    from pywinauto.uia_defines import IUIA
    from pywinauto.uia_element_info import UIAElementInfo
    from pywinauto.keyboard import send_keys

    def there():
        box = UIAWrapper(UIAElementInfo(IUIA().iuia.GetFocusedElement()))
        try: return str(box.iface_text.DocumentRange.GetText(5000))
        except Exception: return str(box.iface_value.CurrentValue or "")

    def quinn_way(text):
        due = time.perf_counter()
        for i, ch in enumerate(text):
            send_keys("{" + ch + "}" if ch in "+^%~{}()[]" else ch, pause=0, with_spaces=True, vk_packet=True)
            due = max(due + key_gap(text[i - 1] if i else "", ch), time.perf_counter() + 0.002); time.sleep(max(0.0, due - time.perf_counter()))

    ways = {"today": quinn_way,
            "packet": lambda t: slow(t, packet, key_gap),
            "packet x3": lambda t: slow(t, packet, key_gap, 3.0),
            "packet at once": lambda t: send([r for ch in t for r in packet(ch)]),
            "real": lambda t: slow(t, lambda ch, h=layout(): real(ch, h), key_gap),
            "real x3": lambda t: slow(t, lambda ch, h=layout(): real(ch, h), key_gap, 3.0),
            "real at once": lambda t: send([r for ch in t for r in real(ch, layout())])}
    rows, page = [], out / "box.html"
    page.write_text("<!doctype html><title>Box</title><textarea autofocus style='width:90%;height:300px;font:20px Segoe UI'></textarea>", "utf-8")
    for app in ("Notepad", "Edge"):
        subprocess.run(["taskkill", "/f", "/im", "notepad.exe"], capture_output=True)
        if app == "Notepad": subprocess.Popen(["notepad.exe"])
        else: os.startfile("msedge.exe", arguments=f'--new-window --no-first-run "{page.resolve().as_uri()}"')
        time.sleep(7)
        for turn in range(5):
            for name, way in ways.items():
                for text in TEXTS:
                    send([(0x11, 0x1D, 0), (0x41, 0x1E, 0), (0x41, 0x1E, 2), (0x11, 0x1D, 2)]); time.sleep(0.05)
                    send([(0x2E, 0x53, 1), (0x2E, 0x53, 1 | 2)]); time.sleep(0.25)
                    began = time.perf_counter(); way(text); took = time.perf_counter() - began
                    time.sleep(0.45)
                    try: got = there().replace("\r", "").rstrip("\n")
                    except Exception as error: got = repr(error)[:80]
                    rows.append({"app": app, "way": name, "turn": turn, "text": text, "got": got, "ok": got == text, "ms": round(took * 1000)})
        (out / "typetest.json").write_text(json.dumps(rows, ensure_ascii=False, indent=0), "utf-8")
        for name in ways:
            mine = [r for r in rows if r["app"] == app and r["way"] == name]
            say(app, name, sum(r["ok"] for r in mine), "of", len(mine), "whole;", round(sum(r["ms"] for r in mine) / sum(len(r["text"]) for r in mine), 1), "ms a letter;", [r["got"][:60] for r in mine if not r["ok"]][:3])


def facts(out, say, apps, desk, only=()):
    """No AI: what Windows says about the places at which Quinn stumbled in run all4."""
    import win32gui, win32process, psutil
    from PIL import ImageChops, ImageGrab
    from pywinauto import Desktop
    from pywinauto.uia_defines import IUIA
    from pywinauto.uia_element_info import UIAElementInfo
    found = {}

    def row(info, depth=0):
        e = info.element; pats = []
        for name, pid in (("expand", 10005), ("toggle", 10015), ("invoke", 10000), ("select", 10010), ("value", 10002), ("scrollitem", 10017)):
            try:
                if e.GetCurrentPattern(pid): pats.append(name)
            except Exception: pass
        r = info.rectangle
        return {"depth": depth, "type": info.control_type, "name": str(info.name)[:80], "class": str(info.class_name)[:60], "id": str(info.automation_id)[:60], "patterns": pats, "box": [r.left, r.top, r.right, r.bottom]}

    def tree(info, limit=220, depth=0, rows=None):
        rows = [] if rows is None else rows
        if len(rows) >= limit or depth > 14: return rows
        rows.append(row(info, depth))
        for child in info.children(): tree(child, limit, depth + 1, rows)
        return rows

    def windows(exe):
        rows = []
        def one(h, _):
            if win32gui.IsWindowVisible(h):
                try: name = psutil.Process(win32process.GetWindowThreadProcessId(h)[1]).name()
                except Exception: name = ""
                if name.lower() == exe: rows.append({"id": h, "title": win32gui.GetWindowText(h)[:80], "class": win32gui.GetClassName(h), "owner": win32gui.GetWindow(h, 4), "rect": win32gui.GetWindowRect(h)})
            return True
        win32gui.EnumWindows(one, None); return rows

    def moves(press, seconds=2.0):
        """When, after a key, does the window in front change for the first time and when for the last time? (ms, share changed)"""
        box = win32gui.GetWindowRect(win32gui.GetForegroundWindow()); last = first = ImageGrab.grab(bbox=box).convert("L").resize((480, 270)); rows = []
        began = time.perf_counter(); press()
        while time.perf_counter() - began < seconds:
            at = time.perf_counter() - began; now = ImageGrab.grab(bbox=box).convert("L").resize((480, 270))
            n = sum(ImageChops.difference(last, now).histogram()[24:])
            if n: rows.append([round(at * 1000), n]); last = now
            time.sleep(0.02)
        return rows

    def key(*vks):
        send([(v, 0, 1 if v in (0x2E,) else 0) for v in vks] + [(v, 0, 2 | (1 if v in (0x2E,) else 0)) for v in reversed(vks)])

    def part(name, work):
        try: found[name] = work()
        except Exception as error: found[name] = {"error": repr(error)[:300]}
        (out / "facts.json").write_text(json.dumps(found, ensure_ascii=False, indent=0, default=str), "utf-8"); say("facts", name, str(found[name])[:160])

    def paint():
        apps.launch(apps.resolve("Paint")); time.sleep(5); win32gui.ShowWindow(win32gui.GetForegroundWindow(), 3); time.sleep(1.5)
        out_rows = {}
        with desk.lease.allow("facts"):
            for x, y in ((409, 105), (409, 122), (307, 95), (532, 91), (793, 91), (960, 540)):
                info = Desktop(backend="uia").from_point(x, y).element_info; chain = []
                while info is not None and len(chain) < 6: chain.append(row(info, len(chain))); info = info.parent
                out_rows[f"{x},{y}"] = {"place": desk.point_info(x, y), "chain": chain}
        return out_rows

    def edge():
        os.startfile("msedge.exe", arguments="--new-window --no-first-run https://example.com"); time.sleep(12); rows = windows("msedge.exe")
        for w in rows:
            if w["owner"]: w["tree"] = tree(UIAElementInfo(w["id"]), 80)
        return rows

    def settings():
        pages = {}
        for page in ("storagesense", "display", "about", "sound"):
            os.startfile("ms-settings:" + page); time.sleep(7); tops = []
            win32gui.EnumWindows(lambda h, _: tops.append(h) if win32gui.IsWindowVisible(h) and win32gui.GetWindowText(h) == "Settings" else None, None)
            rows = [r for h in tops for r in tree(UIAElementInfo(h), 500)]; places = {}
            with desk.lease.allow("facts"):
                for r in rows:
                    if "expand" in r["patterns"] and r["box"][2] > r["box"][0]:
                        try:
                            place = desk.point_info((r["box"][0] + r["box"][2]) // 2, (r["box"][1] + r["box"][3]) // 2); places[r["name"]] = {k: place.get(k) for k in ("app", "title", "name", "role", "box")}
                        except Exception as error: places[r["name"]] = repr(error)[:100]
            pages[page] = {"windows": len(tops), "places": places, "rows": [r for r in rows if r["patterns"] and r["patterns"] != ["scrollitem"]]}
        return pages

    def rows():
        """What does Windows say is under a click on a row of Settings: on its words, in its middle, on its arrow?"""
        pages = {}
        for page in ("storagesense", "display", "about", "sound", "system"):
            os.startfile("ms-settings:" + page); time.sleep(6); tops = []
            win32gui.EnumWindows(lambda h, _: tops.append(h) if win32gui.IsWindowVisible(h) and win32gui.GetWindowText(h) == "Settings" else None, None)
            for h in tops[:1]: win32gui.ShowWindow(h, 3)
            time.sleep(1.5); all_ = [r for h in tops for r in tree(UIAElementInfo(h), 500)]; got = []
            with desk.lease.allow("facts"):
                for r in all_:
                    if r["id"] != "EntityItemButton" or r["box"][2] <= r["box"][0] or len(got) >= 9: continue
                    y = (r["box"][1] + r["box"][3]) // 2; here = {"arrow": r["name"], "class": r["class"], "points": []}
                    left = min((q["box"][0] for q in all_ if q["type"] in ("Group", "Button", "ListItem") and q["box"][1] <= y < q["box"][3] and q["box"][0] > 360 and q["box"][2] >= r["box"][2]), default=r["box"][0] - 600)
                    for x in (left + 80, (left + r["box"][2]) // 2, (r["box"][0] + r["box"][2]) // 2):
                        info = Desktop(backend="uia").from_point(x, y).element_info; chain = []
                        while info is not None and len(chain) < 4: chain.append({k: v for k, v in row(info, len(chain)).items() if k != "depth"}); info = info.parent
                        place = desk.point_info(x, y); here["points"].append({"x": x, "y": y, "place": {k: place.get(k) for k in ("name", "role", "box")}, "chain": chain})
                    got.append(here)
            pages[page] = got
        return pages

    def choices():
        """Settings: what lies under the middle of everything on a page that can be chosen, and of the search box's suggestions."""
        import win32api
        pages = {}
        def tops():
            found = []
            win32gui.EnumWindows(lambda h, _: found.append(h) if win32gui.IsWindowVisible(h) and win32gui.GetWindowText(h) == "Settings" else None, None)
            return found
        def under(items):
            got = []
            with desk.lease.allow("facts"):
                for r in items:
                    x, y = (r["box"][0] + r["box"][2]) // 2, (r["box"][1] + r["box"][3]) // 2
                    if r["box"][2] <= r["box"][0] or not 40 < y < 1030: continue
                    try:
                        info = Desktop(backend="uia").from_point(x, y).element_info; chain = []
                        while info is not None and len(chain) < 6: chain.append([row(info)[k] for k in ("type", "name", "class", "id", "patterns")]); info = info.parent
                        place = desk.point_info(x, y); got.append({"is": [r[k] for k in ("type", "name", "class", "id", "patterns")], "place": [place.get("app"), place.get("name"), place.get("role")], "chain": chain})
                    except Exception as error: got.append({"is": [r["type"], r["name"]], "error": repr(error)[:120]})
            return got
        for page in ("themes", "personalization-background", "colors", "sound", "taskbar", "windowsupdate", "recovery", "privacy", "network-status", "powersleep", "yourinfo"):
            os.startfile("ms-settings:" + page); time.sleep(5)
            for h in tops()[:1]: win32gui.ShowWindow(h, 3)
            time.sleep(1.2); all_ = [r for h in tops() for r in tree(UIAElementInfo(h), 500)]
            pages[page] = under([r for r in all_ if r["type"] in ("ListItem", "RadioButton", "CheckBox", "Slider", "ComboBox", "Hyperlink", "TabItem", "TreeItem") or r["type"] == "Button" and r["id"] != "EntityItemButton" and r["id"] not in ("Minimize", "Maximize", "Close")])
        for words in ("advanced", "storage"):
            os.startfile("ms-settings:"); time.sleep(4); box = next((r for h in tops() for r in tree(UIAElementInfo(h), 500) if r["id"] == "CommandSearchTextBox"), None)
            if not box: pages["search " + words] = "no box"; continue
            win32api.SetCursorPos(((box["box"][0] + box["box"][2]) // 2, (box["box"][1] + box["box"][3]) // 2)); time.sleep(0.1)
            win32api.mouse_event(2, 0, 0); win32api.mouse_event(4, 0, 0); time.sleep(0.4)
            from quinn.hand import key_gap
            slow(words, lambda ch, h=layout(): real(ch, h), key_gap, 1.0); time.sleep(2.5); seen = []
            win32gui.EnumWindows(lambda h, _: seen.append(h) if win32gui.IsWindowVisible(h) and win32gui.GetClassName(h) in ("ApplicationFrameWindow", "Windows.UI.Core.CoreWindow", "Microsoft.UI.Content.PopupWindowSiteBridge", "Xaml_WindowedPopupClass") else None, None)
            pages["search " + words] = {"windows": [[win32gui.GetClassName(h), win32gui.GetWindowText(h)] for h in seen], "items": under([r for h in seen for r in tree(UIAElementInfo(h), 500) if r["type"] == "ListItem" and "NavigationView" not in r["class"]])}
        return pages

    def explorer():
        folder = Path.home() / "Documents" / "try"; folder.mkdir(exist_ok=True); (folder / "a.txt").write_text("a"); os.startfile(folder); time.sleep(5)
        rows = []
        for _ in range(5):
            rows.append(["ctrl+shift+n", moves(lambda: key(0x11, 0x10, 0x4E))]); key(0x0D); time.sleep(1.0)
        rows.append(["f5", moves(lambda: key(0x74))]); return rows

    def notepad():
        subprocess.Popen(["notepad.exe"]); time.sleep(6); rows = []
        for _ in range(4): rows.append(["ctrl+n", moves(lambda: key(0x11, 0x4E))]); time.sleep(0.5)
        for _ in range(3): rows.append(["letter", moves(lambda: key(0x41), 0.8)])
        return rows
    def after():
        """Letters typed so soon after a shortcut: do they reach what the shortcut opens?"""
        from quinn.hand import key_gap
        from pywinauto.controls.uiawrapper import UIAWrapper
        type_ = lambda text: slow(text, lambda ch, h=layout(): real(ch, h), key_gap, 1.0)
        focused = lambda: UIAElementInfo(IUIA().iuia.GetFocusedElement())
        def value():
            info = focused(); box = UIAWrapper(info)
            for read in (lambda: box.iface_value.CurrentValue, lambda: box.iface_text.DocumentRange.GetText(500)):
                try: return [info.name[:60], str(read())[:120]]
                except Exception: pass
            return [info.name[:60], None]
        rows = []; waits = (0.0, 0.05, 0.1, 0.2, 0.3, 0.5)
        folder = Path.home() / "Documents" / "try2"; folder.mkdir(exist_ok=True); os.startfile(folder); time.sleep(5)
        for turn in range(3):
            for wait in waits:
                had = {p.name for p in folder.iterdir()}; key(0x11, 0x10, 0x4E); time.sleep(wait); type_(f"Made {turn}{int(wait * 1000)}"); key(0x0D); time.sleep(1.5)
                rows.append(["explorer", wait, sorted({p.name for p in folder.iterdir()} - had)])
        subprocess.run(["taskkill", "/f", "/im", "notepad.exe"], capture_output=True); subprocess.Popen(["notepad.exe"]); time.sleep(7); type_("alpha height beta"); time.sleep(0.5)
        for turn in range(3):
            for wait in waits:
                key(0x11, 0x46); time.sleep(wait); type_("height"); time.sleep(0.6); box = value(); key(0x1B); key(0x1B); time.sleep(0.5); rows.append(["notepad find", wait, box, value()])
                key(0x11, 0x41); key(0x2E); time.sleep(0.2); type_("alpha height beta"); time.sleep(0.4)
                key(0x11, 0x4E); time.sleep(wait); type_("new tab text"); time.sleep(0.6); rows.append(["notepad new tab", wait, value()])
                key(0x11, 0x41); key(0x2E); time.sleep(0.2); type_("alpha height beta"); time.sleep(0.4)
        os.startfile("msedge.exe", arguments="--new-window --no-first-run https://example.com"); time.sleep(10)
        for turn in range(3):
            for wait in waits:
                for name, keys in (("edge address", (0x11, 0x4C)), ("edge new tab", (0x11, 0x54))):
                    key(*keys); time.sleep(wait); type_(f"example.org/{turn}{int(wait * 1000)}"); time.sleep(0.5); rows.append([name, wait, value()]); key(0x1B); key(0x1B); time.sleep(0.4)
        return rows
    todo = {"paint": paint, "edge": edge, "settings": settings, "rows": rows, "choices": choices, "explorer": explorer, "notepad": notepad, "after": after}
    for name in only or todo: part(name, todo[name])


def second(out, say):
    """The first test's 'at once' lines left Notepad busy, which spoiled the lines after them. Here each way has a quiet start."""
    from quinn.hand import key_gap
    from pywinauto.controls.uiawrapper import UIAWrapper
    from pywinauto.uia_defines import IUIA
    from pywinauto.uia_element_info import UIAElementInfo
    keys = lambda factor: lambda t: slow(t, lambda ch, h=layout(): real(ch, h), key_gap, factor)
    packets = lambda factor: lambda t: slow(t, packet, key_gap, factor)
    ways = {"packet 10": packets(1.0), "real 10": keys(1.0), "packet 20": packets(1.9), "real 6": keys(0.55), "real 20": keys(1.9)}
    subprocess.run(["taskkill", "/f", "/im", "notepad.exe"], capture_output=True); subprocess.Popen(["notepad.exe"]); time.sleep(7)
    rows = []
    for turn in range(12):
        for name, way in ways.items():
            time.sleep(1.0)
            for text in TEXTS:
                send([(0x11, 0x1D, 0), (0x41, 0x1E, 0), (0x41, 0x1E, 2), (0x11, 0x1D, 2)]); time.sleep(0.05)
                send([(0x2E, 0x53, 1), (0x2E, 0x53, 1 | 2)]); time.sleep(0.2)
                began = time.perf_counter(); way(text); took = time.perf_counter() - began; got, until = "", time.perf_counter() + 1.5
                while time.perf_counter() < until and got != text:  # how long until the box holds it
                    try: got = str(UIAWrapper(UIAElementInfo(IUIA().iuia.GetFocusedElement())).iface_text.DocumentRange.GetText(5000)).replace("\r", "").rstrip("\n")
                    except Exception as error: got = repr(error)[:80]
                    time.sleep(0.02)
                rows.append({"way": name, "turn": turn, "text": text, "got": got, "ok": got == text, "ms": round(took * 1000), "held_ms": round((time.perf_counter() - began - took) * 1000)})
    (out / "typetest2.json").write_text(json.dumps(rows, ensure_ascii=False, indent=0), "utf-8")
    for name in ways:
        mine = [r for r in rows if r["way"] == name]; late = sorted(r["held_ms"] for r in mine if r["ok"])
        say(name, sum(r["ok"] for r in mine), "of", len(mine), "whole;", round(sum(r["ms"] for r in mine) / sum(len(r["text"]) for r in mine), 1), "ms a letter; there after", late[len(late) // 2] if late else None, late[-1] if late else None, [r["got"][:60] for r in mine if not r["ok"]][:4])
