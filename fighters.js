// The eight fighters: how they look on the board, and their bodies in the arena. Bodies are built from joints and shaded pixel by pixel, like the
// small photographed figures of old arcade machines, so every pose of every fighter comes from the same few angles.
import { A, KEYS, LIST, M, CAST, f as S, SIZE, special } from './brawl.js';

/* Colours: five shades, from shadow to light, made out of one */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ramp = (h, cold = [22, 14, 48], warm = [255, 246, 214]) => { const c = rgb(h), m = Math.max(...c), sat = c.map(v => Math.min(255, v * (m < 150 ? 1.9 : 1.35))), t = m < 150 ? .12 : .34; return [mixc(c, cold, .68), mixc(c, cold, .4), mixc(c, cold, .1), mixc(c, sat, .5), mixc(sat, warm, t)]; };
const R = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ramp(v)]));

/* The little painter */
export const SW = 168, SH = 144, AX = 84, AY = 130;
class Paint {
  constructor() { this.c = new Uint8Array(SW * SH * 3); this.a = new Uint8Array(SW * SH); }
  put(i, c) { this.c[i * 3] = c[0]; this.c[i * 3 + 1] = c[1]; this.c[i * 3 + 2] = c[2]; this.a[i] = 1; }
  // A limb: two circles and everything between them, lit from the upper left.
  cap([x1, y1], r1, [x2, y2], r2, c, flat = 0) {
    const m = Math.max(r1, r2) + 1, dx = x2 - x1, dy = y2 - y1, q = dx * dx + dy * dy || 1e-6;
    for (let y = Math.max(0, Math.floor(Math.min(y1, y2) - m)); y <= Math.min(SH - 1, Math.max(y1, y2) + m); y++) for (let x = Math.max(0, Math.floor(Math.min(x1, x2) - m)); x <= Math.min(SW - 1, Math.max(x1, x2) + m); x++) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / q)), r = r1 + (r2 - r1) * t, ex = x - x1 - dx * t, ey = y - y1 - dy * t, d = ex * ex + ey * ey; if (d > r * r) continue;
      const nx = ex / r, ny = ey / r, l = (-.5 * nx - .62 * ny + .6 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))) * (1 - flat) + .55 * flat, k = l * 4.6 + .5 + ((x + y) & 1 ? .22 : -.22); this.put(y * SW + x, c[Math.max(0, Math.min(4, Math.floor(k)))]);
    }
  }
  poly(p, c, shade = 2) {
    const ys = p.map(q => q[1]), xs = p.map(q => q[0]), w = Math.max(...xs) - Math.min(...xs) || 1, x0 = Math.min(...xs);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(SH - 1, Math.max(...ys)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(SW - 1, x0 + w); x++) {
      let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on;
      if (on) this.put(y * SW + x, c[Math.max(0, Math.min(4, Math.round(shade + .7 - 1.6 * (x - x0) / w + ((x + y) & 1 ? .2 : -.2))))]);
    }
  }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < SW && y < SH) this.put(y * SW + x, c); }
  done(edge = [12, 8, 20]) {
    const out = new ImageData(SW, SH), d = out.data, a = this.a; for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      const i = y * SW + x; if (a[i]) { d[i * 4] = this.c[i * 3]; d[i * 4 + 1] = this.c[i * 3 + 1]; d[i * 4 + 2] = this.c[i * 3 + 2]; d[i * 4 + 3] = 255; }
      else if (x && a[i - 1] || x < SW - 1 && a[i + 1] || y && a[i - SW] || y < SH - 1 && a[i + SW]) { d[i * 4] = edge[0]; d[i * 4 + 1] = edge[1]; d[i * 4 + 2] = edge[2]; d[i * 4 + 3] = 255; }
    } return out;
  }
}

