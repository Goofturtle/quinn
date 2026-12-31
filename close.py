"""Close Quinn the way Windows or an update asks it to, see that nothing stays, start it a second time, close it again."""
import ctypes, subprocess, sys, time
from pathlib import Path
import psutil
OUT, APP = Path(sys.argv[1]), Path(sys.argv[2]); k = ctypes.windll.kernel32
def procs(): return [(p.pid, p.info["name"]) for p in psutil.process_iter(["name", "exe"]) if str(p.info["exe"] or "").lower().startswith(str(APP).lower())]
def close():
    h = k.OpenEventW(2, False, "Local\\Quinn.Desktop.Quit"); print("quit event there:", bool(h)); h and k.SetEvent(h)
    t = time.time()
    while procs() and time.time() - t < 30: time.sleep(.5)
    print(f"closed after {time.time() - t:.1f} s, still running: {procs()}", flush=True)
print("running:", procs()); close()
t = time.time(); subprocess.Popen([str(APP / "python/pythonw.exe"), "-E", "-s", str(APP / "Quinn.pyw")], cwd=APP); time.sleep(25)
print("second start, running:", procs()); 
from PIL import ImageGrab; ImageGrab.grab().save(OUT / "90-second-start.png")
close()
for p in psutil.process_iter(["exe"]):
    if str(p.info["exe"] or "").lower().startswith(str(APP).lower()): print("had to stop", p.pid); p.kill()
