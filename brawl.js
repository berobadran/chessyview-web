// The fight itself, as pure whole-number arithmetic: the same buttons give the same fight on every phone, which is what lets two phones share one.
// Positions are in 1/256 of a pixel and time is in frames, 60 a second. Fighter 0 is always the attacker and starts on the left.
import { BODY, REACH, TALLNESS } from './boxes.js';
export const REV = 5, STAGE = 560, VIEW = 320, HZ = 60, ROUND = 60, FULL = 1000;
export const L = 1, R = 2, U = 4, D = 8, HP = 16, LP = 32, BL = 64, HK = 128, LK = 256, QUIT = 512, HIT = HP | LP | HK | LK;
// What a fighter can be doing.
export const A = { IDLE: 0, WALK: 1, BACK: 2, CROUCH: 3, AIR: 4, LAND: 5, BLOCK: 6, LOW: 7, ATK: 8, SPEC: 9, HURT: 10, FALL: 11, DOWN: 12, RISE: 13, ICE: 14, GUARD: 15, DIZZY: 16, THROW: 17, HELD: 18, WIN: 19 };
const NAMES = 'X Y VX VY DIR HP ACT T MV HIT STUN PREV BUF BUFT E0 F0 E1 F1 E2 F2 E3 F3 SHOT SX SY SVX SVY ST SFX JUG IMM CD WHO LOW INV POW'.split(' ');
export const f = Object.fromEntries(NAMES.map((n, i) => [n, i])), SIZE = NAMES.length;
// Shared numbers after both fighters: the frame, the pause after a hit, who won (1 or 2) and for how long the round has been over, and which fighter is the attacker's.
export const G = { F: SIZE * 2, STOP: SIZE * 2 + 1, OVER: SIZE * 2 + 2, OT: SIZE * 2 + 3, TIME: SIZE * 2 + 4 }, LEN = SIZE * 2 + 5;
export const INTRO = 100, OUTRO = 170;
// How hard each piece hits, in hundredths. It follows what the pieces are worth: 1, 3, 3.5, 5, 9 and, for the king, 10. Each point adds 4.
export const WORTH = { p: 1, n: 3, b: 3.5, r: 5, q: 9, k: 10 }, power = t => 96 + 4 * WORTH[t];
const P = 256, GRAV = 108, { X, Y, VX, VY, DIR, ACT, T, MV, STUN, PREV, BUF, BUFT, E0, SHOT, SX, SY, SVX, SVY, ST, SFX, JUG, IMM, CD, WHO, LOW, INV, POW } = f, HPS = f.HP, HITS = f.HIT;

// Every ordinary attack: when it lands and what it does. Where it reaches is measured from the pictures (boxes.js). fx: 0 a plain hit, 1 knocks down, 2 launches, 3 sweeps the legs away.
const mv = (pose, start, on, rec, dmg, fx = 0, push = 2, big = 0) => ({ pose, start, on, rec, dmg, fx, push, big });
export const MOVES = {
  hp: mv('hp', 5, 3, 9, 6), lp: mv('lp', 4, 3, 7, 4), hk: mv('hk', 8, 4, 12, 9, 0, 4), lk: mv('lk', 7, 4, 10, 7, 0, 3),
  upper: mv('uphit', 6, 5, 22, 19, 2, 1, 1), jab: mv('jab', 4, 3, 7, 4), toe: mv('toe', 5, 3, 8, 5), low: mv('low', 6, 3, 10, 6),
  sweep: mv('sweep', 8, 4, 17, 8, 3), round: mv('round', 11, 4, 17, 13, 1, 3, 1), jp: mv('jp', 4, 40, 0, 8, 0, 3), jk: mv('jk', 4, 40, 0, 10, 1, 3),
};
export const KEYS = Object.keys(MOVES), M = Object.fromEntries(KEYS.map((k, i) => [k, i])), LIST = KEYS.map(k => MOVES[k]);

