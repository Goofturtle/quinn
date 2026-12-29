// Works beside the page, so that nothing stutters: how does green get through the letters of a line, if it runs inside their strokes like water in a pipe? For every point of the line: when it arrives there, and how far outside the letter the point lies
import { Pour } from './pour.js';
const pours = []; // the lines that this helper draws itself
/** the way from the seeds to every point of the shape: 5 for a step to the side, 7 for one across a corner. from: where the count begins */
function run(ink, w, h, seeds, dist, from) {
  const B = []; let last = from; const push = (p, d) => { if (dist[p] >= 0 && dist[p] <= d) return; dist[p] = d; (B[d] ??= []).push(p); }; for (const p of seeds) push(p, from);
  for (let d = from; d < B.length; d++) { const L = B[d]; if (!L) continue; for (const p of L) { if (dist[p] !== d) continue; last = d; const x = p % w, y = (p / w) | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (ink[q] && q !== p) push(q, d + (i && j ? 7 : 5)); } } B[d] = null; }
  return last;
}
/** the big word, written by the pointer: when its tip has covered a point (r: how wide it writes) */
function written({ i, id, W, H, far, a, hand: { t, x, y, on, r, speed } }) {
  const n = W * H, T = new Float32Array(n).fill(-1), ink = []; for (let p = 0; p < n; p++) if (a[p] > 96) ink.push(p);
  // a point belongs to the stroke whose middle is nearest to it, and it is covered as soon as the round tip on that stroke reaches it
  const near = new Float32Array(n).fill(1e9); let begun = 0; for (let k = 0; k < t.length; k++) { if (!on[k]) continue; if (!on[k - 1]) begun = t[k]; for (let Y = Math.max(0, Math.ceil(y[k] - r)); Y <= Math.min(H - 1, y[k] + r); Y++) for (let X = Math.max(0, Math.ceil(x[k] - r)); X <= Math.min(W - 1, x[k] + r); X++) { const p = Y * W + X, d = Math.hypot(X - x[k], Y - y[k]); if (d <= r && d < near[p]) { near[p] = d; T[p] = Math.max(begun, t[k] - Math.sqrt(r * r - d * d) / speed); } } }
  // what the pen has not covered (a corner) fills from beside it; then the same just outside the letters, for their soft edges
  const spread = (from, may, slow) => { const best = new Float32Array(n).fill(1e9), B = [from.slice()]; for (const p of from) best[p] = 0; for (let d = 0; d < B.length; d++) for (const p of B[d] || []) { if (Math.round(best[p] * 5) !== d) continue; const X = p % W, Y = (p / W) | 0; for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const u = X + k, v = Y + j; if (u < 0 || v < 0 || u >= W || v >= H || !(k || j)) continue; const o = v * W + u, e = (d + (k && j ? 7 : 5)) / 5; if (!may(o, e) || best[o] <= e) continue; best[o] = e; T[o] = T[p] + slow / speed * (k && j ? 1.4 : 1); (B[Math.round(e * 5)] ??= []).push(o); } } };
  const full = (p) => a[p] > 96; spread(ink.filter((p) => T[p] >= 0), (p) => full(p) && T[p] < 0, 1); for (let p = 0; p < n; p++) if (!full(p)) T[p] = -1; spread(ink, (p, e) => !full(p) && e <= far, 0);
  const map = new Float32Array(n); for (let p = 0; p < n; p++) { let s = 0, k = 0; if (T[p] >= 0) for (let j = -1; j < 2; j++) for (let u = -1; u < 2; u++) { const v = T[p + j * W + u]; if (v >= 0 && Math.abs(v - T[p]) < .05) { s += v; k++; } } map[p] = k ? s / k : 99; } postMessage({ i, id, W, H, map }, [map.buffer]);
}
onmessage = ({ data: q }) => {
  if (q.draw >= 0) { const l = pours[q.draw]; if (l?.id !== q.id) return; l.paint(q.was, q.t, q.shine, q.all); if (q.tell) postMessage({ i: q.draw, id: q.id, shown: true }); return; }
  if (q.hand) { written(q); return; }
  const { W, H, size, far } = q, A = new Uint8Array(W * H), E = new Uint8Array(W * H).fill(255), T = new Float32Array(W * H).fill(-1); let end = 0;
  for (const { x: X0, w, a, way, t0, mid, takes } of q.letters) {
    const n = w * H, ink = new Uint8Array(n), dist = new Int32Array(n).fill(-1), all = []; let y0 = H, y1 = 0; for (let p = 0; p < n; p++) if (a[p] > 96) { ink[p] = 1; all.push(p); const y = (p / w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (!all.length) continue;
    const m = mid >= 0 ? mid : (y0 + y1) / 2, cost = { bl: (x, y) => x - .9 * y, tl: (x, y) => x + .9 * y, l: (x, y) => x + .9 * Math.abs(y - m), x: (x, y) => x + .05 * y }[way]; let best = 1e9; for (const p of all) best = Math.min(best, cost(p % w, (p / w) | 0));
    let long = run(ink, w, H, all.filter((p) => cost(p % w, (p / w) | 0) < best + 1.5), dist, 0); const body = long || 1; for (let left = all.filter((p) => dist[p] < 0); left.length; left = left.filter((p) => dist[p] < 0)) { const low = Math.max(...left.map((p) => (p / w) | 0)); long = run(ink, w, H, left.filter((p) => ((p / w) | 0) === low), dist, Math.round(body + .10 * size * 5)); }
    // outside the letter: as far as it can swell. Every point there belongs to the nearest point of the letter
    const out = new Int32Array(n).fill(-1), home = new Int32Array(n), B = [all.slice()]; for (const p of all) { out[p] = 0; home[p] = p; } for (let d = 0; d < B.length; d++) { const L = B[d]; if (!L) continue; for (const p of L) { if (out[p] !== d) continue; const x = p % w, y = (p / w) | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= H || !(i || j)) continue; const r = Y * w + X, e = d + (i && j ? 7 : 5); if (e > far * 5 || out[r] >= 0 && out[r] <= e) continue; out[r] = e; home[r] = home[p]; (B[e] ??= []).push(r); } } }
    const time = takes || .11 + .062 * long / 5 / size; for (let p = 0; p < n; p++) { if (out[p] < 0) continue; const x = X0 + p % w, y = (p / w) | 0; if (x < 0 || x >= W) continue; const P = y * W + x, t = t0 + time * (dist[home[p]] / long) ** 1.12; if (a[p] > A[P]) A[P] = a[p]; const q = home[p], e = out[p] ? Math.round(16 * Math.max(0, Math.hypot(p % w - q % w, y - ((q / w) | 0)) + .5 - a[q] / 255)) : 0; if (e < E[P]) { E[P] = Math.min(254, e); T[P] = t; if (t > end) end = t; } }
  }
  // in the order in which the green comes; bins: how many points it has reached every 4 thousandths of a second
  const bins = new Uint32Array(Math.ceil(end / .004) + 3); let N = 0; for (let p = 0; p < T.length; p++) if (T[p] >= 0) { bins[(T[p] / .004 | 0) + 1]++; N++; } for (let i = 1; i < bins.length; i++) bins[i] += bins[i - 1]; const next = bins.slice(), at = new Uint32Array(N), t = new Float32Array(N), a = new Uint8Array(N), e = new Uint8Array(N); for (let p = 0; p < T.length; p++) if (T[p] >= 0) { const k = next[T[p] / .004 | 0]++; at[k] = p; t[k] = T[p]; a[k] = A[p]; e[k] = E[p]; }
  if (q.canvas) { pours[q.i] = Object.assign(new Pour(q.canvas, { W, H, at, t, a, e, bins, end }, size, q.green, q.grey), { id: q.id }); postMessage({ i: q.i, id: q.id, end }); return; }
  postMessage({ i: q.i, id: q.id, W, H, at, t, a, e, bins, end }, [at.buffer, t.buffer, a.buffer, e.buffer, bins.buffer]);
};