/* Poses. Angles in degrees; a limb at 0 hangs straight down and turns forward. n is the near arm, f the far one, p and q the near and far leg. */
const pose = (t, h, n, f, p, q, x = {}) => ({ t, h, n, f, p, q, dy: 0, r: 0, dx: 0, ...x });
const POSES = {
  idle: pose(7, 0, [28, 98], [58, 74], [-20, -14], [30, -32]), idle2: pose(9, 2, [24, 104], [55, 80], [-22, -18], [33, -40]),
  w0: pose(8, 0, [22, 92], [60, 70], [-26, -10], [30, -10]), w1: pose(8, 0, [30, 92], [55, 74], [-4, -44], [10, -10]), w2: pose(8, 0, [36, 92], [48, 78], [28, -8], [-22, -14]), w3: pose(8, 0, [30, 92], [55, 74], [12, -8], [-2, -46]),
  crouch: pose(20, -8, [30, 100], [55, 80], [62, -128], [84, -112]), land: pose(24, 0, [10, 60], [30, 60], [40, -84], [58, -80]),
  up: pose(6, 0, [40, 90], [70, 60], [44, -92], [66, -84]), tuck: pose(34, 20, [50, 90], [70, 70], [92, -120], [104, -116]),
  block: pose(-4, -6, [62, 92], [74, 84], [-22, -12], [26, -26]), lowblock: pose(12, -6, [66, 88], [78, 80], [62, -128], [84, -112]),
  hp0: pose(0, 0, [-46, 120], [50, 80], [-22, -10], [28, -30]), hp: pose(16, 0, [98, -2], [18, 118], [-34, -8], [36, -30]),
  lp0: pose(2, 0, [28, 100], [-10, 110], [-22, -10], [28, -30]), lp: pose(12, 0, [16, 110], [84, 4], [-30, -8], [34, -30]),
  hk0: pose(-6, 0, [20, 90], [50, 70], [40, -90], [6, -12]), hk: pose(-34, 14, [-10, 60], [30, 70], [118, -4], [-8, -6]),
  lk0: pose(-2, 0, [20, 90], [50, 70], [40, -90], [8, -14]), lk: pose(-18, 8, [0, 70], [36, 70], [84, -4], [-4, -10]),
  up0: pose(34, -10, [-28, 60], [40, 80], [58, -112], [74, -104]), uphit: pose(-8, -16, [168, 4], [10, 70], [-18, -4], [16, -14]), up2: pose(2, -4, [130, 30], [20, 80], [-20, -10], [22, -22]),
  jab: pose(22, -8, [92, -4], [50, 80], [62, -128], [84, -112]), toe: pose(-14, 16, [-24, 20], [40, 80], [84, -2], [70, -132], { dy: 1 }), low: pose(-20, 14, [-30, 20], [40, 80], [104, -2], [66, -130]),
  sweep0: pose(24, 0, [-20, 60], [40, 80], [20, -100], [70, -110]), sweep: pose(30, -10, [-50, 20], [60, 40], [90, 0], [62, -124]),
  round0: pose(10, 0, [40, 90], [-30, 60], [-50, -60], [12, -16]), round: pose(-44, 26, [-50, 40], [50, 40], [128, -2], [-10, -4]),
  jp: pose(30, -6, [86, -6], [30, 100], [30, -90], [58, -92]), jk: pose(-16, 6, [-14, 70], [40, 80], [72, -2], [70, -122]),
  hurt: pose(-22, -20, [10, 40], [30, 50], [-10, -26], [26, -20]), gut: pose(38, 22, [20, 60], [40, 70], [-14, -24], [24, -34]), guardhit: pose(-10, -10, [60, 98], [72, 90], [-28, -10], [18, -22]),
  fall: pose(-30, -26, [100, 30], [130, 20], [50, -40], [70, -30], { r: -52 }), fall2: pose(-12, -14, [120, 20], [150, 10], [30, -30], [50, -30], { r: -82 }), down: pose(0, 0, [150, 10], [20, 20], [4, -8], [14, -24], { r: -90 }),
  rise: pose(40, -10, [10, 40], [30, 60], [70, -136], [94, -110]), dizzy: pose(14, 26, [4, 14], [16, 18], [-16, -16], [22, -26]), dizzy2: pose(2, -14, [8, 16], [10, 22], [-18, -10], [24, -24]),
  cast0: pose(-6, 0, [-30, 90], [-10, 100], [-24, -14], [28, -36]), cast: pose(14, 0, [86, 4], [92, 0], [-34, -8], [36, -32]), breath: pose(18, 6, [-40, 40], [-20, 40], [-26, -10], [34, -30]),
  grab: pose(14, 0, [80, 10], [92, 6], [-28, -10], [34, -30]), toss: pose(-16, 0, [-60, -10], [-50, 0], [-18, -16], [26, -30]),
  slide: pose(-52, 34, [-60, 10], [60, 40], [86, 2], [64, -104]), charge: pose(52, -20, [-40, 40], [-20, 60], [-40, -20], [62, -60]), fly: pose(84, -40, [96, 0], [110, 0], [-84, -8], [-70, -16]), roll: pose(60, 40, [70, 80], [90, 70], [110, -130], [120, -126]),
  flur1: pose(16, 0, [104, 10], [30, 110], [-28, -12], [34, -30]), flur2: pose(16, 0, [20, 120], [98, 10], [-28, -12], [34, -30]), pound0: pose(-16, -10, [168, 14], [174, 10], [-16, -10], [20, -20]), pound: pose(56, -30, [66, 10], [76, 6], [40, -110], [82, -104]),
  win: pose(-4, -8, [158, 10], [20, 40], [-14, -4], [16, -8]), win2: pose(-4, -10, [164, 6], [22, 36], [-14, -4], [16, -8]),
};
const lerp = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return o; };

function bones(p, g) {
  const rad = d => d * Math.PI / 180, turn = p.r, sz = g.size || 1, leg = 21 * sz, arm = 15 * sz, torso = 25 * sz;
  const dir = a => { const b = rad(a - turn); return [Math.sin(b), Math.cos(b)]; }, go = (q, a, n) => { const [x, y] = dir(a); return [q[0] + x * n, q[1] + y * n]; };
  const o = [0, 0], c = go(o, 180 - p.t, torso), up = 180 - p.t - p.h, side = (q, n) => go(q, 90 - p.t, n);
  const H = go(go(c, 180 - p.t, 5 * sz), up, 9 * sz), sn = side(go(c, -p.t, 2), -5 * sz), sf = side(go(c, -p.t, 2), 5 * sz), hn = side(o, -3), hf = side(o, 3);
  const limb = (q, [a, b], n) => { const k = go(q, a, n), e = go(k, a + b, n); return [q, k, e, a + b]; };
  const j = { o, c, H, n: limb(sn, p.n, arm), f: limb(sf, p.f, arm), p: limb(hn, p.p, leg), q: limb(hf, p.q, leg), up, sz };
  const foot = l => go(l[2], Math.max(60, Math.min(110, 90 + (l[3] > 40 ? l[3] : l[3] * .25))), 7 * sz); j.pf = foot(j.p); j.qf = foot(j.q);
  // Whatever hangs lowest stands on the floor.
  const low = turn < -40 ? Math.max(o[1] + 8, c[1] + 9, H[1] + 6, j.p[2][1] + 3, j.n[2][1] + 3) : Math.max(j.p[2][1] + 4, j.q[2][1] + 4, j.pf[1] + 3, j.qf[1] + 3, o[1] + 8);
  const X = AX - (p.spin ? c[0] * .5 : turn < -40 ? c[0] * .5 : 0) + p.dx, Y = p.spin ? AY - 30 - c[1] * .5 : AY - low, mv = q => { q[0] += X; q[1] += Y; }, seen = new Set(); for (const v of [o, c, H, ...['n', 'f', 'p', 'q'].flatMap(k => j[k].slice(0, 3)), j.pf, j.qf]) if (!seen.has(v)) { seen.add(v); mv(v); }
  // Local corners: at(joint, along, across) for things worn there.
  const frame = a => { const [ux, uy] = dir(a), [fx, fy] = dir(a - 90); return (q, x, y) => [q[0] + (fx * x + ux * y) * sz, q[1] + (fy * x + uy * y) * sz]; }; j.head = frame(up); j.body = frame(180 - p.t); j.aim = a => frame(a); return j;
}