// Special moves: q is what the thumb does first (D down, F toward the opponent, B away from them), b the button that ends it. No two fighters share one.
// k is how it works, s when it starts, rec how long they stand open afterwards, d the damage out of 100, fx as above or 4 freezes, 5 hauls in, 6 dazes.
export const CAST = [
  { id: 'gnash', specials: [
    { n: 'Bone shard', q: 'DB', b: HP, k: 'shot', s: 13, rec: 20, v: 260, acc: 95, top: 2900, d: 8, fx: 0, y: 66 },
    { n: 'Blade storm', q: 'BF', b: LP, k: 'flurry', s: 9, len: 36, rec: 18, v: 300, d: 3, every: 10 },
    { n: 'Horn charge', q: 'FF', b: HK, k: 'rush', s: 10, len: 24, rec: 18, v: 1350, d: 10, fx: 2 }] },
  { id: 'rime', specials: [
    { n: 'Ice breath', q: 'DF', b: LP, k: 'cone', s: 15, len: 18, rec: 18, d: 3, fx: 4, reach: 112 },
    { n: 'Frost slide', q: 'BF', b: LK, k: 'rush', s: 6, len: 24, rec: 16, v: 1420, d: 9, fx: 3 },
    { n: 'Glacier', q: 'DB', b: HP, k: 'pillar', s: 15, len: 7, rec: 27, d: 13, fx: 2, at: 66, half: 28 }] },
  { id: 'tempest', specials: [
    { n: 'Sky bolt', q: 'DF', b: LP, k: 'sky', s: 28, aim: 12, len: 4, rec: 15, d: 13, fx: 1, half: 17 },
    { n: 'Storm flight', q: 'FF', b: HK, k: 'rush', s: 11, len: 34, rec: 18, v: 1750, d: 13, fx: 1, fly: 1 },
    { n: 'Blink', q: 'DB', b: LK, k: 'blink', s: 7, rec: 11, d: 7, fx: 1, far: 130 }] },
  { id: 'ember', specials: [
    { n: 'Fireball', q: 'DF', b: HP, k: 'shot', s: 13, rec: 20, v: 1300, d: 10, fx: 0, y: 62 },
    { n: 'Wildfire', q: 'DF', b: LK, k: 'shot', s: 11, rec: 19, v: 1000, d: 8, fx: 3, y: 14 },
    { n: 'Phoenix rise', q: 'DB', b: HP, k: 'rise', s: 4, rec: 24, v: 620, up: 2100, d: 14 }] },
  { id: 'dredge', specials: [
    { n: 'Chain haul', q: 'BF', b: LP, k: 'shot', s: 15, rec: 26, v: 1900, d: 5, fx: 5, y: 62 },
    { n: 'Cursed skull', q: 'DF', b: HK, k: 'shot', s: 16, rec: 20, v: 900, up: 960, g: 62, d: 12, fx: 1, y: 74 },
    { n: 'Anchor swing', q: 'DB', b: HP, k: 'whirl', s: 12, len: 32, rec: 18, d: 7, reach: 64 }] },
  { id: 'mire', specials: [
    { n: 'Venom spit', q: 'DF', b: HP, k: 'shot', s: 11, rec: 19, v: 1150, up: 700, g: 46, d: 8, fx: 0, y: 74, pool: 120 },
    { n: 'Plague cloud', q: 'BF', b: HP, k: 'shot', s: 17, rec: 18, v: 480, d: 3, fx: 6, y: 58 },
    { n: 'Serpent roll', q: 'BF', b: LK, k: 'rush', s: 8, len: 28, rec: 16, v: 1300, d: 10, fx: 1, back: 900 }] },
  { id: 'akuro', specials: [
    { n: 'Returning blade', q: 'BF', b: HP, k: 'shot', s: 12, rec: 22, v: 1900, d: 10, fx: 1, y: 64, turn: 70 },
    { n: 'Earth breaker', q: 'DB', b: LK, k: 'slam', s: 22, rec: 22, d: 11, reach: 150 },
    { n: 'Silent cut', q: 'FF', b: HK, k: 'cut', s: 15, len: 6, wait: 11, rec: 20, v: 6000, d: 13 }] },
  { id: 'umbra', specials: [
    { n: 'Shadow orb', q: 'DB', b: HP, k: 'shot', s: 14, rec: 18, v: 850, d: 10, fx: 0, y: 60, seek: 1 },
    { n: 'Vanish', q: 'DB', b: LK, k: 'port', s: 9, rec: 13, d: 10 },
    { n: 'Grave hands', q: 'DF', b: LK, k: 'slam', s: 24, rec: 20, d: 10, reach: 600, under: 1 }] },
];

// a, b: who fights. pa, pb: how hard they hit, 100 being a pawn.
export function begin(a, b, pa = 100, pb = 100) {
  const s = new Int32Array(LEN);
  [[a, STAGE / 2 - 72, 1, pa], [b, STAGE / 2 + 72, -1, pb]].forEach(([who, x, dir, pow], k) => { const o = k * SIZE; s[o + X] = x * P; s[o + DIR] = dir; s[o + HPS] = FULL; s[o + WHO] = who; s[o + POW] = pow; s[o + BUFT] = -99; for (let i = 0; i < 4; i++) s[o + E0 + i * 2 + 1] = -99; });
  s[G.TIME] = ROUND * HZ; return s;
}

