// The record of a game between two phones. Each side keeps its own copy and sends it whole; merging is the same in any order and any number of times.
import { Chess } from './vendor/chess.js';
import { Fray } from './fray.js';
// n: which game, r: how often moves were taken back, white: the seat that has White, end: { res, why } once it's over by agreement, resignation or time.
// With a clock: time is [minutes, seconds added per move], spent the milliseconds each move took, and at and by say when (on that seat's own clock) the position last changed.
// mode: 'mask' for Memory chess, 'duel' for Arena chess, or null. It belongs to the invite, so it stays the same for every game played with one code.
export const start = (white, time = null, mode = null) => ({ n: 1, r: 0, white, moves: [], end: null, time, mode, looks: {}, spent: [], at: 0, by: 'h' });
export const replay = (moves, mode) => { if (mode === 'duel') return new Fray(moves); const c = new Chess(); for (const m of moves) c.move(m); return c; };
const MODES = ['mask', 'duel'];
// In Arena chess a capture is a fight first: r and l say after which move, m is the capture and u the time it took to think of it. The move is written down once the fight is over.
export const pending = g => (g?.mode === 'duel' && g.duel && !g.end && g.duel.r === g.r && g.duel.l === g.moves.length ? g.duel : null);
const fight = (d, g) => { if (!d || g.mode !== 'duel' || g.end || d.r !== g.r || d.l !== g.moves.length || typeof d.m !== 'string' || d.m.length > 5) return null; const m = replay(g.moves, 'duel').find(d.m); return m?.captured ? { r: d.r, l: d.l, m: d.m, u: num(d.u, 864e5 * 30) } : null; };
export const seatToMove = g => (g.moves.length % 2 ? g.white === 'h' ? 'g' : 'h' : g.white);
export function result(g) {
  if (g.end) return g.end; const c = replay(g.moves, g.mode); if (g.mode === 'duel') return c.outcome(); if (!c.isGameOver()) return null;
  if (c.isCheckmate()) return { res: g.moves.length % 2 ? '1-0' : '0-1', why: 'mate' };
  return { res: '1/2-1/2', why: c.isStalemate() ? 'stale' : c.isInsufficientMaterial() ? 'few' : c.isThreefoldRepetition() ? 'three' : 'fifty' };
}
const legal = (moves, mode) => { try { replay(moves, mode); return true; } catch { return false; } };
const shape = g => g && Number.isInteger(g.n) && g.n > 0 && g.n < 1e4 && Number.isInteger(g.r) && g.r >= 0 && g.r < 1e4 && 'hg'.includes(g.white) && g.white.length === 1 && Array.isArray(g.moves) && g.moves.length < 1200 && g.moves.every(m => typeof m === 'string' && m.length < 9)
  && (!g.end || ['1-0', '0-1', '1/2-1/2'].includes(g.end.res) && ['resign', 'agreed', 'time'].includes(g.end.why));
// Takes over what the other side knows better. from: the seat that sent it. Anything it couldn't have done by itself is ignored.
const num = (x, max) => Number.isFinite(x) && x >= 0 && x <= max ? x : 0;
// Memory chess gives each seat one look at the real pieces per game: [take-backs, moves, when], in that seat's own time. Once used it stays used.
const eyes = l => Object.fromEntries(['h', 'g'].filter(s => Array.isArray(l?.[s])).map(s => [s, [num(l[s][0], 1e4), num(l[s][1], 1200), num(l[s][2], 1e14)]]));
const both = (a, b, from) => { const x = eyes(a), y = eyes(b), o = {}; for (const s of 'hg') { const v = s === from ? y[s] || x[s] : x[s] || y[s]; if (v) o[s] = v; } return o; };
const alike = (a, b) => ['h', 'g'].every(s => String(a?.[s] || '') === String(b?.[s] || ''));
const clock = g => { const t = Array.isArray(g.time) && num(g.time[0], 600) >= 1 ? [num(g.time[0], 600), num(g.time[1], 600)] : null; return { time: t, spent: t ? g.moves.map((_, i) => num(g.spent?.[i], 864e5 * 30)) : [], at: num(g.at, 1e14), by: g.by === 'g' ? 'g' : 'h' }; };
// What is left on a side's clock, not counting the move being thought about. Each side's first move is free.
export const FREE = 2;
export const left = (g, seat) => g.moves.reduce((t, _, i) => i < FREE || (i % 2 === 0) !== (g.white === seat) ? t : t - g.spent[i] + g.time[1] * 1000, g.time[0] * 60000);
export function merge(mine, theirs, from) {
  const g = merged(mine, theirs, from); if (!g || !mine || !shape(theirs) || g.n !== theirs.n || mine.n !== theirs.n) return g;
  if (g.mode === 'duel') { const d = fight(mine.duel, g) || fight(theirs.duel, g), was = g.duel; return (d?.m || '') === (was && was.r === g.r && was.l === g.moves.length ? was.m : '') ? g : { ...g, duel: d }; }
  const looks = both(mine.looks, theirs.looks, from); return alike(looks, g.looks) ? g : { ...g, looks };
}
function merged(mine, theirs, from) {
  if (!shape(theirs)) return mine; const g = { ...clock(theirs), mode: MODES.find(m => m === (mine ? mine.mode : theirs.mode)) || null, looks: eyes(theirs.looks), n: theirs.n, r: theirs.r, white: theirs.white, moves: theirs.moves, end: theirs.end ? { res: theirs.end.res, why: theirs.end.why } : null };
  if (g.mode === 'duel') g.duel = fight(theirs.duel, legal(g.moves, 'duel') ? g : { mode: null });
  if (!mine) return legal(g.moves, g.mode) ? g : null;
  if (g.n !== mine.n) return g.n > mine.n && legal(g.moves, g.mode) ? g : mine;
  if (g.r !== mine.r) return g.r > mine.r && legal(g.moves, g.mode) ? g : mine;
  // Same game, same take-backs: one list of moves continues the other, so the longer one is newer. An agreed end or a resignation stands, whatever else was on its way.
  const same = Math.min(g.moves.length, mine.moves.length);
  for (let i = 0; i < same; i++) if (g.moves[i] !== mine.moves[i]) return from === 'h' && legal(g.moves, g.mode) ? g : mine;  // both changed it at the same moment: the host's copy counts
  const moves = g.moves.length > mine.moves.length ? legal(g.moves, g.mode) ? g.moves : null : mine.moves; if (!moves) return mine;
  const ends = [g.end, mine.end].filter(Boolean).sort((a, b) => a.res + a.why < b.res + b.why ? -1 : 1), end = ends[0] || null;
  return moves === mine.moves && (end?.res + end?.why) === (mine.end?.res + mine.end?.why) ? mine : { ...(moves === mine.moves ? mine : { ...g, time: mine.time, spent: mine.time ? moves.map((_, i) => g.spent[i] ?? mine.spent?.[i] ?? 0) : [] }), moves, end };
}
export const spot = g => ({ n: g.n, r: g.r, l: g.moves.length, e: !!g.end });
export const behind = (g, s) => !!s && (g.n > s.n || g.n === s.n && (g.r > s.r || g.r === s.r && (g.moves.length > s.l || !!g.end && !s.e)));
// The moves left when this seat takes back its last one, or null when it has none.
export const undone = (g, seat) => { const l = g.moves.length - (seatToMove(g) === seat ? 2 : 1); return g.end || l < 0 ? null : g.moves.slice(0, l); };
