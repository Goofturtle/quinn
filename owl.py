"""Quinn's own windows, live on the clean PC while the stage runs, fed with the events the app's runtime sends them.

They belong to the stage's own process, as they belong to the app's, so Quinn's eyes and hands leave them alone in the
same way. A card is only shown here: whether Quinn may go on is decided by the stage's approve function, never by a card."""
import queue, threading, time


class Shop:
    """What the windows ask of the app. Nothing they send back has any effect."""

    def __init__(self, dark=False):
        self.events, self.asked, self.dark = queue.Queue(), [], dark
        for name in ("send", "mute", "mute_speaker", "cancel_task", "open_output", "confirm", "answer_address_check", "set_setting",
                     "indicator_visible", "select_window", "pause", "resume", "stop"):
            setattr(self, name, lambda *a, _n=name, **k: self.asked.append((_n, a)))

    def snapshot(self):
        return {"state": "idle", "muted": False, "memory": [], "settings": {"dry_run": False, "dark_mode": self.dark, "voice_enabled": True, "narration": True,
                                                                            "screen_enabled": True, "desktop_enabled": True}}

    def put(self, **event): self.events.put(event)


def window_loop(work, dark=False, say=print):
    """Qt in the main thread, as in the app; work(shop) in another. Comes back when work has ended."""
    exact = False
    from PySide6 import QtCore, QtWidgets
    try:
        from quinn.concept_web import prepare_engine
        prepare_engine(); exact = True
    except Exception as error: say("the web panel is not there:", repr(error)[:120])
    app = QtWidgets.QApplication([]); app.setApplicationName("Quinn"); app.setQuitOnLastWindowClosed(False)
    from quinn.ui import create_widgets
    shop, ended = Shop(dark), threading.Event()
    keep = create_widgets(shop, exact_design=exact)

    def run():
        try: work(shop)
        finally: ended.set()
    threading.Thread(target=run, daemon=True, name="stage").start()
    timer = QtCore.QTimer(); timer.timeout.connect(lambda: ended.is_set() and app.exit(0)); timer.start(100)
    app.exec(); del keep


class Scene:
    """One filmed job: who says what and when. rows = [time, who, words, seconds] on the stage's clock."""

    def __init__(self, shop, now, plan, goal):
        self.shop, self.now, self.plan, self.goal, self.rows, self.turn = shop, now, plan, goal, [], 0
        self.working, self.lock, self.steps, self.cards = threading.Event(), threading.Lock(), 0, 0

    def you(self, words, seconds):
        """He speaks: the live caption grows with his words, then the finished sentence stands in the chat."""
        with self.lock:
            self.turn += 1; mine, start = 1000 + self.turn, time.perf_counter()
            self.rows.append([self.now(), "you", words, seconds])
            if not self.working.is_set(): self.shop.put(type="state", state="listening")
            parts = words.split()
            for k in range(1, len(parts) + 1):
                self.shop.put(type="partial", id=mine, text=" ".join(parts[:k]))
                time.sleep(max(0.0, seconds * k / len(parts) - (time.perf_counter() - start)))
            self.shop.put(type="partial", id=mine, text="", final=True)
            self.shop.put(type="caption", speaker="user", text=words)

    def quinn(self, words, seconds=None, wait=False):
        seconds = seconds or max(0.5, len(words) / 15)
        self.rows.append([self.now(), "quinn", words, round(seconds, 2)])
        if not self.working.is_set(): self.shop.put(type="state", state="speaking")
        self.shop.put(type="caption", speaker="quinn", text=words)
        if wait: time.sleep(seconds)

    def opening(self, scope, label):
        """He asks, the card comes, he says yes. The pause before the card is the time the app was measured to need."""
        rest = self.plan.get("rest", 0.6); time.sleep(rest)
        self.you(*self.plan["ask"]); self.shop.put(type="state", state="planning"); time.sleep(self.plan.get("card_after", 0.9))
        from quinn import runtime  # the card's words come from the app's own code
        summary, lines = scope.card(label, local=False, permissions_off=False)
        self.shop.put(type="confirmation", id="stage-card", summary=self.plan.get("card", summary), steps=lines, kind="computer_use")
        self.shop.put(type="state", state="waiting"); self.rows.append([self.now(), "card", summary, 0])
        time.sleep(self.plan.get("yes_after", 1.1)); self.you(*self.plan.get("yes", ["Yes.", 0.45]))

    def go(self):
        self.shop.put(type="confirmation_resolved", id="stage-card"); self.working.set(); self.rows.append([self.now(), "yes", "", 0])
        self.shop.put(type="state", state="controlling")
        self.shop.put(type="task", id="t", status="running", kind="desktop", phase="computer", title=self.goal, detail="")

        def beat():
            while self.working.is_set(): self.shop.put(type="control", active=True); time.sleep(1.0)
        threading.Thread(target=beat, daemon=True).start()

    def step(self, doing):
        self.steps += 1
        self.shop.put(type="task", id="t", detail=doing)

    def asks(self, summary, lines, yes):
        """A card in the middle of the work, as the app shows it. He reads it and clicks; the answer that counts is the stage's own."""
        plans = self.plan.get("cards") or [{}]; plan = plans[min(self.cards, len(plans) - 1)]; self.cards += 1; mine = f"stage-card-{self.cards}"
        self.shop.put(type="confirmation", id=mine, summary=summary, steps=list(lines), kind="action"); self.shop.put(type="state", state="waiting")
        self.rows.append([self.now(), "card", summary, 0]); time.sleep(plan.get("read", 2.2))
        self.rows.append([self.now(), "click", "Yes" if yes else "No", 0]); self.shop.put(type="confirmation_resolved", id=mine)
        self.shop.put(type="state", state="controlling")

    def interrupt(self, session, clock):
        """What he says while Quinn works. The judgement about his words was asked of the real chat model beforehand;
        its answer and its time are in the plan (decide_ms), because here every question takes the relay's detour."""
        def run():
            began = clock()
            for item in self.plan.get("later", []):
                while self.working.is_set() and not (self.steps >= item.get("at_step", 0) and clock() - began >= item.get("at_second", 0)): time.sleep(0.03)
                if not self.working.is_set(): return
                self.you(*item["words"]); end = time.monotonic(); time.sleep(item.get("decide_ms", 1200) / 1000)
                if item.get("answer"):
                    self.quinn(*item["answer"]); continue
                took = session.steer(item["words"][0], item["meaning"])
                self.rows.append([self.now(), "steer", item["meaning"], round(time.monotonic() - end, 3)])
                if item.get("okay", True): self.quinn("Okay.", 0.4)
                if took is False: self.rows.append([self.now(), "steer refused", "", 0])
        threading.Thread(target=run, daemon=True, name="he speaks").start()

    def close(self, status, words):
        self.working.clear(); self.shop.put(type="control", active=False)
        self.shop.put(type="task", id="t", status="completed" if status in ("done", "asked") else "failed", detail="")
        if words: self.quinn(words)
        time.sleep(self.plan.get("after", 1.5)); self.shop.put(type="state", state="idle")