const air = (s, a) => s[a + Y] > 0, abs = Math.abs;
const act = (s, a, x, m = 0) => { s[a + ACT] = x; s[a + T] = 0; s[a + MV] = m; s[a + HITS] = 0; };
export const special = (s, a) => CAST[s[a + WHO]].specials[s[a + MV]];
const free = q => q <= A.CROUCH || q === A.BLOCK || q === A.LOW;
const CODE = { D: 1, F: 2, B: 3, U: 4 };
// Did the thumb do this lately? Touch screens are slippery, so there is more time than an arcade gives.
function did(s, a, q, at) {
  let t = at; for (let i = q.length - 1, k = 0; i >= 0; i--, k++) { if (s[a + E0 + k * 2] !== CODE[q[i]] || t - s[a + E0 + k * 2 + 1] > (k ? 24 : 20)) return false; t = s[a + E0 + k * 2 + 1]; } return true;
}

function control(s, a, b, inp, say) {
  const F = s[G.F], fwd = s[a + DIR] > 0 ? R : L, back = s[a + DIR] > 0 ? L : R, press = inp & ~s[a + PREV];
  const note = c => { for (let i = 3; i > 0; i--) { s[a + E0 + i * 2] = s[a + E0 + i * 2 - 2]; s[a + E0 + i * 2 + 1] = s[a + E0 + i * 2 - 1]; } s[a + E0] = c; s[a + E0 + 1] = F; };
  if (press & D) note(1); if (press & U) note(4); if (press & fwd) note(2); if (press & back) note(3);
  if (press & HIT) { s[a + BUF] = press & HIT; s[a + BUFT] = F; }
  s[a + PREV] = inp;
  if (press & QUIT && !s[G.OVER]) { s[a + HPS] = 0; act(s, a, A.FALL); s[a + VY] = 900; s[a + VX] = 0; return; }
  const q = s[a + ACT], hit = F - s[a + BUFT] <= 7 ? s[a + BUF] : 0;
  if (q === A.AIR) { if (hit && !s[a + HITS]) { act(s, a, A.ATK, hit & (HP | LP) ? M.jp : M.jk); s[a + BUFT] = -99; say('whoosh', a); } return; }
  if (!free(q)) return;
  s[a + DIR] = s[b + X] === s[a + X] ? s[a + DIR] : s[b + X] > s[a + X] ? 1 : -1;
  if (hit) {
    const at = s[a + BUFT], l = CAST[s[a + WHO]].specials; s[a + BUFT] = -99; s[a + VX] = 0;
    for (let i = 0; i < l.length; i++) if (hit & l[i].b && did(s, a, l[i].q, at) && !(l[i].k === 'shot' && s[a + SHOT])) { act(s, a, A.SPEC, i); s[a + E0] = 0; say('special', a, i); return; }
    const near = abs(s[a + X] - s[b + X]) < room(s, a, b) + 8 * P, down = inp & D;
    if (hit & LP && inp & fwd && near && !air(s, b) && !s[b + INV] && (free(s[b + ACT]) || s[b + ACT] === A.GUARD)) { act(s, a, A.THROW); act(s, b, A.HELD); s[b + DIR] = -s[a + DIR]; s[b + VX] = 0; say('grab', a); return; }
    act(s, a, A.ATK, down ? hit & HP ? M.upper : hit & LP ? M.jab : hit & HK ? M.low : M.toe : hit & HP ? M.hp : hit & LP ? M.lp : inp & back ? hit & HK ? M.round : M.sweep : hit & HK ? M.hk : M.lk);
    s[a + LOW] = down ? 1 : 0; say('whoosh', a); return;
  }
  const to = x => { if (q !== x) act(s, a, x); };
  if (inp & BL) { s[a + VX] = 0; return to(inp & D ? A.LOW : A.BLOCK); }
  if (inp & U) { act(s, a, A.AIR); s[a + VY] = 2340; s[a + VX] = inp & R ? 740 : inp & L ? -740 : 0; s[a + Y] = 1; say('jump', a); return; }
  if (inp & D) { s[a + VX] = 0; return to(A.CROUCH); }
  if (inp & fwd && !(inp & back)) { s[a + VX] = s[a + DIR] * 520; return to(A.WALK); }
  if (inp & back && !(inp & fwd)) { s[a + VX] = -s[a + DIR] * 430; return to(A.BACK); }
  s[a + VX] = 0; to(A.IDLE);
}

