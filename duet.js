// "Hear it": somebody asks for a table, and Quinn asks first. Both are computer voices (Kokoro 82M), the second one is Quinn's own, from the beta. The page goes along with them: the words draw their wave while they are spoken, and every line of the plan turns green while Quinn says it
import { $, flag } from './kit.js';
import { follow, halt } from './scroll.js';
/** in seconds of voice/duet.mp3: where each of your ten words begins, where you have ended, where each of Quinn's three lines begins, and where it has ended (line-tools/voice/duet.py) */
export const YOU = [.68, 1.19, 1.32, 1.42, 1.83, 1.94, 2.23, 2.40, 2.74, 2.90], SAID = 3.36, ASKS = [4.66, 6.32, 7.61], ASKED = 9.94;
export class Duet {
  /** way() gives [where the page is at second t, how many seconds that takes], or nothing: then the page stays where it is */
  constructor(button, way) {
    Object.assign(this, { button, way, on: false, sound: null, word: $('span', button), note: button.nextElementSibling }); this.said = this.word.innerHTML; this.name = button.getAttribute('aria-label');
    const own = (e) => { if (e.type !== 'keydown' || e.key === ' ') e.stopPropagation(); }; /* a press on this button is not a visitor who takes over the page */ for (const k of ['pointerdown', 'touchstart', 'keydown']) button.addEventListener(k, own, { passive: true });
    for (const k of ['pointerenter', 'focus']) button.addEventListener(k, () => { this.ready ??= new Audio('voice/duet.mp3'); }, { once: true });
    button.addEventListener('click', () => { if (!this.on) return this.play(); halt(); this.stop(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.on) { halt(); this.stop(); } });
  }
  play() {
    const sound = this.sound = this.ready || new Audio('voice/duet.mp3'), way = this.way(), mine = (f) => () => { if (this.sound === sound) f(); }, over = mine(() => { halt(); this.stop(); }), lost = mine(() => { halt(); this.stop(); this.tell('No sound'); }); this.ready = null; this.on = true; this.show(); this.tell('');
    sound.addEventListener('error', lost); sound.addEventListener('pause', () => { if (!sound.ended) over(); }); /* a phone call, a media key */ for (const k of ['waiting', 'playing']) sound.addEventListener(k, mine(() => flag(this.button, 'wait', k === 'waiting'))); flag(this.button, 'wait', sound.readyState < 3); sound.play().catch(lost); if (!way) return sound.addEventListener('ended', over);
    const [at, long] = way; let t = 0;
    follow((dt) => { if (sound.ended) t = Math.max(t, Math.min(sound.duration || 0, long)); if (sound.ended || !sound.paused && sound.readyState > 2) t += dt; const off = sound.ended ? 0 : sound.currentTime - t; if (Math.abs(off) > .09 && off > -.6 /* never far back */) t += off; return t < long ? at(t) : null; });
  }
  /** a word on the button for some seconds */
  tell(text) { clearTimeout(this.back); const w = text || (this.on ? 'Stop' : ''); if (w) { if (this.word.textContent !== w) this.word.textContent = w; } else if (this.word.innerHTML !== this.said) this.word.innerHTML = this.said; if (this.note.textContent !== text) this.note.textContent = text; if (text) this.back = setTimeout(() => this.tell(''), 4000); }
  show() { flag(this.button, 'stop', this.on); this.button.setAttribute('aria-label', this.on ? 'Stop the example' : this.name); this.tell(''); }
  /** the talk is over, or the visitor has moved the page */
  stop() { if (!this.on) return; const s = this.sound; this.on = false; this.sound = null; flag(this.button, 'wait', false); s.pause(); this.show(); }
}
