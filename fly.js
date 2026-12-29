// The camera and the clouds. The page is a sheet of paper one step in front of the eye; the clouds hang at different depths behind it.
// Flying forward, everything grows away from one point, the near things faster than the far ones. That is all there is to it: paper, words, clouds and calendar follow the same rule.
import { clamp, mix, curve, MX, MY, TALL as HIGH_AS } from './kit.js';

const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** where the horizon lies in the window, and how high above the near clouds you are */
const level = (W, H) => H * (W < .9 * H ? .775 : .80), ALT = .075;
// above the sea hang a few clouds. Name, place and width in the window once the sky stands still, depth, mirrored, seed. The first two stand beside the words, left and right, each with a larger one farther behind it; the last one is far behind
const HIGH = [['long', .135, .115, .25, 7, 0, .7], ['three', .815, .125, .21, 7, 1, .6], ['hump', .05, .15, .37, 3.8, 0, .4], ['chain', .915, .10, .47, 4.2, 1, .33], ['low', .44, .115, .10, 14, 0, .2]], TALL = [['hump', .07, .175, .62, 3.8, 0, .4], ['chain', .86, .085, .74, 4.2, 1, .33]];

// The flight, in windows of scroll. Through the opening, until the sky stands still; then the words come, alone; and then the page goes on: they leave at the top, and the form comes from below
/** how long all of it is, where the words can be read, and from where on the page moves again */
export const FLIGHT = 1.80, READ = .98, GO = 1.10;
/** how much larger the paper is, as a power of e: the same part of it leaves the window with every step. And how far the camera has flown over the sea */
const PAPER = curve([0, .16, .32, .46, .60, .74], [0, .20, .85, 1.80, 2.85, 3.95]), DEPTH = curve([0, .16, .32, .46, .58, .72], [0, .06, .28, .62, .95, 1.1], true), Z0 = DEPTH(1), OUT = .66;
/** the pointer opens and the camera flies through it into the sky, between the two arms of the y. f: how far you are, in windows; p: the pointer; go: how far you have drifted; speed: how fast f changes, per second */
export function dive(f, p, W, H, go, speed = 0) {
  const z = DEPTH(f), c0 = [p.x + MX * p.w, p.y + MY * p.w], k = Math.exp(PAPER(f)), aside = W / 2 - c0[0], cx = c0[0] + aside * (1 - 1 / k) /* it steers: the fork comes to the middle of the window */, at = step(.20, .66, f), line = mix(p.y + .815 * HIGH_AS * p.w, level(W, H), at) /* at first it lies in the foot of the pointer, under the word */, m = [cx, line], v = Math.abs((DEPTH(f + .01) - DEPTH(Math.max(0, f - .01))) / .02 * speed), on = f < OUT;
  return { ptr: on ? { ...p, plain: 0, edge: 14, depth: 12 * (1 - step(1, 3, k)) } : ALL(W), cam: on && f > 0 ? { k, x: c0[0] - aside / k, y: c0[1] } : null, clouds: [...high(W, H, z, cx, line, go, Math.max(0, f - GO) * NEARER * H), ...bank(W, H, sea(W, H, go + z * .92, 0, m, null, 1, ALT * at, null, WHOLE))], centre: m, air: [0, line + .16 * H], mist: haze(line, H, 1), rush: clamp(v * .004, 0, .05) };
}
/** no paper any more: the whole window is sky */
export const ALL = (W) => ({ x: 0, y: 0, w: W, grow: 1e5, plain: 0, edge: 14, depth: 0 });
/** the words come from a point on the horizon, straight towards you. How large they are, how much of them is there, and how much of the small line under them */
export const come = (f) => { const p = clamp((f - .63) / (READ - .04 - .63)); return [1 / (1 + 1.5 * (1 - p) ** 2.2), step(0, .24, p), step(.72, 1, p)]; };
/** the sea in the foot of a pointer that stands on the paper */
const haze = (line, H, all) => [line, line + .42 * H, .9 * all];
/** the clouds above the sea, seen from the depth z. cx: the point the camera flies to; up: how far the page has taken them along: they are nearer than the words and go a little faster */
const NEARER = 1.1;
function high(W, H, z, cx, line, go, up) {
  const out = []; for (const [n, x, y, w, Z, flip, seed] of W < .9 * H ? TALL : HIGH) { const d = Z - z, k = (Z - Z0) / d; out.push([n, cx + (x - .5) * W * k + (Z > 9 ? 0 : .08 / Z * W * Math.sin(go * 2.2 + seed * 20)), line + (y * H - line) * k - up, w * W * k, 1, Z > 9 ? .55 : Z > 5 ? .66 : .14 + .10 * step(.6, 3, d), clamp(Math.log2(w * W * k / 520), .55, 2.4), flip, seed, 0, .42]); } return out;
}