// One attack lands on b. fx as in MOVES, and 4 freezes, 5 hauls them in, 6 leaves them dazed.
function strike(s, a, b, { dmg, fx = 0, push = 2, big = 0, spec = 0, from = s[a + X] }, say) {
  const q = s[b + ACT], side = from === s[b + X] ? -s[b + DIR] : from > s[b + X] ? -1 : 1;
  if ((q === A.BLOCK || q === A.LOW || q === A.GUARD) && s[b + DIR] === -side) {
    s[b + HPS] = Math.max(1, s[b + HPS] - (spec ? Math.max(1, dmg >> 2) : dmg > 10 ? 2 : 1) * 10); s[b + LOW] = q === A.GUARD ? s[b + LOW] : q === A.LOW ? 1 : 0; act(s, b, A.GUARD); s[b + STUN] = big ? 16 : 11; s[b + VX] = side * (push + 1) * P; s[G.STOP] = 4; say('block', b); return false;
  }
  const iced = q === A.ICE; if (fx >= 4 && (s[b + IMM] || iced || air(s, b))) fx = air(s, b) ? 1 : 0;
  const hurt = Math.max(10, Math.floor(dmg * s[a + POW] / (10 + s[b + JUG] * 5))); s[b + HPS] = Math.max(0, s[b + HPS] - hurt); s[b + VX] = side * push * P; s[b + DIR] = -side;
  s[G.STOP] = big || fx === 2 ? 9 : 5; say(fx === 4 ? 'freeze' : big || fx === 2 ? 'smash' : 'hit', b, Math.round(hurt / 10));
  if (!s[b + HPS]) { act(s, b, A.FALL); s[b + VY] = 1500; s[b + VX] = side * 520; s[G.STOP] = 14; return true; }
  if (fx === 4) { act(s, b, A.ICE); s[b + STUN] = 80; s[b + VX] = 0; s[b + IMM] = 260; }
  else if (fx === 5) { act(s, b, A.DIZZY); s[b + STUN] = 58; s[b + IMM] = 260; s[b + VX] = 0; s[b + MV] = 1; }
  else if (fx === 6) { act(s, b, A.DIZZY); s[b + STUN] = 70; s[b + IMM] = 260; s[b + VX] = 0; }
  else if (fx || air(s, b)) { s[b + JUG]++; act(s, b, A.FALL); s[b + VY] = fx === 2 ? 2000 : fx === 3 ? 620 : 1150; s[b + VX] = side * (fx === 2 ? 260 : fx === 3 ? 160 : 620); if (!air(s, b)) s[b + Y] = 1; }
  else { act(s, b, A.HURT); s[b + STUN] = 15 + (dmg >> 2); s[b + LOW] = push === 3 ? 1 : 0; }
  return true;
}
const open = (s, b) => !s[b + INV] && s[b + ACT] !== A.DOWN && s[b + ACT] !== A.RISE && s[b + ACT] !== A.HELD && s[b + HPS] > 0;
// Which picture shows where a fighter's body is right now. Frames between two pictures count as the nearer one.
function pose(s, o) {
  const q = s[o + ACT], t = s[o + T];
  switch (q) {
    case A.CROUCH: return t > 1 ? 'crouch' : 'idle'; case A.AIR: return t < 9 ? 'up' : 'tuck'; case A.BLOCK: return 'block'; case A.LOW: return t > 1 ? 'lowblock' : 'crouch';
    case A.GUARD: return s[o + LOW] ? 'lowblock' : 'block'; case A.HURT: return s[o + LOW] ? 'gut' : 'hurt'; case A.FALL: return 'fall'; case A.ICE: return 'hurt'; case A.DIZZY: return s[o + MV] === 1 && t < 24 ? 'gut' : 'dizzy'; case A.THROW: return 'grab'; case A.WIN: return 'win';
    case A.ATK: { const m = LIST[s[o + MV]]; return t >= m.start && t < m.start + lasts(m) ? m.pose : s[o + MV] >= M.jp ? 'tuck' : s[o + LOW] ? 'crouch' : 'idle'; }
    case A.SPEC: { const m = special(s, o); return m.k === 'rush' && t >= m.s && t < m.s + m.len + 3 ? dashing(s, o) : m.k === 'flurry' && t >= m.s ? 'flur1' : m.k === 'rise' && t > m.s && t < 200 ? 'uphit' : m.k === 'slam' && t > m.s - 4 && t < m.s + 10 ? m.under ? 'summon' : 'pound' : m.k === 'cut' ? t < m.s ? 'iai0' : 'iai' : m.k === 'whirl' && t >= m.s ? 'whirl' : m.k === 'pillar' && t >= m.s ? 'lift' : 'idle'; }
    default: return 'idle';
  }
}
// A fist hurts for as long as it is seen stretched out.
const lasts = m => m.on + Math.trunc(m.rec * 3 / 10);
const looks = (s, o, name, from) => { const l = from[CAST[s[o + WHO]].id]; return l[name] || l.idle; };
const dashing = (s, o) => { const l = BODY[CAST[s[o + WHO]].id]; return ['slide', 'fly', 'roll', 'charge'].find(k => l[k]) || 'idle'; };
// Do two pictures touch? limb says how far the attack reaches at each height; the body is as wide as it is drawn. Both are looked at in steps of 8 upward from the feet, and 4 pixels are forgiven.
function meets(s, limb, ax, ay, dir, b) {
  if (!open(s, b)) return false; const body = looks(s, b, pose(s, b), BODY), dx = (s[b + X] - ax) * dir, facing = s[b + DIR] === -dir, H = TALLNESS * P;
  for (let i = 0; i < limb.length; i++) {
    if (!limb[i]) continue; const y = ay + i * H;
    for (let j = 0; j < body.length; j++) { const w = body[j], z = s[b + Y] + j * H; if (!w || z >= y + H + 4 * P || z + H + 4 * P <= y) continue; if (dx - (facing ? w[1] : -w[0]) * P < (limb[i] + 4) * P && dx + (facing ? -w[0] : w[1]) * P > -4 * P) return true; }
  }
  return false;
}
const touch = (s, a, b, name) => meets(s, looks(s, a, name, REACH), s[a + X], s[a + Y], s[a + DIR], b);
// The same for an attack that fills a place: this far to both sides of x, from the ground up to that many steps.
const fills = (s, b, x, half, steps) => meets(s, Array(steps).fill(half * 2), x - half * P, 0, 1, b);
// How close two of them can stand: trunk against trunk.
const TRUNK = CAST.map(c => { const l = BODY[c.id].idle.filter(Boolean).map(w => w[1]).sort((x, y) => x - y); return l[l.length >> 1]; });
const room = (s, a, b) => (TRUNK[s[a + WHO]] + TRUNK[s[b + WHO]] + 2) * P;

