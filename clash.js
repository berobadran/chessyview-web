// From the board into the arena: the screen darkens, the two pieces burn, and a swirl takes everything away and brings the arena back.
import { fightSound } from './sound.js';
const BURN = 1350, TURN = 1050, BACK = 800, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, ease = t => t * t * (3 - 2 * t), clamp = t => Math.max(0, Math.min(1, t));
const picture = src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

// Fire as sprites: a small grid of heat that rises, cools and flickers, drawn in five flat colours.
const N = 28, SIDE = 9, UP = 34, W = N + SIDE * 2, H = N + UP + 4;
const noise = (a, b) => { let v = Math.imul(a * 374761 + b * 668265 + 13, 1274126177); v = Math.imul(v ^ v >>> 15, 2246822519); return ((v ^ v >>> 13) >>> 0) / 4294967296; };
function fire(img, gem) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data, seed = [];
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) if (d[(b * N + a) * 4 + 3] > 100) seed.push((b + UP) * W + a + SIDE);
  const g = gem.map(s => s.split(',').map(Number)), ink = [g[0], g[1], g[2], g[3], [255, 252, 236]].map(([r, v, b]) => (255 << 24 | b << 16 | v << 8 | r) >>> 0);
  const grid = foot => { let n = 0; const heat = new Float32Array(W * H), p = document.createElement('canvas'); p.width = W; p.height = H; const px = p.getContext('2d'), data = px.createImageData(W, H), out = new Uint32Array(data.data.buffer), from = foot ? seed.filter(i => Math.floor(i / W) > UP + N * .9) : seed;
    return { p, step(k) {
      n++; for (const i of from) heat[i] = Math.max(heat[i], (foot ? .78 * noise(i % W >> 2, 5) : 1) * k * (.7 + .3 * noise(i % W >> 1, n)));
      // Each cell takes the warmth from under it, a little to one side as the flames sway, and cools in patches, which tears them into tongues.
      for (let y = 0; y < H - 1; y++) { const sway = Math.sin(y / 5 + n / 2.6) * .75 + (noise(y, n) - .5); for (let a = 0; a < W; a++) { const q = Math.round(a + sway), at = (y + 1) * W + Math.max(1, Math.min(W - 2, q)), below = heat[at] * .6 + heat[at - 1] * .2 + heat[at + 1] * .2; heat[y * W + a] = Math.max(0, below - (foot ? .17 : .03 + .05 * Math.abs(a - W / 2) / (W / 2)) * (.15 + 2 * noise(a >> 1, (y + n) >> 1) ** 2)); } }
      for (let i = 0; i < out.length; i++) { const v = heat[i]; out[i] = v < .12 ? 0 : ink[v < .3 ? 0 : v < .46 ? 1 : v < .64 ? 2 : v < .84 ? 3 : 4]; } px.putImageData(data, 0, 0); } }; };
  return { back: grid(false), front: grid(true), gem: g };
}

/* pieces: up to two of { x, y, w, svg, gem }, where the squares are on the screen. board: the board itself, so the swirl can take it along.
   open() builds the arena underneath and may return a promise that says when it can be seen. */
