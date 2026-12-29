// "Free": Quinn's pointer writes the word. It goes along the middle of every stroke, and the letters are blue where it has been
import { rise } from './stage.js';
import { hand, tip, WORD } from './pen.js';
export class Gift {
  /** el: the word; found: its map is there */
  constructor(el, found) { this.el = el; this.t = this.most /* how much of the word is written: that stays while you see it, also when the pointer goes back */ = this.end = this.id = 0; this.map = null; this.todo = this.busy = false; try { this.help = new Worker('flow.js', { type: 'module' }); this.help.onmessage = ({ data: q }) => { if (q.id !== this.id) return; this.map = q; found(q); }; } catch { this.help = null; } }
  /** where the word lies, measured from the left of the page and the top of its scene; the map covers a little more than the word */
  lay(left, top) {
    const cs = getComputedStyle(this.el), size = parseFloat(cs.fontSize), D = Math.min(devicePixelRatio || 1, 150 / size), far = 4, r = document.createRange(), text = this.el.firstChild; r.selectNodeContents(text); const b = r.getBoundingClientRect(), m = far + 2, x = b.left - left, y = b.top - top, base = rise(cs), at = (j) => { r.setStart(text, j); r.setEnd(text, j + 1); return r.getBoundingClientRect().left - b.left; }, own = text.data === WORD, xs = own ? [...WORD].map((_, j) => at(j)) : [0, 0, 0, 0];
    this.id++; this.map = null; this.todo = !!this.help && own; this.hand = hand(xs, size); this.end = this.hand.end + .85; /* the last letters still settle, the pointer has gone on already */ Object.assign(this, { size, D, far, m, base, xs, x, y, font: `${cs.fontWeight} ${size * D}px ${cs.fontFamily}`, W: Math.ceil(b.width * D) + 2 * m, H: Math.ceil(b.height * D) });
    return { x: x - m / D, y, w: this.W / D, h: this.H / D, size };
  }
  /** the tip of the pointer, s seconds after it has begun to write */
  at(s) { const [a, b] = tip(this.hand, s); return [this.x + a, this.y + this.base + b]; }
  /** draws the letters for the helper, which finds out when the pointer comes to each point of them */
  prepare() {
    const { D, m, base, W, H, xs, hand: h } = this, pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); this.todo = false; pen.canvas.width = W; pen.canvas.height = H; pen.font = this.font; [...WORD].forEach((c, j) => pen.fillText(c, m + xs[j] * D, base * D)); const d = pen.getImageData(0, 0, W, H).data, a = new Uint8Array(W * H); for (let p = 0; p < a.length; p++) a[p] = d[4 * p + 3];
    this.help.postMessage({ i: 0, id: this.id, W, H, far: this.far, a, hand: { t: h.t, x: h.x.map((v) => m + v * D), y: h.y.map((v) => (base + v) * D), on: h.on, r: h.r * D, speed: 3 * this.size * D } }, [a.buffer]);
  }
  /** on: the pointer is there. once: nobody saw it happen. far: how far you have gone on since, 0 to 1. Whoever goes on quickly does not wait for the word, and it is never left half written */
  step(on, dt, once, far) { const to = on ? this.end : 0, m = this.most, moves = this.t !== to; if (once || !this.map) this.t = to; else this.t = on ? Math.min(to, this.t + (far > .9 ? 8 : 3) * dt, Math.max(this.t + 1.3 * dt, to * Math.min(1, far))) : Math.max(0, this.t - 2.6 * dt); this.most = once || !this.map ? this.t : Math.max(m > this.hand.end ? Math.min(this.end, m + dt) /* the last letters still settle, also when you turn round */ : m, this.t); this.busy = moves || this.most !== m; }
}