function moving(s, a, b, say) {
  const q = s[a + ACT], t = ++s[a + T], dir = s[a + DIR]; if (s[a + IMM]) s[a + IMM]--; if (s[a + INV]) s[a + INV]--;
  const fall = () => { s[a + VY] -= GRAV; s[a + Y] += s[a + VY]; if (s[a + Y] <= 0) { s[a + Y] = 0; s[a + VY] = 0; return true; } return false; };
  const slow = n => { const v = s[a + VX]; s[a + VX] = abs(v) < n ? 0 : v - Math.sign(v) * n; }, idle = () => { act(s, a, A.IDLE); s[a + LOW] = 0; s[a + JUG] = 0; };
  s[a + X] += s[a + VX];
  if (q === A.AIR) { if (fall()) { act(s, a, A.LAND); s[a + VX] = 0; say('land', a); } }
  else if (q === A.LAND) { if (t > 3) idle(); }
  else if (q === A.ATK) {
    const m = LIST[s[a + MV]]; if (s[a + MV] >= M.jp) { if (fall()) { act(s, a, A.LAND); s[a + VX] = 0; say('land', a); } } else if (t > m.start + m.on + m.rec) { const low = s[a + LOW]; idle(); if (low) act(s, a, A.CROUCH); }
  } else if (q === A.HURT || q === A.GUARD) { slow(36); if (--s[a + STUN] <= 0) idle(); }
  else if (q === A.FALL) { if (fall()) { act(s, a, A.DOWN); s[a + VX] = Math.trunc(s[a + VX] / 2); say('thud', a); } }
  else if (q === A.DOWN) { slow(40); if (t > 26 && s[a + HPS] > 0) { act(s, a, A.RISE); s[a + VX] = 0; } }
  else if (q === A.RISE) { if (t > 15) { idle(); s[a + INV] = 8; } }
  else if (q === A.ICE || q === A.DIZZY) {
    if (q === A.DIZZY && s[a + MV] === 1 && t > 5) { const gap = s[b + X] - s[a + X]; if (abs(gap) > room(s, a, b) + 4 * P) s[a + X] += Math.sign(gap) * 1500; }
    if (--s[a + STUN] <= 0) idle();
  } else if (q === A.THROW) { if (t === 12) { s[b + X] = s[a + X] - dir * 14 * P; act(s, b, A.FALL); s[b + Y] = 34 * P; s[b + VY] = 1000; s[b + VX] = -dir * 700; s[b + HPS] = Math.max(0, s[b + HPS] - Math.floor(12 * s[a + POW] / 10)); s[b + JUG] = 3; say('smash', b, Math.round(12 * s[a + POW] / 100)); s[G.STOP] = 5; } if (t > 30) idle(); }
  else if (q === A.HELD) { if (t > 20 || s[b + ACT] !== A.THROW) idle(); }
  else if (q === A.SPEC) spec(s, a, b, special(s, a), t, dir, fall, idle, say);
}
function spec(s, a, b, m, t, dir, fall, idle, say) {
  if (m.k === 'shot') {
    if (t === m.s) { s[a + SHOT] = 1; s[a + SX] = s[a + X] + dir * 26 * P; s[a + SY] = s[a + Y] + m.y * P; s[a + SVX] = dir * m.v; s[a + SVY] = m.up || 0; s[a + ST] = 0; s[a + SFX] = s[a + MV]; say('shot', a, s[a + MV]); }
    if (t > m.s + m.rec) idle();
  } else if (m.k === 'rush') {
    if (t === m.s) { s[a + VX] = dir * m.v; say('dash', a); }
    if (t > m.s && t <= m.s + m.len && !s[a + HITS] && touch(s, a, b, dashing(s, a))) { s[a + HITS] = 1; const hit = strike(s, a, b, { dmg: m.d, fx: m.fx, push: 3, spec: 1 }, say); s[a + VX] = hit ? dir * (m.back ? -m.back : 260) : -dir * 420; s[a + T] = m.s + m.len; }
    else if (t === m.s + m.len) s[a + VX] = Math.trunc(s[a + VX] / 4);
    if (t === m.s + m.len + 7) s[a + VX] = 0; if (t > m.s + m.len + m.rec) idle();
  } else if (m.k === 'flurry') {
    if (t === m.s) s[a + VX] = dir * m.v; const n = t - m.s;
    if (n >= 0 && n < m.len && n % m.every === 0) { say('whoosh', a); if ((touch(s, a, b, 'flur1') || touch(s, a, b, 'flur2'))) { const last = n + m.every >= m.len; strike(s, a, b, { dmg: m.d, fx: last ? 1 : 0, push: last ? 3 : 1, spec: 1 }, say); } }
    if (n === m.len) s[a + VX] = 0; if (n > m.len + m.rec) idle();
  } else if (m.k === 'rise') {
    if (t === m.s) { s[a + VY] = m.up; s[a + VX] = dir * m.v; s[a + Y] = 1; s[a + INV] = 5; say('dash', a); }
    if (t > m.s && s[a + HITS] < 2) { if (!s[a + HITS] && t < m.s + 17 && touch(s, a, b, 'uphit')) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: 2, push: 2, big: 1, spec: 1 }, say); } if (fall()) { s[a + HITS] = 2; s[a + VX] = 0; s[a + T] = 200; say('land', a); } }
    if (s[a + HITS] === 2 && t > 200 + m.rec) idle();
  } else if (m.k === 'port') {
    if (t === m.s) { s[a + INV] = 14; say('vanish', a); }
    if (t === m.s + 12) { const side = s[b + X] > s[a + X] ? 1 : -1; let x = s[b + X] + side * (room(s, a, b) + 2 * P); if (x < 22 * P || x > (STAGE - 22) * P) x = s[b + X] - side * (room(s, a, b) + 2 * P); s[a + X] = x; s[a + DIR] = s[b + X] > x ? 1 : -1; say('appear', a); }
    if (m.d && t >= m.s + 17 && t < m.s + 21 && !s[a + HITS] && touch(s, a, b, 'hp')) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: 1, push: 2, spec: 1 }, say); }
    if (t > m.s + 14 + (m.d ? 8 : 0) + m.rec) idle();
  } else if (m.k === 'blink') {
    if (t === m.s) { s[a + INV] = 14; say('vanish', a); }
    if (t === m.s + 12) { s[a + X] = Math.max(22 * P, Math.min((STAGE - 22) * P, s[a + X] + dir * m.far * P)); say('appear', a); }
    // Whoever stands where the lightning lets go of them gets the rest of it.
    if (t >= m.s + 13 && t < m.s + 17 && !s[a + HITS] && fills(s, b, s[a + X], 26, 11)) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: m.fx, push: 2, spec: 1 }, say); }
    if (t > m.s + 14 + m.rec) idle();
  } else if (m.k === 'cone') {
    // It spreads out from the mouth, and can still catch someone who walks into it.
    const n = t - m.s; if (n === 0) say('shot', a, s[a + MV]);
    if (n >= 0 && n < m.len && !s[a + HITS]) { const far = Math.min(m.reach, 34 + n * 10); if (meets(s, [0, 0, 0, far, far, far, far, far, far, far, far], s[a + X], s[a + Y], dir, b)) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: m.fx, push: 2, spec: 1 }, say); } }
    if (n > m.len + m.rec) idle();
  } else if (m.k === 'pillar') {
    const n = t - m.s; if (n === 0) { s[a + SX] = s[a + X] + dir * m.at * P; say('ice', a); }
    if (n >= 0 && n < m.len && !s[a + HITS] && fills(s, b, s[a + SX], m.half, 11)) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: m.fx, push: 2, big: 1, spec: 1 }, say); }
    if (n > m.len + m.rec) idle();
  } else if (m.k === 'sky') {
    // The mark on the ground shows where it will come down.
    if (t === m.aim) s[a + SX] = s[b + X]; const n = t - m.s; if (n === 0) say('thunder', a);
    if (n >= 0 && n < m.len && !s[a + HITS] && fills(s, b, s[a + SX], m.half, 30)) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: m.fx, push: 1, spec: 1 }, say); }
    if (n > m.len + m.rec) idle();
  } else if (m.k === 'whirl') {
    // Round and round overhead, on both sides. Someone standing in it is hit twice.
    const n = t - m.s; if (n >= 0 && n < m.len) { if (n % 16 === 0) { s[a + HITS] = 0; say('whoosh', a); } if (!s[a + HITS] && n % 16 > 2) { const side = s[b + X] < s[a + X] ? -1 : 1; if (meets(s, [0, 0, 0, 0, 0, m.reach, m.reach, m.reach, m.reach, m.reach, m.reach, m.reach], s[a + X], s[a + Y], side, b)) { s[a + HITS] = 1; strike(s, a, b, { dmg: m.d, fx: n >= 16 ? 1 : 0, push: n >= 16 ? 3 : 0, spec: 1 }, say); } } }
    if (n > m.len + m.rec) idle();
  } else if (m.k === 'cut') {
    // Straight past them, and the cut opens a moment later.
    const n = t - m.s; if (n === 0) { s[a + SX] = s[a + X]; s[a + VX] = dir * m.v; s[a + INV] = m.len + 1; say('dash', a); }
    if (n === m.len) { s[a + VX] = 0; const gone = abs(s[a + X] - s[a + SX]); if (meets(s, Array(9).fill(Math.trunc(gone / P)), s[a + SX], 0, dir, b)) s[a + HITS] = 1; }
    if (n === m.len + m.wait && s[a + HITS] && open(s, b)) { strike(s, a, b, { dmg: m.d, fx: 1, push: 1, big: 1, spec: 1, from: s[a + SX] }, say); }
    if (n > m.len + m.wait + m.rec) idle();
  } else if (m.k === 'slam') {
    if (t === m.s) { say('quake', a); if (!air(s, b) && open(s, b) && abs(s[a + X] - s[b + X]) < m.reach * P) strike(s, a, b, { dmg: m.d, fx: m.under ? 1 : 3, push: 1, spec: 1 }, say); }
    if (t > m.s + m.rec) idle();
  }
}
const BALL = [6, 6];  // what flies is about 16 high, and its middle is where it's drawn
function flying(s, a, b, say) {
  if (!s[a + SHOT]) return; const m = CAST[s[a + WHO]].specials[s[a + SFX]], t = ++s[a + ST];
  // Venom that hits the ground stays there for a while and burns whoever stands in it.
  if (s[a + SHOT] === 2) { if (t > m.pool) s[a + SHOT] = 0; else if (t % 34 === 6 && fills(s, b, s[a + SX], 24, 1)) strike(s, a, b, { dmg: 3, push: 0, spec: 1, from: s[a + SX] }, say); return; }
  s[a + SX] += s[a + SVX]; s[a + SY] += s[a + SVY]; if (m.acc && abs(s[a + SVX]) < m.top) s[a + SVX] += Math.sign(s[a + SVX]) * m.acc;
  // The blade slows down, turns round and comes home.
  if (m.turn) { const home = s[a + X] > s[a + SX] ? 1 : -1; if (t > 10) { s[a + SVX] += home * m.turn; if (abs(s[a + SVX]) > m.v) s[a + SVX] = home * m.v; } if (t > 24 && abs(s[a + X] - s[a + SX]) < 12 * P) { s[a + SHOT] = 0; return; } }
  if (m.g) s[a + SVY] -= m.g;
  if (m.seek && t < 90) { const aim = s[b + Y] + 44 * P; s[a + SVY] += Math.sign(aim - s[a + SY]) * 14; if (s[a + SVY] > 420) s[a + SVY] = 420; if (s[a + SVY] < -420) s[a + SVY] = -420; }
  if (s[a + SX] < -20 * P || s[a + SX] > (STAGE + 20) * P || s[a + SY] < 0 || t > 240) { if (s[a + SY] < 0) { say('splash', a); if (m.pool && s[a + SX] > 0 && s[a + SX] < STAGE * P) { s[a + SHOT] = 2; s[a + SY] = 0; s[a + ST] = 0; return; } } s[a + SHOT] = 0; return; }
  const o = b; if (s[o + SHOT] === 1 && abs(s[a + SX] - s[o + SX]) < 16 * P && abs(s[a + SY] - s[o + SY]) < 18 * P) { s[a + SHOT] = s[o + SHOT] = 0; say('clash', a); return; }
  if (meets(s, BALL, s[a + SX], s[a + SY] - TALLNESS * P, Math.sign(s[a + SVX]) || 1, b)) { s[a + SHOT] = 0; strike(s, a, b, { dmg: m.d, fx: m.fx, push: 3, spec: 1, from: s[a + SX] - s[a + SVX] * 4 }, say); }
}