/* The cast. body: radii and which colour each part wears; the functions add what only this fighter has. */
const EYE = [250, 250, 240], INK = [16, 10, 22];
const eyes = (o, j, c = EYE, y = 1, x = 4) => { const h = j.head; for (const dx of [0, 3]) { const p = h(j.H, x + dx - 1, y); o.dot(...p, c); o.dot(p[0] + 1, p[1], c); } };
const blade = (o, l, c, n = 24, w = 4) => { const a = l[3] * Math.PI / 180, [x, y] = l[2], ux = l[2][0] - l[1][0], uy = l[2][1] - l[1][1], m = Math.hypot(ux, uy) || 1, vx = ux / m, vy = uy / m; void a; o.poly([[x - vx * 6 - vy * w, y - vy * 6 + vx * w], [x + vx * n, y + vy * n], [x - vx * 6 + vy * w, y - vy * 6 - vx * w]], c, 3); };
const LOOK = {
  gnash: {
    size: 1.06, wide: 1.22, c: R({ skin: '#c96a3c', cloth: '#5b3a2a', trim: '#e9d8b0', gem: '#3fd6c4', boot: '#4a2f26' }), arm: ['skin', 'skin'], leg: ['skin', 'boot'], chest: 'skin', hip: 'cloth',
    body(o, j, c) { const b = j.body; o.cap(b(j.c, -8, 0), 5.5, b(j.c, -3, 3), 3, c.trim); o.poly([b(j.c, -11, 2), b(j.c, -12, 10), b(j.c, -7, 5)], c.trim, 3); o.cap(b(j.c, -5, 0), 1.5, b(j.o, 6, 3), 1.5, c.cloth); }, 
    front(o, j, c) { const b = j.body; o.poly([b(j.o, -8, 4), b(j.o, 9, 4), b(j.o, 7, -13), b(j.o, 1, -9), b(j.o, -5, -14)], c.cloth, 2); o.cap(b(j.o, -8, 4), 2, b(j.o, 9, 4), 2, c.trim); },
    head(o, j, c) { const h = j.head; o.cap(h(j.H, -1, 0), 8, h(j.H, 3, -4), 6.5, c.skin); for (const [x, w] of [[-5, 1], [4, .8]]) { o.cap(h(j.H, x, 6), 2.8 * w, h(j.H, x - 5, 11), 2.2 * w, c.trim); o.cap(h(j.H, x - 5, 11), 2.2 * w, h(j.H, x - 2, 17), .8, c.trim); } o.cap(h(j.H, 1, 4), 2, h(j.H, 8, 3), 1.6, c.skin); o.cap(h(j.H, 2, -6), 1.4, h(j.H, 9, -6), 1.4, [INK, INK, INK, INK, INK]); for (const x of [3, 8]) o.poly([h(j.H, x - 1.5, -7), h(j.H, x + 1.5, -7), h(j.H, x + .5, -1)], c.trim, 4); eyes(o, j, [255, 226, 70], 1); },
    hand(o, l, c, k) { blade(o, l, c.gem, k ? 25 : 13, 4); },
  },
  rime: {
    wide: .96, c: R({ skin: '#bfe4f2', cloth: '#eef6fb', trim: '#2f5fa8', gem: '#79e2ff', boot: '#24406f', hair: '#d9f3ff' }), arm: ['cloth', 'trim'], leg: ['trim', 'boot'], chest: 'cloth', hip: 'cloth',
    back(o, j, c, w) { const h = j.head, a = h(j.H, -7, 2), b = [a[0] - 13, a[1] + 8 + w]; o.cap(a, 3, b, 2.4, c.trim); o.cap(b, 2.4, [b[0] - 9, b[1] + 8 - w * 2], 1, c.trim); },
    body(o, j, c) { const b = j.body; for (const [x, y] of [[-12, 8], [-8, 11], [-4, 8]]) o.poly([b(j.c, x + 2, -2), b(j.c, x, y), b(j.c, x + 6, 0)], c.gem, 3); o.cap(b(j.c, 2, 0), 1.6, b(j.o, 2, 2), 1.6, c.trim); },
    front(o, j, c, w) { const b = j.body; o.poly([b(j.o, -8, 5), b(j.o, 8, 5), b(j.o, 11, -16 + w), b(j.o, 3, -12), b(j.o, -10, -18 - w)], c.cloth, 3); o.cap(b(j.o, -8, 4), 2.4, b(j.o, 8, 4), 2.4, c.trim); },
    head(o, j, c) { const h = j.head; o.cap(h(j.H, 0, 0), 8, h(j.H, 2, -3), 6.5, c.skin); for (const [x, y, a] of [[-7, 9, -8], [-3, 12, -4], [2, 13, 1], [6, 10, 5]]) o.poly([h(j.H, x - 3, 3), h(j.H, x + a * .4, y), h(j.H, x + 4, 3)], c.gem, 3); o.cap(h(j.H, -4, -5), 4, h(j.H, 6, -5), 3.6, c.trim); eyes(o, j, [255, 255, 255], 0); o.dot(...h(j.H, 4, 2), c.trim[1]); },
  },
  tempest: {
    size: 1.02, wide: 1.04, c: R({ skin: '#d8a988', cloth: '#5b4b9e', trim: '#e8b23c', gem: '#fff08a', boot: '#3b3270', hair: '#eef0fa' }), arm: ['cloth', 'cloth'], leg: ['cloth', 'boot'], chest: 'cloth', hip: 'cloth',
    back(o, j, c, w) { const b = j.body; o.poly([b(j.c, -4, 4), b(j.c, -9, 0), b(j.o, -20, -8 + w), b(j.o, -13, -14), b(j.o, -2, -4)], c.boot, 2); },
    body(o, j, c) { const b = j.body; o.cap(b(j.c, -9, 2), 4.5, b(j.c, -4, 4), 4, c.trim); o.cap(b(j.c, 6, 2), 3, b(j.c, 8, 1), 3, c.trim); },
    front(o, j, c, w) { const b = j.body; o.poly([b(j.o, -9, 5), b(j.o, 9, 5), b(j.o, 12, -20 + w), b(j.o, -12, -22 - w)], c.cloth, 2); o.cap(b(j.o, -9, 4), 2.6, b(j.o, 9, 4), 2.6, c.trim); },
    head(o, j, c, w) { const h = j.head; o.cap(h(j.H, -4, 2), 7, h(j.H, -13, 0 + w), 3, c.hair); o.cap(h(j.H, 0, 0), 7.6, h(j.H, 3, -3), 6, c.skin); o.cap(h(j.H, 3, -6), 5, h(j.H, 5, -18 + w), 1.6, c.hair); o.cap(h(j.H, 3, -4), 1.6, h(j.H, 9, -5), 1.4, c.hair); o.cap(h(j.H, -6, 5), 2.2, h(j.H, 7, 5), 2, c.trim); for (const x of [-5, 0, 5]) o.poly([h(j.H, x - 1.8, 6), h(j.H, x, x ? 12 : 15), h(j.H, x + 1.8, 6)], c.trim, 4); eyes(o, j, [150, 240, 255], 1); },
  },
  ember: {
    wide: .9, size: .98, c: R({ skin: '#8a4a30', cloth: '#d8322c', trim: '#ffc145', gem: '#ff8a1f', boot: '#7c1626', hair: '#ff7a18' }), arm: ['skin', 'trim'], leg: ['cloth', 'boot'], chest: 'cloth', hip: 'cloth',
    back(o, j, c, w) { const b = j.body; o.cap(b(j.o, -6, 4), 3, b(j.o, -18, -4 + w * 2), 2, c.trim); o.cap(b(j.o, -18, -4 + w * 2), 2, b(j.o, -27, 2 - w * 2), .8, c.gem); },
    body(o, j, c) { const b = j.body; o.cap(b(j.c, -6, -4), 1.6, b(j.c, 9, -2), 1.6, c.trim); o.cap(b(j.c, -1, -14), 6, b(j.c, 2, -14), 6, c.skin); },
    front(o, j, c, w) { const b = j.body; o.cap(b(j.o, -7, 4), 2.6, b(j.o, 7, 4), 2.6, c.trim); o.poly([b(j.o, -1, 4), b(j.o, 6, 4), b(j.o, 8 + w, -16), b(j.o, 1, -13)], c.trim, 3); },
    head(o, j, c, w) { const h = j.head; for (const [x, y, r] of [[-7, 8, 5], [-3, 14 + w, 4.6], [3, 11 - w, 4]]) o.cap(h(j.H, x * .5, 3), r, h(j.H, x - 4, y + 4), .8, c.hair); o.cap(h(j.H, 0, 0), 7.2, h(j.H, 2, -3), 5.6, c.skin); o.cap(h(j.H, -5, 5), 2.8, h(j.H, 5, 5), 2, c.hair); o.dot(...h(j.H, 4, 5), c.trim[4]); eyes(o, j, [255, 236, 120], 1); o.dot(...h(j.H, 6, -5), c.cloth[1]); o.dot(...h(j.H, 5, -5), c.cloth[1]); o.cap(h(j.H, -3, -4), 1.2, h(j.H, -3, -5), 1.2, c.trim); },
    hand(o, l, c, k) { if (k) o.cap(l[2], 4.5, [l[2][0] + 5, l[2][1] - 4], 1.4, c.gem, .6); },
  },
  dredge: {
    size: 1.04, wide: 1.1, c: R({ skin: '#e6e2cc', cloth: '#27406b', trim: '#d9a441', gem: '#5ff0c0', boot: '#2b2230', hair: '#1f2436' }), arm: ['cloth', 'skin'], leg: ['hair', 'boot'], chest: 'cloth', hip: 'cloth',
    back(o, j, c, w) { const b = j.body; o.poly([b(j.o, -9, 8), b(j.o, 0, 6), b(j.o, -8, -22), b(j.o, -19, -20 + w)], c.cloth, 1); },
    body(o, j, c) { const b = j.body; o.poly([b(j.c, 0, 1), b(j.c, 10, 1), b(j.o, 8, 5), b(j.o, 3, 5)], c.skin, 2); o.cap(b(j.c, -10, 3), 3.4, b(j.c, -4, 4), 3, c.trim); for (const y of [4, 11, 18]) o.dot(...b(j.o, 1, y), c.trim[4]); },
    front(o, j, c, w) { const b = j.body; o.poly([b(j.o, -9, 6), b(j.o, -1, 6), b(j.o, -4, -20 + w), b(j.o, -13, -19)], c.cloth, 2); o.cap(b(j.o, -8, 4), 2.4, b(j.o, 9, 4), 2.4, c.trim); },
    head(o, j, c) { const h = j.head; o.cap(h(j.H, -1, 1), 7.4, h(j.H, 3, -1), 6, c.skin); o.cap(h(j.H, 2, -6), 3.6, h(j.H, 5, -6), 3.2, c.skin); o.cap(h(j.H, 2, 0), 2, h(j.H, 3, 0), 2, [INK, INK, INK, INK, INK]); o.cap(h(j.H, 7, 0), 1.6, h(j.H, 7, 0), 1.6, [INK, INK, INK, INK, INK]); o.dot(...h(j.H, 3, 0), c.gem[4]); o.dot(...h(j.H, 7, 0), c.gem[4]); for (const x of [2, 4, 6, 8]) o.dot(...h(j.H, x, -6), INK); o.cap(h(j.H, -11, 5), 2, h(j.H, 11, 5), 2, c.hair); o.poly([h(j.H, -12, 5), h(j.H, -9, 13), h(j.H, 0, 10), h(j.H, 9, 12), h(j.H, 12, 5)], c.hair, 2); o.cap(h(j.H, -10, 7), .9, h(j.H, 10, 7), .9, c.trim); },
    hand(o, l, c, k) { const [x, y] = l[2]; if (k) { o.cap([x, y], 1.6, [x + 10, y], 1.6, c.hair); o.cap([x + 10, y - 7], 1.8, [x + 10, y + 7], 1.8, c.hair); } },
  },
  mire: {
    wide: 1.08, size: 1, c: R({ skin: '#5f9e3a', cloth: '#6b4a2c', trim: '#d8d27a', gem: '#c8f03c', boot: '#3f7a34', hair: '#e0672f' }), arm: ['skin', 'boot'], leg: ['skin', 'boot'], chest: 'skin', hip: 'cloth',
    back(o, j, c, w) { const b = j.body, p = [b(j.o, -5, 0), b(j.o, -18, -8 + w), b(j.o, -30, -8 - w), b(j.o, -40, 0 + w * 2)]; o.cap(p[0], 7, p[1], 5, c.skin); o.cap(p[1], 5, p[2], 3.4, c.skin); o.cap(p[2], 3.4, p[3], 1, c.boot); for (const y of [2, 10, 18, 25]) o.poly([b(j.o, -8, y - 3), b(j.o, -16, y + 3), b(j.o, -8, y + 4)], c.hair, 3); },
    body(o, j, c) { const b = j.body; o.cap(b(j.c, 4, -3), 5.4, b(j.o, 4, 7), 5, c.trim); o.cap(b(j.c, -9, 1), 1.7, b(j.o, 8, 8), 1.7, c.cloth); },
    front(o, j, c) { const b = j.body; o.cap(b(j.o, -8, 4), 2.4, b(j.o, 8, 4), 2.4, c.cloth); o.poly([b(j.o, -4, 4), b(j.o, 6, 4), b(j.o, 5, -12), b(j.o, -2, -10)], c.cloth, 2); },
    head(o, j, c) { const h = j.head; for (const x of [-9, -5, 0]) o.poly([h(j.H, x - 3, 4), h(j.H, x - 4, 13 + x * .3), h(j.H, x + 4, 6)], c.hair, 3); o.cap(h(j.H, -2, 0), 7.4, h(j.H, 5, -1), 5.6, c.skin); o.cap(h(j.H, 6, -1), 4.6, h(j.H, 14, -3), 3.4, c.skin); o.cap(h(j.H, 5, -6), 2.4, h(j.H, 14, -6), 2, c.trim); o.cap(h(j.H, 6, -4), .7, h(j.H, 16, -4), .7, [INK, INK, INK, INK, INK]); for (const x of [8, 11, 14]) o.dot(...h(j.H, x, -5), EYE); o.cap(h(j.H, 3, 5), 2.8, h(j.H, 3, 5), 2.8, c.gem); o.dot(...h(j.H, 4, 5), INK); o.dot(...h(j.H, 4, 4), INK); o.dot(...h(j.H, 15, -1), INK); },
  },
  rivet: {
    size: 1.03, wide: 1.26, c: R({ skin: '#b9803a', cloth: '#a8322e', trim: '#e2c070', gem: '#6fe6ff', boot: '#4b5563', hair: '#8b97a6' }), arm: ['hair', 'cloth'], leg: ['hair', 'cloth'], chest: 'skin', hip: 'boot',
    back(o, j, c) { const b = j.body; for (const x of [-11, -6]) { o.cap(b(j.c, x, -8), 2.8, b(j.c, x - 2, 10), 2.4, c.boot); o.cap(b(j.c, x - 2, 10), 3, b(j.c, x - 2, 11), 3, c.hair); } },
    body(o, j, c) { const b = j.body; o.cap(b(j.c, -10, 1), 6, b(j.c, -9, 1), 6, c.cloth); o.cap(b(j.c, 4, -9), 5, b(j.c, 4, -9), 5, c.boot); o.cap(b(j.c, 4, -9), 3.2, b(j.c, 4, -9), 3.2, c.gem); for (const [x, y] of [[-4, 0], [8, 0], [-5, -16], [7, -17]]) o.dot(...b(j.c, x, y), c.trim[4]); },
    front(o, j, c) { const b = j.body; o.cap(b(j.o, -7, 3), 3, b(j.o, 8, 3), 3, c.boot); },
    head(o, j, c) { const h = j.head; o.cap(h(j.H, 0, 2), 7.6, h(j.H, 1, -5), 7, c.skin); o.cap(h(j.H, -1, 9), 1.4, h(j.H, -2, 15), 1, c.boot); o.cap(h(j.H, -2, 15), 2, h(j.H, -2, 15), 2, c.cloth); o.cap(h(j.H, 0, 1), 3, h(j.H, 8, 1), 3, [INK, INK, INK, INK, INK]); o.cap(h(j.H, 4, 1), 1.6, h(j.H, 8, 1), 1.4, c.gem, .7); for (const x of [2, 5, 8]) o.cap(h(j.H, x, -6), .7, h(j.H, x, -9), .7, c.boot); },
    hand(o, l, c) { o.cap(l[2], 5.6, l[2], 5.6, c.cloth); },
  },
  umbra: {
    wide: .94, c: R({ skin: '#ece4f4', cloth: '#4b2b72', trim: '#b04fd8', gem: '#ff5fd0', boot: '#261542', hair: '#2f1a50' }), arm: ['cloth', 'boot'], leg: ['boot', 'boot'], chest: 'cloth', hip: 'cloth',
    back(o, j, c, w) { const b = j.body; o.poly([b(j.c, 2, 5), b(j.c, -9, 2), b(j.o, -19, -24 + w), b(j.o, -12, -19), b(j.o, -8, -28 - w), b(j.o, 0, -20), b(j.o, 4, 0)], c.hair, 2); },
    body(o, j, c) { const b = j.body; o.cap(b(j.c, -9, 2), 4, b(j.c, 6, 3), 3.4, c.hair); o.cap(b(j.c, 2, 1), 2, b(j.c, 2, 1), 2, c.gem); },
    front(o, j, c, w) { const b = j.body; o.poly([b(j.o, -8, 5), b(j.o, 8, 5), b(j.o, 12, -24 + w), b(j.o, 5, -19), b(j.o, 0, -26), b(j.o, -11, -22 - w)], c.cloth, 2); o.cap(b(j.o, -7, 4), 1.8, b(j.o, 7, 4), 1.8, c.trim); },
    head(o, j, c) { const h = j.head; o.cap(h(j.H, -2, 1), 9.4, h(j.H, 0, -4), 8, c.hair); o.poly([h(j.H, -10, 3), h(j.H, -9, 13), h(j.H, 3, 9)], c.hair, 2); o.cap(h(j.H, 4, 1), 5.4, h(j.H, 5, -5), 3.6, c.skin); for (const x of [3, 7]) { o.cap(h(j.H, x, 1), 1.3, h(j.H, x, 1), 1.3, [INK, INK, INK, INK, INK]); o.dot(...h(j.H, x, 1), c.gem[3]); } o.dot(...h(j.H, 5, 5), c.trim[2]); o.dot(...h(j.H, 5, -5), INK); },
  },
};
// The second colours, for when both sides sent the same fighter.
const ALT = { gnash: { skin: '#6b86a8', cloth: '#3a2a4a', gem: '#ff6fae' }, rime: { cloth: '#39405c', trim: '#a8324a', boot: '#5a1f30' }, tempest: { cloth: '#1f6f66', boot: '#154a4a', hair: '#454a66' }, ember: { cloth: '#2d55c8', boot: '#1c2f7a', hair: '#54b6ff', gem: '#4aa6ff' }, dredge: { cloth: '#7a2a34', gem: '#ffcf4a', trim: '#c9ced8' }, mire: { skin: '#8a5fb0', boot: '#5f3f86', hair: '#f0c33c', trim: '#e8d6ee' }, rivet: { skin: '#6f8a99', cloth: '#2f8f5a', gem: '#ffb03a' }, umbra: { cloth: '#8e2f3a', hair: '#541a26', trim: '#ff9a4a', gem: '#ffd24a', boot: '#3a1220' } };
const looks = new Map(), dress = (id, alt) => { const k = id + alt; if (!looks.has(k)) { const g = LOOK[id]; looks.set(k, alt ? { ...g, c: { ...g.c, ...R(ALT[id]) } } : g); } return looks.get(k); };

