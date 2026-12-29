// The living sky. One small canvas lies over the still photo and lets the wind go through it; it moves to whichever window is open.
// The windows are holes in the paper: the sky behind them stays where it is while they travel and grow. There is always just one copy of the photo, so it stays as sharp as it is:
// it drifts slowly to the left, and its clouds turn a little on the way. At the first moment it is exactly the photo.
// While it lives its window has the class `lives`.
// Where a bright cloud touches the edge of a pointer it takes on some blue, so that the shape stays readable on the paper; and behind words the clouds are thin: there the clear sky of the same height shows through (all photos are clear around the middle).
const V = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}', F = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 b,a,s,o,m,n,r;uniform vec2 g;
vec2 f(vec2 p,float T){return vec2(sin(p.y*3.1+T)+sin(p.x*2.3-p.y*1.9-T*.8),sin(p.x*3.4-T*.9)+.6*sin(p.x*2.1+p.y*2.9+T*.7));}
void main(){vec2 q=b.xy+v*b.zw,p=q*a.zw;vec3 c=texture2D(t,q+a.xy*(s.xy+r.w*(f(p,s.z)-f(p,0.)))).rgb;
if(g.x+g.y>0.){vec2 w=max(max(m.xy-v,v-m.zw),0.)*r.xy,z=max(max(n.xy-v,v-n.zw),0.)*r.xy;float k=max(g.x*(1.-smoothstep(0.,1.,length(w)/r.z)),g.y*(1.-smoothstep(0.,1.,length(z)/r.z)));float y=min(q.y,.88);vec3 h=(texture2D(t,vec2(.5,y)).rgb+texture2D(t,vec2(.53,y)).rgb+texture2D(t,vec2(.56,y)).rgb)/3.;c=mix(c,h,k*smoothstep(0.,.05,c.r-h.r));}
if(s.w>0.){vec2 z=v*o.xy+o.zw;float d=min(min(z.x-2.,dot(z-vec2(22.5,8.5),vec2(-.7071,.7071))),max(dot(z-vec2(164.,352.6),vec2(.290,-.957)),dot(z-vec2(145.2,360.3),vec2(-.882,-.472)))),e=min(length(z-vec2(8.,20.)),min(length(z-vec2(400.,404.)),length(z-vec2(12.,562.))));
c=mix(c,vec3(.36,.58,.96),s.w*.9*(1.-smoothstep(30.,100.,e))*smoothstep(.22,.74,c.r));
c=mix(c,vec3(.65,.78,.97),s.w*.85*pow(clamp(1.-d/21.,0.,1.),1.4)*clamp((dot(c*c,vec3(.2126,.7152,.0722))-.34)/.3,0.,1.));}
gl_FragColor=vec4(c,1.);}`;
let gl = null, cv, U, none = false, host = null, held = null, last = 0, clock = 0, age = 0; const seen = new Set(), pics = new Map(), busy = new Set();
/** how far the eye has moved, in pixels: the sky lies behind its window */
export const eye = { x: 0, y: 0 };
/** what the open window sees, in pixels of its canvas. g: where the whole photo lies (x, y, width, height), or null: it fills the canvas; p: the pointer (x, y, width), or null; edge: how much its edge turns blue; words: the place of white words (left, top, right, bottom), or null; thin: how thin the clouds are there; words2 and thin2: the same for a second place */
export const view = { g: null, p: null, edge: 1, words: null, thin: 0, words2: null, thin2: 0 };
function begin() {
  cv = document.createElement('canvas'); cv.style.cssText = 'opacity:0;transition:opacity .5s'; gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }); if (!gl) return false;
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, V)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, F)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); gl = null; return false; }
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); U = Object.fromEntries([...'basomnrg'].map((n) => [n, gl.getUniformLocation(p, n)]));
  cv.addEventListener('webglcontextlost', () => { gl = null; none = true; close(); }); return true;
}
const close = () => { host?.classList.remove('lives'); host = null; cv?.remove(); };
function photo(img, from = img) { let t = pics.get(img); if (t) { gl.bindTexture(gl.TEXTURE_2D, t); return; } t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, from); pics.set(img, t); seen.add(img); }
/** how wide the picture really is: with several sizes to choose from, naturalWidth only says how wide it is shown */
const real = (img) => { const n = img.currentSrc.split('/').pop(); for (const e of img.parentNode.children) for (const p of (e.srcset || '').split(',')) { const [f, w] = p.trim().split(/\s+/); if (w && f.endsWith(n)) return parseInt(w, 10); } return img.naturalWidth; };
/** gets the photo of a window ready ahead of time, away from the main thread; true once it is. `wide`: how many pixels wide the whole photo is shown */
export function warm(where, wide) {
  const img = where?.querySelector('img'); if (!img) return true; img.loading = 'eager'; if (none || seen.has(img)) return true; if (!gl && !begin()) { none = true; return true; } if (busy.has(img) || !img.complete || !img.naturalWidth) return false;
  busy.add(img); const mine = age, most = Math.min(real(img), Math.ceil(wide * Math.min(devicePixelRatio, 2))), up = (b) => { if (gl && mine === age && !seen.has(img)) { try { photo(img, b); if (host) photo(held.img); } catch { none = true; } dispatchEvent(new Event('scroll')); } b.close?.(); }; // the page may be asleep by now
  fetch(img.currentSrc, { cache: 'force-cache' }).then((r) => r.blob()).then((f) => createImageBitmap(f, { resizeWidth: most, resizeHeight: Math.round(most * img.naturalHeight / img.naturalWidth), resizeQuality: 'high' })).then(up, () => up(img)); return false;
}
/** let the clouds in this window live (null: none is open) */
export function open(where, wide) {
  if (where === host || none) return; if (host) close(); if (!where || !warm(where, wide) || none) return;
  const img = where.querySelector('img'); host = where; held = { img, w: 0 }; clock = 0; cv.style.transition = 'none'; cv.style.opacity = 0; img.after(cv); photo(img);
}
export const alive = () => !!host;
/** the window has a new size: the photos are made ready again, in the size and the crop that fit it */
export function fresh() { age++; if (host) close(); if (gl) for (const t of pics.values()) gl.deleteTexture(t); pics.clear(); seen.clear(); busy.clear(); }
function size() { const w = cv.offsetWidth, h = cv.offsetHeight; if (!w || !h) return false; if (w !== held.w || h !== held.h) { held.w = w; held.h = h; const k = Math.min(Math.min(devicePixelRatio, 2), Math.sqrt(2.2e6 / (w * h))); cv.width = Math.round(w * k); cv.height = Math.round(h * k); gl.viewport(0, 0, cv.width, cv.height); } return true; }
function picture() {
  const { w, h } = held, { g, p, words, words2 } = view, [x, y, W, H] = g || [0, 0, w, h], one = Math.min(620, Math.max(280, W * .6));
  // the wind: it starts at once, goes to the end of the photo, turns round softly and comes back
  const far = W * (g ? .085 : .18), turn = clock * (w > 640 ? 5.5 : 4.4) * 2.735 / far, wind = far * (Math.sin(turn - .87) + .7643) / 1.7643, k = p ? 418 / p[2] : 0;
  gl.uniform4f(U.b, -x / W, -y / H, w / W, h / H); gl.uniform4f(U.a, 1 / W, 1 / H, W / one, H / one); gl.uniform4f(U.s, wind + eye.x, eye.y, clock * .36, p ? view.edge : 0); if (p) gl.uniform4f(U.o, w * k, h * k, -p[0] * k, -p[1] * k);
  gl.uniform2f(U.g, words ? view.thin : 0, words2 ? view.thin2 : 0); for (const [n, z] of [[U.m, words], [U.n, words2]]) if (z) gl.uniform4f(n, z[0] / w, z[1] / h, z[2] / w, z[3] / h); gl.uniform4f(U.r, w, h, .06 * (w + h), 4.5 * Math.min(1, W / 640)); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
export function draw(now) {
  if (!host || !gl || now - last < 15) return; clock += Math.min(.05, (now - last) / 1000); last = now;
  if (!held.w || held.at < now - 700) { held.at = now; if (!size()) return; }
  picture(); if (cv.style.opacity !== '1') { cv.style.transition = 'opacity .6s'; cv.style.opacity = 1; host.classList.add('lives'); }
}
/** one still picture of it, for a page without motion. `wide`: how many pixels wide the whole photo is shown; `see`: what it shows, for a canvas of this size */
export function still(where, wide, see) {
  const img = where.querySelector('img'), wait = (n) => {
    if (!warm(where, wide)) { if (n) setTimeout(wait, 80, n - 1); return; } if (none || !gl) return;
    host = where; held = { img, w: 0 }; clock = 0; cv.style.transition = 'none'; cv.style.opacity = 1; img.after(cv); photo(img);
    if (size()) { Object.assign(view, { g: null, p: null, edge: 1, words: null, thin: 0, words2: null, thin2: 0 }, see(held.w, held.h)); picture(); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); cv.replaceWith(c); where.classList.add('lives'); } host = null;
  }; wait(60);
}
