// The ways of the pointer, the name cut out of the black, and the flight to a far place through the open sky
import { $$, clamp, mix, span, curve, zoom, MX, MY, ROOM } from './kit.js';
import { skim } from './fly.js';

/** a way through places on the page: [scroll, x, y, width], null = nothing to say about it there. It starts and ends at rest. (a, b): the point of the pointer that is meant, in its own widths; if not given, its corner */
export function tour(K, a = 0, b = 0) {
  const [X, Y, Z] = [1, 2, 3].map((i) => { const k = K.filter((q) => q[i] !== null); return curve(k.map((q) => q[0]), k.map((q) => (i > 2 ? Math.log(q[3]) : q[i])), true); });
  return (s) => { const w = Math.exp(Z(s)); return { x: X(s) - a * w, y: Y(s) - b * w, w }; };
}

/** the letters of the name as a hole in the black sheet. b: where they stand in their part of the page */
export function carved(b) {
  const z = b.w / 3518, letters = $$('#letters path,#letters circle').map((e) => { if (e.tagName !== 'circle') return new Path2D(e.getAttribute('d')); const [x, y, r] = ['cx', 'cy', 'r'].map((n) => +e.getAttribute(n)), p = new Path2D(); p.arc(x, y, r, 0, 7); return p; });
  return (x) => { x.save(); x.translate(b.x, b.y + 14 * z); x.scale(z, z); x.fillStyle = '#0f0'; for (const p of letters) x.fill(p); x.restore(); return true; };
}

const OUT = .50, IN = .66; // seconds: until you are in the sky, and until you are out of it
/** a far link: the pointer opens to the whole sky, and there the page changes */
export class Hop {
  constructor(root) { Object.assign(this, { root, t: -1, y: 0, there: false }); }
  get on() { return this.t >= 0; }
  to(y, id = null) { Object.assign(this, { t: OUT * this.open, y, id, there: false }); /* on the way already: then the sky closes again and opens over the new place */ this.root.classList.add('hop'); }
  /** how much of the window is sky: 0 to 1 */
  get open() { return this.there ? 1 - clamp((this.t - OUT - .05) / (IN - .05)) : clamp(this.t / OUT); }
  end() { this.t = -1; this.there = false; this.root.classList.remove('hop'); }
  step(dt) {
    if (!this.on) return; this.t += dt;
    if (!this.there && this.t >= OUT) { this.there = true; scrollTo({ top: this.y, behavior: 'instant' }); }
    if (this.t >= OUT + IN) this.end();
  }
  /** changes the picture on the way. k: the scale of the page */
  show(view, W, H, k) {
    const e = this.open, E = e * e * (3 - 2 * e), all = E > .996, p = view.ptr || { x: W / 2, y: H / 2, w: 30 * k };
    if (view.cam || view.gap) { /* already on a flight, or in the open sky */ } else if (view.ground && !all) { const [a, b, amp] = view.ground, c = view.band; view.ground = [mix(a, Math.min(a, -300), E), mix(b, Math.max(b, H + 300), E), amp * (1 - E)]; if (c) { const m = (c[1] + c[3]) / 2, h = (c[3] - c[1]) / 2 * (1 - E); view.band = h > 1 ? [c[0], m - h, c[2], m + h, Math.min(c[4], h)] : null; } if (view.ptr) view.ptr = E > .97 ? null : { ...p, x: p.x + p.w * .3 * E, y: p.y + p.w * .6 * E, w: p.w * (1 - E) }; view.speech = null; }
    else { view.ground = view.band = null; const w = zoom(p.w, .51 * Math.hypot(W, H) / ROOM, E); view.ptr = { ...p, x: mix(p.x + MX * p.w, W / 2, E) - MX * w, y: mix(p.y + MY * p.w, H / 2, E) - MY * w, w, edge: 14, depth: 10 * k * (1 - E), grow: all ? 1e5 : 0, rough: 0, plain: (p.plain || 0) * (1 - clamp(E * 8)) }; }
    if (view.gap) { view.gap[5] *= 1 - span(E, 0, .5); if (view.gap[5] < .004) view.gap = view.ptr = null; }
    /* the clouds start to rush by at once */ if (!view.cam) { view.still = true; view.centre ??= [W / 2, H / 2]; view.rush = Math.max(view.rush, .08 * (this.there ? E * E : span(e, 0, .5))); }
    if (view.bars) { /* the bars of the prices slide back out of the window before the sky reaches them */ const g = 1 - span(E, 0, .22); view.bars = view.bars.map((v, i) => (i % 4 === 2 ? v * g : v)); }
    view.whole = true; view.late *= 1 - span(E, .3, .9); for (const c of view.clouds) c[4] *= 1 - span(E, .45, .98); // for a moment you fly over the open sea of clouds: then nobody sees that the scene is another one
    const q = skim(W, H, 2 + 5 * this.t, span(E, .34, .86)); if (!view.cam) view.clouds.push(...q.clouds);
    view.pale = Math.max(view.pale, span(E, .50, .96)); { const t = span(E, .30, .96); view.air = [mix(view.air[0], q.air[0], t), mix(view.air[1], q.air[1], t)]; if (E > .5) view.mist = q.mist; else if (view.mist) view.mist = [view.mist[0], view.mist[1], view.mist[2] * (1 - 2 * E)]; }
  }
}