/** you are inside, and the page moves on: sky and sea go up with it. d: how far the page has gone, in pixels; low: where the next words would stand if it had not. If the clouds reach down to them, they go up a little faster than the page */
export function inside(W, H, go, d, low = 2 * H) {
  const line = level(W, H), more = Math.max(0, 1.335 * H - low) * step(0, .8 * H, d), up = (c) => { c[2] -= d + more; return c; }; return { clouds: [...high(W, H, Z0, W / 2, line, go, (FLIGHT - GO) * NEARER * H), ...bank(W, H, sea(W, H, go + Z0 * .92, 0, [W / 2, line], null, 1, ALT, null, WHOLE))].map(up), air: [-d * .4, line + .16 * H - d * .4], mist: haze(line - d, H, 1 - step(0, .34, d / H)) };
}

/* ------------------------------------------------------------ the sky behind the page while nothing flies */
const wrap = (v, a, b) => { const n = b - a; return ((v - a) % n + n) % n + a; };
/* ---- you fly over a sea of clouds towards the horizon. It never ends: a cloud that has gone by comes again far away. None of them goes through the words or through your eye */
const SIDE = { heap: [.596, 0], low: [.339, 0], chain: [.341, 1], hump: [.427, 1], peak: [.786, 0], long: [.475, 0], strip: [.369, 0] }, WIDE = { chain: .66, low: .60, heap: .50, hump: .42, peak: .40, long: .56 }, KIND = ['heap', 'low', 'hump', 'chain', 'peak', 'low', 'heap', 'hump', 'chain', 'low', 'peak'], LONG = 8.6, NEAR = .50, part = (v) => v - Math.floor(v);
const waves = (kind) => Array.from({ length: 96 }, (_, i) => { const n = kind[i % 11], x = (part(.5 + i * .7548776662) * 2 - 1) * 2.6, r = part(i * .3819660113), w = WIDE[n] * (.92 + .40 * r), tower = Math.abs(x) > .8 && i % 3 === 0 ? .09 * r : 0; return { n, x, y: w * SIDE[n][0] / 2 + .120 + .045 * part(i * .2360679775) - tower, w, z: part(.5 + i * .5698402910) * LONG, flip: SIDE[n][1] ^ (i % 7 === 3 ? 1 : 0), seed: part(i * .137) }; }), SEA = waves(KIND), WHOLE = waves(KIND.map((n) => ({ hump: 'chain', peak: 'heap', low: 'long' })[n] || n)); // the second one has only whole clouds: when the page moves on you see its lower edge
const FAR = [['low', -.03, .16, .4, 0], ['hump', .08, .11, .1, 1], ['heap', .19, .10, .7, 0], ['chain', .31, .17, .2, 0], ['peak', .43, .07, .9, 0], ['low', .54, .17, .5, 1], ['hump', .66, .10, .3, 0], ['chain', .77, .18, .8, 1], ['heap', .89, .10, .6, 1], ['low', 1.00, .16, .2, 0]];
/** how far you have flown, t seconds after the start: fast at first, then slower and slower, and never quite still */
const FAST = 4.4, SLOW = .034, CALM = .58;
export const flown = (t) => SLOW * t + (FAST - SLOW) * CALM * 2 - ahead(t);
/** how far there is still to go until you only drift */
export const ahead = (t) => { const k = Math.max(0, t) / CALM; return (FAST - SLOW) * CALM * (2 + k) * Math.exp(-k); };
/** go: how far you have flown; c: the point you fly to; front: how much of a cloud at a distance is in front of what stands in the sea; all0: how much of the sky is there yet; alt: how high you are above it; also: [a distance, the clouds that lie there] */
export function sea(W, H, go, pad, c, front, all0 = 1, alt = 0, also = null, set = SEA) {
  const w0 = Math.max(W, 1.05 * H);
  const out = FAR.map(([n, x, w, seed, flip], i) => { const k = 30 / (30 + 7 - Math.min(7, go)), W0 = Math.max(W, w0 * .8); return [n, c[0] + (x - .5) * W0 * 1.06 * k, c[1] + (.020 + .008 * (i % 3) - w * SIDE[n][0] * .20) * w0 * k + pad, w * w0 * k, .95 * all0, .70, 0, flip, seed, 0, 1]; });
  const near = set.map((q) => ({ q, d: NEAR + LONG - part((go + q.z) / LONG) * LONG })).sort((a, b) => b.d - a.d);
  for (const { q, d } of near) { if (also && d < also[0]) { out.push(...also[1]); also = null; } const k = w0 / d, x = c[0] + q.x * k, y = c[1] + (q.y + alt) * k, w = q.w * k, all = all0 * (1 - step(LONG - 2.6, LONG + .3, d)); if (all < .004 || x + w / 2 < 0 || x - w / 2 > W || y - w * SIDE[q.n][0] / 2 > H) continue; out.push([q.n, x, y + pad, w, all, .62 * step(1.4, LONG, d), 0, q.flip, q.seed, front ? front(d) : 0, 1]); }
  if (also) out.push(...also[1]); return out;
}
/** the sky that comes down over "What leaves your PC": one whole cloud, above the pointer. name, place (parts of the window, when it has come to rest), width, haze, mirrored, seed */
/** where the things go that leave your PC */
/** line: the edge of the sky. In a wide window the cloud stands beside the headline, on a phone just over that edge, where the lane is */
/** the one sky behind the rest of the page: it stays behind when the page moves on. name, place, width (parts of the window), how fast it goes along with the page, haze, mirrored, seed */
const REST = [['chain', .22, .12, .26, .10, .42, 1, .1], ['twin', .74, .26, .24, .14, .30, 0, .5], ['long', .10, .52, .40, .20, .08, 0, .3], ['three', .84, .60, .44, .26, .02, 0, .8], ['heap', .46, .92, .34, .30, 0, 0, .6], ['bun', .60, .44, .15, .12, .34, 0, .4], ['right', .02, 1.16, .40, .34, 0, 0, .2], ['port', .78, 1.24, .38, .28, .04, 0, .9]];
export function over2(W, H, s, t, pad, strength) { const w0 = Math.max(W, .8 * H), tall = 1.35 * H; return REST.map(([n, x, y, w, par, haze, flip, seed]) => [n, wrap(x * W + t * 9 * (1 + par), -.35 * w0, W + .35 * w0), wrap(y * H - s * par, -.28 * H, tall - .28 * H) + pad, w * w0, strength, haze, 0, flip, seed]); }
/** on the way to a far place: the sea of clouds runs by below. all: how much of it is there */
export function skim(W, H, go, all) { const line = .58 * H; return { clouds: sea(W, H, go, 0, [W / 2, line], null, all, 0, null, WHOLE), air: [0, line + .16 * H], mist: haze(line, H, all) }; }
/** far away the clouds stand close together: a second row fills the gaps of the first */
function bank(W, H, all) { const far = all.splice(0, FAR.length), w0 = Math.max(W, .84 * H); return [...far, ...far.map(([n, x, y, w, a, , ...rest]) => [n, x + .055 * w0, y + .012 * w0, .92 * w, a, .56, ...rest]), ...all]; }
/** the last sky: you are above the same sea as at the start, a little nearer to it, and it is evening. The words stand in the clear air over it. e: how much of it you see already */
export function shore(W, H, t, e) {
  const line = H * ((W < .9 * H ? .69 : .765) + .16 * (1 - e) ** 2);
  return { clouds: bank(W, H, sea(W, H, 2.4 + SLOW * t + .8 * (1 - (1 - e) ** 2), 0, [W / 2, line], null, 1, .062, null, WHOLE)), air: [0, line + .16 * H], mist: haze(line, H, 1) };
}
