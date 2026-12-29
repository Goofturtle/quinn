// before the first paint: may the page move, and is this a Windows PC?
(r => {
  const units = CSS.supports('width', '1cqw') && CSS.supports('height', '1svh');
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches || location.search === '?still' || localStorage.motion === 'less') r.add('calm'); } catch { /* no storage: the page moves */ }
  if (!/Windows NT/.test(navigator.userAgent)) r.add('away');
  if (innerHeight && innerHeight < (innerWidth < 640 ? 460 : 340)) r.add('calm', 'low'); // a tiny window, or a page enlarged four times: the scenes would not fit
  try { const d = sessionStorage.door; if (d) { sessionStorage.removeItem('door'); if (!r.contains('calm')) { r.add('door'); document.documentElement.door = d; const at = d.split(','); if (at[2]) { r.add('pulled'); at.forEach((v, i) => document.documentElement.style.setProperty('--at-' + 'xyz'[i], v + 'px')); } } } } catch { /* no storage */ } // you come from the other page: the window begins in the colour of the sheet that was pulled in (cross.js)
  if (!r.contains('calm') && CSS.supports('clip-path', 'path("M0 0H1V1Z")') && units) { r.add('live'); setTimeout(() => r.contains('on') || document.documentElement.dataset.came || r.remove('live'), 5000); } // main.js never came: everything stands still in its place
  if (r.contains('live') && !r.contains('door') && innerWidth && !/get\.html/.test(location.pathname)) { // the first picture is paper with one open pointer in it: [x, y, width]
    const W = innerWidth, H = innerHeight, w = Math.min(W > H ? .2 * W : .52 * W, .27 * H), x = (W - .9 * w) / 2, y = .765 * H - .7 * w, p = (a, b) => `${(x + (a - 558) / 418 * w).toFixed(1)} ${(y + (b - 574) / 418 * w).toFixed(1)} `; document.documentElement.gate = [x, y, w];
    document.documentElement.style.setProperty('--cut', `path(evenodd,"M0 0H${W}V${2 * H}H0ZM${p(560, 591)}C${p(560, 580.3)}${p(572.9, 574.9)}${p(580.5, 582.5)}L${p(967.4, 969.4)}C${p(979.2, 981.2)}${p(967.4, 1000.9)}${p(951.5, 996.1)}L${p(722, 926.6)}C${p(714.7, 924.3)}${p(706.8, 927.6)}${p(703.2, 934.3)}L${p(590.1, 1145.7)}C${p(582.3, 1160.4)}${p(560, 1154.8)}${p(560, 1138.2)}Z")`); r.add('lid-on');
  }
  if (!units) addEventListener('DOMContentLoaded', () => { for (const l of document.querySelectorAll('link[rel=stylesheet]')) fetch(l.href).then(a => a.text()).then(t => { const s = document.createElement('style'); s.textContent = t.replace(/([\d.]+)cqh/g, (m, n) => n * 4 + 'px').replace(/cqw/g, 'vw').replace(/([\d.])[sl]vh/g, '$1vh'); l.replaceWith(s); dispatchEvent(new Event('resize')); }); }); // Safari 15 and older: the same sizes, measured by the window
})(document.documentElement.classList);
