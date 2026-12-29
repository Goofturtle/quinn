// Quinn's plan is a list, and its pointer ticks it off. It clicks a dot, the dot bursts, and green runs out of it through the letters of the line, like water through pipes of glass: up a stem, over an arch, both ways round an o. Where it passes, the letters swell a little
import { make, draws, clamp, px, curve, Ease } from './kit.js';
import { rise } from './stage.js';
import { Pour, COOL } from './pour.js';
const DROPS = 12, PRESS = curve([0, .07, .19, .31, .46], [1, .78, 1.10, .97, 1], true);
/** where the green enters a letter: at the foot of its first stem (bl), at its top left (tl), in the middle of its left side (l), at its leftmost point (x) */
const ENTRY = { v: 'tl', u: 'tl', y: 'tl', a: 'tl', o: 'l', O: 'l', e: 'l', d: 'l', t: 'x' };
/** LATER: how long the green takes from the dot to the words; PACE: seconds for a way as long as the letters are high */
const LATER = .19, PACE = .058;
export class Plan {
  constructor(steps, rings) {
    this.at = steps.map(() => -9e9); this.said = null; /* while Quinn says the lines: how many seconds each one takes */ this.push = new Ease(22); this.gleam = -1; this.id = 0;
    this.lines = steps.map((li, i) => ({ i, li, words: li.firstElementChild, on: false, born: -9e9, full: -9e9 /* when the dot was clicked, and when the green had come to the end */, t: 0, was: -1, c: null, q: null }));
    this.jets = rings.map((o) => { for (let i = 0; i < DROPS; i++) draws('circle', { class: 'drop', style: `--a:${360 * i / DROPS + 18}deg;--f:${i % 2 ? 1 : .74}` }, o); return draws('path', { class: 'jet', pathLength: 1 }, o); });
    try { this.help = new Worker('flow.js', { type: 'module' }); this.help.onmessage = ({ data }) => this.ready(data); } catch { this.help = null; }
  }
  /** x: the dots, r: how big they are, ring: where they lie on the line */
  lay(o, x, r, ring, k) {
    Object.assign(this, { ring, k, off: 1.66 * r, todo: true }); this.id++; const left = o.getBoundingClientRect().left;
    this.lines.forEach((l, i) => { l.q = l.pour = null; l.c?.remove(); l.c = null; l.li.classList.remove('wet'); const b = l.words.getBoundingClientRect(), size = parseFloat(getComputedStyle(l.words).fontSize), s = this.jets[i], g = s.parentNode; s.setAttribute('d', `M${(1.2 * r).toFixed(1)} 0H${Math.max(1.5 * r, b.left - left - x - .02 * size).toFixed(1)}`); s.style.strokeWidth = (.46 * r).toFixed(1); for (const d of g.querySelectorAll('.drop')) d.setAttribute('r', (.21 * r).toFixed(2)); g.style.setProperty('--d', px(r)); });
  }
  /** has the letters drawn, a few in every picture, and hands them to the helper, line by line. Until they are back the plain text stands there */
  prepare() {
    if (!this.help || !this.todo) return; const stop = performance.now() + 2, l = this.lines.find((l) => l.asked !== this.id); if (!l) { this.todo = false; return; }
    if (l.words.firstChild.nodeType !== 3) { l.asked = this.id; l.c?.remove(); l.c = null; return; } /* a translated page keeps its plain words */
    if (l.job?.id !== this.id) {
      const words = l.words, cs = getComputedStyle(words), size = parseFloat(cs.fontSize), D = Math.min(devicePixelRatio || 1, 170 / size), em = size * D, o = words.getBoundingClientRect(), far = Math.ceil(.05 * em) + 1, m = far + Math.ceil(.10 * em), snap = (v) => Math.floor(v * devicePixelRatio) / devicePixelRatio, X = snap(o.left - m / D) - o.left, top = l.li.closest('.in').getBoundingClientRect().top, Y = snap(o.top - top - .10 * size) - (o.top - top);
      l.job = { id: this.id, j: 0, letters: [], text: words.firstChild, font: `${cs.fontWeight} ${em}px ${cs.fontFamily}`, size, D, em, far, m, X, Y, W: Math.ceil((o.width - X) * D) + m, H: Math.ceil((o.height - Y + .10 * size) * D), w: Math.ceil(1.5 * em) + 2 * m, base: rise(cs) }; return;
    }
    const { letters, text, font, size, D, em, far, m, X, Y, W, H, w, base } = l.job, pen = this.pen ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }), range = document.createRange(), o = l.words.getBoundingClientRect(); pen.canvas.width = w; pen.canvas.height = H; pen.font = font;
    while (l.job.j < text.length) {
      const j = l.job.j++, c = text.data[j]; if (c === ' ') continue; range.setStart(text, j); range.setEnd(text, j + 1); const b = range.getBoundingClientRect(), x = (b.left - o.left - X) * D, x0 = Math.floor(x) - m; pen.clearRect(0, 0, w, H); pen.fillText(c, x - x0, (b.top - o.top - Y + base) * D); const d = pen.getImageData(0, 0, w, H).data, a = new Uint8Array(w * H); for (let p = 0; p < a.length; p++) a[p] = d[4 * p + 3];
      letters.push({ x: x0, w, a, way: j ? ENTRY[c] || 'bl' : 'l', mid: j ? -1 : (o.height / 2 - Y) * D, t0: LATER + PACE * (b.left - o.left) / size }); if (performance.now() > stop) return;
    }
    const c = l.c = make('canvas', 'pour', l.words); c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { left: px(X), top: px(Y), width: `${W / D}px`, height: `${H / D}px` }); const now = getComputedStyle(l.li), three = (v) => { pen.fillStyle = v; const n = parseInt(pen.fillStyle.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, green = three(now.getPropertyValue('--green').trim() || '#0a9a50'), grey = three(now.color), canvas = c.transferControlToOffscreen?.();
    l.asked = this.id; Object.assign(l, { em, green, grey, job: null }); this.help.postMessage({ i: l.i, id: this.id, W, H, size: em, far, letters, canvas, green, grey }, [...letters.map((q) => q.a.buffer), ...(canvas ? [canvas] : [])]);
  }
  /** the helper has worked the way through a line out. It draws the line itself, if the browser lets it: then the plain words go once its picture is there */
  ready(q) {
    if (q.id !== this.id) return; const l = this.lines[q.i]; if (q.shown) { requestAnimationFrame(() => requestAnimationFrame(() => { if (l.q && q.id === this.id) l.li.classList.add('wet'); })); return; }
    l.q = q; l.end = q.end + COOL; if (l.on) l.t = l.end; l.was = l.t; if (q.at) l.pour = new Pour(l.c, q, l.em, l.green, l.grey); this.paint(l, true, true); if (q.at) l.li.classList.add('wet');
  }
  /** one line at the time l.t */
  paint(l, all, tell) { const shine = this.gleam >= 0 ? this.gleam - .07 * l.i : -1; l.pour ? l.pour.paint(l.was, l.t, shine, all) : this.help.postMessage({ draw: l.i, id: this.id, was: l.was, t: l.t, shine, all, tell }); }
  /** the pointer has come to dot i, or has gone back from it: then the green runs back too */
  hit(i, on, now) { this.at[i] = on ? now : -9e9; const l = this.lines[i]; l.on = on; if (on) l.born = now; if (!l.q) l.li.classList.toggle('full', on); if (!on) this.gleam = -1; }
  step(dt) {
    let still = true; for (const l of this.lines) { if (!l.q) continue; const to = l.on ? l.end : 0, at = performance.now(); if (!l.on && at - l.full < 860 /* the coin turns over once and then loses its green */) still = false; else if (l.t <= l.q.end - .10) l.li.classList.remove('full'); if (l.t === to) continue; still = false; l.was = l.t; l.t = l.on ? Math.min(to, l.t + dt * (this.said ? Math.min(1, l.q.end / this.said[l.i]) : 1)) : Math.max(0, l.t - 2.4 * dt); const set = l.t > l.q.end && l.was < l.q.end + .4; this.paint(l, set); if (l.t > l.q.end - .10 && !l.li.classList.contains('full')) { l.li.classList.add('full'); l.full = at; } }
    // all three are done: they shine once, one after the other
    if (this.lines.every((l) => l.on && l.q && l.t > l.q.end + .30) && this.gleam < 1.4) { this.gleam = this.gleam < 0 ? 0 : this.gleam + dt; still = false; for (const l of this.lines) this.paint(l, true); } this.quiet = still;
  }
  busy(now) { return !this.quiet || this.lines.some((l) => !l.on && now - l.born < 860) || now - Math.max(...this.at) < 600 || !this.push.still; }
  /** the pointer presses like a hand on a mouse button */
  press(now) { return this.at.reduce((a, t) => a * PRESS(clamp((now - t) / 1000, 0, 1)), 1); }
  /** after the click the pointer hops off the dot, so that you see the tick. l: how far it is along the line */
  hop(l, dt, now) { let to = 0; this.ring.forEach((r, i) => { const d = l - r; if (d > -3 * this.k && d < this.off && now - this.at[i] > 90) to = this.off - d; }); this.push.to = to; return l + this.push.go(dt, to ? 24 : 17); }
}
