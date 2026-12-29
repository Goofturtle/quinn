// How a hand writes "Free": the middle of every stroke of the letters in the page's own font. In units of the letter size, x from where the letter begins, y up from the line it stands on
import { clamp, mix } from './kit.js';
const e = [[[.174, .262], [.30, .262], [.44, .262], [.478, .285], [.470, .350], [.440, .405], [.375, .457], [.293, .476], [.205, .455], [.135, .400], [.095, .320], [.090, .250], [.110, .165], [.160, .087], [.225, .045], [.296, .034], [.375, .048], [.435, .088], [.466, .128]]];
const HAND = { F: [[[.520, .672], [.40, .672], [.215, .672], [.150, .655], [.128, .590], [.127, .40], [.127, .034]], [[.225, .3415], [.34, .3415], [.496, .3415]]], r: [[[.128, .036], [.128, .16], [.130, .285], [.165, .380], [.225, .440], [.290, .463], [.342, .465]]], e };
const SPEED = 3.05, HOP = 5.2, WIDE = .070; // letter sizes a second while it writes, and on the way to the next stroke; and how wide it writes (from the middle to the edge)
export const WORD = 'Free';
/** the whole way of the tip, as short steps. xs: where each letter begins, size: how large they are. Gives back the second, the place (y down from the line) and whether it writes there */
export function hand(xs, size) {
  const t = [], x = [], y = [], on = []; let now = 0, last = null; const go = (P, v, writes) => { // along a line of points: it sets off softly and comes to rest softly
    const far = [0]; for (let i = 1; i < P.length; i++) far.push(far[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const all = far.at(-1), T = all / v + (writes ? 0 : .045), n = Math.max(3, Math.ceil(all / .007)); let k = 0;
    for (let i = t.length && writes ? 1 : 0; i <= n; i++) { const f = i / n, s = (writes ? mix(f, f * f * (3 - 2 * f), .5) : f * f * (3 - 2 * f)) * all; while (k < far.length - 2 && far[k + 1] < s) k++; const q = clamp((s - far[k]) / (far[k + 1] - far[k] || 1)); t.push(now + f * T); x.push(mix(P[k][0], P[k + 1][0], q) * size); y.push(-mix(P[k][1], P[k + 1][1], q) * size); on.push(writes); } now += T; };
  [...WORD].forEach((c, j) => { for (const s of HAND[c]) { const P = round(s).map(([a, b]) => [a + xs[j] / size, b]); if (last) go([last, P[0]], HOP, false); go(P, SPEED, true); last = P.at(-1); } });
  return { t, x, y, on, end: now, r: WIDE * size };
}
/** a soft line through a few points */
function round(P) { const out = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], L = Math.hypot(c[0] - b[0], c[1] - b[1]), m = (p, q, r) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1; return [(r[0] - p[0]) / l * L, (r[1] - p[1]) / l * L]; }, u = m(a, b, c), v = m(b, c, d); for (let k = 1; k <= 12; k++) { const s = k / 12, s2 = s * s, s3 = s2 * s, h = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, 3 * s2 - 2 * s3, s3 - s2]; out.push([0, 1].map((n) => h[0] * b[n] + h[1] * u[n] + h[2] * c[n] + h[3] * v[n])); } } return out; }
/** where the tip is at second s */
export function tip(H, s) { const { t, x, y } = H; if (s <= 0) return [x[0], y[0]]; if (s >= H.end) return [x.at(-1), y.at(-1)]; let a = 0, b = t.length - 1; while (a < b - 1) { const m = (a + b) >> 1; t[m] <= s ? (a = m) : (b = m); } const k = clamp((s - t[a]) / (t[b] - t[a] || 1)); return [mix(x[a], x[b], k), mix(y[a], y[b], k)]; }
