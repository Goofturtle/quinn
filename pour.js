// The letters that turn green: what every point of a line looks like at a time. It draws beside the page, in the helper (flow.js), so that the page has nothing to do with it; where a browser cannot draw there, the page does it itself
/** COOL: how long a point stays bright, in seconds; STEP: how finely the time is cut */
export const COOL = .62;
const STEP = .004, LIGHT = [[.045, 70, 236, 156], [.09, 46, 226, 140], [.18, 28, 204, 118], [.40, 15, 172, 90]], clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, bump = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t) ** 2);
export class Pour {
  /** q: the points of the line in the order in which the green reaches them; em: how big its letters are; green, grey: the colour that stays, and the one before, as three numbers each */
  constructor(canvas, q, em, green, grey) {
    this.grey = grey[2] << 16 | grey[1] << 8 | grey[0];
    canvas.width = q.W; canvas.height = q.H; this.pen = canvas.getContext('2d', { willReadFrequently: true }); this.img = this.pen.createImageData(q.W, q.H); this.dots = new Uint32Array(this.img.data.buffer); this.q = q; this.em = em;
    // what a point looks like, some time after the green has reached it
    const K = [[0, ...grey], ...LIGHT, [COOL, ...green]], N = this.N = Math.ceil(COOL / STEP) + 1;
    this.look = Uint32Array.from({ length: N }, (_, i) => { const t = i * STEP; let j = 0; while (j < K.length - 2 && t > K[j + 1][0]) j++; const f = clamp((t - K[j][0]) / (K[j + 1][0] - K[j][0])), [r, g, b] = [1, 2, 3].map((h) => Math.round(mix(K[j][h], K[j + 1][h], f))); return b << 16 | g << 8 | r; });
    
    // for every point: its column, when the green comes, and how much the letter must swell until it is inside
    this.col = Uint16Array.from(q.at, (p) => p % q.W); this.due = Float32Array.from(q.t, (t) => t / STEP); this.low = Float32Array.from(q.a, (a, i) => Math.max(a || -1e5, q.e[i] ? 255 * (.5 - q.e[i] / 16) : -1e5));
  }
  /** from the time `was` to the time t; only the points that change are touched, or all of them. shine: how far the light is that runs over a line that is done, or -1 */
  paint(was, t, shine, all) {
    const { q: { at, a, bins, W, H, end }, look, col, due, low, N, em, grey, dots: D } = this, B = bins.length - 1, i0 = all ? 0 : bins[clamp(Math.floor((Math.min(was, t) - COOL) / STEP) - 1, 0, B)], i1 = all ? at.length : bins[clamp(Math.floor(Math.max(was, t) / STEP) + 2, 0, B)]; if (i1 <= i0) return;
    const T = t / STEP, set = .5 * bump((t - end - .02) / .34); let kin = null, fit = null, x0 = W, x1 = 0;
    if (set > .01 || shine > 0) { kin = new Int16Array(W); fit = new Float32Array(W); for (let x = 0; x < W; x++) { const g = shine > 0 ? Math.max(set, bump((shine - x / em * .026) / .40)) : set; kin[x] = g > .01 ? Math.round((N - 1) * (1 - .82 * g)) : N; fit[x] = g > .01 ? 255 * .010 * em * g : 0; } }
    for (let i = i0; i < i1; i++) {
      const p = at[i], x = col[i], s = T - due[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (s < 0) { D[p] = a[i] << 24 | grey; continue; }
      let k = s < N ? s | 0 : N - 1, f = 0; if (kin) { if (kin[x] < k) k = kin[x]; f = fit[x]; }
      let v = a[i]; if (f > 5) { v = low[i] + f; v = v < 0 ? 0 : v > 255 ? 255 : v; } D[p] = v << 24 | look[k];
    }
    this.pen.putImageData(this.img, 0, 0, x0, 0, x1 - x0 + 1, H);
  }
}