// One frame. i0 and i1 are the buttons held; say(kind, fighter, detail) tells the screen what to show and play.
const hush = () => {};
export function step(s, i0, i1, say = hush) {
  const F = ++s[G.F], a = 0, b = SIZE, tell = (k, o, x) => say(k, o / SIZE, x), lock = F < INTRO; if (lock) { i0 &= QUIT; i1 &= QUIT; }
  if (s[G.OVER]) { i0 = i1 = 0; s[G.OT]++; }
  if (F === INTRO) tell('bell', 0);
  // Buttons pressed during the short pause after a hit still count.
  if (s[G.STOP]) { s[G.STOP]--; for (const [o, i] of [[a, i0], [b, i1]]) { const n = i & ~s[o + PREV] & HIT; if (n) { s[o + BUF] = n; s[o + BUFT] = F + s[G.STOP]; s[o + PREV] |= n; } } return s; }
  const first = F & 1 ? [a, b, i0, i1] : [b, a, i1, i0];
  control(s, first[0], first[1], first[2], tell); control(s, first[1], first[0], first[3], tell);
  // Both attacks count when they land on the same frame.
  const was = [s[a + ACT], s[b + ACT]], hits = [];
  for (const [o, x] of [[a, b], [b, a]]) if (s[o + ACT] === A.ATK && !s[o + HITS]) { const m = LIST[s[o + MV]], t = s[o + T]; if (t >= m.start && t < m.start + lasts(m) && touch(s, o, x, m.pose)) hits.push([o, x, m]); }
  for (const [o, x, m] of hits) { s[o + HITS] = 1; strike(s, o, x, m, tell); }
  moving(s, first[0], first[1], tell); moving(s, first[1], first[0], tell); flying(s, first[0], first[1], tell); flying(s, first[1], first[0], tell);
  // Nobody walks through anybody, out of the arena or off the screen.
  const wall = o => { s[o + X] = Math.max(20 * P, Math.min((STAGE - 20) * P, s[o + X])); };
  const solid = o => s[o + ACT] !== A.DOWN && s[o + ACT] !== A.FALL && s[o + ACT] !== A.HELD && !(s[o + ACT] === A.SPEC && ['port', 'blink', 'cut'].includes(special(s, o).k));
  wall(a); wall(b); const gap = s[b + X] - s[a + X], near = room(s, a, b);
  if (abs(gap) < near && abs(s[a + Y] - s[b + Y]) < 58 * P && solid(a) && solid(b)) { const n = (near - abs(gap)) >> 1, d = gap > 0 || !gap && s[a + DIR] > 0 ? 1 : -1; s[a + X] -= d * n; s[b + X] += d * n; for (const [o, x, e] of [[a, b, 1], [b, a, -1]]) { const p = s[o + X]; wall(o); if (p !== s[o + X]) s[x + X] = s[o + X] + e * d * near; } wall(a); wall(b); }
  const far = (VIEW - 44) * P, g2 = s[b + X] - s[a + X]; if (abs(g2) > far) { const n = (abs(g2) - far + 1) >> 1, d = Math.sign(g2); s[a + X] += d * n; s[b + X] -= d * n; }
  if (!s[G.OVER]) {
    if (F >= INTRO) s[G.TIME]--; const x = s[a + HPS], y = s[b + HPS];
    // A tie goes to the piece that was standing there: the defender.
    if (!x || !y || !s[G.TIME]) { const w = !x ? 1 : !y ? 0 : x > y ? 0 : 1; s[G.OVER] = w + 1; tell(x && y ? 'time' : 'ko', w ? a : b); }
  } else for (const [k, o] of [[1, a], [2, b]]) if (s[G.OVER] === k && s[G.OT] > 34 && free(s[o + ACT])) { s[o + VX] = 0; act(s, o, A.WIN); }
  return s;
}
export const finished = s => s[G.OT] >= OUTRO;

