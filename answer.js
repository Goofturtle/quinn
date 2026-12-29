// Quinn gives its answers: the pointer sweeps down beside the lines in one curve, and the words run out to it, one line after the other. The text itself is not touched: it is only covered until then
import { box, clamp, px, TALL } from './kit.js';

const soft = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 2.4, LINE = .34, LAG = .03, COME = 0; // the seconds a line takes, those from one line to the next, and those until the first one sets off
export class Answer {
  constructor(host) { this.host = host; this.p = null; /** how large the pointer is, and how far it stays from the words */ this.w = 30; this.gap = 14; }
  /** nobody has given it yet */
  static wait(p) { p.classList.add('unsaid'); }
  static says(p) { p.classList.remove('unsaid'); }
  /** p: the answer; from: where the pointer is now */
  begin(p, now, from) {
    this.end(); const r = document.createRange(), b = p.getBoundingClientRect(), L = this.L = []; r.selectNodeContents(p); for (const q of r.getClientRects()) { if (q.width < 1) continue; const l = L.at(-1); if (l && q.top + q.height / 2 < l.b) { l.r = Math.max(l.r, q.right - b.left); l.b = Math.max(l.b, q.bottom - b.top); } else L.push({ r: q.right - b.left, t: q.top - b.top, b: q.bottom - b.top }); } if (!L.length) { Answer.says(p); return; }
    Object.assign(this, { p, t0: now, from, em: parseFloat(getComputedStyle(p).fontSize), all: COME + LAG * (L.length - 1) + LINE }); this.step(now); Answer.says(p);
  }
  /** covers what is not there yet and gives the place of the pointer; null: there is nothing to do */
  step(now) {
    const { p, L, em, from } = this; if (!p) return null; const t = (now - this.t0) / 1000; if (t >= this.all || !p.isConnected || !p.offsetHeight) { this.end(); return null; }
    const w = L.map((l, i) => (l.r + 1.8 * em) * out(clamp((t - COME - LAG * i) / LINE))), m = p.style; m.maskImage = L.map(() => 'linear-gradient(90deg,#000 calc(100% - 1.8em),transparent)').join(); m.maskRepeat = 'no-repeat'; m.maskPosition = L.map((l) => `0 ${px(l.t - .1 * em)}`).join(); m.maskSize = L.map((l, i) => `${px(w[i])} ${px(l.b - l.t + .2 * em)}`).join();
    // from where it is, in a bow down the right side of all lines, to the place beside the last one
    const o = box(p, this.host), z = L.at(-1), a = [from[0] - o.x, from[1] - o.y], b = [Math.max(...L.map((l) => l.r)) + this.gap, (z.t + z.b) / 2 - this.w * TALL * .47], far = Math.max(b[0], a[0], (b[0] - (a[0] + b[0]) / 8) * 4 / 3), k = soft(t / this.all), n = 1 - k, at = (p0, p1, p2, p3) => n ** 3 * p0 + 3 * n * n * k * p1 + 3 * n * k * k * p2 + k ** 3 * p3, h = b[1] - a[1];
    return { x: o.x + at(a[0], far, far, b[0]), y: o.y + at(a[1], a[1] + .12 * h, b[1] - .22 * h, b[1]) };
  }
  end() { if (!this.p) return; for (const k of ['maskImage', 'maskRepeat', 'maskPosition', 'maskSize']) this.p.style[k] = ''; Answer.says(this.p); this.p = null; }
}