function body(g, p, w, strike) {
  const o = new Paint(), j = bones(p, g), c = g.c, k = g.wide || 1, z = g.size || 1;
  const arm = (l, far) => { const a = far ? [c[g.arm[0]], c[g.arm[1]]].map(r => [r[0], r[0], r[1], r[2], r[3]]) : [c[g.arm[0]], c[g.arm[1]]]; o.cap(l[0], 5.2 * k * z, l[1], 4 * k * z, a[0]); o.cap(l[1], 4 * k * z, l[2], 3.3 * k * z, a[1]); const h = far ? [c.skin[0], c.skin[0], c.skin[1], c.skin[2], c.skin[3]] : c.skin; o.cap(l[2], 4 * z, l[2], 4 * z, h); g.hand?.(o, l, c, strike === (far ? 'f' : 'n') || strike === 'nf'); };
  const leg = (l, ft, far) => { const a = [c[g.leg[0]], c[g.leg[1]]].map(r => (far ? [r[0], r[0], r[1], r[2], r[3]] : r)); o.cap(l[0], 6.8 * k * z, l[1], 5 * k * z, a[0]); o.cap(l[1], 5 * k * z, l[2], 3.6 * k * z, a[1]); o.cap(l[2], 3.6 * z, ft, 3 * z, a[1]); };
  g.back?.(o, j, c, w); arm(j.f, true); leg(j.q, j.qf, true); o.cap(j.o, 8 * k * z, j.o, 8 * k * z, c[g.hip]); o.cap(j.c, 10 * k * z, j.o, 7.4 * k * z, c[g.chest]);
  leg(j.p, j.pf); g.body?.(o, j, c, w); g.front?.(o, j, c, w); o.cap(j.c, 4.5, j.H, 4.5, c.skin); g.head(o, j, c, w); arm(j.n); return o.done();
}

