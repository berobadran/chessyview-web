// Predicts how long an analysis will take from the positions themselves, before the engine has seen them.
// Costs are milliseconds on a reference machine, from timing 250+ positions of three full games (openings, middlegames, endgames).
import { Chess } from './vendor/chess.js';

const BY_DEPTH = { 12: 0.055, 18: 1, 22: 5 };
const RECHECK = { 12: 14, 18: 2, 22: 1.6 };    // a deeper second look, compared with the first
const SHARE = { 12: 4, 18: 0.5, 22: 0.4 };        // second looks usually add this much on top; sharp games need more

export function cost(fen, depth, { theory, last } = {}) {
  if (last) return 0;
  const c = new Chess(fen), legal = c.moves().length;
  if (legal === 1) return 45 * BY_DEPTH[depth];
  if (theory) return 36;
  // More pieces on the board means more to calculate; checks narrow the choice a little.
  const pieces = c.board().flat().filter(p => p && !'pk'.includes(p.type)).length;
  return (640 + 24 * pieces) * BY_DEPTH[depth] * (c.inCheck() ? 0.85 : 1) + 40;
}

export class Estimate {
  // speed: this device against the reference machine, learned from earlier reviews (1 when unknown)
  constructor(costs, workers, depth, speed) {
    Object.assign(this, { costs, workers, depth, speed: speed || 1, known: !!speed, doneCost: 0, spent: 0, extra: 0, extraDone: 0, judged: 0, seen: [], again: new Map() });
    this.main = costs.reduce((a, b) => a + b, 0);
  }
  // Second looks found so far, plus what the moves not yet judged will probably need, given how sharp the game has been.
  get total() {
    const share = (SHARE[this.depth] * this.main * 0.3 + this.extra) / (this.main * 0.3 + this.judged);
    return this.main + this.extra + Math.max(0, this.main - this.judged) * share;
  }
  get finished() { return Math.min(1, (this.doneCost + this.extraDone) / (this.total || 1)); }
  // The prediction carries the weight of a large part of the game, so a few quick or slow positions barely move it.
  get rate() { const w = this.total * (this.known ? 0.6 : 0.25); return (this.speed * w + this.spent) / (w + this.doneCost + this.extraDone); }
  done(i, ms) { this.doneCost += this.costs[i]; this.spent += ms; this.seen[i] = true; }
  // Once one side is winning outright, the positions that follow are much quicker to settle.
  settled(i) {
    if (this.easy) return;
    this.easy = true;
    this.costs = this.costs.map((c, k) => k > i && !this.seen[k] ? c * 0.45 : c);
    this.main = this.costs.reduce((a, b) => a + b, 0);
  }
  judge(i) { this.judged += this.costs[i]; if (i === this.costs.length - 2) this.judged += this.costs[i + 1]; }
  recheck(i) { const c = this.costs[i] * RECHECK[this.depth]; this.again.set(i, c); this.extra += c; }
  redone(i, ms) { this.extraDone += this.again.get(i); this.spent += ms; }
  get seconds() { return Math.max(0, this.total - this.doneCost - this.extraDone) * this.rate / this.workers / 1000; }
  get learned() { return this.spent / (this.doneCost + this.extraDone || 1); }
}
export function say(s) {
  if (s < 3) return 'almost done';
  if (s < 20) return `about ${Math.ceil(s)} seconds left`;
  if (s < 90) return `about ${Math.ceil(s / 5) * 5} seconds left`;
  return `about ${Math.round(s / 60)} minutes left`;
}
