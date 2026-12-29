// From one page to the other: the download page lies to the right of the website. The pointer takes the edge of the next page and pulls it in, as it pulls everything here; this page goes along.
import { trace, clamp, mix, zoom, MX, MY, ROOM } from './kit.js';
const root = document.documentElement, all = (W, H) => 1.12 * Math.hypot(W, H) / 2 / ROOM; // so wide is a pointer that covers the window
let sheet = null, along = []; const home = () => { for (const a of along) a.cancel(); along = []; }; addEventListener('pageshow', (e) => { if (e.persisted) { sheet?.remove(); sheet = null; home(); document.querySelector('.menu[open]')?.close(); } }); // you came back
const run = (long, draw, then, s) => { let from = 0; const f = (now) => { if (!s.isConnected) return; from ||= now; const t = clamp((now - from) / long); draw(t); t < 1 ? requestAnimationFrame(f) : then(); }; requestAnimationFrame(f); };
/** the next page: black, or the blue of the sky */
const lay = (night) => { sheet = Object.assign(document.createElement('div'), { className: night ? 'cross night' : 'cross' }); sheet.setAttribute('aria-hidden', 'true'); document.body.append(sheet); return sheet; };
const move = (s, a, b, long, easing) => s.animate({ transform: [`translateX(${a}%)`, `translateX(${b}%)`] }, { duration: long, easing, fill: 'both' });
const gone = (s) => { s.remove(); if (sheet === s) sheet = null; };
const PULL = 640; // milliseconds
/** the large word of the download page lies on its sheet already. Its place there: [x, y, size of the letters], by the same rules as in get.css (.hero) */
const word = () => {
  const W = root.clientWidth, rule = sheet.appendChild(document.createElement('div')); rule.style.cssText = 'position:absolute;height:100svh'; const H = rule.offsetHeight || innerHeight; rule.remove();
  const is = (q) => matchMedia(q).matches, tall = is('(max-aspect-ratio:11/10),(max-width:639.98px)'), low = !tall && H <= 520, small = is('(min-width:460px) and (max-width:639.98px) and (max-height:600px)'), f = Math.min(W / 1440, 1.5), u = Math.min(f, Math.max(.8 * f, H / 840)), side = W >= 900 || W >= 640 && !tall ? W / 2 - 680 * u : W >= 640 && W >= .65 * H ? W * 80 / 1520 : Math.max(22, .08 * W), size = Math.min((W - 2 * side) / 4.279, (tall ? 9 : low ? W < 700 ? .24 : .34 : .42) * H);
  return [(low ? (W - 4.299 * size) / 2 : side) - .068 * size, tall ? small ? 66 + .05 * H : (is('(max-aspect-ratio:11/10) and (max-width:639.98px)') ? .245 : .29) * H : low ? 56 + (H - (W < 700 ? 285 : 265) - size) / 2 : (H - 168 + Math.max(66, 92 * u) - size - Math.min(.07 * H, 60, .14 * H - 53) - 130 * Math.min(f, H / 840)) / 2, size];
};
/** e: the click; to: the address; night: to the download page */
export function cross(e, to, night) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); if (sheet) return;
  const b = e.currentTarget.getBoundingClientRect(), y = clamp(e.detail ? e.clientY : b.top + b.height / 2, 40, innerHeight - 110), s = lay(night), hand = s.appendChild(document.createElement('i')); hand.style.top = `${y.toFixed(0)}px`; hand.style.clipPath = `path("${trace(0, 0, 56)}")`; const at = night && !new URL(to, location).hash ? word() : null; if (at) { const b = s.appendChild(document.createElement('b')); b.textContent = 'Download'; Object.assign(b.style, { left: `${at[0].toFixed(1)}px`, top: `${at[1].toFixed(1)}px`, fontSize: `${at[2].toFixed(1)}px` }); }
  const way = 'cubic-bezier(.62,.03,.2,1)', far = (night ? -1 : 1) * root.clientWidth; for (const e of document.body.children) if (e !== s) along.push(e.animate({ translate: ['0px', `${far}px`] }, { duration: PULL, easing: way, fill: 'both' })); move(s, night ? 100 : -100, 0, PULL, way); setTimeout(() => { try { sessionStorage.door = at ? at.map((v) => v.toFixed(1)).join() : '1'; } catch { /* no storage: the other page is simply there */ } location.href = to; }, .88 * PULL);
  /* the other page is slow, does not come, or you have stopped it: your hand takes the sheet away, or it goes by itself */ const hands = ['wheel', 'touchstart', 'pointerdown', 'keydown'], stay = () => { clearTimeout(last); for (const k of hands) removeEventListener(k, stay, true); if (sheet !== s) return; gone(s); home(); try { sessionStorage.removeItem('door'); } catch { /* no storage */ } }, last = setTimeout(stay, 8000);
  setTimeout(() => { if (sheet === s) for (const k of hands) addEventListener(k, stay, { passive: true, capture: true }); }, 1500);
}
/** the other side. ready: when the page can be seen; then: what it does as it comes; high: it begins in the sky, so the blue is there already and only its clouds appear; if not, the sheet goes on to the right. Without it: the page is as black as the sheet was */
export function arrive(ready, then, high) {
  if (!root.classList.contains('door')) return false;
  ready.then(() => { if (high === undefined || performance.now() > 3900) { root.classList.remove('door'); then?.(); return; } /* it took too long, the blue has gone by itself (`away` in the styles) */ const s = lay(); root.classList.remove('door'); then?.(); (high ? s.animate({ opacity: [1, 0] }, { duration: 460, easing: 'ease-in-out', fill: 'both' }) : move(s, 0, 100, PULL, 'cubic-bezier(.6,.03,.2,1)')).finished.then(() => gone(s), () => gone(s)); });
  return true;
}
/** the first picture of the page: its pointer opens, and you are in the sky. wait: how long it stands there; long: how long it takes to open */
export function unveil(lid, wait, long) {
  const away = () => { root.classList.remove('lid-on'); lid.remove(); }; if (!root.classList.contains('lid-on') || !root.gate) return away(); const [x, y, w0] = root.gate, W = innerWidth, H = innerHeight, last = all(W, H);
  const slow = (t) => t - .1 * Math.tanh((t - .6) / .16), a = slow(0), b = slow(1); let more = 0, then = 0; // while its edge stands in the headline it hardly grows: that is the picture to be seen. more: you scroll already, and it opens at once
  setTimeout(() => run(long, (s0) => { const now = performance.now(); more += then ? (now - then) / long * 5 * clamp(scrollY / 60) : 0; then = now; const s = Math.min(1, s0 + more); if (s === 1) return away(); const t = (slow(s) - a) / (b - a), q = t < .5 ? 2 ** .6 * t ** 1.6 : 1 - (1 - t) * (2 - 2 ** .6 * .5 ** .6) , w = zoom(w0, last, q), k = q * q * (3 - 2 * q), X = mix(x + MX * w0, W / 2, k), Y = mix(y + MY * w0, H / 2, k); lid.style.clipPath = `path(evenodd,"M0 0H${W}V${2 * H}H0Z${trace(X - MX * w, Y - MY * w, w)}")`; }, away, lid), wait);
}