/* From the state of the fight to a picture */
const ease = t => t * t * (3 - 2 * t), clamp = t => Math.max(0, Math.min(1, t));
const NORMAL = { hp: ['hp0', 'hp', 'n'], lp: ['lp0', 'lp', 'f'], hk: ['hk0', 'hk'], lk: ['lk0', 'lk'], upper: ['up0', 'uphit', 'n', 'up2'], jab: ['crouch', 'jab', 'n'], toe: ['crouch', 'toe'], low: ['crouch', 'low'], sweep: ['sweep0', 'sweep'], round: ['round0', 'round'], jp: ['tuck', 'jp', 'n'], jk: ['tuck', 'jk'] };
export function posing(s, a) {
  const q = s[a + S.ACT], t = s[a + S.T], F = s[SIZE * 2], two = (x, y, n) => { const k = Math.round((.5 + .5 * Math.sin(n)) * 5) / 5; return [x, y, k]; }, low = s[a + S.LOW];
  const swing = (x, y, start, on, rec, hit, end, rest = 'idle') => t < start ? [x === 'crouch' ? 'crouch' : rest, x, clamp(t / (start * .55))] : t < start + 2 ? [x, y, (t - start + 1) / 2, hit] : t < start + on + rec * .3 ? [y, end || y, clamp((t - start - 2) / 5), hit] : [end || y, rest, ease(clamp((t - start - on - rec * .3) / (rec * .7 || 1)))];
  switch (q) {
    case A.WALK: case A.BACK: { const n = (q === A.WALK ? t : 400000 - t) / 6, i = Math.floor(n); return ['w' + i % 4, 'w' + (i + 1) % 4, Math.round((n - i) * 4) / 4]; }
    case A.CROUCH: return ['idle', 'crouch', clamp((t + 2) / 5)]; case A.LAND: return ['land', 'idle', clamp(t / 5)];
    case A.AIR: { const v = Math.abs(s[a + S.VX]) > 100; return v && t > 5 && t < 29 ? ['tuck', 'tuck', 0, '', -Math.sign(s[a + S.VX] * s[a + S.DIR]) * Math.floor((t - 5) / 2) * 30] : t < 6 ? ['up', 'up', 0] : ['up', 'tuck', clamp(t < 18 ? (t - 6) / 8 : (32 - t) / 8)]; }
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
      if (m.k === 'shot') { const spit = id === 'mire' && m.n[0] === 'A' || id === 'rime', one = id === 'rivet' || id === 'dredge', y = m.y < 30 ? 'jab' : spit ? 'breath' : one ? 'hp' : 'cast'; return swing(m.y < 30 ? 'crouch' : one ? 'hp0' : 'cast0', y, m.s, 5, m.rec, y === 'cast' ? 'nf' : spit ? '' : 'n'); }
      if (m.k === 'flurry') return t < m.s ? ['idle', 'flur1', t / m.s, 'n'] : t < m.s + m.len ? ((t - m.s) >> 2) & 1 ? ['flur1', 'flur1', 0, 'nf'] : ['flur2', 'flur2', 0, 'nf'] : ['flur1', 'idle', clamp((t - m.s - m.len) / 12)];
      if (m.k === 'rush') { const y = m.y2 < 30 ? 'slide' : m.fly ? 'fly' : id === 'mire' ? 'roll' : 'charge'; return t < m.s ? ['idle', y === 'fly' ? 'cast0' : 'crouch', clamp(t / m.s)] : t < m.s + m.len + 3 ? [y, y, 0, '', y === 'roll' ? Math.floor(t / 2) * -36 : 0] : [y === 'roll' || y === 'fly' ? 'land' : y, 'idle', ease(clamp((t - m.s - m.len - 3) / 12))]; }
      if (m.k === 'rise') return t < m.s ? ['idle', 'up0', clamp(t / m.s)] : t > 199 ? ['land', 'idle', clamp((t - 200) / m.rec)] : t < m.s + 16 ? ['uphit', 'uphit', 0, 'n'] : ['uphit', 'tuck', clamp((t - m.s - 16) / 9)];
      if (m.k === 'port') return t < m.s + 13 ? ['idle', 'crouch', clamp(t / m.s)] : m.d ? t < m.s + 17 ? ['crouch', 'hp0', clamp((t - m.s - 12) / 5)] : ['hp', 'idle', ease(clamp((t - m.s - 24) / m.rec)), 'n'] : ['crouch', 'idle', clamp((t - m.s - 13) / 6)];
      return t < m.s - 5 ? ['idle', 'pound0', clamp(t / 9)] : t < m.s ? ['pound0', 'pound', clamp((t - m.s + 5) / 4)] : ['pound', 'idle', ease(clamp((t - m.s - 10) / (m.rec - 10)))];
    }
    default: return two('idle', 'idle2', (F + (a ? 20 : 0)) / 13);
  }
}
const cache = new Map();
// The picture for one fighter in one moment, as a small canvas. They are made once and kept.
export function sprite(id, alt, [x, y, k = 0, hit = '', spin = 0], wind = 0) {
  k = Math.round(k * 6) / 6; spin = Math.round(spin / 30) * 30; const key = [id, alt, x, y, k, hit, spin, wind].join(); let c = cache.get(key); if (c) return c;
  const p = blend(POSES[x], POSES[y], k); if (spin) { p.r = spin; p.spin = 1; } if (cache.size > 1500) cache.delete(cache.keys().next().value);
  c = document.createElement('canvas'); c.width = SW; c.height = SH; c.getContext('2d').putImageData(body(dress(id, alt), p, [0, 1.5, 0, -1.5][wind], hit), 0, 0); cache.set(key, c); return c;
}
// Makes the pictures a fight will need while the players are still getting ready, a few at a time.
export function warm(id, alt) {
  const l = []; for (const w of [0, 1, 2, 3]) { for (let k = 0; k <= 5; k++) l.push([['idle', 'idle2', k / 5], w]); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) l.push([['w' + i, 'w' + (i + 1) % 4, k / 4], w]); }
  let i = 0; const go = () => { const t = performance.now(); while (i < l.length && performance.now() - t < 7) sprite(id, alt, ...l[i++]); if (i < l.length) setTimeout(go, 12); }; go();
}
export const gem = (id, alt) => dress(id, alt).c.gem;

