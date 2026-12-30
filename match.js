// The record of a game between two phones. Each side keeps its own copy and sends it whole; merging is the same in any order and any number of times.
import { Chess } from './vendor/chess.js';
// n: which game, r: how often moves were taken back, white: the seat that has White, end: { res, why } once it's over by agreement or resignation.
export const start = white => ({ n: 1, r: 0, white, moves: [], end: null });
export const replay = moves => { const c = new Chess(); for (const m of moves) c.move(m); return c; };
export const seatToMove = g => (g.moves.length % 2 ? g.white === 'h' ? 'g' : 'h' : g.white);
export function result(g) {
  if (g.end) return g.end; const c = replay(g.moves); if (!c.isGameOver()) return null;
  if (c.isCheckmate()) return { res: g.moves.length % 2 ? '1-0' : '0-1', why: 'mate' };
  return { res: '1/2-1/2', why: c.isStalemate() ? 'stale' : c.isInsufficientMaterial() ? 'few' : c.isThreefoldRepetition() ? 'three' : 'fifty' };
}
const legal = moves => { try { replay(moves); return true; } catch { return false; } };
const shape = g => g && Number.isInteger(g.n) && g.n > 0 && g.n < 1e4 && Number.isInteger(g.r) && g.r >= 0 && g.r < 1e4 && 'hg'.includes(g.white) && g.white.length === 1 && Array.isArray(g.moves) && g.moves.length < 1200 && g.moves.every(m => typeof m === 'string' && m.length < 9)
  && (!g.end || ['1-0', '0-1', '1/2-1/2'].includes(g.end.res) && ['resign', 'agreed'].includes(g.end.why));
// Takes over what the other side knows better. from: the seat that sent it. Anything it couldn't have done by itself is ignored.
export function merge(mine, theirs, from) {
  if (!shape(theirs)) return mine; const g = { n: theirs.n, r: theirs.r, white: theirs.white, moves: theirs.moves, end: theirs.end ? { res: theirs.end.res, why: theirs.end.why } : null };
  if (!mine) return legal(g.moves) ? g : null;
  if (g.n !== mine.n) return g.n > mine.n && legal(g.moves) ? g : mine;
  if (g.r !== mine.r) return g.r > mine.r && legal(g.moves) ? g : mine;
  // Same game, same take-backs: one list of moves continues the other, so the longer one is newer. An agreed end or a resignation stands, whatever else was on its way.
  const same = Math.min(g.moves.length, mine.moves.length);
  for (let i = 0; i < same; i++) if (g.moves[i] !== mine.moves[i]) return from === 'h' && legal(g.moves) ? g : mine;  // both changed it at the same moment: the host's copy counts
  const moves = g.moves.length > mine.moves.length ? legal(g.moves) ? g.moves : null : mine.moves; if (!moves) return mine;
  const ends = [g.end, mine.end].filter(Boolean).sort((a, b) => a.res + a.why < b.res + b.why ? -1 : 1), end = ends[0] || null;
  return moves === mine.moves && (end?.res + end?.why) === (mine.end?.res + mine.end?.why) ? mine : { ...mine, moves, end };
}
export const spot = g => ({ n: g.n, r: g.r, l: g.moves.length, e: !!g.end });
export const behind = (g, s) => !!s && (g.n > s.n || g.n === s.n && (g.r > s.r || g.r === s.r && (g.moves.length > s.l || !!g.end && !s.e)));
// The moves left when this seat takes back its last one, or null when it has none.
export const undone = (g, seat) => { const l = g.moves.length - (seatToMove(g) === seat ? 2 : 1); return g.end || l < 0 ? null : g.moves.slice(0, l); };
