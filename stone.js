// Lettering cut from stone and bone, pixel by pixel. Letters: Metal Mania by Open Window, SIL Open Font License 1.1.
import { source } from './art.js';
let ready = false; const waiting = new Set(), F = 'ArenaLetters';
const load = (n = 0) => { try { const f = new FontFace(F, `url(${source('letters.woff2')})`); f.load().then(() => { document.fonts.add(f); ready = true; cut.clear(); for (const w of waiting) w(); waiting.clear(); }, () => { if (n < 3) setTimeout(load, 1500, n + 1); }); } catch { /* the plain letters do */ } };
const KIND = { bone: ['#fffbe8', '#e9dcb8', '#a98f62'], gold: ['#fff6c8', '#ffce58', '#b8641c'], blood: ['#ffd9b8', '#f0603a', '#8e1a14'], ash: ['#b9b1a4', '#958c80', '#6b6259'] }, cut = new Map();
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), noise = (a, b) => { let n = Math.imul(a * 73 + b * 1289 + 7, 2246822519); return ((n ^ n >>> 13) >>> 0) / 4294967296; };

// Gives a shape light from above, a dark edge and a shadow. on(x, y) says where the shape is; colour(x, y) may give it a colour of its own.
function chisel(w, h, on, kind, colour) {
  const c = document.createElement('canvas'); c.width = w + 3; c.height = h + 3; const x = c.getContext('2d'), d = x.createImageData(w + 3, h + 3), k = KIND[kind].map(rgb), put = (a, b, q, o = 255) => { const i = (b * (w + 3) + a) * 4; d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; d.data[i + 3] = o; };
  for (let b = 0; b < h + 3; b++) for (let a = 0; a < w + 3; a++) { const u = a - 1, v = b - 1;
    if (on(u, v)) { const own = colour?.(u, v), t = v / Math.max(1, h - 1); let q = own || k[1].map((z, i) => z + (k[2][i] - z) * Math.max(0, t * 1.5 - .5)); if (!own) { if (!on(u, v - 1)) q = k[0]; else if (!on(u, v + 1)) q = k[2]; else if (noise(u, v) > .9) q = q.map(z => z * .78); } put(a, b, q); }
    else if (on(u - 1, v) || on(u + 1, v) || on(u, v - 1) || on(u, v + 1) || on(u - 1, v - 1)) put(a, b, [10, 7, 10]); else if (on(u - 1, v - 2) || on(u - 2, v - 1)) put(a, b, [10, 7, 10], 170); }
  x.putImageData(d, 0, 0); return c;
}
// A line of letters as a small picture. size counts the picture's own pixels.
export function carve(text, size, kind = 'bone') {
  if (!ready && !waiting.size) { waiting.add(() => {}); load(); }
  const key = text + '|' + size + kind; let c = cut.get(key); if (c) return c; if (cut.size > 400) cut.clear();
  const m = document.createElement('canvas'), x = m.getContext('2d', { willReadFrequently: true }), font = `${size}px ${F},Lexend,sans-serif`; x.font = font; const w = m.width = Math.max(1, Math.ceil(x.measureText(text).width) + 2), h = m.height = Math.ceil(size * 1.24); x.font = font; x.fillStyle = '#fff'; x.fillText(text, 1, Math.round(size * .94)); const d = x.getImageData(0, 0, w, h).data;
  c = chisel(w, h, (a, b) => a >= 0 && b >= 0 && a < w && b < h && d[(b * w + a) * 4 + 3] > 112, kind); cut.set(key, c); return c;
}
const copy = c => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; };
const sized = (c, px) => { const r = Math.min(4, devicePixelRatio || 1), q = Math.max(1, Math.round(px * r)) / r; c.style.width = c.width * q + 'px'; c.style.height = c.height * q + 'px'; c.setAttribute('aria-hidden', 'true'); return c; };
// The same as an element. A screen reader reads the text itself.
export function carved(h, tag, text, size, kind = 'bone', px = 1.5, props = {}) {
  const read = h('span', { class: 'said' }, text), e = h(tag, { ...props, class: 'carved ' + (props.class || '') }, read); let at = [text, kind];
  const paint = () => { e.querySelector('canvas')?.remove(); e.append(sized(copy(carve(at[0], size, at[1])), px)); }; e.write = (t, k = at[1]) => { if (t === at[0] && k === at[1]) return; at = [t, k]; read.textContent = t; paint(); };
  paint(); if (!ready) waiting.add(paint); return e;
}

const ARROW = ['....#....', '....##...', '########.', '#########', '########.', '....##...', '....#....'], ABC = { H: ['#..#', '#..#', '####', '#..#', '#..#', '#..#'], P: ['###.', '#..#', '#..#', '###.', '#...', '#...'], L: ['#...', '#...', '#...', '#...', '#...', '####'], K: ['#..#', '#.#.', '##..', '##..', '#.#.', '#..#'] };
const turn = d => (a, b) => { const [u, v] = d === 'R' ? [a, b - 1] : d === 'L' ? [8 - a, b - 1] : d === 'D' ? [b, a - 1] : [8 - b, a - 1]; return ARROW[v]?.[u] === '#'; };
// Arrows and a button, one after the other. dirs is made of U, D, L and R.
export function keys(dirs, button, px = 1.5) {
  const step = 11, bw = 17, w = dirs.length * step + bw, h = 11, low = button[1] === 'P', arrows = [...dirs].map(turn), dark = [18, 14, 18], base = rgb(low ? '#7fd2dd' : '#ffc968'), lit = base.map(z => Math.min(255, z + 45));
  const bx = dirs.length * step, letter = (a, b) => { const q = a - bx - 4; return b > 1 && b < 8 && (ABC[button[0]][b - 2][q] === '#' || ABC[button[1]][b - 2][q - 5] === '#'); }, cap = (a, b) => a >= bx && a < w && b >= 0 && b < h && !((a === bx || a === w - 1) && (b === 0 || b === h - 1));
  return sized(chisel(w, h, (a, b) => (a >= 0 && a < bx && b >= 0 && b < h ? arrows[Math.floor(a / step)](a % step, b - 1) : cap(a, b)), 'bone', (a, b) => (a < bx ? null : letter(a, b) ? dark : b === 0 ? lit : b > 8 ? base.map(z => z * .62) : base)), px);
}
export const surfaces = e => { for (const n of ['stone', 'slab', 'slab-lit', 'pad', 'knob', 'punch', 'kick', 'block', 'wall']) e.style.setProperty('--' + n, `url("${source(n + '.webp')}")`); };