export function clash({ pieces = [], board = null, open, done = () => {} }) {
  document.querySelector('#clash')?.remove(); const still = calm(), top = document.createElement('canvas'), X = top.getContext('2d'), z = Math.min(2, devicePixelRatio || 1); top.id = 'clash'; top.setAttribute('aria-hidden', 'true'); document.body.append(top);
  let w, h, low, lx, r, turnAt, back, dead = false, raf = 0, part = pieces.length ? 'burn' : 'turn', from = performance.now(), last = 0, snap = null, own = null;
  const cell = () => Math.max(2, Math.round(w / 170)); let k = 2;
  const size = () => { w = innerWidth; h = innerHeight; top.width = w * z; top.height = h * z; k = cell(); low = document.createElement('canvas'); low.width = Math.ceil(w / k); low.height = Math.ceil(h / k); lx = low.getContext('2d'); r = null; };
  size(); addEventListener('resize', size); for (const t of ['pointerdown', 'touchmove', 'click']) top.addEventListener(t, e => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const art = Promise.all(pieces.map(async p => { const i = await picture(p.svg); if (i) { p.img = i; p.fire = fire(i, p.gem); } }));
  // The board as it looks now, for the swirl. The rest of the page is too dark to be missed.
  const page = getComputedStyle(document.body).backgroundColor, all = board ? Promise.all([...board.querySelectorAll('piece')].filter(e => !e.classList.contains('ghost')).map(async e => { const u = getComputedStyle(e).backgroundImage.match(/^url\("(.*)"\)$/), b = e.getBoundingClientRect(); return { i: u && await picture(u[1]), x: b.left, y: b.top, w: b.width }; })) : Promise.resolve([]); let men = []; all.then(l => { men = l.filter(m => m.i && !pieces.some(p => Math.hypot(p.x - m.x, p.y - m.y) < m.w * .4)); });
  const ground = x => { x.fillStyle = page && page !== 'rgba(0, 0, 0, 0)' ? page : '#0b2a33'; x.fillRect(0, 0, w, h); const b = board.getBoundingClientRect(), s = b.width / 8; for (let i = 0; i < 64; i++) { const f = i & 7, q = i >> 3; x.fillStyle = f + q & 1 ? '#7A9E9F' : '#EEF5DB'; x.fillRect(b.left + f * s, b.top + q * s, s + .5, s + .5); } for (const m of men) x.drawImage(m.i, m.x, m.y, m.w, m.w); };
  // The dark, with a little light left around the flames, and the two pieces burning in it.
  const scene = (x, t) => {
    const dim = .84 * ease(clamp(t / 320)), hot = clamp((t - 120) / 260); x.fillStyle = `rgba(5,3,9,${dim})`; x.fillRect(0, 0, w, h);
    pieces.forEach((p, n) => { if (!p.img) return; const s = p.w * (1 + .16 * ease(hot)), a = p.x + p.w / 2, b = p.y + p.w / 2, flick = still ? 1 : .88 + .12 * Math.sin(t / 47 + n * 2), c = p.fire.gem[2], u = s / N, box = [a - s / 2 - SIDE * u, b - s / 2 - UP * u, W * u, H * u];
      x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(a, b - s * .2, 0, a, b - s * .2, s * 2.1); g.addColorStop(0, `rgba(${c},${.62 * hot * flick})`); g.addColorStop(.4, `rgba(${c},${.2 * hot * flick})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(a - s * 2.1, b - s * 2.3, s * 4.2, s * 4.2); x.restore();
      x.imageSmoothingEnabled = false; x.drawImage(p.fire.back.p, ...box); x.imageSmoothingEnabled = true; x.drawImage(p.img, a - s / 2, b - s / 2, s, s); x.imageSmoothingEnabled = false; x.drawImage(p.fire.front.p, ...box); x.imageSmoothingEnabled = true; });
  };
  const flames = t => { if (t - last > 48) { last = t; for (const p of pieces) p.fire?.[still && t > 500 ? 'none' : 'back']?.step(clamp((t - 120) / 300)); if (!still || t <= 500) for (const p of pieces) p.fire?.front.step(clamp((t - 120) / 300)); } };
  // Where every pixel lies, seen from the middle of the swirl.
  const polar = () => { const W_ = low.width, H_ = low.height, cx = W_ / 2, cy = H_ / 2; r = new Float32Array(W_ * H_); turnAt = new Float32Array(W_ * H_); const R = Math.hypot(cx, cy); for (let y = 0, i = 0; y < H_; y++) for (let a = 0; a < W_; a++, i++) { r[i] = Math.hypot(a - cx, y - cy) / R; turnAt[i] = Math.atan2(y - cy, a - cx); } back = lx.createImageData(W_, H_); own = new Uint32Array(back.data.buffer); };
  const glow = () => { const g = pieces.length ? pieces.map(p => p.gem) : [['60,10,10', '150,30,16', '240,96,30', '255,190,90', '255,240,200']]; return g.map(l => l.slice(1, 4).map(s => { const [a, b, c] = s.split(',').map(Number); return (255 << 24 | c << 16 | b << 8 | a) >>> 0; })); }, edge = glow(), DARK = (255 << 24 | 9 << 16 | 4 << 8 | 6) >>> 0;
  // Three arms wind in and close over the picture, or unwind and give the next one free. t runs from 0 to 1.
  function swirl(t, out, spin) {
    if (!r) polar(); const n = r.length, W_ = low.width, H_ = low.height, cx = W_ / 2, cy = H_ / 2, R = Math.hypot(cx, cy); let src = null;
    if (!out && board) { lx.setTransform(1 / k, 0, 0, 1 / k, 0, 0); ground(lx); scene(lx, 5000); lx.setTransform(1, 0, 0, 1, 0, 0); src = new Uint32Array(lx.getImageData(0, 0, W_, H_).data.buffer); }
    const e = ease(t), reach = out ? e * 1.5 - .25 : 1.28 - e * 1.55, wind = out ? (1 - e) * 5 : e * 9;
    for (let i = 0; i < n; i++) {
      const q = r[i], th = turnAt[i], arm = Math.sin(3 * th + q * 13 - spin * 7) * .17 + Math.sin(7 * th - q * 21 + spin * 4) * .035, d = out ? q - reach - arm : reach + arm - q;   // under nought: free when it opens, dark when it closes
      const dark = out ? d > 0 : d < 0, near = Math.abs(d);
      if (dark) { own[i] = near < .055 && (reach > -.2) ? edge[(Math.floor((th + 3.15) * 3 / 6.3) & 1) % edge.length][near < .014 ? 2 : near < .032 ? 1 : 0] : DARK; continue; }
      if (!src) { own[i] = 0; continue; }
      const f = (1 - q) * (1 - q) * wind + e * 2.2, a = th + f, q2 = q * (1 + e * .9) * R, sx = cx + Math.cos(a) * q2 | 0, sy = cy + Math.sin(a) * q2 | 0; own[i] = sx < 0 || sy < 0 || sx >= W_ || sy >= H_ ? DARK : src[sy * W_ + sx];
    }
    lx.putImageData(back, 0, 0); X.imageSmoothingEnabled = false; X.drawImage(low, 0, 0, low.width * k, low.height * k); X.imageSmoothingEnabled = true;
  }
  const black = a => { X.fillStyle = `rgba(6,4,9,${a})`; X.fillRect(0, 0, w, h); };
  // While the fighters are still loading, embers keep turning in the dark.
  const wait = t => { black(1); if (still) return; for (let i = 0; i < 90; i++) { const q = i / 90, a = q * 7 + (i % 3) * 2.094 + t / 260, d = q * Math.min(w, h) * .36, g = edge[i % edge.length][i % 3], s = k * (1 + (i % 4 === 0)); X.fillStyle = `rgba(${g & 255},${g >> 8 & 255},${g >> 16 & 255},${.9 - q * .8})`; X.fillRect(Math.round((w / 2 + Math.cos(a) * d) / k) * k, Math.round((h / 2 + Math.sin(a) * d) / k) * k, s, s); } };
  const next = p => { part = p; from = performance.now(); };
  const loop = now => {
    if (dead) return; raf = requestAnimationFrame(loop); const t = now - from; X.setTransform(z, 0, 0, z, 0, 0);
    if (part === 'burn') { X.clearRect(0, 0, w, h); flames(t); scene(X, t); if (t > BURN) { next('turn'); fightSound('swirl'); } }
    else if (part === 'turn') { const long = still ? 280 : TURN; X.clearRect(0, 0, w, h); if (still) { if (pieces.length) scene(X, 5000); black(clamp(t / long)); } else { last -= 0; flames(now); if (pieces.length && t < 130) { scene(X, 5000); X.globalAlpha = clamp(t / 130); } swirl(clamp(t / long), false, t / 1000); X.globalAlpha = 1; } if (t >= long) { next('wait'); wait(0); let ok = false; const go = () => { if (!ok && !dead) { ok = true; next('back'); } }; Promise.resolve(open()).then(go, go); setTimeout(go, 7000); } }
    else if (part === 'wait') wait(t);
    else { const long = still ? 280 : BACK; X.clearRect(0, 0, w, h); if (still) black(1 - clamp(t / long)); else swirl(clamp(t / long), true, 1.05 + t / 1000); if (t >= long) { close(); done(); } }
  };
  function close() { if (dead) return; dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); top.remove(); }
  art.then(() => { if (dead) return; from = performance.now(); if (pieces.length) fightSound('ignite'); else fightSound('swirl'); raf = requestAnimationFrame(loop); });
  return { close, get part() { return dead ? '' : part; } };
}
