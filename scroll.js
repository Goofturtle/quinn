// The way down the page: the wheel gets a little weight, links glide. Fingers, keys and the scroll bar stay the browser's own.
const html = document.documentElement, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = (t) => t * t * t * (t * (6 * t - 15) + 10);
const w = 10; let goal = 0, y = 0, v = 0, wheel = false, trip = null, lead = 1e9, push = 0, last = 0;
const end = () => html.scrollHeight - innerHeight, put = (p) => scrollTo({ top: p, behavior: 'instant' });
/** true while the page is under way on its own */
export const moving = () => wheel || !!trip, gliding = () => !!trip;
/** the page stops where it is */
export const halt = () => { trip = null; wheel = false; };
/** how fast the wheel may take the page along, in pixels a second. Whoever keeps turning gets further: what the page could not follow lifts this for a moment */
export const tempo = (most) => { lead = 2 * most / w; };
export function follow(where) { wheel = false; trip = { at: scrollY, where }; } // the page goes along with something else: where(dt) gives its place, or null at the end
/** glide to a place in the page; long: how many seconds that takes */
export function glide(to, long) { to = clamp(to, 0, end()); const far = Math.abs(to - scrollY); wheel = false; trip = far < 2 ? null : { from: scrollY, to, at: scrollY, t: 0, long: long || clamp(.45 + far / (1.15 * innerHeight), .8, 3.6) }; }
/** above the window the page has become shorter, unseen: it goes on from there as if nothing had happened */
export function shift(by) { y += by; goal += by; put(wheel ? y : scrollY + by); if (trip) { trip.from += by; trip.to += by; trip.at = scrollY; } }
/** where a glide leads to, or null */
export const heading = () => trip?.to ?? null;
/** one step, dt in seconds */
export function step(dt) {
  if (trip) { if (Math.abs(scrollY - trip.at) > 2.5) { trip = null; return; } if (trip.where) { const p = trip.where(dt); if (!trip) return; if (p === null) trip = null; else put(trip.at = clamp(p, 0, end())); return; } trip.t += dt / trip.long; put(trip.at = trip.from + (trip.to - trip.from) * soft(Math.min(1, trip.t))); if (trip.t >= 1) trip = null; return; } // (somebody else moved the page: then it is theirs)
  if (!wheel) return; if (Math.abs(scrollY - y) > 2.5) { wheel = false; return; } // somebody else moved the page
  const far = y - goal, k = (v + w * far) * dt, e = Math.exp(-w * dt); y = goal + (far + k) * e; v = (v - w * k) * e;
  if (Math.abs(y - goal) < .4 && Math.abs(v) < 6) { y = goal; wheel = false; } put(y);
}
/** stopped: the visitor has taken over */
export function start(wake, stopped = () => {}) {
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.shiftKey || e.defaultPrevented || !e.cancelable || visualViewport?.scale > 1.01 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); trip = null; stopped();
    if (!wheel) { goal = y = scrollY; v = 0; wheel = true; } const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), t = performance.now(); push *= Math.exp((last - t) / 400); last = t; if (d * (goal - y) < 0) goal = y; /* the other way: at once */ const want = goal + d, far = lead * (1 + 2.5 * Math.min(1, push / innerHeight)), to = clamp(want, y - far, y + far); push += Math.abs(want - to); goal = clamp(to, 0, end()); wake();
  }, { passive: false });
  const stop = () => { halt(); stopped(); }; addEventListener('touchstart', stop, { passive: true }); addEventListener('pointerdown', stop, { passive: true }); addEventListener('keydown', (e) => { if (/^(Arrow(Up|Down)|Page|Home|End|Tab|Escape| $)/.test(e.key)) stop(); });
}