// Someone to practise against: walks in, mixes attacks, throws a special now and then and blocks some of what comes.
export function rival(level = .5) {
  let hold = 0, left = 0, queue = [];
  return (s, me) => {
    const a = me * SIZE, b = SIZE - a, d = abs(s[a + X] - s[b + X]) / P, fwd = s[b + X] > s[a + X] ? R : L, back = fwd === R ? L : R, r = Math.random, dirs = { D, F: fwd, B: back };
    if (queue.length) return queue.shift(); if (left-- > 0) return hold; const plan = (h, n) => { hold = h; left = n; return h; };
    const danger = s[b + ACT] === A.ATK || s[b + ACT] === A.SPEC || s[b + SHOT]; if (danger && r() < level * .55) return plan(BL | (r() < .4 ? D : 0), 14);
    if (r() < .1 + level * .12) { const m = CAST[s[a + WHO]].specials[Math.floor(r() * 3)]; for (const c of m.q) queue.push(dirs[c], dirs[c], dirs[c], 0); queue.push(m.b, m.b, 0); return queue.shift(); }
    if (d > 62) return plan(r() < .75 ? fwd : r() < .5 ? fwd | U : back, 10 + r() * 18);
    if (r() < .35 + level * .3) { const k = [HP, LP, HK, LK, D | HP, back | LK, back | HK, fwd | LP, D | LK][Math.floor(r() * 9)]; queue.push(k & 15, k, k, 0); return plan(0, 6 + r() * 20 * (1 - level)); }
    return plan([0, back, D, BL, fwd][Math.floor(r() * 5)], 8 + r() * 16);
  };
}
