// Small tools for both pages.
export const $ = (q, p = document) => p.querySelector(q), $$ = (q, p = document) => [...p.querySelectorAll(q)];
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, zoom = (a, b, t) => a * (b / a) ** t, soft = (t) => t * t * t * (t * (6 * t - 15) + 10), span = (v, a, b) => soft(clamp((v - a) / (b - a))), px = (v) => `${v.toFixed(2)}px`;
export const make = (name, kind, into) => { const e = document.createElement(name); e.className = kind; into?.append(e); return e; };
export const draws = (name, set, into) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); for (const k in set) e.setAttribute(k, set[k]); into?.append(e); return e; };
export const box = (e, o) => { const a = e.getBoundingClientRect(), b = o.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height, r: a.right - b.left, b: a.bottom - b.top }; };
/** the two layouts: a computer, a tablet and anything lying down, or a phone. The same line stands in style.css, get.css and index.html */
export const big = matchMedia('(min-width:900px),(min-width:640px) and (min-aspect-ratio:13/20)');
let ruler; /** --u and --g of style.css in pixels */
export const units = () => { ruler ??= make('i', 'ruler', $('.page')); const r = ruler.getBoundingClientRect(); return { wide: big.matches, u: r.width / 100, g: r.height / 100 }; };
/** writes a style only when it changes */
export const put = (e, k, v) => { const m = e._ ??= {}; if (m[k] !== v) { m[k] = v; e.style[k] = v; } }, flag = (e, k, v) => { const m = e._ ??= {}; if (m[`.${k}`] !== v) { m[`.${k}`] = v; e.classList.toggle(k, v); } };
/** goes to its goal and never past it */
export class Ease { constructor(w, x = 0) { this.w = w; this.x = x; this.v = 0; this.to = x; } go(dt, w = this.w) { const far = this.x - this.to, k = (this.v + w * far) * dt, e = Math.exp(-w * dt); this.x = this.to + (far + k) * e; this.v = (this.v - w * k) * e; return this.x; } set(x) { this.x = this.to = x; this.v = 0; } get still() { return Math.abs(this.x - this.to) < .05 && Math.abs(this.v) < .5; } }

