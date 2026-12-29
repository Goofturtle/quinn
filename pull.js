// What leaves your PC, and what stays. The lower edge of the sky is a string: the pointer takes it by its tip and pulls it down over three lines, one after the other. The fourth line is your voice. There the string only stretches, slips off the tip and springs back.
import { clamp, mix, soft, AY } from './kit.js';

/** the points of the string, and its steps in seconds */
const N = 256, STEP = 1 / 1500;
/** in seconds: one pull, with the short rest before it; the stretch over your voice; the way to the place where the pointer stays */
const BEAT = .86, WAIT = .16, HARD = 1.10, HOME = .85, SLIP = 3 * BEAT + HARD, END = SLIP + HOME;
/** how fast it swings, how soon that dies away, and how much it dislikes sharp folds */
const SWING = 15, DRAG = 5.6, FOLD = 260, LAG = 8;
export class Pull {
  constructor() { this.y = new Float32Array(N); this.v = new Float32Array(N); this.data = new Float32Array(N); this.t = this.low = this.spare = 0; this.still = true; }
  /** levels: where the edge lies before, and under each of the three lines; deep: how far it can be stretched over the fourth; x, w: where the pointer holds it, and its width; home: where the pointer stays; wide: how far a pull is felt to both sides; W: the window. Gives the place where the pointer begins */
  lay(o) { Object.assign(this, o); this.set(this.t > 0); return this.hand; }
  /** nothing yet, or all done */
  set(done) { this.t = done ? END : 0; this.low = this.levels[done ? 3 : 0]; this.y.fill(this.low); this.v.fill(0); this.data.fill(0); this.spare = 0; this.still = true; this.edge = this.low; this.place(); }
  get told() { return this.t >= SLIP; }
  /** the pointer at this moment, and how low it holds the edge */
  place() {
    const { t, levels: L, x, w, deep, home } = this, hook = (AY + .20) * w; if (t >= SLIP) { const f = clamp((t - SLIP) / HOME), e = soft(f), y = L[3] + deep - hook; this.hand = { x: mix(x, home[0], e), y: mix(y, home[1], e) + .42 * w * Math.sin(Math.PI * f) * (1 - f) ** 1.5, w }; return; }
    const i = Math.min(3, Math.floor(t / BEAT)), u = t - i * BEAT - WAIT; if (i < 3) this.edge = mix(L[i], L[i + 1], soft(clamp(u / (BEAT - WAIT - .05)))); else { /* it gets harder and harder */ const f = clamp(u / (HARD - WAIT - .10)); this.edge = L[3] + deep * Math.sin(Math.PI / 2 * f) ** 1.3 + .014 * w * Math.sin(t * 74) * clamp((f - .6) / .4); }
    this.hand = { x, y: this.edge - hook, w };
  }
  /** q: how far you have read through the scene; it is never behind that for long. out: the pointer has gone on, the edge comes along by itself */
  step(dt, q, out) {
    const { y, v, data, levels: L, W } = this, was = this.edge; if (this.t < END) { this.t = Math.min(END, this.t + dt * (1 + 3 * clamp((out ? 1 : q * SLIP - this.t) / .4))); this.place(); } const held = this.t < SLIP && !out, goal = this.t < 3 * BEAT && !out ? this.edge : L[3];
    const c = SWING * N * this.wide / W, cc = c * c, j = clamp((this.x + .10 * this.w) / W * N - .5, 1, N - 3), a = Math.floor(j); this.spare += dt; const n = Math.floor(this.spare / STEP); this.spare -= n * STEP;
    for (let k = 1; k <= n; k++) {
      this.low += (goal - this.low) * LAG * STEP; const low = this.low; let y0 = y[0], v0 = v[0];
      for (let i = 0; i < N; i++) { const y1 = y[i], v1 = v[i], y2 = i < N - 1 ? y[i + 1] : y1, v2 = i < N - 1 ? v[i + 1] : v1; v[i] = v1 + (cc * (y0 - 2 * y1 + y2) - SWING * SWING * (y1 - low) - DRAG * v1 + FOLD * (v0 - 2 * v1 + v2)) * STEP; y0 = y1; v0 = v1; } for (let i = 0; i < N; i++) y[i] += v[i] * STEP;
      if (held) { const e = mix(was, this.edge, k / n), s = (this.edge - was) / Math.max(dt, .001); y[a] = y[a + 1] = e; v[a] = v[a + 1] = s; }
    }
    let far = 0; for (let i = 0; i < N; i++) { data[i] = y[i] - this.low; far = Math.max(far, Math.abs(data[i]), Math.abs(v[i]) * .03); } this.still = this.t >= END && far < .06 && Math.abs(goal - this.low) < .06; if (this.still) this.set(true);
  }
}
