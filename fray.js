// The chess behind the fighting minigame. Pieces move as always, but taking one only starts a fight, and either piece can come out of it.
// So there is no check and no mate: the game ends when a king loses a fight. A move is written e2e4, or e4d5+ when the attacker won and e4d5- when it lost.
import { CAST, power } from './brawl.js';
const F = 'abcdefgh', sq = i => F[i & 7] + (8 - (i >> 3)), at = s => F.indexOf(s[0]) + (8 - s[1]) * 8, other = c => (c === 'w' ? 'b' : 'w');
const STEP = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; STEP.q = STEP.k = [...STEP.b, ...STEP.r];
export class Fray {
  constructor(moves = []) {
    this.b = [...'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR'].map(c => (c === '.' ? null : { type: c.toLowerCase(), color: c === c.toLowerCase() ? 'b' : 'w' }));
    this.t = 'w'; this.rights = 'KQkq'; this.ep = -1; this.list = []; for (const m of moves) this.play(m);
  }
  turn() { return this.t; }
  get(s) { return this.b[at(s)] || undefined; }
  king(c) { return this.b.findIndex(p => p && p.type === 'k' && p.color === c); }
  over() { return this.king('w') < 0 ? 'b' : this.king('b') < 0 ? 'w' : null; }
  // Everything the side to move can do. Kings may step into danger; that is their owner's business.
  moves() {
    const out = [], me = this.t; if (this.over()) return out;
    const add = (i, j, more) => { const p = this.b[i], x = more?.ep ? { type: 'p' } : this.b[j], m = { color: me, piece: p.type, from: sq(i), to: sq(j), ...(x && { captured: x.type }), ...more }; for (const k of p.type === 'p' && (j < 8 || j > 55) ? 'qrbn' : ['']) { const lan = m.from + m.to + k; out.push({ ...m, ...(k && { promotion: k }), lan, san: lan }); } };
    this.b.forEach((p, i) => {
      if (!p || p.color !== me) return; const x = i & 7, y = i >> 3, on = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8;
      if (p.type === 'p') {
        const d = me === 'w' ? -1 : 1; if (!this.b[i + d * 8]) { add(i, i + d * 8); if (y === (me === 'w' ? 6 : 1) && !this.b[i + d * 16]) add(i, i + d * 16); }
        for (const a of [-1, 1]) if (on(x + a, y + d)) { const j = i + d * 8 + a, q = this.b[j]; if (q && q.color !== me) add(i, j); else if (j === this.ep) add(i, j, { ep: true }); } return;
      }
      for (const [a, b] of STEP[p.type]) for (let n = 1; on(x + a * n, y + b * n); n++) { const j = (y + b * n) * 8 + x + a * n, q = this.b[j]; if (!q || q.color !== me) add(i, j); if (q || 'nk'.includes(p.type)) break; }
      if (p.type === 'k') { const r = me === 'w' ? ['K', 'Q'] : ['k', 'q']; if (this.rights.includes(r[0]) && !this.b[i + 1] && !this.b[i + 2]) add(i, i + 2); if (this.rights.includes(r[1]) && !this.b[i - 1] && !this.b[i - 2] && !this.b[i - 3]) add(i, i - 2); }
    });
    return out;
  }
  find(lan) { return this.moves().find(m => m.lan === lan); }
  // The position after a move, for thinking ahead.
  after(m, won = true) { const f = Object.create(Fray.prototype); f.b = this.b.slice(); f.t = this.t; f.rights = this.rights; f.ep = this.ep; f.list = []; f.apply(m, !won); return f; }
  play(t) {
    const won = t.endsWith('+'), lost = t.endsWith('-'), m = this.find(won || lost ? t.slice(0, -1) : t); if (!m || !!m.captured !== (won || lost)) throw Error('no such move: ' + t);
    const hit = this.apply(m, lost); this.list.push({ ...m, san: t, lan: m.lan, hit: sq(hit), ...(won || lost ? { won } : {}) }); return m;
  }
  apply(m, lost) {
    const i = at(m.from), j = at(m.to), p = this.b[i], hit = m.ep ? j + (this.t === 'w' ? 8 : -8) : j; this.b[i] = null; this.ep = -1;
    if (!lost) { this.b[hit] = null; this.b[j] = m.promotion ? { type: m.promotion, color: p.color } : p; if (p.type === 'p' && Math.abs(i - j) === 16) this.ep = (i + j) / 2; if (p.type === 'k' && Math.abs(i - j) === 2) { const r = j > i ? [j + 1, j - 1] : [j - 2, j + 1]; this.b[r[1]] = this.b[r[0]]; this.b[r[0]] = null; } }
    for (const [s, k] of [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (i === s || j === s && !lost) for (const c of k) this.rights = this.rights.replace(c, '');
    this.t = other(this.t); return hit;
  }
  history(o) { return o?.verbose ? this.list : this.list.map(m => m.san); }
  // Is this side's king standing where a piece could challenge it?
  inCheck(c = this.t) { const k = this.king(c); if (k < 0 || this.over()) return false; const t = this.t; this.t = other(c); const hit = this.moves().some(m => m.captured === 'k'); this.t = t; return hit; }
  fen() { let s = ''; for (let y = 0; y < 8; y++) { let n = 0; for (let x = 0; x < 8; x++) { const p = this.b[y * 8 + x]; if (!p) { n++; continue; } s += (n || '') + (p.color === 'w' ? p.type.toUpperCase() : p.type); n = 0; } s += (n || '') + (y < 7 ? '/' : ''); } return `${s} ${this.t} ${this.rights || '-'} ${this.ep < 0 ? '-' : sq(this.ep)} 0 ${(this.list.length >> 1) + 1}`; }
  outcome() { const w = this.over(); return w ? { res: w === 'w' ? '1-0' : '0-1', why: 'king' } : this.moves().length ? null : { res: '1/2-1/2', why: 'stale' }; }
}
// Who plays which piece in this game: six of the fighters, drawn from the invite code and the game's number, so both phones agree without asking.
const mix = str => { let n = 2166136261; for (const c of str) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return () => { n = Math.imul(n ^ n >>> 15, 2246822519) >>> 0; n = (n ^ n >>> 13) >>> 0; return n / 4294967296; }; };
// From one game to the next everyone moves three places on, so no piece keeps its fighter.
export function castOf(code, n) { const r = mix(code), l = CAST.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return Object.fromEntries([...'pnbrqk'].map((k, i) => [k, l[(i + (n - 1) * 3) % l.length]])); }
export const stageOf = (code, n, l, max) => Math.floor(mix(`${code}.${n}.${l}`)() * max);

/* The computer's side of the chess. It weighs every attack by how often it should win the fight: stronger pieces hit harder, so they win more of them. */
const WORTH = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 60 };
const value = f => { let v = 0; for (let i = 0; i < 64; i++) { const p = f.b[i]; if (!p) continue; const x = i & 7, y = i >> 3, up = p.color === 'w' ? 7 - y : y, mid = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)); v += (p.color === f.t ? 1 : -1) * (WORTH[p.type] + (p.type === 'k' ? -up * .12 : p.type === 'p' ? up * .05 + mid * .04 : mid * .07 + (up ? .08 : 0))); } return v; };
const odds = m => .5 + (power(m.piece) - power(m.captured)) * .0055, chance = m => WORTH[m.captured] * odds(m) - WORTH[m.piece] * (1 - odds(m));
function look(f, depth) {
  if (f.king(f.t) < 0) return -200; const l = f.moves(); if (!l.length) return 0;
  if (!depth) return value(f) + l.reduce((b, m) => (m.captured ? Math.max(b, chance(m)) : b), 0);
  let best = -1e9; for (const m of l) best = Math.max(best, score(f, m, depth)); return best * .95;  // sooner is better than later
}
const score = (f, m, depth) => (m.captured ? (m.captured === 'k' ? 200 : -look(f.after(m, true), depth - 1)) * odds(m) + (m.piece === 'k' ? -200 : -look(f.after(m, false), depth - 1)) * (1 - odds(m)) : -look(f.after(m), depth - 1));
// level 0 to 2: how far it looks and how often it settles for something else.
export function think(f, level, r = Math.random) {
  const l = f.moves().map(m => ({ m, v: score(f, m, level ? 2 : 1) + r() * [2.2, .6, .12][level] })).sort((a, b) => b.v - a.v);
  if (level === 2 && l.length > 1) { const best = l.slice(0, 5); for (const x of best) x.v = score(f, x.m, 3) + r() * .1; best.sort((a, b) => b.v - a.v); return best[0].m; }
  return l[0]?.m;
}