/** smooth curve through points, never past them; `rest`: it leaves the first and reaches the last standing still */
export function curve(X, Y, rest) { const n = X.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m.push(rest ? 0 : d[0]); for (let i = 1; i < n - 1; i++) { const p = X[i] - X[i - 1], q = X[i + 1] - X[i], a = 2 * q + p, b = q + 2 * p; m.push(d[i - 1] * d[i] <= 0 ? 0 : (a + b) / (a / d[i - 1] + b / d[i])); } m.push(rest ? 0 : d[n - 2]); return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, s = 1 - t; return (1 + 2 * t) * s * s * Y[i] + t * s * s * h * m[i] + t * t * (3 - 2 * t) * Y[i + 1] - t * t * s * h * m[i + 1]; }; }
/* ------------------------------------------------------------ the pointer: its outline in units of its own width */
const OUT = [['M', 560, 591], ['C', 560, 580.3, 572.9, 574.9, 580.5, 582.5], ['L', 967.4, 969.4], ['C', 979.2, 981.2, 967.4, 1000.9, 951.5, 996.1], ['L', 722, 926.6], ['C', 714.7, 924.3, 706.8, 927.6, 703.2, 934.3], ['L', 590.1, 1145.7], ['C', 582.3, 1160.4, 560, 1154.8, 560, 1138.2]].map(([c, ...n]) => [c, n.map((v, i) => (v - (i % 2 ? 574 : 558)) / 418)]);
export const trace = (x, y, w) => { let s = ''; for (const [c, n] of OUT) { s += c; for (let i = 0; i < n.length; i += 2) s += `${(x + n[i] * w).toFixed(1)} ${(y + n[i + 1] * w).toFixed(1)} `; } return s + 'Z'; }, cut = (x, y, w) => `path("${trace(x, y, w)}")`;
export const TALL = 583 / 418, AX = .024, AY = .071, MX = .234, MY = .555, ROOM = .222; // where the line ends in it; its middle, and how far that is from its edge
/** the small pointer as a drawing */
export const pointer = (into, first) => { const s = draws('svg', { class: 'ptr', viewBox: '558 574 418 583', 'aria-hidden': 'true' }); draws('use', { href: '#p', x: 558, y: 574, width: 418, height: 583 }, s); first ? into.prepend(s) : into.append(s); return s; };
/** the bar on top goes away while you read on, and comes back when you turn round. s: where the page is; d: how far it just moved; from: where the bar gets its own ground */
export const topbar = (bar, s, d, from) => { if (s < 24) flag(bar, 'up', false); else if (Math.abs(d) > .5) flag(bar, 'up', d > 0); flag(bar, 'solid', s > from); };
/** the same for a page that stands still */
export const stillbar = (bar, from) => { let was = scrollY; const roll = () => { topbar(bar, scrollY, scrollY - was, from()); was = scrollY; }; document.documentElement.classList.add('still'); addEventListener('scroll', roll, { passive: true }); roll(); };
/** the focus comes back together with the window: nobody went there */
let left = null; addEventListener('blur', () => { left = document.activeElement; }); addEventListener('focus', () => setTimeout(() => { left = null; })); export const returning = () => !!left && left === document.activeElement;
/** a fresh visit, not a reload or a way back: only then the address decides where the page opens */
export const visit = () => !/reload|back_forward/.test(performance.getEntriesByType('navigation')[0]?.type);
/** waits until the page has a size (a tab in the background may have none) */
export const sized = () => new Promise((ok) => { const look = () => { if (!innerHeight || !document.documentElement.clientWidth) return; removeEventListener('resize', look); ok(); }; addEventListener('resize', look); look(); });
/** the switches for the motion: "Stop the motion" / "Start the motion" */
/** below 900 px the links of the header are behind one word: a sheet of sky opens from it */
export function menu(bar) {
  if (!window.HTMLDialogElement) return; const word = (text, kind, into) => Object.assign(make('button', kind, into), { type: 'button', textContent: text }), more = word('Menu', 'more', $('.bar-in', bar)), d = make('dialog', 'menu', document.body), head = make('div', 'bar-in', d); more.setAttribute('aria-haspopup', 'dialog'); d.setAttribute('aria-label', 'Menu'); head.append($('.logo svg', bar).cloneNode(true)); word('Close', 'more', head); d.append($('nav', bar).cloneNode(true)); const foot = make('div', 'foot', d), get = $('.btn', bar);
  foot.append(get ? get.cloneNode(true) : Object.assign(make('a', 'btn'), { href: '#file', textContent: 'Get the beta' })); word('', 'calm', foot).dataset.calm = ''; $('.calm', foot).hidden = true; more.addEventListener('click', () => d.showModal()); d.addEventListener('click', (e) => { if (e.target.closest('a,.more') && !$('body>.cross')) d.close(); }); /* on the way to the other page it slides along (cross.js) */ d.addEventListener('wheel', (e) => { e.stopPropagation(); if (d.scrollHeight <= d.clientHeight) e.preventDefault(); }, { passive: false }); /* the wheel moves the menu, not the page behind it */ matchMedia('(min-width:900px)').addEventListener('change', () => d.close());
}
/** where in the page you are, in words that hold for the moving and the still page: a section, and how far into it */
const PLACES = 'main section[id],main section[id] ~ section[id],.end';
export const spot = () => { let q = null; for (const e of $$(PLACES)) { const b = e.getBoundingClientRect(); if (b.top <= innerHeight * .4) q = [e.id || 'end', clamp((innerHeight * .4 - b.top) / b.height)]; } return q; };
/** the place that was kept when the motion was switched: read once */
export const kept = () => { try { const q = JSON.parse(sessionStorage.spot || 'null'); sessionStorage.removeItem('spot'); if (q) { history.scrollRestoration = 'manual'; const back = () => { history.scrollRestoration = 'auto'; }, soon = () => setTimeout(back, 800); addEventListener('pagehide', back); addEventListener('click', (e) => { if (e.target.closest?.('a')) back(); }, true); document.readyState === 'complete' ? soon() : addEventListener('load', soon); } /* the other page has another length: the browser's own memory would be wrong. Once the page stands, it may remember again: Back needs it */ return q; } catch { return null; } };
/** the window has become too low for the moving scenes and stays so, or is high enough again: then the other page, at the same place. On a phone only turning it counts, not the bars of the browser */
export function roomy() {
  const r = document.documentElement.classList, hand = matchMedia('(pointer: coarse)').matches; let rest, w = innerWidth; addEventListener('resize', () => { if (hand && w === innerWidth) return; w = innerWidth; clearTimeout(rest); rest = setTimeout(() => { const few = innerWidth < 640 ? 460 : 340; if (!innerHeight || !(r.contains('on') ? innerHeight < few : r.contains('low') && innerHeight > few + 60)) return; try { sessionStorage.spot = JSON.stringify(spot()); } catch { /* no storage: you start where the browser puts you */ } location.reload(); }, 1500); });
}
export function motion(calm) {
  const r = document.documentElement.classList, text = calm ? 'Start the motion' : 'Stop the motion'; if (location.search === '?still') try { localStorage.probe = 1; localStorage.removeItem('probe'); } catch { for (const a of $$('a[href^="get.html"],a[href^="./"]')) a.search = '?still'; } /* where nothing can be stored the wish goes along in the address. With storage ?still is only the way out when the graphics fail, and the other page may move */ if (matchMedia('(prefers-reduced-motion: reduce)').matches || r.contains('low') || !calm && !r.contains('live')) return; // nothing to switch
  addEventListener('pageshow', (e) => { try { if (e.persisted && location.search !== '?still' && (localStorage.motion === 'less') !== calm) location.reload(); } catch { /* no storage: the address says it */ } }); // you come back to a page that was put away before you switched
  for (const b of $$('[data-calm]')) { b.hidden = false; b.textContent = text; b.addEventListener('click', () => { try { sessionStorage.spot = JSON.stringify(spot()); } catch { /* no storage: you start where the browser puts you */ } let kept = location.search !== '?still'; try { localStorage.motion = calm ? 'full' : 'less'; } catch { kept = false; } kept ? location.reload() : location.assign(location.pathname + (calm ? '' : '?still')); }); } // without storage the address keeps it
}
/** the text inside: a translated page has wrapped it once or twice */
export const leaf = (e) => { while (e.firstChild) e = e.firstChild; return e; };
