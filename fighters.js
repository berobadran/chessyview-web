// The fighters: photographed frame by frame, then drawn as small pictures. art/ holds one sheet for each of them, atlas.js says where every frame is.
import { A, G, f as S, SIZE, CAST, KEYS, LIST, M, special } from './brawl.js';
import { ATLAS } from './atlas.js';
import { FX } from './fxatlas.js';
import { FACES } from './heads.js';
import { source } from './art.js';

// How many of the sheet's pixels make one step in the arena.
export const DENSE = 1.5;
const ease = t => t * t * (3 - 2 * t), clamp = t => Math.max(0, Math.min(1, t));
const NORMAL = { hp: ['hp0', 'hp', 'n'], lp: ['lp0', 'lp', 'f'], hk: ['hk0', 'hk'], lk: ['lk0', 'lk'], upper: ['up0', 'uphit', 'n', 'up2'], jab: ['crouch', 'jab', 'n'], toe: ['crouch', 'toe'], low: ['crouch', 'low'], sweep: ['sweep0', 'sweep'], round: ['round0', 'round'], jp: ['tuck', 'jp', 'n'], jk: ['tuck', 'jk'] };
export function posing(s, a) {
  const q = s[a + S.ACT], t = s[a + S.T], F = s[SIZE * 2], two = (x, y, n) => { const k = Math.round((.5 + .5 * Math.sin(n)) * 5) / 5; return [x, y, k]; }, low = s[a + S.LOW];
  const swing = (x, y, start, on, rec, hit, end, rest = 'idle') => t < start ? [x === 'crouch' ? 'crouch' : rest, x, clamp(t / (start * .55))] : t < start + 2 ? [x, y, (t - start + 1) / 2, hit] : t < start + on + rec * .3 ? [y, end || y, clamp((t - start - 2) / 5), hit] : [end || y, rest, ease(clamp((t - start - on - rec * .3) / (rec * .7 || 1)))];
  switch (q) {
    case A.WALK: case A.BACK: { const n = (q === A.WALK ? t : 400000 - t) / 6, i = Math.floor(n); return ['w' + i % 4, 'w' + (i + 1) % 4, Math.round((n - i) * 4) / 4]; }
    case A.CROUCH: return ['idle', 'crouch', clamp((t + 2) / 5)]; case A.LAND: return ['land', 'idle', clamp(t / 5)];
    case A.AIR: { const v = Math.abs(s[a + S.VX]) > 100; return v && t > 8 && t < 33 ? ['tuck', 'tuck', 0, '', -Math.sign(s[a + S.VX] * s[a + S.DIR]) * Math.floor((t - 9) / 2) * 30] : t < 6 ? ['up', 'up', 0] : ['up', 'tuck', clamp(t < 22 ? (t - 6) / 8 : (40 - t) / 8)]; }
    case A.BLOCK: return ['idle', 'block', clamp((t + 1) / 3)]; case A.LOW: return ['crouch', 'lowblock', clamp((t + 1) / 3)];
    case A.GUARD: return low ? ['lowblock', 'lowblock', 0] : ['guardhit', 'block', clamp(t / 10)];
    case A.HURT: return [low ? 'gut' : 'hurt', 'idle', ease(clamp((t - 8) / 9))];
    case A.FALL: return ['fall', 'fall2', clamp(t / 16)]; case A.DOWN: return ['fall2', 'down', clamp(t / 4)]; case A.RISE: return t < 7 ? ['down', 'rise', clamp(t / 7), '', 0, true] : ['rise', 'idle', ease(clamp((t - 7) / 8))];
    case A.ICE: return ['hurt', 'hurt', 0]; case A.DIZZY: return s[a + S.MV] === 1 && t < 24 ? ['gut', 'gut', 0] : two('dizzy', 'dizzy2', t / 11);
    case A.THROW: return t < 10 ? ['idle', 'grab', clamp(t / 4)] : ['grab', 'toss', clamp((t - 10) / 5)]; case A.HELD: return ['gut', 'hurt', clamp(t / 12)];
    case A.WIN: return t < 12 ? ['idle', 'win', ease(t / 12)] : two('win', 'win2', t / 9);
    case A.ATK: { const k = KEYS[s[a + S.MV]], [x, y, hit, end] = NORMAL[k], m = LIST[s[a + S.MV]]; return s[a + S.MV] >= M.jp ? [x, y, clamp(t / 4), hit] : swing(x, y, m.start, m.on, m.rec, hit, end, low ? 'crouch' : 'idle'); }
    case A.SPEC: {
      const m = special(s, a), id = CAST[s[a + S.WHO]].id;
      if (m.k === 'shot') { const spit = id === 'mire' && m.n[0] === 'V', one = id === 'akuro' || id === 'dredge', y = m.y < 30 ? 'jab' : id === 'gnash' ? 'hurl' : spit ? 'breath' : one ? 'hp' : 'cast'; return swing(m.y < 30 ? 'crouch' : id === 'gnash' ? 'hurl0' : one ? 'hp0' : 'cast0', y, m.s, 5, m.rec, y === 'cast' ? 'nf' : spit ? '' : 'n'); }
      if (m.k === 'cone') return t < m.s ? ['idle', 'cast0', clamp(t / 7)] : t < m.s + m.len ? ['breath', 'breath', 0] : ['breath', 'idle', ease(clamp((t - m.s - m.len) / m.rec))];
      if (m.k === 'pillar') return t < m.s - 4 ? ['idle', 'lift0', clamp(t / 6)] : t < m.s ? ['lift0', 'lift', clamp((t - m.s + 5) / 4)] : t < m.s + m.len + 8 ? ['lift', 'lift', 0] : ['lift', 'idle', ease(clamp((t - m.s - m.len - 8) / (m.rec - 8)))];
      if (m.k === 'sky') return t < m.s - 4 ? ['idle', 'sky0', clamp(t / 9)] : t < m.s ? ['sky0', 'sky', clamp((t - m.s + 5) / 4)] : ['sky', 'idle', ease(clamp((t - m.s - 9) / (m.rec - 6)))];
      if (m.k === 'whirl') return t < m.s ? ['idle', 'whirl', clamp(t / 8)] : t < m.s + m.len ? ['whirl', 'whirl2', .5 + .5 * [0, 1, 0, -1][((t - m.s) >> 2) & 3]] : ['whirl', 'idle', ease(clamp((t - m.s - m.len) / m.rec))];
      if (m.k === 'cut') return t < m.s ? ['idle', 'iai0', clamp(t / 6)] : t < m.s + m.len + m.wait + 6 ? ['iai', 'iai', 0] : ['iai', 'idle', ease(clamp((t - m.s - m.len - m.wait - 6) / (m.rec - 6)))];
      if (m.k === 'blink') return t < m.s + 13 ? ['idle', 'crouch', clamp(t / m.s)] : ['crouch', 'idle', clamp((t - m.s - 13) / 6)];
      if (m.k === 'flurry') return t < m.s ? ['idle', 'flur1', t / m.s, 'n'] : t < m.s + m.len ? ((t - m.s) >> 2) & 1 ? ['flur1', 'flur1', 0, 'nf'] : ['flur2', 'flur2', 0, 'nf'] : ['flur1', 'idle', clamp((t - m.s - m.len) / 12)];
      if (m.k === 'rush') { const y = id === 'rime' ? 'slide' : m.fly ? 'fly' : id === 'mire' ? 'roll' : 'charge'; return t < m.s ? ['idle', y === 'fly' ? 'cast0' : 'crouch', clamp(t / m.s)] : t < m.s + m.len + 3 ? [y, y, 0, '', y === 'roll' ? Math.floor(t / 2) * -36 : 0] : [y === 'roll' || y === 'fly' ? 'land' : y, 'idle', ease(clamp((t - m.s - m.len - 3) / 12))]; }
      if (m.k === 'rise') return t < m.s ? ['idle', 'up0', clamp(t / m.s)] : t > 199 ? ['land', 'idle', clamp((t - 200) / m.rec)] : t < m.s + 9 ? ['uphit', 'uphit', 0, 'n'] : t < m.s + 24 ? ['uphit', 'soar', clamp((t - m.s - 9) / 4)] : ['soar', 'tuck', clamp((t - m.s - 24) / 7)];
      if (m.k === 'port') return t < m.s + 13 ? ['idle', 'crouch', clamp(t / m.s)] : m.d ? t < m.s + 17 ? ['crouch', 'hp0', clamp((t - m.s - 12) / 5)] : ['hp', 'idle', ease(clamp((t - m.s - 24) / m.rec)), 'n'] : ['crouch', 'idle', clamp((t - m.s - 13) / 6)];
      const [u, v] = m.under ? ['summon0', 'summon'] : ['pound0', 'pound']; return t < m.s - 5 ? ['idle', u, clamp(t / 9)] : t < m.s ? [u, v, clamp((t - m.s + 5) / 4)] : [v, 'idle', ease(clamp((t - m.s - 10) / (m.rec - 10)))];
    }
    default: return two('idle', 'idle2', (F + (a ? 20 : 0)) / 13);
  }
}