/* Their faces, for the board and the score bars: 48 units square, without a background */
const K = '#17252b', fill = (d, c) => `<path d="${d}" fill="${c}"/>`, dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`, oval = (x, y, a, b, c, t = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"${t ? ` transform="rotate(${t} ${x} ${y})"` : ''}/>`, line = (d, c = K, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const glare = (y, c, p = K) => fill(`M12.500 ${y - 3.5}l8.500 3.200c-1 3.400-7.500 3.200-8.500-3.200z`, c) + fill(`M35.500 ${y - 3.5}l-8.500 3.200c1 3.400 7.500 3.200 8.500-3.200z`, c) + (p ? dot(17.5, y - .6, 1.2, p) + dot(30.5, y - .6, 1.2, p) : '');
const FACE = {
  gnash: ['#f3b98a', fill('M9 21C1 17 0 8 5 2c1 6 4 9 10 11z', '#efe0b8') + fill('M39 21c8-4 9-13 4-19-1 6-4 9-10 11z', '#efe0b8') + fill('M9 23c0-9 6-14 15-14s15 5 15 14c0 5-1 8-2 11-2 7-7 11-13 11s-11-4-13-11c-1-3-2-6-2-11z', '#c8623a') + fill('M10 19c5-4 23-4 28 0l-1 4-13-1.500L11 23z', '#9c4427') + glare(26, '#ffe046') + fill('M21.500 29h5l1 3h-7z', '#8a3a20') + fill('M13 35c6-2.500 16-2.500 22 0-2 5-6 7-11 7s-9-2-11-7z', '#4a1712') + fill('M14.500 37l1.700-10 3.300 9.500z', '#fff6dc') + fill('M33.500 37l-1.700-10-3.300 9.500z', '#fff6dc') + fill('M21 35.500l1.500 3 1.500-3 1.500 3 1.500-3z', '#fff6dc')],
  rime: ['#b9dcf5', fill('M8 20l1-12 6 6 3-11 6 9 6-9 3 11 6-6 1 12z', '#58c9f2') + fill('M12 18l2-7 4 5 6-9 6 9 4-5 2 7z', '#c9f3ff') + fill('M9 25c0-9 6-13 15-13s15 4 15 13-5 20-15 20S9 34 9 25z', '#cfeaf5') + fill('M8.500 28c5 2 26 2 31 0-.500 10-6 17.500-15.500 17.500S9 38 8.500 28z', '#2f5fa8') + fill('M8.500 28c5 2 26 2 31 0l-.500 4.500c-6 1.500-24 1.500-30 0z', '#4a7fcb') + line('M24 34v9', '#24477f', 1.6) + glare(24, '#fff', '#1b7fc4') + fill('M22.500 13l1.500 6 1.500-6z', '#58c9f2')],
  tempest: ['#c9bdf0', fill('M7 26c-3-10 4-19 17-19s20 9 17 19l-3 8H10z', '#eef0fa') + fill('M12 22c0-7 5-10 12-10s12 3 12 10c0 8-4 14-12 14s-12-6-12-14z', '#dba988') + fill('M10 17c8-3 20-3 28 0l-1-6-5 2-3-8-5 7-5-7-3 8-5-2z', '#e8b23c') + dot(24, 14.5, 1.8, '#8ff0ff') + glare(24, '#9df2ff', '') + line('M12.500 19.500l8 2.500M35.500 19.500l-8 2.500', '#fff', 2.6) + fill('M24 28c-3 0-5 1.500-9 1-2 9 2 14 9 18 7-4 11-9 9-18-4 .500-6-1-9-1z', '#fff') + line('M20.500 33.500q3.500 1.600 7 0', '#b98a70', 1.6) + line('M19 37l1 5M29 37l-1 5M24 37v6', '#ccd0e6', 1.3)],
  ember: ['#ffd9a0', fill('M8 25C5 14 12 12 11 4c6 2 8 5 8 9 1-6 3-9 6-12 1 5 4 7 4 12 2-3 4-5 8-6-2 6 6 10 3 18l-4 6H12z', '#ff7a18') + fill('M13 23c-1-7 3-8 4-12 3 2 4 5 4 7 1-4 2-6 4-8 1 4 3 5 3 9 2-3 3-4 5-5 0 4 3 5 2 10z', '#ffc445') + fill('M11.500 25c0-7 5-9 12.500-9s12.500 2 12.500 9c0 9-5 18-12.500 18S11.500 34 11.500 25z', '#8f4b31') + glare(27, '#ffe678') + fill('M22.500 31h3l.700 2h-4.400z', '#6b3120') + fill('M19 36.500c2-1.200 3.500-.800 5-.300 1.500-.500 3-.900 5 .300-1.500 2.500-8.500 2.500-10 0z', '#d8322c') + line('M11.500 21c7-3 18-3 25 0', '#ffc145', 2.6) + dot(24, 19, 2.2, '#d8322c') + dot(10.5, 34, 2.2, '#ffc145') + dot(37.5, 34, 2.2, '#ffc145')],
  dredge: ['#a9d8d0', fill('M11 26c0-8 5-12 13-12s13 4 13 12c0 5-1.500 7.500-4 9l-.500 6c0 3-17 3-17 0l-.500-6c-2.500-1.500-4-4-4-9z', '#ece8d4') + oval(18, 26.5, 4.2, 4.6, K) + oval(30, 26.5, 4.2, 4.6, K) + dot(18.4, 26.8, 1.7, '#5ff0c0') + dot(29.6, 26.8, 1.7, '#5ff0c0') + fill('M24 30l2 4h-4z', K) + line('M17 38h14M20 36v5M24 36v5M28 36v5', '#5a5648', 1.3) + fill('M2 19c2-8 7-8 11-14 4 3 7 3 11 1 4 2 7 2 11-1 4 6 9 6 11 14-6-3-13-4-22-4S8 16 2 19z', '#22283c') + line('M4 18C10 14.500 16 14 24 14s14 .500 20 4', '#d9a441', 1.8) + dot(24, 9.5, 2, '#d9a441')],
  mire: ['#e3dfa0', fill('M11 14l1-10 5 6 2-8 5 7 5-7 2 8 5-6 1 10z', '#e0672f') + fill('M8 21c0-7 6-10 16-10s16 3 16 10c0 4-1 6-3 8 3 4 2 14-13 14S8 33 11 29c-2-2-3-4-3-8z', '#64a83e') + fill('M12 32c4-3 20-3 24 0 2 5-2 9-12 9s-14-4-12-9z', '#d8d27a') + line('M12 33.500c6 2.500 18 2.500 24 0', '#2f4a1e', 1.8) + fill('M15 34.500l1.500 3.500 1.700-3zM29.800 35l1.700 3 1.500-3.500z', '#fff') + dot(21, 28.5, 1.1, '#2f4a1e') + dot(27, 28.5, 1.1, '#2f4a1e') + dot(14, 19, 5, '#c8f03c') + dot(34, 19, 5, '#c8f03c') + oval(14.5, 19, 1.3, 3.8, K) + oval(33.5, 19, 1.3, 3.8, K) + line('M8.500 16.500l9-2.500M39.500 16.500l-9-2.500', '#3f7a34', 2.4)],
  rivet: ['#c8d6e0', line('M24 10V4', '#4b5563', 2.4) + dot(24, 3.6, 2.6, '#c93a34') + box(4, 20, 6, 12, '#8b97a6', 2) + box(38, 20, 6, 12, '#8b97a6', 2) + fill('M9 22C9 13 15 9 24 9s15 4 15 13v14c0 5-4 8-15 8S9 41 9 36z', '#c08a3e') + fill('M9 22C9 13 15 9 24 9v35C13 44 9 41 9 36z', '#d29d4d') + box(11.5, 18.5, 25, 9, K, 4.5) + box(14, 21, 8.5, 4, '#6fe6ff', 2) + box(25.5, 21, 8.5, 4, '#6fe6ff', 2) + box(15, 32.5, 18, 7.5, '#4b5563', 2) + line('M19.500 33v6.500M24 33v6.500M28.500 33v6.500', '#aab6c4', 1.6) + dot(12.5, 31, 1.2, '#7a5320') + dot(35.5, 31, 1.2, '#7a5320')],
  umbra: ['#d9c4f2', fill('M24 1c10 4 18 13 18 28 0 8-2 13-5 17H11c-3-4-5-9-5-17C6 14 14 5 24 1z', '#3d2264') + fill('M24 8c7 3 12 9 12 19 0 9-4 16-12 16s-12-7-12-16C12 17 17 11 24 8z', '#1c0f33') + fill('M14.500 25c0-7 4-11 9.500-11s9.500 4 9.500 11-4 16-9.500 16-9.500-9-9.500-16z', '#f0e9f7') + fill('M15.500 23.500c3-2 5.500-1 7 2-2.500 2.500-6 2-7-2zM32.500 23.500c-3-2-5.500-1-7 2 2.500 2.500 6 2 7-2z', K) + dot(19.3, 24.6, 1.2, '#ff5fd0') + dot(28.7, 24.6, 1.2, '#ff5fd0') + line('M24 16v4M18 30l1 5M30 30l-1 5', '#b04fd8', 1.7) + line('M21.500 36.500h5', K, 1.6)],
};
function box(x, y, w, h, c, r = 0) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`; }
export const TITLE = { gnash: 'Gnash', rime: 'Rime', tempest: 'Tempest', ember: 'Ember', dredge: 'Dredge', mire: 'Mire', rivet: 'Rivet', umbra: 'Umbra' };
export const portrait = (id, size = 48) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}"><rect width="48" height="48" rx="11" fill="${FACE[id][0]}"/>${FACE[id][1]}</svg>`;
// A piece on the board: the fighter's face, ringed in the side's colour, under a small sign that says which piece it is.
const SIGN = { p: 'M0-5.200a2.300 2.300 0 0 1 1.500 4L2.800 3H4v2.200h-8V3h1.200l1.300-4.200a2.300 2.300 0 0 1 1.500-4z', n: 'M-3.600 5.200h7.600c.300-4.500-.300-8.500-4.800-9.700L-2-6l-.800 2.200C-4.300-2.500-5-.800-5.200.500c.300 1.300 1.700 1.500 2.600.700L-.500.300c0 2-2.600 2.700-3.100 4.900z', b: 'M0-6.200c2.200 1.700 3.300 3.300 3.300 5C3.300.300 2.500 1.500 1.600 2L2.300 3H4v2.200h-8V3h1.700l.700-1C-2.500 1.500-3.300.300-3.300-1.200c0-1.700 1.100-3.300 3.300-5z', r: 'M-4-5.500h2v1.500h1v-1.500h2V-4h1v-1.500h2V-2L2.700-1l.500 4H4.500v2.200h-9V3h1.300l.500-4L-4-2z', q: 'M-3.500 5.200L-5.600-3.200-2.600-.500-1.700-5.500 0-1l1.700-4.500.9 5 3-2.700-2.100 8.400z', k: 'M-.8-6.800H.8v1.300h1.300v1.500H.8v1.300C2.500-3.500 5-3 5-.700 5 1 3.800 2 3.200 2.900v2.300h-6.400V2.900C-3.800 2-5 1-5-.700-5-3-2.500-3.500-.8-2.700V-4h-1.300v-1.500h1.300z' };
export const token = (id, type, color) => { const w = color === 'w', a = w ? '#fffaf0' : '#14181d', b = w ? '#2a2320' : '#f2ede2'; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="29" r="17" fill="${w ? '#fff3d6' : '#4a5563'}" stroke="${a}" stroke-width="3.200"/><circle cx="24" cy="29" r="18.900" fill="none" stroke="${b}" stroke-width=".900" opacity=".750"/><g transform="translate(24 29.700) scale(.700) translate(-24 -24)">${FACE[id][1]}</g><path transform="translate(24 8.800) scale(1.180)" d="${SIGN[type]}" fill="${a}" stroke="${b}" stroke-width="1.700" stroke-linejoin="round" paint-order="stroke"/></svg>`; };
export const uri = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
