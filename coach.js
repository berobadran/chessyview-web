// Reads a position the way a coach would and puts what it finds into words.
// Every sentence states something counted on the board, so it can be checked there. Pure functions, no engine calls.
import { Chess } from './vendor/chess.js';
import { mv } from './figures.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }, F = 'abcdefgh', LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
LINES.q = [...LINES.b, ...LINES.r];
const HOPS = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], k: LINES.q };
const other = c => c === 'w' ? 'b' : 'w', at = (f, r) => f >= 0 && f < 8 && r > 0 && r < 9 ? F[f] + r : null, fx = s => F.indexOf(s[0]), up = c => c === 'w' ? 1 : -1;
const rel = (s, c) => c === 'w' ? +s[1] : 9 - s[1];  // rank as that side counts it
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0];
const count = n => ['no', 'one', 'two', 'three', 'four'][n] ?? String(n);

// Picks the wording heard least so far, starting from a place that depends on the position, so nothing repeats while there is a choice.
export function pick(used, key, options, seed) {
  let h = 7; for (const c of key + seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let best = 0, low = Infinity;
  for (let i = 0; i < options.length; i++) { const j = (h + i) % options.length, n = used.get(key + j) || 0; if (n < low) { low = n; best = j; } }
  used.set(key + best, low + 1); return options[best];
}

function read(fen) {
  const b = {}; fen.split(' ')[0].split('/').forEach((row, i) => { let f = 0; for (const ch of row) if (ch > '0' && ch < '9') f += +ch; else { b[at(f++, 8 - i)] = { t: ch.toLowerCase(), c: ch < 'a' ? 'w' : 'b' }; } });
  return b;
}
const all = (b, c, types) => Object.keys(b).filter(s => b[s].c === c && types.includes(b[s].t));
// Squares a piece bears on, its own pieces included.
function sees(b, s) {
  const { t, c } = b[s], f = fx(s), r = +s[1], out = [];
  if (t === 'p') return [at(f - 1, r + up(c)), at(f + 1, r + up(c))].filter(Boolean);
  if (HOPS[t]) return HOPS[t].map(([x, y]) => at(f + x, r + y)).filter(Boolean);
  for (const [x, y] of LINES[t]) for (let k = 1; k < 8; k++) { const q = at(f + x * k, r + y * k); if (!q) break; out.push(q); if (b[q]) break; }
  return out;
}
const reach = (b, s) => sees(b, s).filter(q => b[q]?.c !== b[s].c);
const hits = (b, s, c) => Object.keys(b).filter(q => b[q].c === c && sees(b, q).includes(s));
const active = (b, c) => all(b, c, 'nbrq').reduce((n, s) => n + reach(b, s).length, 0);
const asleep = (b, c) => all(b, c, 'nb').filter(s => rel(s, c) === 1);
const kingOf = (b, c) => all(b, c, 'k')[0];
const filePawns = (b, f, c) => all(b, c, 'p').filter(s => fx(s) === f);
const openFile = (b, f) => !filePawns(b, f, 'w').length && !filePawns(b, f, 'b').length;
const passed = (b, c) => all(b, c, 'p').filter(s => !all(b, other(c), 'p').some(q => Math.abs(fx(q) - fx(s)) <= 1 && rel(q, c) > rel(s, c)));
const isolated = (b, c) => all(b, c, 'p').filter(s => !all(b, c, 'p').some(q => Math.abs(fx(q) - fx(s)) === 1));
const doubled = (b, c) => [...F].filter((_, f) => filePawns(b, f, c).length > 1);
const guardable = (b, s, c) => all(b, c, 'p').some(q => Math.abs(fx(q) - fx(s)) === 1 && rel(q, c) < rel(s, c));  // could a pawn of c ever cover s
const area = side => [...F].slice(...(side === 'center' ? [2, 6] : side === 'kingside' ? [5, 8] : [0, 3])).flatMap(f => [3, 4, 5, 6].map(r => f + r));
const holds = (b, c, side) => area(side).filter(s => hits(b, s, c).length > hits(b, s, other(c)).length).length;
// A piece held in place by the slider on s: what it is and what stands behind it.
function pin(b, s) {
  const p = b[s]; if (!p || !LINES[p.t]) return null;
  for (const [x, y] of LINES[p.t]) { let front = null;
    for (let k = 1; k < 8; k++) { const q = at(fx(s) + x * k, +s[1] + y * k); if (!q) break; if (!b[q]) continue;
      if (b[q].c === p.c) break; if (!front) { if ('pk'.includes(b[q].t)) break; front = q; continue; }
      const same = b[front].t === 'q' || b[front].t === p.t; if (!same && (b[q].t === 'k' || (b[q].t === 'q' && p.t !== 'q'))) return { front, back: q }; break; } }
  return null;
}
const settled = ms => { let k = Math.min(6, ms.length) - 1; while (k > 0 && (ms[k].captured || ms[k + 1]?.captured || ms[k].san.endsWith('+'))) k--; return ms[Math.max(0, k)]; };

// Reasons a move without an immediate material price is still worse, strongest first.
// m: the move, bm: the best one, rs: the replies the engine expects, who: how to speak of the side that erred.
function reasons({ fen, m, bm, rs, who, targets, safe }) {
  const c = m.color, foe = other(c), O = read(fen), P = read(m.after), r = rs[0], R = r && read(r.after), end = rs.length ? settled(rs) : null, E = end ? read(end.after) : P, Q = bm && read(bm.after);
  const no = +fen.split(' ')[5], you = who.subj === 'You', V = (a, b) => you ? a : b, me = you ? 'you' : who.subj, my = who.poss, My = my[0].toUpperCase() + my.slice(1), T = foe === 'w' ? 'White' : 'Black', Ts = T + '’s';
  const out = [], add = (w, k, group, theme, tip, ...say) => out.push({ w, k, group, theme, tip, say });
  const big = Object.values(P).filter(p => !'pk'.includes(p.t)).length, queens = all(P, 'w', 'q').length && all(P, 'b', 'q').length, piece = NAME[m.promotion || m.piece], then = end && end !== r ? `After ${mv(end.san)}` : r ? `After ${mv(r.san)}` : 'Now';

  /* What the reply gets */
  if (r) {
    const t = targets(r).filter(p => p.type !== 'k' && !(p.type === 'p' && r.piece !== 'p' && big > 6))[0], x = t && `${my} ${NAME[t.type]} on ${t.square}`;
    if (t && safe(r)) add(t.type === 'p' ? 5 : 8, 'hit', 'reply', 'plan', 'Before you move, check which of your pieces could be attacked with tempo.',
      `${mv(r.san)} attacks ${x}, so ${me} ${V('have', 'has')} to react and ${T} improves for free.`, `It allows ${mv(r.san)}, which hits ${x}. The next move goes on fixing that instead of on a plan.`,
      `${T} gains time with ${mv(r.san)}: ${x} is under fire and has to be looked after.`, `${My} ${NAME[t.type]} on ${t.square} becomes a target. ${mv(r.san)} hits it at once.`, `After ${mv(r.san)} ${me} ${V('are', 'is')} the one answering threats, starting with the ${NAME[t.type]} on ${t.square}.`);
    const p = pin(R, r.to), had = pin(P, r.from);
    if (p && had?.front !== p.front) add(8, 'pin', 'reply', 'tactic', 'Look along open lines to your king and queen, because that is where pins come from.',
      `${mv(r.san)} pins ${my} ${NAME[R[p.front].t]} on ${p.front} to the ${NAME[R[p.back].t]}, so it is stuck there.`, `It walks into a pin: after ${mv(r.san)} the ${NAME[R[p.front].t]} on ${p.front} can’t step away without exposing the ${NAME[R[p.back].t]} on ${p.back}.`,
      `${my === 'your' ? 'Your' : My} ${NAME[R[p.front].t]} on ${p.front} and ${NAME[R[p.back].t]} on ${p.back} stand on one line, and ${mv(r.san)} uses that.`);
    if (r.san.includes('+')) add(5, 'check', 'reply', 'king', 'Count the checks your opponent has before you choose a move.',
      `${mv(r.san)} comes with check, so ${T} decides what happens next.`, `It leaves ${mv(r.san)} available. The check has to be answered, and that costs ${me} the initiative.`, `${My} king on ${kingOf(P, c)} can be checked by ${mv(r.san)}, which hands ${T} the initiative.`);
    if ('nb'.includes(r.piece) && rel(r.to, foe) >= 4 && rel(r.to, foe) <= 6 && !guardable(R, r.to, c) && all(R, foe, 'p').some(s => sees(R, s).includes(r.to))) add(8, 'outpost', 'reply', 'plan', 'Look for squares your pawns can no longer cover, and keep enemy pieces out of them.',
      `${T} gets a dream square: after ${mv(r.san)} the ${NAME[r.piece]} on ${r.to} is backed by a pawn, and no pawn of ${you ? 'yours' : my} can ever chase it.`, `It gives the ${NAME[r.piece]} a permanent home on ${r.to}. None of ${my} pawns can drive it out.`, `After ${mv(r.san)} ${T} has an outpost on ${r.to}, a square ${my} pawns no longer cover.`);
    if (r.isKingsideCastle() || r.isQueensideCastle()) { const k = kingOf(P, c), stuck = 'de'.includes(k[0]) && rel(k, c) === 1; add(stuck && queens ? 7 : 3, 'castles', 'reply', 'king', 'If your opponent is about to castle and you haven’t, make your own king the next job.',
      ...(stuck ? [`${T} castles and is ready to attack, while ${my} king is still on ${k}.`, `It leaves ${my} king in the middle on ${k}, and ${T} gets castled first.`, `The kings tell the story: ${Ts} is about to be tucked away with ${mv(r.san)}, and ${you ? 'yours' : my} is still in the open on ${k}.`] : [`It gives ${T} a free moment to castle, with nothing to worry about.`, `It asks ${T} nothing. No piece is attacked and no threat is made, so ${T} simply castles.`])); }
    if (r.piece === 'r' && openFile(R, fx(r.to)) && !openFile(P, fx(r.from)) ) add(6, 'file', 'reply', 'plan', 'When a file opens, get a rook to it before your opponent does.',
      `${T} takes over the open ${r.to[0]}-file with ${mv(r.san)}, a clear road into ${my} position.`, `The ${r.to[0]}-file has no pawns on it, and after ${mv(r.san)} it belongs to ${Ts} rook.`, `It lets ${T} get a rook to the open ${r.to[0]}-file first.`);
    if ('rq'.includes(r.piece) && rel(r.to, foe) === 7 && safe(r)) add(7, 'seventh', 'reply', 'plan', 'Keep enemy rooks off your second rank, where they attack pawns from the side.',
      `${mv(r.san)} puts a ${NAME[r.piece]} right among ${my} pawns.`, `${Ts} ${NAME[r.piece]} gets in on ${r.to}, deep in ${my} position.`);
    if (r.piece === 'p') {
      const mid = [...'de'].flatMap(f => all(R, foe, 'p').filter(s => s[0] === f && rel(s, foe) >= 4)), was = all(R, c, 'p').filter(s => 'de'.includes(s[0]) && rel(s, c) >= 4);
      if (mid.includes(r.to) && mid.length > was.length) add(6, 'pawncenter', 'reply', no <= 12 ? 'opening' : 'plan', 'Fight for the center early, with a pawn of your own or by attacking theirs.',
        `${mv(r.san)} gives ${T} the better center: ${count(mid.length)} pawn${mid.length > 1 ? 's' : ''} on ${list(mid)} against ${was.length ? `${count(was.length)} on ${list(was)}` : 'none'} for ${me}.`, `${T} gets the center with ${mv(r.san)}. ${was.length ? `${My} only answer there is the pawn on ${was[0]}` : `${you ? 'You have' : who.subj + ' has'} no pawn there to push back`}.`, `${T} takes the center. After ${mv(r.san)} the pawn${mid.length > 1 ? 's' : ''} on ${list(mid)} push${mid.length > 1 ? '' : 'es'} ${my} pieces back.`);
      const pp = passed(R, foe).find(s => s === r.to && rel(s, foe) >= 5); if (pp) add(7, 'passer', 'reply', 'plan', 'Stop passed pawns early, ideally with a piece right in front of them.',
        `The pawn on ${pp} is passed, with no pawn of ${you ? 'yours' : my} left to stop it, and ${mv(r.san)} pushes it closer to promotion.`, `${T} pushes a passed pawn with ${mv(r.san)}. It is ${count(8 - rel(pp, foe))} step${rel(pp, foe) === 7 ? '' : 's'} from becoming a queen.`, `${mv(r.san)} makes the pawn on ${pp} a real worry, because only pieces can hold it back now.`);
    }
    // A square the best move would have watched.
    if (Q && bm.lan !== m.lan && !r.captured) { const now = hits(P, r.to, c).length, best = hits(Q, r.to, c).length; if (best > now && now <= hits(R, r.to, foe).length) add(5, 'watch', 'move', 'plan', 'Ask which square your opponent wants most, and cover it.',
      `${T} wants the ${r.to} square. ${mv(bm.san)} would have covered it, and this move leaves it free for ${mv(r.san)}.`, `It doesn’t stop ${mv(r.san)}. With ${mv(bm.san)} the ${r.to} square would have been guarded.`, `The square that matters is ${r.to}: ${mv(bm.san)} controls it, ${mv(m.san)} doesn’t.`); }
  }

  /* What the move itself does */
  const left = Object.keys(P).filter(s => s !== m.to && P[s].c === c && P[s].t !== 'k' && O[s] && sees(O, m.from).includes(s) && !hits(P, s, c).length && hits(P, s, foe).length)[0];
  if (left) { const u = hits(P, left, foe).length; add(u ? 7 : 5, 'loose', 'move', 'hanging', 'Before moving a piece, check what it was protecting.',
    `The ${NAME[m.piece]} on ${m.from} was the only thing guarding ${my} ${NAME[P[left].t]} on ${left}. Now nothing does${u ? ', and it is under attack' : ''}.`, `It lets go of the ${NAME[P[left].t]} on ${left}, which has no defender left.`, `${My} ${NAME[P[left].t]} on ${left} loses its last defender when the ${NAME[m.piece]} leaves ${m.from}.`); }
  if ('nbrq'.includes(m.piece) && P[m.to] && !(r?.captured && r.to === m.to)) {
    const chase = new Chess(m.after).moves({ verbose: true }).filter(x => x.piece === 'p' && !x.promotion && !x.captured).find(x => { const a = read(x.after); return sees(a, x.to).includes(m.to) && (!hits(a, x.to, c).length || hits(a, x.to, foe).length); });
    if (chase && chase.san !== r?.san) add(5, 'chase', 'move', 'plan', 'Put pieces on squares where a pawn can’t easily chase them away.',
      `The ${piece} gets no peace on ${m.to}: ${T} can chase it with ${mv(chase.san)} and gain a move for free.`, `On ${m.to} the ${piece} can be kicked by a pawn with ${mv(chase.san)}, so it may have to move again.`, `${m.to} isn’t a stable square for the ${piece}, because ${mv(chase.san)} attacks it.`);
    const a = reach(O, m.from).length, z = reach(P, m.to).length;
    if (a - z >= 3) add(5, 'less', 'move', 'plan', 'Compare how many squares a piece reaches before and after you move it.',
      `The ${piece} had ${a} squares to go to from ${m.from}. From ${m.to} it has ${z || 'none'}.`, `It makes the ${piece} worse: ${z} square${z === 1 ? '' : 's'} on ${m.to}, against ${a} on ${m.from}.`, `${m.to} is a step down for the ${piece}, which sees ${a - z} fewer squares from there.`);
    if (m.piece === 'n' && 'ah'.includes(m.to[0])) add(4, 'rim', 'move', 'plan', 'Knights work best near the center, where they reach up to eight squares.',
      `A knight on the edge does half a job: from ${m.to} it covers ${sees(P, m.to).length} squares, and near the center it would cover eight.`, `The knight goes to the rim, where it has only ${sees(P, m.to).length} squares to look at.`);
    if (rel(m.to, c) === 1 && rel(m.from, c) > 1 && !m.captured) add(5, 'back', 'move', 'plan', 'If a piece has to retreat, look for a square where it still does something.', `It pulls the ${piece} back to the first row, where it takes no part in the game.`, `The ${piece} goes backward, from ${m.from} to ${m.to}, and ${T} can use the pause.`);
    if ('nb'.includes(m.piece) && rel(m.from, c) > 1 && no <= 12 && asleep(P, c).length && !m.captured) add(6, 'twice', 'move', 'opening', 'In the opening, move each piece once before moving any of them twice.',
      `The ${piece} was already out. Meanwhile the ${list(asleep(P, c).map(s => `${NAME[P[s].t]} on ${s}`).slice(0, 2))} still ${asleep(P, c).length > 1 ? 'haven’t' : 'hasn’t'} joined the game.`, `It moves a developed ${piece} again while the ${NAME[P[asleep(P, c)[0]].t]} on ${asleep(P, c)[0]} waits at home.`);
  }
  const shut = all(P, c, 'brq').filter(s => s !== m.to && O[s]).map(s => [s, reach(O, s).length, reach(P, s).length]).filter(([, a, z]) => a - z >= 3 && z <= 5).sort((x, y) => (y[1] - y[2]) - (x[1] - x[2]))[0];
  if (shut) add(6, 'shut', 'move', 'plan', 'Check that a move doesn’t block one of your own pieces.', `It gets in the way of ${my} own ${NAME[P[shut[0]].t]}: on ${shut[0]} it drops from ${shut[1]} squares to ${shut[2]}.`, `${My} ${NAME[P[shut[0]].t]} on ${shut[0]} is shut in by this, with ${shut[2] ? `only ${shut[2]} square${shut[2] > 1 ? 's' : ''}` : 'no squares'} left.`, `${mv(m.san)} stands on a line that ${my} ${NAME[P[shut[0]].t]} on ${shut[0]} needs.`);
  if (m.piece === 'p') {
    const hole = [at(fx(m.from) - 1, +m.from[1] + up(c)), at(fx(m.from) + 1, +m.from[1] + up(c))].find(s => s && rel(s, c) >= 3 && P[s]?.c !== c && !guardable(P, s, c) && guardable(O, s, c) && hits(P, s, foe).length);
    if (hole) add(6, 'hole', 'move', 'plan', 'Pawns can’t go back, so look at the squares a pawn stops guarding before you push it.', `Pawns don’t move backward: once this one leaves ${m.from}, no pawn can guard ${hole} again, and ${T} already has an eye on it.`, `It leaves a hole on ${hole}. ${Ts} ${NAME[P[hits(P, hole, foe)[0]].t]} looks straight at it, and no pawn of ${you ? 'yours' : my} can cover it.`, `The price of the pawn move is the ${hole} square, which ${my} pawns can’t protect any more.`);
  }
  if (m.captured && r?.captured && r.to === m.to) { const f = [...F].findIndex((_, i) => openFile(R, i) && !openFile(O, i)); if (f >= 0) { const heavy = all(R, foe, 'rq').find(s => fx(s) === f); if (heavy) add(7, 'opens', 'reply', 'plan', 'Before trading pawns, ask whose rooks the open file will help.', `The trade opens the ${F[f]}-file, and ${Ts} ${NAME[R[heavy].t]} on ${heavy} is already standing on it.`, `Swapping on ${m.to} clears the ${F[f]}-file for ${Ts} ${NAME[R[heavy].t]}.`); }
    if (r.piece !== 'p' && reach(R, r.to).length - reach(O, r.from).length >= 2) add(6, 'helps', 'reply', 'plan', 'Before a trade, look at which piece takes back and whether its new square is better.', `The trade helps ${T}: the ${NAME[r.piece]} that takes back gets a better square on ${r.to}, with ${reach(R, r.to).length} squares to go to instead of ${reach(O, r.from).length}.`, `${T} takes back with ${mv(r.san)} and gets the ${NAME[r.piece]} into play at no cost.`); }

  /* Where it leads */
  const k = kingOf(E, c), fk = kingOf(E, foe), qE = all(E, 'w', 'q').length && all(E, 'b', 'q').length;
  if (r && qE && !'de'.includes(k[0])) { const gone = [-1, 0, 1].map(d => fx(k) + d).filter(f => f >= 0 && f < 8 && !filePawns(E, f, c).length); if (gone.length && [-1, 0, 1].map(d => fx(k) + d).filter(f => f >= 0 && f < 8 && !filePawns(O, f, c).length).length < gone.length) add(6, 'cover', 'end', 'king', 'Keep the pawns in front of your king unless you gain something concrete.', `${then} there is no pawn left on the ${F[gone[0]]}-file to shelter ${my} king on ${k}.`, `${My} king loses part of its cover, because none of ${my} pawns are left on the ${F[gone[0]]}-file next to it.`); }
  if (r && qE && 'de'.includes(k[0]) && rel(k, c) === 1 && !'de'.includes(fk[0]) && no > 5 && !r.san.startsWith('O')) add(6, 'middle', 'end', 'king', 'Castle before the center opens up.', `${Ts} king is already safe on ${fk}, and ${you ? 'yours' : my} is still in the middle on ${k}.`, `With the queens still on, ${my} king on ${k} is easier to get at than ${Ts} on ${fk}.`);
  const za = asleep(E, c), zf = asleep(E, foe); if (no <= 16 && za.length - zf.length >= 1) add(5 + 1.5 * (za.length - zf.length), 'dev', 'end', 'opening', 'Count the pieces each side has out. If you are behind, develop before anything else.',
    `${T} has more pieces out: ${then === 'Now' ? 'right now' : `after ${mv(end.san)}`} ${count(za.length)} of ${my} knights and bishops ${za.length > 1 ? 'are' : 'is'} still at home, against ${zf.length ? count(zf.length) : 'none'} of ${Ts}.`, `${T} wins the race to develop. ${My} ${list(za.slice(0, 2).map(s => `${NAME[E[s].t]} on ${s}`))} still ${za.length > 1 ? 'have' : 'has'} to come out.`, `${T} is ready to play and ${me} ${V('aren’t', 'isn’t')}: the ${list(za.slice(0, 2).map(s => `${NAME[E[s].t]} on ${s}`))} ${za.length > 1 ? 'haven’t' : 'hasn’t'} moved yet.`);
  for (const z of ['center', 'kingside', 'queenside']) { const a = holds(E, foe, z), b = holds(E, c, z), a0 = holds(O, foe, z), n = area(z).length, need = z === 'center' ? 3 : 4; if (r && a - b >= need && a >= a0) add((z === 'center' ? 5 : 4) + (a - b) / 4 + (a > a0 ? 1 : 0), 'ctl' + z, 'end', 'plan', z === 'center' ? 'Point your pieces and pawns at the center. Whoever controls it moves around the board faster.' : `When one side of the board slips away, bring a piece over before the attack starts.`,
    `${T} has more control ${z === 'center' ? 'in the center' : `on the ${z}`}: ${a} of the ${n} squares that matter there, against ${b} for ${me}.`, `${then} ${T} controls the ${z}, with ${a} squares under control to ${my} ${b}.`, `It loosens ${my} grip on the ${z}. ${T} ends up controlling ${a} squares there and ${me} only ${b}.`); }
  const ip = isolated(E, c).filter(s => !isolated(O, c).some(q => q[0] === s[0]))[0], dp = doubled(E, c).filter(f => !doubled(O, c).includes(f))[0], pf = passed(E, foe).filter(s => rel(s, foe) >= 5 && !passed(O, foe).some(q => q[0] === s[0]))[0];
  if (pf) add(6.5, 'newpasser', 'end', 'plan', 'Before trading pawns, check whether it leaves an enemy pawn with a free run.', `${then} ${T} has a passed pawn on ${pf} that none of ${my} pawns can stop.`, `It ends with ${Ts} pawn on ${pf} running free, and ${my} pieces will be tied down watching it.`);
  if (dp) add(5, 'doubled', 'end', 'plan', 'Doubled pawns can’t protect each other. Take them on only when you get something back.', `The line leaves ${me} with doubled pawns on the ${dp}-file, which can’t protect each other.`, `${My} pawns get wrecked: two of them end up on the ${dp}-file ${then === 'Now' ? 'now' : `after ${mv(end.san)}`}.`);
  if (ip) add(4.5, 'lonely', 'end', 'plan', 'A pawn with no neighbors needs pieces to defend it.', `${My} pawn on ${ip} ends up alone, with no pawn beside it to help, so pieces have to babysit it.`, `It leaves a weak pawn on ${ip}. No other pawn can ever protect it.`);
  if (all(O, c, 'b').length === 2 && all(E, c, 'b').length === 1 && all(E, foe, 'b').length === 2) add(4.5, 'pair', 'end', 'plan', 'Two bishops cover every color of square. Don’t give one up without a reason.', `${T} keeps both bishops while ${me} ${V('give', 'gives')} one up, and two bishops together cover the whole board.`, `In the line that follows ${T} is left with the bishop pair, and ${me} ${V('aren’t', 'isn’t')}.`);
  const xa = active(E, foe), xb = active(E, c), n0 = active(O, foe) - active(O, c);
  if (r && xa - xb >= 6 && xa - xb > n0) add(4 + (xa - xb) / 12, 'active', 'end', 'plan', 'Find your worst-placed piece and give it a better square.', `${Ts} pieces have more to do: ${then === 'Now' ? 'now' : `after ${mv(end.san)}`} they reach ${xa} squares, and ${you ? 'yours' : my} reach ${xb}.`, `${T} ends up with the freer position. Count the squares the pieces can go to: ${xa} against ${xb}.`, `${My} pieces are cramped. They have ${xb} squares between them ${then === 'Now' ? 'now' : `after ${mv(end.san)}`}, and ${Ts} have ${xa}.`);
  if (big <= 4 && r) { const mid = s => Math.min(...['d4', 'e4', 'd5', 'e5'].map(q => Math.max(Math.abs(fx(q) - fx(s)), Math.abs(q[1] - s[1])))); if (mid(k) - mid(fk) >= 1) add(6.5, 'kingwalk', 'end', 'plan', 'In the endgame the king is a fighting piece. Bring it to the center.', `In an endgame the king has to work, and ${Ts} gets to ${fk} while ${you ? 'yours' : my} is on ${k}.`, `${Ts} king is closer to the center: it stands on ${fk} ${then === 'Now' ? 'now' : `after ${mv(end.san)}`}, ${you ? 'yours' : my} on ${k}.`); }
  if (bm && (bm.isKingsideCastle() || bm.isQueensideCastle())) add(7, 'nocastle', 'move', 'king', 'When castling is possible and nothing is urgent, castle.', `This was the moment to castle. ${My} king stays on ${kingOf(P, c)} instead, in the middle of the board.`, `The king wanted to leave ${bm.from}, and this move makes it wait.`, `It puts off castling, so ${my} king and the rook in the corner are both still waiting.`);
  else if (bm && 'nb'.includes(bm.piece) && rel(bm.from, c) === 1 && rel(bm.to, c) > 1 && no <= 14 && P[bm.from]) add(5, 'undeveloped', 'move', 'opening', 'Ask which piece hasn’t moved yet, and start there.', `${My} ${NAME[bm.piece]} on ${bm.from} is still waiting for its first move, and this was the time to bring it out.`, `It leaves the ${NAME[bm.piece]} asleep on ${bm.from} when it could have joined in with ${mv(bm.san)}.`);
  return out.sort((a, b) => b.w - a.w);
}

// What the numbers did, in words. wb and wa: the side’s winning chances before and after.
function shift(used, wb, wa, who, foeName, seed) {
  const zone = x => x >= 60 ? 'up' : x > 40 ? 'level' : 'down', you = who.subj === 'You', S = who.subj, V = (a, b) => you ? a : b, P = who.poss[0].toUpperCase() + who.poss.slice(1), key = zone(wb) + zone(wa);
  const say = { upup: [`${S} still ${V('stand', 'stands')} better, but part of the lead is gone.`, `${P} advantage shrinks, though it doesn’t disappear.`, `The game is still going ${who.poss} way, only less clearly.`], uplevel: [`${P} advantage is gone and the game is level again.`, `It hands back the lead, so everything starts over from about equal.`],
    updown: [`A good position turns into a worse one in a single move.`, `The game swings from ${who.poss} side to ${foeName}’s.`], levellevel: [`The game stays close, but ${foeName} is a little happier now.`, `It’s a small step in the wrong direction, and the game is still open.`, `Nothing is decided. ${foeName} just has the more comfortable side.`],
    leveldown: [`An even game now leans toward ${foeName}.`, `Up to here it was balanced. From here ${foeName} is the one pressing.`, `That tips a level position ${foeName}’s way.`], downdown: [`${S} ${V('were', 'was')} already under pressure, and this adds to it.`, `The position was difficult before, and now it is harder to hold.`, `It makes a hard defense harder.`] }[key];
  return say ? pick(used, 'shift' + key, say, seed) : '';
}

const TOPIC = { pawncenter: 'ctlcenter', castles: 'middle', nocastle: 'middle', cover: 'middle', undeveloped: 'dev', twice: 'dev', opens: 'file', newpasser: 'passer', back: 'less', rim: 'less' }, topic = k => TOPIC[k] || k;
// Two or three sentences on a slip that loses nothing by force, and the advice that goes with it.
export function quiet(ctx) {
  const { used, fen, m, r, wb, wa, who } = ctx, seed = fen + m.san, foeName = m.color === 'w' ? 'Black' : 'White', heard = k => used.get('#' + k) || 0;
  const all = reasons(ctx).map(x => ({ ...x, w: x.w - 1.6 * Math.min(3, heard(x.k)) })).sort((a, b) => b.w - a.w), one = all[0], two = one && all.find(x => x.group !== one.group && x.w >= 3 && topic(x.k) !== topic(one.k));
  const parts = [];
  for (const x of [one, two]) if (x) { used.set('#' + x.k, heard(x.k) + 1); parts.push(pick(used, x.k, x.say, seed)); }
  if (parts.length < 2) parts.push(shift(used, wb, wa, who, foeName, seed));
  if (!one && r) parts.unshift(pick(used, 'none', (l => [`The punishment takes a few moves to show: ${l}.`, `Play it out and it gets uncomfortable: ${l}.`, `Nothing falls right away. The engine’s line goes ${l}.`])(ctx.rs.slice(0, 5).map(x => mv(x.san)).join(', ')), seed));
  return { first: one ? parts[0] : parts.at(-1), why: parts.filter(Boolean).join(' '), theme: one?.theme || 'plan', tip: one?.tip };
}
// What is wrong with a position once a line has ended, when no material was lost.
export function standing(fen, m, rs, who, targets, safe) {
  const x = reasons({ fen, m, bm: null, rs, who, targets, safe }).filter(x => x.group === 'end').slice(0, 2);
  return x.map(x => pick(new Map(), x.k, x.say, fen + m.san)).join(' ');
}

// A pawn attacks something: the question it asks, spelled out with the answers the other side really has.
export function question(m, hit) {
  const P = read(m.after), foe = P[hit].c, T = foe === 'w' ? 'White' : 'Black', w = NAME[P[hit].t], n = new Chess(m.after), to = m.to, seed = m.after;
  const ans = n.moves({ verbose: true }).filter(x => x.from === hit), least = (c, s, by) => Math.min(99, ...c.attackers(s, by).map(q => VALUE[c.get(q).type] || 50));
  if (P[hit].t !== 'p') {
    const ok = ans.filter(x => { const c = new Chess(x.after), l = least(c, x.to, other(foe)); return l >= VALUE[P[hit].t] && (l === 99 || c.attackers(x.to, foe).length); });
    const take = ans.filter(x => x.captured && VALUE[x.captured] >= VALUE[P[hit].t]).concat(ok.filter(x => x.captured)).filter((x, k, a) => a.findIndex(y => y.to === x.to) === k)[0], back = ok.filter(x => !x.captured).sort((x, y) => reach(read(y.after), y.to).length - reach(read(x.after), x.to).length).slice(0, 2);
    const go = back.length ? `${rel(back[0].to, foe) < rel(hit, foe) ? 'step back to' : 'move to'} ${back.map(x => x.to).join(' or ')}` : '';
    if (!take && !go) return `attacks the ${w} on ${hit}, and it has no safe square to go to`;
    return pick(new Map(), 'ask', take && go ? [`asks the ${w} on ${hit} a question: will you take on ${take.to}, or ${go}? ${T} has to decide right now`, `pokes the ${w} on ${hit}. It can take on ${take.to} or ${go}, but it can’t stay`]
      : [`asks the ${w} on ${hit} a question: where will you go now? ${go ? `It could ${go}` : `Its best answer is to take on ${take.to}`}`, `kicks the ${w} on ${hit}. ${T} has to spend a move on it, and ${go ? `it can ${go}` : `the way out is to take on ${take.to}`}`], seed);
  }
  const takes = ans.some(x => x.to === to), push = ans.find(x => !x.captured), clear = !all(P, foe, 'p').some(q => q !== hit && q[0] === hit[0]) && !all(P, other(foe), 'p').some(q => q[0] === hit[0]);
  const mid = 'cdef'.includes(hit[0]), opts = [takes && `take on ${to}${clear ? ` and open the ${hit[0]}-file` : ''}`, push && `push to ${push.to}${mid ? ' and lock the center' : ''}`, `hold ${hit} and keep the tension`].filter(Boolean), l = opts.length > 1 ? opts.slice(0, -1).join(', ') + ', or ' + opts.at(-1) : '';
  if (!l) return `attacks the pawn on ${hit}, which can’t move or take. ${T} has to protect it`;
  return pick(new Map(), 'askp', [`asks the pawn on ${hit} a question: do you ${l}? Each answer leads to a different kind of game`, `challenges the pawn on ${hit}. Now ${T} must choose: ${l}`, `puts the question to ${T}’s pawn on ${hit}: ${l}? Watch which one ${T} picks, because your plan depends on it`.replace('your plan', 'the plan')], seed);
}
// What a developing move is good for: the center squares and enemy pieces it now looks at.
export function outlook(m) {
  const P = read(m.after), O = read(m.before), c = m.color, w = NAME[m.piece], mid = sees(P, m.to).filter(s => ['d4', 'e4', 'd5', 'e5'].includes(s)), aim = sees(P, m.to).filter(s => P[s]?.c === other(c) && P[s].t !== 'p')[0];
  const soft = sees(P, m.to).find(s => s === (c === 'w' ? 'f7' : 'f2')), row = c === 'w' ? '1' : '8', clear = m.from[1] === row && 'fg'.includes(m.from[0]) && O['e' + row]?.t === 'k' && P['h' + row]?.t === 'r' && !P['f' + row] && !P['g' + row];
  const does = [soft && `aims at ${soft}, the square only the king protects at the start`, aim && `looks at the ${NAME[P[aim].t]} on ${aim}`, mid.length && `helps control ${list(mid)}`].filter(Boolean).slice(0, 2).join(' and '), tail = clear ? ', and the way to castle is clear' : '';
  if (!does) return `gets the ${w} off the back row${tail}`;
  return pick(new Map(), 'out', [`brings the ${w} into the game, where it ${does}${tail}`, `wakes up the ${w}. From ${m.to} it ${does}${tail}`, `gives the ${w} a job: on ${m.to} it ${does}${tail}`], m.after);
}
// A pawn that lands in the middle: what it takes away, and what it lets out.
export function plant(m) {
  const P = read(m.after), O = read(m.before), c = m.color, out = all(P, c, 'bq').filter(q => O[q] && reach(P, q).length > reach(O, q).length), T = c === 'w' ? 'Black' : 'White', sq = list(sees(P, m.to));
  const free = out.length ? ` and lets the ${list(out.slice(0, 2).map(q => NAME[P[q].t]))} out` : '';
  return pick(new Map(), 'plant', [`plants a pawn in the center${free}. ${T}’s pieces can’t comfortably use ${sq} any more`, `stakes a claim in the center: the pawn guards ${sq}${free}`, `grabs space in the middle${free}. The pawn on ${m.to} keeps ${T}’s knights off ${sq}`], m.after);
}

// What a quiet move does when no simple label fits, as "Nf3 ...".
export function purpose(m, line) {
  const c = m.color, foe = other(c), O = read(m.before), P = read(m.after), p = m.piece, to = m.to, a = reach(O, m.from).length, z = P[to] ? reach(P, to).length : 0;
  const x = pin(P, to); if (x && pin(O, m.from)?.front !== x.front) return `pins the ${NAME[P[x.front].t]} on ${x.front} to the ${NAME[P[x.back].t]}`;
  if (p === 'p' && passed(P, c).includes(to)) return `pushes the passed pawn to ${to}, ${8 - rel(to, c) === 1 ? 'one step' : `${count(8 - rel(to, c))} steps`} from a queen`;
  if ('nb'.includes(p) && rel(to, c) >= 4 && !guardable(P, to, foe) && all(P, c, 'p').some(s => sees(P, s).includes(to))) return `puts the ${NAME[p]} on ${to}, where a pawn protects it and no enemy pawn can chase it`;
  if (p === 'r' && rel(to, c) === 7) return 'gets the rook to the seventh rank, where it attacks pawns from the side';
  if (p === 'k') return hits(P, m.from, foe).length ? `walks the king off ${m.from}, which is in the line of fire` : `brings the king to ${to}`;
  if (p === 'p') {
    const own = all(P, c, 'p').filter(q => q !== to && sees(P, q).includes(to))[0], hit = sees(P, to).filter(q => P[q]?.c === foe)[0], freed = all(P, c, 'brq').filter(q => O[q] && reach(P, q).length - reach(O, q).length >= 2)[0];
    if (hit) return question(m, hit);
    const say = (...o) => pick(new Map(), 'pawn', o, m.after), them = foe === 'w' ? 'White' : 'Black', home = all(P, c, 'b').find(q => rel(q, c) === 1 && Math.abs(fx(q) - fx(to)) === 1);
    if ('bg'.includes(to[0]) && rel(to, c) === 3 && home) { const nest = to[0] + (c === 'w' ? 2 : 7); if (!P[nest]) return say(`builds a nest for the bishop. From ${nest} it will look down the long diagonal, right through the center`, `makes room for the bishop on ${nest}, where it aims at the center from far away`); }
    if ('cf'.includes(to[0]) && rel(to, c) === 4) { const d = to[0] === 'c' ? 'd' : 'e', q = d + (c === 'w' ? 5 : 4); if (!P[q]) return say(`fights for ${q} from the side. Any pawn that lands there can be taken`, `makes it costly for ${them} to put a pawn on ${q}, because this one can take it`); }
    if ('ce'.includes(to[0]) && rel(to, c) === 3 && !P['d' + (c === 'w' ? 4 : 5)] && rel(m.from, c) === 2) return say(`gets ready for a pawn on d${c === 'w' ? 4 : 5}. If somebody takes it there, this pawn takes back`, `prepares a pawn push to d${c === 'w' ? 4 : 5}, with this one as its bodyguard`);
    if ('ce'.includes(to[0]) && rel(to, c) === 3 && P['d' + (c === 'w' ? 4 : 5)]?.c === c && P['d' + (c === 'w' ? 4 : 5)].t === 'p') return say(`backs up the pawn on d${c === 'w' ? 4 : 5}, so a capture there can be answered by taking back`, `gives the pawn on d${c === 'w' ? 4 : 5} a bodyguard: if it gets taken, this one takes back`);
    if ('ah'.includes(to[0]) && rel(to, c) === 3) { const g = sees(P, to)[0]; return say(`closes the door on ${g}. No ${them === 'White' ? 'white' : 'black'} knight or bishop can land there for free now`, `keeps ${them}’s knights and bishops off ${g}, before one of them gets annoying there`); }
    if (freed) return `opens a line for the ${NAME[P[freed].t]} on ${freed}`;
    if (own && rel(to, c) >= 4) return `gains space, with the pawn on ${own} behind it`;
    const cover = sees(P, to).filter(q => P[q]?.c === c && P[q].t !== 'k')[0]; if (cover) return `gives the ${NAME[P[cover].t]} on ${cover} some support`;
    return `takes control of ${list(sees(P, to))}`;
  }
  const chase = all(O, foe, 'p').some(s => sees(O, s).includes(to)); if (chase) return `goes to ${to} and dares the pawn to take it`;
  const aim = sees(P, to).filter(s => P[s]?.c === foe && !sees(O, m.from).includes(s)).sort((s, t) => 'pnbrqk'.indexOf(P[t].t) - 'pnbrqk'.indexOf(P[s].t))[0]; if (aim && P[aim].t === p) return `faces the ${NAME[p]} on ${aim}, so a trade is in the air`; if (aim) return `trains the ${NAME[p]} on the ${NAME[P[aim].t]} on ${aim}. ${foe === 'w' ? 'White' : 'Black'} has to keep it protected from now on`;
  const freed = all(P, c, 'brq').filter(s => s !== to && O[s] && reach(P, s).length - reach(O, s).length >= 3)[0]; if (freed) return `clears the way for the ${NAME[P[freed].t]} on ${freed}`;
  if (z - a >= 2) return `improves the ${NAME[p]}, which reaches ${z} squares from ${to} instead of ${a}`;
  const cover = sees(P, to).find(s => P[s]?.c === c && P[s].t !== 'k' && hits(P, s, foe).length && !sees(O, m.from).includes(s)); if (cover) return `adds a defender to the ${NAME[P[cover].t]} on ${cover}`;
  const next = line?.[2]; if (next && next.color === c && next.san !== m.san) return `prepares ${mv(next.san)}`;
  const mid = sees(P, to).filter(s => ['d4', 'e4', 'd5', 'e5'].includes(s)); if (mid.length) return `keeps an eye on ${list(mid)}`;
  return `brings the ${NAME[p]} to ${to}`;
}

/* ---------- Guiding someone who is still thinking: what to look at, never what to play ---------- */
const cap = s => s[0].toUpperCase() + s.slice(1);
// What is worth noticing in this position for the side to move, most pressing first.
export function survey(fen, used = new Map()) {
  const c = new Chess(fen), me = c.turn(), foe = other(me), b = read(fen), T = foe === 'w' ? 'White' : 'Black', no = +fen.split(' ')[5], out = [], ms = c.moves({ verbose: true });
  const add = (w, k, ...say) => out.push({ w: w - 2.2 * Math.min(4, used.get('see#' + k) || 0), k, say }), nm = s => `${NAME[b[s].t]} on ${s}`, big = Object.values(b).filter(p => !'pk'.includes(p.t)).length;
  const least = (s, by) => Math.min(99, ...c.attackers(s, by).map(q => VALUE[b[q].t] || 50));
  if (c.inCheck()) add(20, 'incheck', 'You’re in check. There are three ways out: move the king, block, or take the checking piece. Compare them.', 'Check first. Before you move the king, see whether you can block or capture instead.', 'You have to answer the check. Which answer leaves your pieces best placed?');
  const hung = all(b, me, 'nbrq').filter(s => c.attackers(s, foe).length && (!c.attackers(s, me).length || least(s, foe) < VALUE[b[s].t])).sort((x, y) => VALUE[b[y].t] - VALUE[b[x].t])[0];
  if (hung) add(12, 'hung', `Your ${nm(hung)} is under attack. What are your options with it?`, `Something of yours is in danger: look at the ${nm(hung)}.`, `${T} is aiming at your ${nm(hung)}. Move it, protect it, or find something bigger.`, `Before any plan, deal with the ${nm(hung)}. Is it safe where it stands?`);
  const free = all(b, foe, 'pnbrq').filter(s => c.attackers(s, me).length && !c.attackers(s, foe).length).sort((x, y) => VALUE[b[y].t] - VALUE[b[x].t])[0];
  if (free) add(VALUE[b[free].t] > 1 ? 11 : 7, 'free', `Count the defenders of ${T}’s ${nm(free)}.`, `One of ${T}’s pieces is attacked and has no one protecting it. Can you spot it?`, `Is everything of ${T}’s really protected? Look twice at the ${free} square.`);
  else { const loose = all(b, foe, 'nbrq').filter(s => !c.attackers(s, foe).length && !(b[s].t === 'r' && rel(s, foe) === 1))[0]; if (loose && no > 4) add(6, 'loose', `${T}’s ${nm(loose)} has no defender. Could you attack it together with something else?`, `A piece without a defender is a target, and ${T} has one on ${loose}.`, `Keep an eye on the ${loose} square. Nothing of ${T}’s protects the ${NAME[b[loose].t]} there.`); }
  const checks = ms.filter(m => m.san.includes('+') || m.san.includes('#')).length;
  if (checks) add(checks > 1 ? 6.5 : 5.5, 'checks', `You have ${count(checks)} check${checks > 1 ? 's' : ''} here. Not every check is good, but look at ${checks > 1 ? 'each one' : 'it'}.`, `Start with the forcing moves. There ${checks > 1 ? `are ${count(checks)} checks` : 'is one check'} on the board.`, `What would happen after ${checks > 1 ? 'each of your checks' : 'your check'}? Picture ${T}’s answers.`);
  for (const s of all(b, me, 'brq')) { const p = pin(b, s); if (p) { add(6, 'mypin', `${T}’s ${nm(p.front)} is pinned to the ${NAME[b[p.back].t]}. A pinned piece can’t run, so can you add pressure?`, `The ${NAME[b[p.front].t]} on ${p.front} is stuck in front of the ${NAME[b[p.back].t]}. Who else could attack it?`); break; } }
  for (const s of all(b, foe, 'brq')) { const p = pin(b, s); if (p) { add(6.5, 'pinned', `Your ${nm(p.front)} is pinned to the ${NAME[b[p.back].t]}. Don’t count on it as a defender.`, `${T} has your ${nm(p.front)} in a pin. Breaking it could be worth a move.`); break; } }
  const k = kingOf(b, me), fk = kingOf(b, foe), rights = me === 'w' ? /[KQ]/ : /[kq]/, queens = all(b, 'w', 'q').length && all(b, 'b', 'q').length, castle = ms.some(m => m.isKingsideCastle() || m.isQueensideCastle());
  if (castle && no > 3) add(6.5, 'castle', 'You can castle now. Is there anything more urgent than a safe king?', 'Your king is still in the middle, and the way to castle is clear.', 'Think about your king. Would you rather have it here or in the corner when the center opens?');
  else if (rights.test(fen.split(' ')[2]) && 'de'.includes(k[0]) && no > 3) add(5, 'wantcastle', 'You haven’t castled yet. What stands between the king and the rook?', 'Which move would bring you closer to castling?', 'Your king is still at home. Clearing the way for it is always a useful idea.');
  if (queens && 'de'.includes(fk[0]) && rel(fk, foe) === 1 && no > 7) add(5.5, 'theirking', `${T}’s king is still in the center. Open lines would hurt it.`, `Look at ${T}’s king on ${fk}. Which file or diagonal leads to it?`);
  const home = asleep(b, me).filter(() => no < 20);
  if (home.length) add(no < 12 ? 6 : 4.5, 'asleep', `${cap(count(home.length))} of your knights and bishops ${home.length > 1 ? 'haven’t' : 'hasn’t'} moved yet. Which one can you bring out now?`, `Your ${nm(home[0])} hasn’t moved yet. Which square would make it useful?`, `Development check: the ${list(home.slice(0, 3).map(nm))} ${home.length > 1 ? 'are' : 'is'} still at home.`);
  const worst = all(b, me, 'nbr').map(s => [s, reach(b, s).length]).filter(([s, n]) => n <= 2 && (b[s].t !== 'r' || no > 12)).sort((x, y) => x[1] - y[1])[0];
  if (worst && no > 8) add(4.5, 'worst', `Your ${nm(worst[0])} can reach only ${count(worst[1])} square${worst[1] === 1 ? '' : 's'}. How could you give it more room?`, `Which of your pieces is doing the least? Take a look at ${worst[0]}.`, `When you don’t see a plan, improve your worst piece. Right now that may be the ${nm(worst[0])}.`);
  const file = [...F].findIndex((_, f) => openFile(b, f)), rook = file >= 0 && !all(b, me, 'rq').some(s => fx(s) === file); if (rook && all(b, me, 'r').length) add(5, 'file', `The ${F[file]}-file is open, with no pawns on it. A rook there would control the whole file.`, `Nobody’s pawns block the ${F[file]}-file. Could one of your rooks use it before ${T}’s does?`);
  const pp = passed(b, foe).filter(s => rel(s, foe) >= 5)[0], mine = passed(b, me).filter(s => rel(s, me) >= 4)[0];
  if (pp) add(6.5, 'theirpasser', `${T}’s pawn on ${pp} is passed. What can you put in its way?`, `Don’t forget the pawn on ${pp}. No pawn of yours can stop it.`);
  if (mine) add(5.5, 'mypasser', `Your pawn on ${mine} has no enemy pawns in its way. Can you help it forward?`, `You have a passed pawn on ${mine}. Rooks belong behind it.`);
  const sum = s => all(b, s, 'pnbrq').reduce((n, q) => n + VALUE[b[q].t], 0), up = sum(me) - sum(foe);
  if (up >= 3) add(4.8, 'ahead', `You’re ${up} points ahead in material. Fair trades bring you closer to a win.`, 'You have more material, so keep it simple. Which trade would you like?'); else if (up <= -3) add(4.8, 'behind', `You’re ${-up} points behind. Avoid trades and look for ways to make trouble.`, 'With less material, keep the pieces on and look for activity.');
  if (big <= 5) add(5.2, 'kingwalk', 'Few pieces are left, so your king can come out and help. Where should it go?', 'This is an endgame. An active king is worth about as much as a knight or bishop.');
  add(3, 'plan', `What did ${T}’s last move change? Something may have been left behind.`, `If ${T} could move twice in a row, what would hurt you most?`, 'Pick two or three candidate moves and compare them before you decide.', 'Look at the whole board once, corner to corner, before you choose.', 'Checks, captures, threats, in that order. Then your own plan.');
  return out.sort((x, y) => y.w - x.w);
}
export function notice(fen, used, skip) {
  const l = survey(fen, used).filter(x => x.k !== skip), x = l[0]; used.set('see#' + x.k, (used.get('see#' + x.k) || 0) + 1);
  return { k: x.k, text: pick(used, 'see-' + x.k, x.say, fen) };
}
// Three hints toward a good move, each a little closer. None of them names the move or its square.
export function nudge(fen, line, level, used = new Map()) {
  let m; const c = new Chess(fen); try { m = c.move({ from: line.pv[0].slice(0, 2), to: line.pv[0].slice(2, 4), promotion: line.pv[0][4] }); } catch { return ''; }
  const me = m.color, foe = other(me), T = foe === 'w' ? 'White' : 'Black', O = read(fen), A = new Chess(m.after), say = (k, ...o) => pick(used, 'nudge' + k, o, fen), mate = line.mate != null && (line.mate > 0) === (me === 'w');
  const hitBefore = m.piece !== 'p' && new Chess(fen).attackers(m.from, foe).length > 0, aims = sees(read(m.after), m.to).filter(s => read(m.after)[s]?.c === foe && VALUE[read(m.after)[s].t] >= 3 || read(m.after)[s]?.c === foe && read(m.after)[s].t === 'k').length;
  if (level === 1) return mate ? say('mate', `${T}’s king is in real trouble. Look at every check and follow it to the end.`, 'There is something big here. Which moves leave the king the fewest squares?', 'Forget material for a moment and look only at the king.')
    : m.isKingsideCastle() || m.isQueensideCastle() ? say('castle', 'Nothing is under threat right now. Use the time to make your king safe.', 'The best idea here isn’t an attack. Think about your king.')
    : m.captured ? say('take', 'Something can be taken. Compare what each capture gives and what it costs.', 'List your captures, all of them, even the strange ones.', 'There is a good capture here. Check who can take back.')
    : m.san.includes('+') ? say('check', 'A forcing move works here. Which ones leave few answers?', 'Look at your checks and ask what each one gains.')
    : aims > 1 ? say('two', 'One move can do two jobs here. Which piece could bother two others at once?', 'Look for a move that makes two threats.')
    : aims === 1 && !hitBefore ? say('one', `You can attack something valuable of ${T}’s. Which piece, and with what?`, `One move gains time by attacking a bigger piece. Where are ${T}’s bigger pieces standing?`)
    : hitBefore ? say('danger', 'One of your pieces is under attack. Which one, and where is it safe?', 'Look at what is being attacked before you start something new.')
    : 'nb'.includes(m.piece) && rel(m.from, me) === 1 ? say('develop', 'One of your knights or bishops hasn’t moved yet. Bring it out.', 'No tactics needed. Bring more pieces into play.', 'Look at your first row. Which knight or bishop is still there?')
    : m.piece === 'p' ? say('pawn', 'A pawn move is best here. Which one takes space or attacks something?', 'Look at your pawns. One of them can open a line for a piece behind it, take space, or attack something.', 'Look at the pawns. One of them can take space, open a line or stop an idea.')
    : m.piece === 'k' ? say('king', 'Your king can do something useful here.', 'Which square is safer or more active for your king?')
    : say('improve', 'This is a quiet moment. Which piece could stand better?', 'There’s nothing to win right now, so improve something.', 'Find the piece with the fewest squares to go to, and give it a better one.');
  if (level === 2) { const f = fx(m.to), where = f < 3 ? 'on the queenside, the a, b and c files' : f > 4 ? 'on the kingside, the f, g and h files' : 'in the center, on the d and e files', foeHalf = rel(m.to, me) > 4; return say('where', `The action is ${where}.`, `Look ${where}, ${foeHalf ? `in ${T}’s half of the board` : 'in your own half of the board'}.`, `The best move goes to a square ${where}.`); }
  const n = all(O, me, m.piece).length, p = NAME[m.piece]; return m.piece === 'k' ? say('piecek', 'It’s a king move.', 'Your king is the one to move.') : n > 1 ? say('piece', `One of your ${m.piece === 'p' ? 'pawns' : p + 's'} has the answer.`, `It’s a ${p} move. Which ${p}, and where to?`) : say('piece1', `Your ${p} has the answer.`, `Look at every square your ${p} can reach.`);
}