/* The sheets */
const sheets = new Map(), HUE = { gnash: [0, 200, 1], rime: [205, -205, 2.4], tempest: [262, -130, 1], ember: [0, 215, 1.1], dredge: [130, 150, 1.5], mire: [100, -85, 1.2], akuro: [0, 215, 1.1], umbra: [275, 85, 1.5] };
// A mirror fight: the second one wears other colours. Skin and gold stay as they are, except on those who have no human skin.
function recolour(img, id) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = img.naturalWidth; c.height = img.naturalHeight; x.drawImage(img, 0, 0); const m = x.getImageData(0, 0, c.width, c.height), d = m.data, [from, turn, rich] = HUE[id], memo = new Map(), human = id !== 'gnash' && id !== 'dredge' && id !== 'rime';
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const key = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; let v = memo.get(key);
    if (v == null) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), q = hi - lo; let h = q ? hi === r ? (g - b) / q % 6 : hi === g ? (b - r) / q + 2 : (r - g) / q + 4 : 0; h = (h * 60 + 360) % 360; const l = (hi + lo) / 2, s = q ? q / (1 - Math.abs(2 * l - 1)) : 0, away = Math.abs((h - from + 540) % 360 - 180);
      if (s < .06 || human && h > 13 && h < 52 || away > 75) v = key; else { h = (h + turn + 720) % 360; const S2 = Math.min(1, s * rich), C = (1 - Math.abs(2 * l - 1)) * S2, X = C * (1 - Math.abs(h / 60 % 2 - 1)), n = l - C / 2, [R, Q, B] = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][h / 60 | 0]; v = Math.round((R + n) * 255) << 16 | Math.round((Q + n) * 255) << 8 | Math.round((B + n) * 255); } memo.set(key, v);
    }
    d[i] = v >> 16; d[i + 1] = v >> 8 & 255; d[i + 2] = v & 255;
  }
  x.putImageData(m, 0, 0); return c;
}
const fetchPic = src => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
export const picture = name => fetchPic(source(name)).catch(() => new Promise(r => setTimeout(r, 900)).then(() => fetchPic(source(name))));
// Fetches a fighter's sheet. It resolves once the fighter can be drawn.
export function warm(id, alt) { const k = id + alt; if (!sheets.has(k)) { const p = picture(id + '.webp').then(i => (p.sheet = alt ? recolour(i, id) : i)); p.catch(() => sheets.delete(k)); sheets.set(k, p); } return sheets.get(k); }
// Which frame of the sheet shows this moment.
export function frame(id, [x, y, k = 0, , spin = 0]) {
  const t = ATLAS[id], has = n => t[n] && n; if (spin) return has(`${y}@${((Math.round(spin / 45) * 45) % 360 + 360) % 360}`) || has(y) || 'crouch';
  return (x === y || k < .25 ? has(x) : k < .75 ? has(`${x}~${y}`) || has(k < .5 ? x : y) : has(y)) || has(x) || has(y) || 'idle';
}
// Draws a fighter with the feet at 0, 0.
export function man(x, id, alt, pose, dx = 0, dy = 0) { const p = warm(id, alt).sheet; if (!p) return null; const r = ATLAS[id][frame(id, pose)]; x.drawImage(p, r[0], r[1], r[2], r[3], dx - r[4] / DENSE, dy - r[5] / DENSE, r[2] / DENSE, r[3] / DENSE); return r; }
// The effects: painted, like the fighters, and kept on one sheet. A second fighter of the same kind has them in the other colour.
export function warmFx(id, alt) { const k = 'fx' + (alt ? id : ''); if (!sheets.has(k)) { const p = picture('fx.webp').then(i => (p.sheet = alt ? recolour(i, id) : i)); p.catch(() => sheets.delete(k)); sheets.set(k, p); } return sheets.get(k); }
export const many = name => FX[name].length;
export function effect(x, id, alt, name, n, px, py, turn = 0) {
  const p = warmFx(id, alt).sheet, l = FX[name]; if (!p) return; const r = l[Math.max(0, Math.floor(n)) % l.length], X = Math.round(px * DENSE) / DENSE, Y = Math.round(py * DENSE) / DENSE;
  if (turn) { x.save(); x.translate(X, Y); x.rotate(turn); x.drawImage(p, r[0], r[1], r[2], r[3], -r[4] / DENSE, -r[5] / DENSE, r[2] / DENSE, r[3] / DENSE); x.restore(); } else x.drawImage(p, r[0], r[1], r[2], r[3], X - r[4] / DENSE, Y - r[5] / DENSE, r[2] / DENSE, r[3] / DENSE);
}
// The part of an upright effect that has come out of the ground so far: up goes from 0 to 1.
export function growing(x, id, alt, name, n, px, py, up) { const p = warmFx(id, alt).sheet, l = FX[name]; if (!p || up <= 0) return; const r = l[n % l.length], hi = Math.max(1, Math.round(r[5] * Math.min(1, up))); x.drawImage(p, r[0], r[1], r[2], hi, Math.round(px * DENSE - r[4]) / DENSE, Math.round(py * DENSE - hi) / DENSE, r[2] / DENSE, hi / DENSE); }
// The pixels of one frame, for the ending in which the loser falls apart.
export function pixels(id, alt, pose, step = 3) {
  const p = warm(id, alt).sheet, r = ATLAS[id][frame(id, pose)]; if (!p) return []; const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), l = []; c.width = r[2]; c.height = r[3]; x.drawImage(p, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); const d = x.getImageData(0, 0, r[2], r[3]).data;
  for (let j = 0; j < r[3]; j += step) for (let i = 0; i < r[2]; i += step) { const o = (j * r[2] + i) * 4; if (d[o + 3]) l.push([(i - r[4]) / DENSE, (j - r[5]) / DENSE, `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`, o]); } return l;
}
// The colours of a fighter's magic, from dark to light.
const GEM = { gnash: [['60,14,8', '150,34,16', '226,80,30', '255,160,70', '255,232,190'], ['8,26,60', '20,70,150', '40,130,226', '110,200,255', '220,244,255']], rime: [['12,40,74', '30,104,164', '74,176,228', '160,226,250', '240,252,255'], ['70,10,20', '150,24,40', '226,60,80', '250,150,160', '255,236,238']], tempest: [['24,20,84', '64,60,190', '116,130,250', '180,205,255', '246,250,255'], ['16,60,30', '30,140,70', '80,220,120', '180,250,200', '246,255,250']], ember: [['80,12,4', '176,36,8', '240,96,16', '255,176,60', '255,244,190'], ['8,20,84', '20,60,180', '40,130,244', '120,206,255', '226,248,255']], dredge: [['6,46,38', '14,100,78', '40,176,130', '120,236,184', '224,255,240'], ['40,14,60', '90,34,130', '156,76,206', '210,150,246', '248,232,255']], mire: [['20,46,6', '56,110,14', '116,190,30', '184,240,80', '240,255,196'], ['70,40,4', '150,90,10', '226,150,30', '250,206,90', '255,246,206']], akuro: [['70,6,10', '160,16,20', '236,50,36', '255,140,90', '255,236,210'], ['6,20,80', '16,54,170', '40,110,240', '120,180,255', '226,240,255']], umbra: [['30,8,60', '80,24,140', '146,60,224', '204,140,255', '248,230,255'], ['70,4,20', '150,14,40', '226,40,80', '255,130,150', '255,230,236']] };
export const gem = (id, alt) => GEM[id][alt ? 1 : 0];

