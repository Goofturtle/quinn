"""First on the clean cloud PC, and all that the public repository shows of a run: opens the sealed line to the owner's PC (link.py),
takes this run's program from it and starts that. boot.py QUINN_FOLDER REMOTE RUN"""
import base64, os, sys, traceback
from pathlib import Path
from link import Line

HERE, APP, OUT = Path(__file__).resolve().parent, Path(sys.argv[1]).resolve(), Path("out").resolve()
if os.environ.get("GITHUB_ACTIONS") != "true": raise SystemExit("only for the clean cloud PC: it closes every browser and uses the mouse")
line = Line(HERE / "line", sys.argv[2], sys.argv[3], "vm", "pc"); line.hello(first=True, timeout=1200)
line.send({"kind": "ready"}); got = line.receive(timeout=600)  # in turns, always: a second message in a row would replace the first
for name, data in got["files"].items():  # "run/..." is this run's program, "quinn/..." a newer Quinn than the installed one
    root = (HERE / "run", APP)[name.startswith("quinn/")]; path = (root / name.split("/", 1)[1]).resolve()
    if root not in path.parents: raise SystemExit("a file outside its folder")
    path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(base64.b64decode(data))
print("received", len(got["files"]), "files", flush=True)
sys.path.insert(0, str(HERE / "run"))
program = __import__(got["main"])
try: program.main(line, got["run"], APP, OUT)
except Exception: (OUT / "broken.txt").write_text(traceback.format_exc(), "utf-8"); print("broke off, see the sealed files", flush=True); line.send({"kind": "bye", "rows": []})
finally: program.seal_all(OUT, line, HERE / "sealed"); line.close()
os._exit(0)
