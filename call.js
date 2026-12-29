// "Are you talking to me?": three things that somebody says in the room. The pointer listens to one after the other. Without its name it goes on. When it is only talked about it looks up, sees that nobody has asked it anything, and turns away. Then somebody calls it: it jumps into the Q, as its tail, the talk before that leaves, and the name itself becomes the answer. It grows until it is as wide as the window, and letter by letter it turns into the time.
import { $, $$, clamp, flag, make, mix, soft, zoom, px, put, TALL, leaf } from './kit.js';

/** in seconds: when it goes on to the second sentence, when it has heard its name there, when it turns away, when it is called; when what was said before that leaves; when the name begins to grow, and how long it grows; when its first letter turns, how much later the next one, and how long a letter turns */
const NEXT1 = .38, NAMED = .80, AWAY = 1.06, HEAR = 1.92, RISE = 2.46, GROW = RISE + .26, BIG = .90, TURN = GROW + .62, NEXT = .085, ROLL = .74, END = TURN + 4 * NEXT + ROLL;
/** the pointer in the Q of the headline font, in letter sizes: from the left side of the Q, over the line on which it stands, and how wide it is */
const TAIL = [.428, .290, .289];
/** a letter lies in a box that is cut off above and below: how far down in it the line lies on which the letters stand, and how much room is beside them, in letter sizes */
const FOOT = .76, SIDE = .2;
/** the i of the font, in thousandths of the letter size: its dot is as large as the dots of the colon. The dot stays, the stem draws together, and that is the colon. [left, right, upper end at the left, at the right], [middle of the dot, its height, half its width]; and how high the two dots of the colon lie, in the middle of the figures */
const STEM = [70, 185, 517, 487], DOT = [127.5, 627.6, 65.5], COLON = [539, 181];
/** the stem on its way to being a dot: its corners turn round first, then it is a capsule that gets shorter. o: how far, and a little further than that */
const drop = (o) => {
  const [l, r, a, b] = STEM, s = 1 + .9 * Math.max(0, o - 1), k = Math.min(1, o), R = DOT[2], h = mix((r - l) / 2, R * s, k), x = DOT[0], round = clamp(k / .3), rx = mix(10, h, round), ry = mix(10, k < 1 ? h : R / s, round), slant = (1 - clamp(k / .25)) * (a - b) / 2, foot = mix(0, COLON[1] - R / s, k), top = mix((a + b) / 2, COLON[1] + R / s, k), n = (v) => v.toFixed(1), arc = (u, v) => `A${n(rx)} ${n(ry)} 0 0 0 ${n(u)} ${n(-v)}`;
  return `M${n(x - h + rx)} ${n(-foot)}L${n(x + h - rx)} ${n(-foot)}${arc(x + h, foot + ry)}L${n(x + h)} ${n(-(top - slant - ry))}${arc(x + h - rx, top - slant)}L${n(x - h + rx)} ${n(-(top + slant))}${arc(x - h, top + slant - ry)}L${n(x - h)} ${n(-(foot + ry))}${arc(x - h + rx, foot)}z`;
};
/** a letter turns: it goes off quickly, a little too far, and comes to rest */
const turn = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-8 * p) * (Math.cos(6.5 * p) + 8 / 6.5 * Math.sin(6.5 * p)) * (1 - p ** 6));
/** how much room there is beside a figure in its own box, in letter sizes: [left, right] */
let pen; const beside = (e, t) => { pen ??= document.createElement('canvas').getContext('2d'); const c = getComputedStyle(e); pen.font = `${c.fontWeight} 200px ${c.fontFamily}`; const m = pen.measureText(t); return [-m.actualBoundingBoxLeft / 200, (m.width - m.actualBoundingBoxRight) / 200]; };
/** how much paper there is at least between the colon and the figures beside it, in letter sizes */
const FREE = .058;
/** what time it is: [hour, minutes] */
export const now2 = () => { const p = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', numberingSystem: 'latn' }).formatToParts(), v = (t) => p.find((e) => e.type === t).value; return [v('hour'), v('minute')]; };
export class Call {
  /** wake: a new picture, please */
  constructor(box, wake) {
    this.head = $('.h', box); this.past = [this.head, $('.talk0', box), $('.talk1', box)]; this.two = $('.talk2', box); this.note = $('span', this.two); this.time = $('.oclock', box); this.box = box; Object.assign(this, { wake, t: 0, on: false, timer: 0, m: 1, old: null });
    const b = $('b', this.two); this.twin = make('b', 'meant'); this.twin.setAttribute('aria-hidden', 'true'); this.twin.append(...b.cloneNode(true).childNodes); b.after(this.twin);
    /* the name once more, a letter in each of five boxes, and under each letter its sign of the time */ this.name = make('div', 'grown', box); this.name.setAttribute('aria-hidden', 'true'); this.slots = [...'Quinn'].map((c) => { const e = make('s', '', this.name), a = make('u', '', e), z = make('u', '', e); a.textContent = c; return { e, a, z, c }; }); this.slots[2].e.classList.add('dots'); this.slots[2].e.innerHTML = `<svg viewBox="0 -760 1000 885"><path/><circle cx="${DOT[0]}" r="${DOT[2]}"/></svg>`; Object.assign(this.slots[2], { stem: $('path', this.name), dot: $('circle', this.name) }); this.read();
  }
  /** what time it is, and a sign for each of the five places. An hour with one figure leaves the second one empty */
  read() { const [h, m] = now2(); if (this.said === h + m) return false; this.said = h + m; const [a, b] = $$('span', this.time); a.textContent = h; b.textContent = m; this.signs = [h[0], h[1] || '', ':', m[0], m[1]]; return true; }
  /** X: the margin, left: where the scene begins, W and V: the window. Gives the place where the pointer waits */
  lay({ X, left, W, V }) {
    this.time.style.bottom = ''; const { box } = this, o = box.getBoundingClientRect(), H = o.height /* on a phone the window is higher than this while the bars of the browser are away */, lie = (e) => { const b = e.getBoundingClientRect(); return { x: b.left - o.left + left, y: b.top - o.top, r: b.right - o.left + left, b: b.bottom - o.top }; }; for (const e of [...this.past, this.two, this.twin, this.note]) { e._ = {}; e.style.transform = 'none'; }
    const up = this.up = lie($('b', this.two)).y - lie(this.head).y /* so far all goes up in the end: the question then stands where the headline was */, foot = parseFloat(getComputedStyle(this.time).bottom), i = $('b i', this.two), em = parseFloat(getComputedStyle(i).fontSize), base = this.line(i) - up, r = document.createRange(), name = leaf(i), at = (j) => { r.setStart(name, Math.min(j, name.length)); r.setEnd(name, Math.min(j + 1, name.length)); return r.getBoundingClientRect().left - o.left + left; }, own = i.textContent.startsWith('Quinn'), x0 = at(0);
    /* the small name in the question: where it begins, on which line it stands, how far each letter is from the first */ this.small = { x: x0, y: base, em, way: [0, 1, 2, 3, 4].map((j) => (own ? (at(j) - x0) / em : .6 * j)) };
    this.tail = { x: x0 + TAIL[0] * em, y: base - TAIL[1] * em, w: TAIL[2] * em }; const under = lie($('b', this.two)).b - up; /* the small line under it leaves when the answer comes */
    /* it listens at the end of the first line of each sentence */ this.ears = this.past.slice(1).map((p) => { const q = document.createRange(); q.selectNodeContents($('b', p)); const l = [...q.getClientRects()].filter((c) => c.width > 1), a = l.filter((c) => Math.abs(c.top - l[0].top) < .4 * em), x = Math.max(...a.map((c) => c.right)) - o.left + left + .26 * em, w = Math.min(.60 * em, W - 10 - x); return { x, y: (a[0].top + a[0].bottom) / 2 - o.top - .5 * w * TALL, w }; });
    this.at = { X, left, wide: W - 2 * X, foot, room: H - foot - under - .42 * em }; Object.assign(this, { W, V, own }); this.fit(); this.show(); return this.ears[0];
  }
  /** the line on which a text stands, in the scene */
  line(e) { const p = make('s', 'base'); e.prepend(p); const y = p.getBoundingClientRect().bottom - this.box.getBoundingClientRect().top; p.remove(); return y; }
  /** the time is as large as the room under the sentence allows; and where each of its signs lies */
  fit() {
    const { time, at: { X, left, wide, foot, room }, small, box } = this; time.style.fontSize = '100px'; const s = $$('span', time), gap = parseFloat(getComputedStyle(time).letterSpacing) / 100 || 0, l = beside(time, s[0].textContent[0])[0], after = (e) => beside(time, e.textContent.at(-1))[1], colon = $('i', time); { /* a 4 reaches far to the left: the same distance for all of them. Only under the bar of a 7 the colon moves in */ const wide1 = (beside(time, ':'), pen.measureText(':').width / 200), more = (v) => Math.max(0, FREE - v - gap).toFixed(4); colon.style.margin = `0 ${more(wide1 - (DOT[0] + DOT[2]) / 1000 + beside(time, s[1].textContent[0])[0])}em 0 ${s[0].textContent.at(-1) === '7' ? -.03 : more(after(s[0]) + (DOT[0] - DOT[2]) / 1000)}em`; } const w = time.scrollWidth / 100 - gap - l - after(s[1]), size = Math.min(wide / w, room / .73); time.style.fontSize = px(size); time.style.bottom = px(foot + (this.V > this.W ? .40 : .5) * Math.max(0, room - .73 * size)) /* in the middle of what is free, a little lower in an upright window */; time.style.left = px(X - left - l * size);
    const o = box.getBoundingClientRect(), r = document.createRange(), at = (e, j) => { const text = leaf(e); r.setStart(text, j); r.setEnd(text, j + 1); return r.getBoundingClientRect().left - o.left + left; }, y = this.line(s[0]), h = s[0].textContent.length, f = this.big = { em: size, x: [at(s[0], 0), h > 1 ? at(s[0], 1) : null, at($('i', time), 0), at(s[1], 0), at(s[1], 1)], y };
    /* the name when it is as wide as the time, before it turns */ const a = beside(time, 'Q')[0], b = small.way[4] + r.getBoundingClientRect().width / 1e9 + this.last(), em = Math.min(wide / (b - a), size); f.name = { em, mid: X + (b - a) * em / 2, half: (a + b) / 2, y }; this.name.style.fontSize = px(size);
  }
  /** how wide the last letter of the name is, without the room beside it */
  last() { beside(this.time, 'n'); return pen.measureText('n').actualBoundingBoxRight / 200; }
  set(done) { this.t = done ? END : 0; this.m = 1; this.old = null; this.show(); }
  show() {
    const { t, small: S, big: B, slots, own } = this, e = soft(clamp((t - RISE) / .58)), k = soft(clamp((t - HEAR) / .46)), up = `translate3d(0,${px(-this.up * e)},0)`, gone = (1 - soft(clamp((t - RISE + .14) / .26))).toFixed(3) /* before they come to the header */, off = this.off = this.up * (1 - e); /* black is what somebody says; what was not meant for Quinn is grey again */ flag(this.past[1], 'aloud', t < NEXT1 + .24); flag(this.past[2], 'aloud', t >= NEXT1 + .24 && t < AWAY + .14); for (const p of this.past) { put(p, 'transform', up); put(p, 'opacity', gone); /* not hidden: a screen reader reads them all */ } put(this.two, 'transform', up); put(this.note, 'opacity', (1 - soft(clamp((t - GROW + .1) / .3))).toFixed(3));
    /* the black runs back from the name through the whole sentence */ put(this.twin, 'clipPath', k >= 1 ? 'none' : `inset(-.2em -.1em -.3em ${(100 - 104 * k).toFixed(2)}%)`); put(this.twin, 'visibility', k > 0 ? 'inherit' : 'hidden');
    const a = clamp((t - GROW) / BIG), N = B.name, q = soft(a); put(this.name, 'visibility', a > 0 ? 'visible' : 'hidden'); if (!a) return;
    /* it comes down out of the question and grows, a little too large at first */ const em = zoom(S.em, N.em, q) * (1 + .03 * Math.sin(Math.PI * clamp((a - .5) / .5)) ** 2), mid = mix(S.x + N.half * S.em, N.mid, soft(clamp(a / .92))), y = mix(S.y + off, N.y, 1 - (1 - clamp(a / .92)) ** 2.6), old = this.m < 1 && this.old, z = old ? soft(this.m) : 1, under = S.y + off + .17 * S.em; /* it slides out from under the word in the question, so the name never stands there twice */ put(this.name, 'clipPath', y - .80 * em < under ? `inset(${px(under)} -20% -20% -20%)` : 'none');
    slots.forEach((s, j) => {
      const o = turn((t - TURN - NEXT * j) / ROLL), x0 = mid + (S.way[j] - N.half) * em, X = B.x[j] ?? N.mid + (S.way[j] - N.half) * N.em, Y = B.y; let x = mix(x0, X, o), v = mix(y, Y, o), f = mix(em, B.em, o), r = o, from = s.c, to = this.signs[j]; if (B.x[j] === null) to = '';
      if (old) { from = old.signs[j]; r = from === to ? 1 : turn(this.m); x = mix(old.x[j] ?? X, X, z); v = mix(old.y, Y, z); f = mix(old.em, B.em, z); }
      const g = f / B.em; put(s.e, 'transform', `translate(${px(x - this.at.left - SIDE * f)},${px(v - FOOT * f)}) scale(${g.toFixed(5)})`); if (s.dot) { if (s.q !== o) { s.q = o; s.stem.setAttribute('d', drop(o)); s.dot.setAttribute('cy', (-mix(DOT[1], COLON[0], o)).toFixed(1)); } put(s.e, 'opacity', '1'); put(s.e, 'visibility', own || t >= TURN ? 'inherit' : 'hidden'); return; } if (s.a.textContent !== from) s.a.textContent = from; if (s.z.textContent !== to) s.z.textContent = to; put(s.a, 'visibility', r < 1 && (own || t >= TURN) ? 'inherit' : 'hidden'); put(s.a, 'transform', `translateY(${(-100 * r).toFixed(3)}%)`); put(s.z, 'transform', r < 1 || r > 1 ? `translateY(${(100 - 100 * r).toFixed(3)}%)` : 'none'); put(s.z, 'visibility', r > 0 ? 'inherit' : 'hidden');
    });
  }
  /** q: how far you have read through the scene; it is never behind that for long. Gives the pointer in the scene */
  step(dt, may, q) {
    this.may = may; if (may && this.t < END) this.t = Math.min(END, this.t + dt * (1 + 3 * clamp((q * END - this.t) / .4))); const { t, ears: [A, B], tail: T } = this;
    if (this.m < 1) { this.m = Math.min(1, this.m + dt / ROLL); if (this.m >= 1) this.old = null; } else if (t < TURN ? this.read() : t >= END && this.said !== now2().join('')) { /* the next minute */ if (t >= END) { this.old = { ...this.big, signs: this.signs }; this.m = 0; this.read(); } this.fit(); }
    this.show(); if (t >= END) this.timer ||= setTimeout(() => { this.timer = 0; this.on && this.wake(); }, 60040 - Date.now() % 60000);
    /* down to the second sentence, first straight, so that it touches no word; it hears its name and looks up; it turns away, a little too far; it is called, turns back and jumps */
    const down = soft(clamp((t - NEXT1) / .40)), side = soft(clamp((down - .4) / .6)), look = soft(clamp((t - NAMED) / .16)) * (1 - soft(clamp((t - AWAY) / .22))), u = Math.max(0, t - AWAY), away = u ? 1 - Math.exp(-11 * u) * (Math.cos(13 * u) + 11 / 13 * Math.sin(13 * u)) : 0, back = soft(clamp((t - HEAR + .22) / .42)), near = soft(clamp((t - HEAR + .02) / .40)), over = soft(clamp((near - .3) / .7)), w = mix(A.w, B.w, down) * (1 + .12 * look), x = mix(A.x, B.x, side) - .05 * w * look, y = mix(A.y, B.y, down) - .10 * w * look; return { x: mix(x, T.x, over), y: mix(y, T.y + this.off, near), w: mix(w, T.w, near), turn: (2.05 * away - .22 * look) * (1 - back) };
  }
  get busy() { return this.on && (this.may && this.t < END || this.m < 1); }
}