/* Their faces, for the board and the score bars */
export const TITLE = { gnash: 'Gnash', rime: 'Rime', tempest: 'Tempest', ember: 'Ember', dredge: 'Dredge', mire: 'Mire', akuro: 'Akuro', umbra: 'Umbra' };
export const portrait = (id, size = 48) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}"><rect width="48" height="48" fill="rgb(${GEM[id][0][0]})"/>${[26, 20, 14].map(r => `<circle cx="24" cy="20" r="${r}" fill="rgb(${GEM[id][0][1]})" opacity=".22"/>`).join('')}<image href="${FACES[id].plain}" x="0" y="0" width="48" height="48" style="image-rendering:pixelated"/></svg>`;
// A piece on the board: the fighter's own face, with a small sign above it that says which piece it is. White pieces have a pale edge, black ones a dark edge.
const SIGN = { p: 'M0-5.200a2.300 2.300 0 0 1 1.500 4L2.800 3H4v2.200h-8V3h1.200l1.300-4.200a2.300 2.300 0 0 1 1.500-4z', n: 'M-3.600 5.200h7.600c.300-4.500-.300-8.500-4.800-9.700L-2-6l-.800 2.200C-4.300-2.500-5-.800-5.200.500c.300 1.300 1.700 1.500 2.600.700L-.500.300c0 2-2.600 2.700-3.100 4.900z', b: 'M0-6.200c2.200 1.700 3.300 3.300 3.300 5C3.300.300 2.500 1.500 1.600 2L2.300 3H4v2.200h-8V3h1.700l.700-1C-2.500 1.500-3.300.300-3.300-1.200c0-1.700 1.100-3.300 3.300-5z', r: 'M-4-5.500h2v1.500h1v-1.500h2V-4h1v-1.500h2V-2L2.700-1l.500 4H4.500v2.200h-9V3h1.300l.500-4L-4-2z', q: 'M-3.500 5.200L-5.600-3.200-2.600-.500-1.700-5.500 0-1l1.700-4.500.9 5 3-2.700-2.100 8.400z', k: 'M-.8-6.800H.8v1.300h1.300v1.500H.8v1.300C2.500-3.500 5-3 5-.700 5 1 3.800 2 3.200 2.900v2.300h-6.400V2.900C-3.800 2-5 1-5-.700-5-3-2.500-3.500-.8-2.700V-4h-1.300v-1.500h1.300z' };
export const token = (id, type, color) => { const w = color === 'w', a = w ? '#fffaf0' : '#14181d', b = w ? '#2a2320' : '#f2ede2'; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><image href="${FACES[id][w ? 'white' : 'black']}" x="3" y="11" width="42" height="37" style="image-rendering:pixelated"/><path transform="translate(24 7.600) scale(1.120)" d="${SIGN[type]}" fill="${a}" stroke="${b}" stroke-width="1.700" stroke-linejoin="round" paint-order="stroke"/></svg>`; };
export const uri = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
