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
