// Turns engine lines into move ratings, accuracy and plain-language explanations.
// Pure functions: no DOM and no engine calls.
import { Chess } from './vendor/chess.js';
import { mv } from './figures.js';
import { pick, quiet, standing, purpose, question, outlook, plant } from './coach.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const RATINGS = {
  great:      { label: 'Great',      sym: '!',  bad: false },
  best:       { label: 'Best',       sym: '★',  bad: false },
  good:       { label: 'Good',       sym: '✓',  bad: false },
  book:       { label: 'Book',       sym: '≡',  bad: false },
  forced:     { label: 'Forced',     sym: '→',  bad: false },
  inaccuracy: { label: 'Inaccuracy', sym: '?!', bad: true },
  mistake:    { label: 'Mistake',    sym: '?',  bad: true },
  blunder:    { label: 'Blunder',    sym: '??', bad: true },
};
export const THEMES = {
  hanging:  { label: 'Undefended pieces', tip: 'Before you let go of a piece, ask what your opponent can capture next, on the square you moved to and on the one you left.' },
  tactic:   { label: 'Tactics against you', tip: 'Look at every check, capture and threat your opponent will have after your move, not just your own plan.' },
  mate:     { label: 'Mating attacks against you', tip: 'When enemy pieces gather near your king, stop and check every check they have before doing anything else.' },
  missmate: { label: 'Missed checkmates', tip: 'When the enemy king is exposed, look at every check first and follow each one to its end.' },
  missed:   { label: 'Missed tactics', tip: 'After each opponent move, ask what it left undefended. Forks and free pieces usually appear right there.' },
  king:     { label: 'King safety', tip: 'Castle early and keep the pawns in front of your king at home unless you have a concrete reason to push them.' },
  opening:  { label: 'Slow development', tip: 'In the first ten moves, bring out a new piece each turn and castle before hunting for pawns.' },
  plan:     { label: 'Quiet positional slips', tip: 'With no tactics on the board, find your worst-placed piece and improve it.' },
};

// More advice for each cause, so the reminder isn't the same line every time.
const TIPS = {
  hanging: ['Count attackers and defenders on the square before you put a piece there.', 'A piece without a defender is a target. Make a habit of spotting yours after every move.', 'Look at what your opponent’s last move attacks before you start on your own idea.'],
  tactic: ['Pieces standing on the same line, or a knight’s jump apart, are easy to hit together. Spread them out.', 'Picture your move already played and ask what you would do as your opponent.', 'When a move looks natural, give it one more look for the most forcing reply.'],
  mate: ['Give your king an escape square before the attack arrives.', 'If enemy pieces outnumber the defenders near your king, bring one back.'],
  missmate: ['Count the squares the enemy king can still go to. When there are only one or two, look for mate.', 'With a winning attack, slow down and look for the finish first.'],
  missed: ['Look for enemy pieces with no defender. Most tactics start with one of those.', 'When you find a good move, look for a better one before you play it.'],
  king: ['Before you push a pawn near your king, ask which squares it stops protecting.', 'An exposed king makes every enemy check stronger. Safety comes before ambition.'],
  opening: ['Knights and bishops first, then the king, then the big plans.', 'If a move in the opening doesn’t develop, fight for the center or help you castle, look again.'],
  plan: ['Ask what your opponent would like to play next, and whether you can make it harder.', 'When there is nothing to attack, improve a piece, a pawn or your king.', 'Compare two or three moves before you choose. The first one that comes to mind is often only decent.'],
};

const other = c => (c === 'w' ? 'b' : 'w');
const cap = s => s[0].toUpperCase() + s.slice(1);
export const winPct = e => e.mate != null ? (e.mate > 0 ? 100 : 0)
  : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, e.cp)))) - 1);
export const pov = (w, color) => color === 'w' ? w : 100 - w;
export const evalText = e => e.over ? e.over : e.mate != null ? (e.mate < 0 ? '−' : '') + 'M' + Math.abs(e.mate)
  : (e.cp > 0 ? '+' : e.cp < 0 ? '−' : '') + (Math.abs(e.cp) / 100).toFixed(1);

// Result for a finished position, or null if play continues. mate is ±1 so the sign carries the winner.
export function terminal(fen) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { depth: 0, lines: [{ mate: c.turn() === 'w' ? -1 : 1, over: c.turn() === 'w' ? '0–1' : '1–0', pv: [] }] };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { depth: 0, lines: [{ cp: 0, over: '½–½', pv: [] }] };
  return null;
}
const uci = m => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
export function play(fen, moves) {
  const c = new Chess(fen), out = [];
  for (const u of moves) { try { out.push(c.move(uci(u))); } catch { break; } }
  return out;
}
export const san = (fen, u) => play(fen, [u])[0]?.san ?? u;

function material(c, color) {
  let n = 0;
  for (const row of c.board()) for (const p of row) if (p) n += (p.color === color ? 1 : -1) * VAL[p.type];
  return n;
}
// Material swing for `color` along a line, read at the last point where no exchange is still open.
function swing(fen, moves, color, max = 7) {
  const ms = play(fen, moves), base = material(new Chess(fen), color);
  if (!ms.length) return 0;
  for (let k = Math.min(max, ms.length) - 1; k >= 0; k--) {
    const open = ms[k + 1] ? ms[k + 1].captured : ms[k].captured;
    if (!open || ms[k].san.endsWith('#')) return material(new Chess(ms[k].after), color) - base;
  }
  return 0;
}
const amount = n => n <= 1 ? 'a pawn' : n === 2 ? 'two points of material' : n === 3 ? 'a minor piece' : n === 4 ? 'four points of material'
  : n === 5 ? 'a rook’s worth of material' : n >= 8 && n <= 10 ? 'a queen’s worth of material' : n > 10 ? 'most of the army' : `${n === 6 ? 'six' : 'seven'} points of material`;

// Enemy pieces the moved piece now hits that are worth hitting.
function targets(mv) {
  const c = new Chess(mv.after), me = mv.color, type = mv.promotion || mv.piece, out = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color === me || !c.attackers(p.square, me).includes(mv.to)) continue;
    if (p.type === 'k' || VAL[p.type] > VAL[type] || !c.attackers(p.square, p.color).length) out.push(p);
  }
  return out.sort((a, b) => (b.type === 'k') - (a.type === 'k') || VAL[b.type] - VAL[a.type]);
}
const safe = mv => { const c = new Chess(mv.after); return !c.attackers(mv.to, other(mv.color)).length || c.attackers(mv.to, mv.color).length > 0; };
function fork(mv) {
  const t = targets(mv);
  return t.length > 1 && safe(mv) ? `the ${NAME[t[0].type]} on ${t[0].square} and the ${NAME[t[1].type]} on ${t[1].square}` : null;
}

// The moved piece can be taken by something smaller, or for nothing, and hasn't been paid for.
function sacrifice(m) {
  if (!m || m.piece === 'k' || VAL[m.piece] - VAL[m.captured || 'k'] < 2) return false;
  const c = new Chess(m.after), takers = c.moves({ verbose: true }).filter(x => x.to === m.to);
  return takers.some(x => VAL[m.piece] - VAL[x.piece] >= 2 && x.piece !== 'k') || (takers.length > 0 && !c.attackers(m.to, m.color).length);
}

// An enemy pawn that the pawn just moved attacks.
const targetsPawn = m => { const c = new Chess(m.after), r = +m.to[1] + (m.color === 'w' ? 1 : -1); return [-1, 1].map(d => String.fromCharCode(m.to.charCodeAt(0) + d) + r).find(s => /^[a-h]/.test(s) && c.get(s)?.type === 'p' && c.get(s).color !== m.color); };
// What a good move does, in one clause.
function idea(fen, line, color) {
  const ms = play(fen, line.pv), m = ms[0];
  if (!m) return null;
  const c = new Chess(fen), after = new Chess(m.after), foe = other(color);
  const mate = line.mate != null && (line.mate > 0) === (color === 'w');
  if (m.san.endsWith('#')) return { text: `${mv(m.san)} is checkmate`, kind: 'mate' };
  if (mate) return { text: `${mv(m.san)} forces mate in ${Math.abs(line.mate)}`, kind: 'mate' };
  // Material counts as won only if the engine's score shows it. Otherwise it comes back later, or something was given for it.
  const gain = swing(fen, line.pv, color), f = fork(m), had = material(c, color), won = gain >= 1 && (line.sure || line.cp != null && (color === 'w' ? line.cp : -line.cp) >= 100 * had + 50 * gain);
  if (gain >= 1 && m.captured && !c.attackers(m.to, foe).length) return { text: `${mv(m.san)} takes the undefended ${NAME[m.captured]} on ${m.to}`, kind: won ? 'win' : 'quiet', gain };
  if (won) {
    if (f) return { text: `${mv(m.san)} forks ${f}, winning ${amount(gain)}`, kind: 'win', gain };
    return { text: `${mv(m.san)} wins ${had < 0 && had + gain <= 0 ? 'back ' : ''}${amount(gain)}${had < 0 && had + gain <= 0 ? '' : ' by force'}`, kind: 'win', gain };
  }
  const say = (...t) => ({ text: `${mv(m.san)} ${pick(new Map(), 'idea', t, m.after)}`, kind: 'quiet', gain }), T = foe === 'w' ? 'White' : 'Black';
  if (gain <= 0 && sacrifice(m)) return say(pov(winPct(line), color) < 45 ? `gives up the ${NAME[m.piece]}, but every other move is worse` : `offers the ${NAME[m.piece]}, because taking it costs more than it’s worth`);
  if (m.captured) return say(m.captured === 'p' ? after.attackers(m.to, foe).length ? m.piece === 'p' ? `offers a trade of pawns on ${m.to}. ${T} can take back` : `takes the pawn on ${m.to}, though ${T} can take back` : `collects the pawn on ${m.to}, and the balance holds` : `takes the ${NAME[m.captured]} on ${m.to} on good terms`);
  if (m.isKingsideCastle() || m.isQueensideCastle()) return say('gets the king to safety and brings a rook into play', `tucks the king away on ${m.to} and wakes up the rook in one move`, 'does two jobs at once: the king leaves the center before it opens, and the rook comes toward it');
  // A piece of ours that was under real attack and no longer is.
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color !== color || p.type === 'k' || p.type === 'p') continue;
    const hit = c.attackers(p.square, foe), low = Math.min(9, ...hit.map(s => VAL[c.get(s).type] || 9));
    if (!hit.length || (c.attackers(p.square, color).length && low >= VAL[p.type])) continue;
    if (m.from === p.square) { if (safe(m) && !m.captured) { const by = [...hit].sort((x, y) => VAL[c.get(x).type] - VAL[c.get(y).type])[0], w = `the ${NAME[c.get(by).type]} on ${by}`; return say(`gets the ${NAME[p.type]} away from ${w}, which was attacking it`, `slips the ${NAME[p.type]} out of danger. ${w[0].toUpperCase() + w.slice(1)} was about to take it`, `answers the threat from ${w} by moving the ${NAME[p.type]} to ${m.to}`); } }
    else if (!after.attackers(p.square, foe).length || (after.attackers(p.square, color).length && low >= VAL[p.type])) return say(`protects the ${NAME[p.type]} on ${p.square}`, `comes to the rescue of the ${NAME[p.type]} on ${p.square}, which was in trouble`);
  }
  if (f) return say(`hits ${f} at once`, `makes two threats in one move: ${f}. ${T} can only answer one at a time`);
  const t = targets(m);
  if (after.inCheck()) return say('gives a check that has to be answered');
  if (t.length && m.piece === 'p') return say(question(m, t[0].square));
  if (t.length && safe(m)) { const x = `the ${NAME[t[0].type]} on ${t[0].square}`, open = !after.attackers(t[0].square, foe).length; return say(open ? `attacks ${x}, which has no defender. ${T} has to protect it or lose it` : `attacks ${x}, and ${T} has to spend a move on it`, open ? `goes after ${x}. Nothing protects it, so ${T} has to react` : `puts ${x} under fire, so ${T} can’t carry on as planned`); }
  const home = color === 'w' ? '1' : '8';
  if ('nb'.includes(m.piece) && m.from[1] === home && m.to[1] !== home) return say(outlook(m));
  if (m.piece === 'p' && 'de'.includes(m.to[0]) && '45'.includes(m.to[1])) return say(targetsPawn(m) ? question(m, targetsPawn(m)) : plant(m));
  if (m.piece === 'r' && ![1,2,3,4,5,6,7,8].some(r => { const p = after.get(m.to[0] + r); return p && p.type === 'p' && p.color === color; })) return say(`puts the rook on the ${m.to[0]}-file, where none of its own pawns are in the way`, `gives the rook a clear road: no pawn of its own blocks the ${m.to[0]}-file`);
  if (m.piece === 'k' && after.board().flat().filter(p => p && !'pk'.includes(p.type)).length <= 4) return say('brings the king into the game');
  return say(purpose(m, ms));
}

// Why a move went wrong. who: { subj, poss } such as You/your or White/White’s.
// used: what the coach has already said in this game, so that it finds other words next time.
export function explain(fen, played, E, A, who, used = new Map()) {
  const m = play(fen, [played])[0], color = m.color, foe = other(color), F = foe === 'w' ? 'White' : 'Black';
  const best = E.lines[0], reply = A.lines[0], good = idea(fen, best, color);
  const bestMove = play(fen, best.pv)[0], rs = play(m.after, reply.pv), r = rs[0];
  const before = new Chess(fen), after = new Chess(m.after), poss = who.poss, Poss = cap(poss), you = who.subj === 'You', me = you ? 'you' : who.subj, V = (a, b) => you ? a : b;
  const forMe = l => l.mate != null && (l.mate > 0) === (color === 'w'), forFoe = l => l.mate != null && !forMe(l);
  const lost = -swing(fen, [played, ...reply.pv], color, 8), say = (key, ...options) => pick(used, key, options, fen + m.san);
  let why = '', theme = 'plan', tip;

  if (reply.over) {
    theme = 'missed';
    why = after.isStalemate() ? say('stale', `This is stalemate: ${F} has no legal move, so the game ends in a draw.`, `${F} isn’t in check and can’t move anything. That is stalemate, and the game is drawn.`) : 'This leaves too little material for either side to give mate, so the game is drawn.';
  } else if (forFoe(reply) && !forFoe(best) && r) {
    theme = 'mate'; const n = Math.abs(reply.mate), k = after.findPiece({ type: 'k', color })[0];
    why = r.san.endsWith('#') ? say('mate1', `This allows ${mv(r.san)}, which is checkmate.`, `It overlooks mate in one: ${mv(r.san)} ends the game.`, `${Poss} king on ${k} has no way out after ${mv(r.san)}. That is checkmate.`)
      : say('mateN', `This allows a forced mate in ${n}, starting with ${mv(r.san)}.`, `${Poss} king on ${k} can’t be saved after this. ${mv(r.san)} begins a mate in ${n}.`, `${F} now has ${mv(r.san)}, and every defense ends in mate within ${n} moves.`, `The king is the problem: ${mv(r.san)} starts an attack that mates in ${n}, whatever ${me} ${V('play', 'plays')}.`);
  } else if (forMe(best) && !forMe(reply)) {
    theme = 'missmate'; const n = Math.abs(best.mate), b = mv(bestMove.san);
    why = n === 1 ? say('miss1', `There was checkmate on the spot with ${b}.`, `${b} would have ended the game right here.`, `${F}’s king was one move from mate. ${b} was all it took.`)
      : say('missN', `There was a forced mate in ${n} here, and this move lets the king off the hook.`, `${b} started a forced mate in ${n}. After ${mv(m.san)} the king gets away.`, `${F}’s king was trapped: ${b} mates in ${n} against any defense. This move gives it room to breathe.`, `The win was already there, with mate in ${n} beginning with ${b}. Now the game goes on.`);
  } else if (lost >= 1 && r) {
    theme = 'tactic';
    const f = fork(r), cost = amount(lost), end = rs[Math.min(rs.length, 5) - 1];
    if (r.captured && r.to === m.to) {
      const alone = !after.attackers(m.to, color).length, w = NAME[m.promotion || m.piece], t = NAME[r.piece];
      theme = 'hanging';
      why = alone ? say('alone', `The ${w} on ${m.to} has no defender, so ${mv(r.san)} simply takes it.`, `Nothing protects the ${w} on ${m.to}, and ${F}’s ${t} can reach it. ${mv(r.san)} wins it for free.`, `It puts the ${w} on ${m.to}, a square only ${F} controls. ${mv(r.san)} picks it up.`, `The ${w} on ${m.to} has nothing backing it up. ${F} takes it with ${mv(r.san)} and gives nothing back.`)
        : say('guarded', `The ${w} on ${m.to} can be taken: after ${mv(r.san)}, ${me} ${V('lose', 'loses')} ${cost}.`, `The ${w} on ${m.to} has a defender, but that isn’t enough. ${mv(r.san)} starts an exchange that costs ${cost}.`, `Count the captures on ${m.to}: ${F} begins with ${mv(r.san)} and comes out ahead by ${cost}.`, `${F} is happy to trade on ${m.to}. When the captures that start with ${mv(r.san)} are over, ${me} ${V('are', 'is')} down ${cost}.`);
    } else if (r.captured && r.captured !== 'p') {
      const w = NAME[r.captured], was = before.attackers(r.to, foe).length > 0, guard = before.attackers(r.to, color).includes(m.from);
      theme = 'hanging';
      why = guard && !after.attackers(r.to, color).includes(m.to) ? say('unguard', `The ${NAME[m.piece]} was guarding the ${w} on ${r.to}. Once it moves, ${mv(r.san)} wins ${cost}.`, `The ${NAME[m.piece]} on ${m.from} had a job, protecting the ${w} on ${r.to}. It leaves, and ${mv(r.san)} collects ${cost}.`, `The ${w} on ${r.to} needed that ${NAME[m.piece]}. Without it, ${mv(r.san)} takes and ${me} ${V('lose', 'loses')} ${cost}.`)
        : was ? say('ignored', `${Poss} ${w} on ${r.to} was already under attack and this move doesn’t deal with it. ${mv(r.san)} wins ${cost}.`, `There was a threat on the board: the ${w} on ${r.to} was attacked. It stays where it is, and ${mv(r.san)} wins ${cost}.`, `The ${w} on ${r.to} needed help first. ${mv(m.san)} looks elsewhere, so ${F} plays ${mv(r.san)} and wins ${cost}.`, `${F} was already aiming at the ${w} on ${r.to}. After ${mv(m.san)} nothing stops ${mv(r.san)}, which wins ${cost}.`)
        : say('opened', `This opens the way to ${poss} ${w} on ${r.to}: ${mv(r.san)} wins ${cost}.`, `It exposes the ${w} on ${r.to}. That piece was out of reach a move ago, and now ${mv(r.san)} wins ${cost}.`, `A line opens up toward the ${w} on ${r.to}, and ${F} uses it at once with ${mv(r.san)}, winning ${cost}.`);
    } else if (f) why = say('fork', `It allows ${mv(r.san)}, a fork that hits ${f}. The cost is ${cost}.`, `${mv(r.san)} attacks ${f} together, and only one of them can be saved. That costs ${cost}.`, `One ${NAME[r.piece]} takes on two pieces: from ${r.to} it hits ${f}. ${cap(me)} ${V('lose', 'loses')} ${cost}.`, `The ${r.to} square is the weak spot. ${mv(r.san)} lands there and forks ${f}, winning ${cost}.`);
    else if (r.captured && lost <= 1) why = say('pawn', `It gives up the pawn on ${r.to} to ${mv(r.san)} without enough in return.`, `The pawn on ${r.to} falls to ${mv(r.san)}, and ${me} ${V('get', 'gets')} nothing for it.`, `It forgets the pawn on ${r.to}. ${F} takes it with ${mv(r.san)} and is simply a pawn better.`, `${mv(r.san)} wins the pawn on ${r.to}, and it doesn’t come back.`);
    else why = say('line', `It runs into ${mv(r.san)}, and the line that follows costs ${cost}.`, `${mv(r.san)} is hard to meet. A few moves later, by ${mv(end.san)}, ${me} ${V('have', 'has')} lost ${cost}.`, `${F} replies ${mv(r.san)}, and there is no way to hold everything. That costs ${cost}.`, `The trouble starts with ${mv(r.san)}. Follow it to ${mv(end.san)} and it has cost ${cost}.`);
  } else if (good?.kind === 'win' && good.gain - Math.max(0, -lost) >= 1) {
    theme = 'missed'; const b = mv(bestMove.san), g = amount(good.gain);
    const drop = pov(winPct(best), color) - pov(winPct(reply), color), next = rs.slice(0, 3).map(x => mv(x.san));
    why = m.captured && r && drop >= 25 ? say('greedybad', `${mv(m.san)} takes something, but ${F} answers ${next[0]}${next[2] ? `, and after ${next[1]} ${next[2]}` : ''} ${me} ${V('are', 'is')} in serious trouble. ${b} was the right move.`, `Look at the reply first: ${next.join(' ')} leaves ${F} clearly better. ${b} avoids all of that.`)
      : m.captured ? say('greedy', `Taking on ${m.to} is tempting, but ${b} was stronger.`, `${mv(m.san)} wins something, but ${b} would have won more.`, `Before taking on ${m.to}, look for a bigger prize. Here it was ${b}.`)
      : say('missed', `There was a chance to win ${g} here, and this move passes it up.`, `${F} had left something loose. ${b} would have won ${g}.`, `${mv(m.san)} is too slow, because ${b} was winning ${g} right away.`, `The moment was there to take ${g} with ${b}. After ${mv(m.san)} ${F} gets time to fix it.`);
  } else if (r && sacrifice(r)) {
    theme = 'tactic'; const w = NAME[r.piece];
    why = say('sac', `It allows ${mv(r.san)}. The ${w} can be taken, but the attack that follows is worth more than the piece.`, `${F} can give up the ${w} with ${mv(r.san)}, and taking it only makes things worse.`, `It lets ${F} strike with ${mv(r.san)}. The ${w} looks free, but what comes after costs more than it’s worth.`);
  } else if (r && !r.captured && safe(r) && targets(r).length > 1) {
    const t = targets(r), a = `${NAME[t[0].type]} on ${t[0].square}`, b = `${NAME[t[1].type]} on ${t[1].square}`;
    theme = 'tactic';
    why = say('double', `It allows ${mv(r.san)}, which hits the ${a} and the ${b} at the same time.`, `${mv(r.san)} asks two questions at once: can you save the ${a}, and can you save the ${b}? There is only one move to answer both.`, `${F}’s ${NAME[r.piece]} gets to ${r.to}, where it attacks both the ${a} and the ${b}.`);
  } else {
    const n = +fen.split(' ')[5], home = color === 'w' ? '1' : '8', rights = s => (s.split(' ')[2].match(color === 'w' ? /[KQ]/g : /[kq]/g) || []).length;
    const k = before.findPiece({ type: 'k', color })[0], near = k && Math.abs(k.charCodeAt(0) - m.from.charCodeAt(0)) <= 1 && Math.abs(+k[1] - +m.from[1]) <= 2;
    const asleep = before.board().flat().filter(p => p && p.color === color && 'nb'.includes(p.type) && p.square[1] === home).length;
    const queens = before.board().flat().filter(p => p?.type === 'q').length === 2;
    const q = quiet({ used, fen, m, bm: bestMove?.lan === m.lan ? null : bestMove, r, rs, wb: pov(winPct(best), color), wa: pov(winPct(reply), color), who, targets, safe });
    const few = ['no', 'one', 'two', 'three', 'four'][asleep]; let first = '';
    if (m.piece === 'k' && rights(fen) && !m.isKingsideCastle() && !m.isQueensideCastle() && n < 25) { theme = 'king'; first = say('kingmove', 'Moving the king gives up the right to castle for good.', `The king can’t castle any more once it has moved, so it has to look after itself on ${m.to}.`, `With ${mv(m.san)} castling is off the table, and the rooks stay disconnected for longer.`); }
    else if (m.piece === 'p' && near && queens && n > 5) { theme = 'king'; first = say('shield', `Pushing the ${m.from[0]}-pawn loosens the cover around ${poss} king.`, `That pawn was part of the wall in front of ${poss} king on ${k}.`, `The ${m.from[0]}-pawn did more good at home, next to the king on ${k}.`); }
    else if (n <= 12 && asleep >= 2 && (m.piece === 'q' || m.piece === 'p' || m.from[1] !== home)) { theme = 'opening'; first = m.piece === 'q' ? say('earlyqueen', `The queen comes out while ${few} of ${poss} knights and bishops are still at home.`, `It is early for the queen. ${few} knights and bishops haven’t moved yet, and they should come first.`)
      : say('slow', `It spends a move without developing, while ${few} of ${poss} knights and bishops are still at home.`, `${cap(few)} of ${poss} knights and bishops are waiting on the back row, and this doesn’t bring any of them out.`, `Development comes first here: ${few} knights and bishops still haven’t moved.`); }
    // One reason of its own is enough beside a general one.
    why = first ? `${first} ${q.first}` : q.why; if (!first) ({ theme, tip } = q);
  }
  const better = bestMove && bestMove.lan !== m.lan && good ? good.text + '.' : '';
  return { why: why.trim(), better, theme, tip: tip || say('tip-' + theme, THEMES[theme].tip, ...TIPS[theme]) };
}

// What the move that was played does, whether or not it was the engine's choice.
export const point = rec => idea(rec.before, { ...rec.A.lines[0], pv: [rec.uci, ...rec.A.lines[0].pv] }, rec.color)?.text;
// Best play after a bad move, up to the moment the damage is plain, and a coach's account of it.
// who, foe: how to speak of the side that erred and the side that profits, such as { subj, poss }.
export function outcome(rec, line, who, foe) {
  const { color } = rec, all = play(rec.after, line.pv), was = material(new Chess(rec.before), color), up = f => material(new Chess(f), color) - was;
  if (!all.length) return null;
  const bal = all.map(m => up(m.after)), mate = all.findIndex(m => m.san.endsWith('#'));
  const calm = k => !all[k + 1]?.captured && !(k === all.length - 1 && all[k].captured && k > 2);
  let spots = all.map((_, k) => k).filter(k => k >= 2 && k <= 8 && calm(k));
  const settled = spots.filter(k => !all[k].san.endsWith('+')); if (settled.length) spots = settled;
  const low = Math.min(0, ...spots.map(k => bal[k]));
  // Stop when the material is gone for good, at mate, or after the opponent's third move if nothing is won by force.
  const end = mate >= 0 ? mate : low <= -1 ? spots.find(k => bal[k] === low) : spots.find(k => k % 2 === 0 && k >= 4) ?? spots[0] ?? all.length - 1;
  const moves = all.slice(0, end + 1), last = moves.at(-1), c = new Chess(last.after), net = bal[end], You = who.subj, you = You === 'You' ? 'you' : You, are = You === 'You' ? 'are' : 'is';
  const notes = moves.map((m, k) => idea(m.before, { ...line, pv: line.pv.slice(k) }, m.color)?.text + '.');
  const lost = moves.filter(m => m.color !== color && m.captured).map(m => m.captured), won = moves.filter(m => m.color === color && m.captured).map(m => m.captured);
  const first = play(rec.before, [rec.uci])[0].captured; if (first) won.unshift(first);
  for (const p of [...lost]) if (won.includes(p)) { lost.splice(lost.indexOf(p), 1); won.splice(won.indexOf(p), 1); }  // even trades say nothing
  const names = l => { const by = [...'qrbnp'].filter(p => l.includes(p)).map(p => { const n = l.filter(x => x === p).length; return n > 1 ? `${['two', 'three', 'four'][n - 2] || n} ${NAME[p]}s` : 'a ' + NAME[p]; }); return by.length > 1 ? by.slice(0, -1).join(', ') + ' and ' + by.at(-1) : by[0]; };
  const verb = (a, b) => You === 'You' ? a : b;
  const how = `${cap(foe.poss)} strongest answer to ${mv(rec.san)} is ${mv(moves[0].san)}. ` + (last.san.endsWith('#') ? moves.length === 1 ? 'It ends the game on the spot.' : `Every reply after that is met, and the game ends on move ${last.before.split(' ')[5]}.`
    : lost.length && won.length ? `By the end of this line, counting ${mv(rec.san)} itself, ${you} ${verb('have', 'has')} lost ${names(lost)} and won ${names(won)}.` : lost.length ? `By the end of this line ${you} ${verb('have', 'has')} lost ${names(lost)} and won nothing back.`
    : won.length ? `By the end of this line ${you} ${verb('have', 'has')} won ${names(won)}, but it doesn’t make up for the position.` : `The pieces come off evenly, so look at how they stand after ${mv(last.san)}.`);
  const forced = line.mate != null && (line.mate > 0) !== (color === 'w'), bad = [], before = pov(winPct(rec.E.lines[0]), color), now = pov(winPct(line), color);
  if (last.san.endsWith('#')) bad.push(`${mv(last.san)} is checkmate, so the game is over`);
  else if (forced) bad.push(`checkmate can no longer be stopped`);
  if (net <= -1 && !last.san.endsWith('#')) bad.push(`${you} ${are} ${amount(-net)} worse off than before ${mv(rec.san)}`);
  if (!last.san.endsWith('#')) {
    const loose = c.board().flat().filter(p => p && p.color === color && !'kp'.includes(p.type) && c.attackers(p.square, other(color)).length && !c.attackers(p.square, color).length)[0];
    const king = c.findPiece({ type: 'k', color })[0], home = color === 'w' ? '1' : '8', queens = c.board().flat().filter(p => p?.type === 'q').length === 2, n = +last.after.split(' ')[5];
    const asleep = q => c.board().flat().filter(p => p && p.color === q && 'nb'.includes(p.type) && p.square[1] === (q === 'w' ? '1' : '8')).length;
    if (c.inCheck() && c.turn() === color) bad.push(`${who.poss} king is in check`);
    if (loose) bad.push(`${who.poss} ${NAME[loose.type]} on ${loose.square} is under attack with nothing defending it`);
    if (queens && 'de'.includes(king[0]) && king[1] === home && n > 8) bad.push(`${who.poss} king is still in the center with the queens on`);
    if (asleep(color) - asleep(other(color)) >= 2) bad.push(`${asleep(color)} of ${who.poss} knights and bishops haven’t moved yet, against ${asleep(other(color)) || 'none'} of ${foe.poss}`);
  }
  const why = bad.length ? cap(bad.slice(0, 3).join(', and ').replace(/, and (?=.*, and )/, ', ')) + '.' : standing(rec.before, play(rec.before, [rec.uci])[0], moves, who, targets, safe) || rec.why || 'Nothing is lost by force, but the engine still prefers the other side.';
  const odds = last.san.endsWith('#') ? '' : now > 55 ? `${You} ${are} still ahead, but winning chances drop from ${Math.round(before)}% to ${Math.round(now)}%.` : `${cap(who.poss)} winning chances drop from ${Math.round(before)}% to ${Math.round(now)}%.`;
  return { moves, notes, how, why: `${why} ${odds}`.trim() };
}

// One move on its own, without an engine line behind it: captures are only named, never judged.
export function quickPoint(m, prev) {
  if (m.captured) return prev?.captured && prev.to === m.to ? `${mv(m.san)} takes back on ${m.to}.` : `${mv(m.san)} takes the ${NAME[m.captured]} on ${m.to}.`;
  return (idea(m.before, { cp: 0, pv: [m.lan] }, m.color)?.text || m.san) + '.';
}
// The point of a line that is known to be good. mate: how many moves it takes, if it ends in one.
export const gist = (fen, pv, color, mate) => idea(fen, { ...(mate ? { mate: color === 'w' ? mate : -mate } : { cp: color === 'w' ? 300 : -300, sure: true }), pv }, color)?.text;
export function praise(rec) {
  const g = idea(rec.before, rec.E.lines[0], rec.color);
  if (!g) return 'Good move.';
  return `${pick(new Map(), rec.rating, rec.rating === 'great' ? ['Every other move is clearly worse.', 'The only move that holds everything together.', 'Hard to find, and nothing else comes close.', 'This is the move that makes the difference.'] : ['The engine’s first choice.', 'Exactly what the engine would play.', 'Nothing better here.', 'Right on target.', 'It doesn’t get better than this.'], rec.before)} ${g.text}.`;
}

export function rate(rec, book) {
  const { E, A, color, uci: u } = rec, best = E.lines[0], second = E.lines[1];
  const wb = pov(winPct(best), color), wa = pov(winPct(A.lines[0]), color), top = best.pv[0] === u;
  const loss = top ? 0 : Math.max(0, wb - wa);
  let rating;
  if (loss >= 15) rating = 'blunder'; else if (loss >= 10) rating = 'mistake'; else if (loss >= 5) rating = 'inaccuracy';
  // Win% flattens out near 100, so letting in or letting go of a forced mate is graded on the evaluation it threw away.
  const sgn = color === 'w' ? 1 : -1, a = A.lines[0], mine = l => l.mate != null && l.mate * sgn > 0, theirs = l => l.mate != null && l.mate * sgn < 0;
  const grade = cp => cp > 999 ? null : cp > 700 ? 'mistake' : 'blunder', rank = { inaccuracy: 1, mistake: 2, blunder: 3 };
  const g = top ? null : theirs(a) && best.mate == null ? grade(-best.cp * sgn) : mine(best) && a.mate == null ? grade(a.cp * sgn) : null;
  if (g && (rank[rating] || 0) < rank[g]) rating = g;
  if (rating) return { rating, loss, wb, wa };
  if (new Chess(rec.after).isCheckmate()) rating = 'best';
  else if (book) rating = 'book';
  else if (rec.legal === 1) rating = 'forced';
  else if (top) rating = (E.gap ?? (second ? wb - pov(winPct(second), color) : 0)) >= 15 && !rec.recapture ? 'great' : 'best';
  else rating = 'good';
  return { rating, loss, wb, wa: top ? wb : wa };
}

// Lichess’s method: volatility-weighted mean and harmonic mean of move accuracy, averaged. Forced mates count as ±10 pawns,
// and no move counts as less than 1% in the harmonic mean, so a single blunder can't sink a whole game.
const evenPct = e => winPct(e.mate != null ? { cp: e.mate > 0 ? 1000 : -1000 } : e);
export const moveAcc = loss => loss <= 0 ? 100 : Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 2.1669));
export function gameAccuracy(recs) {
  if (!recs.length) return { w: null, b: null };
  const wins = [recs[0].E, ...recs.map(r => r.A)].map(e => evenPct(e.lines[0])), size = Math.max(2, Math.min(8, Math.floor(recs.length / 10)));
  const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
  const out = {};
  for (const c of 'wb') {
    let sw = 0, s = 0, h = 0, n = 0;
    recs.forEach((r, i) => {
      if (r.color !== c) return;
      const end = Math.max(size, i + 2), w = Math.max(0.5, Math.min(12, sd(wins.slice(end - size, end))));
      const a = moveAcc(r.loss && pov(wins[i], c) - pov(wins[i + 1], c));
      sw += w; s += w * a; h += 1 / Math.max(a, 1); n++;
    });
    out[c] = n ? (s / sw + n / h) / 2 : null;
  }
  return out;
}

// A position is worth at least what the move played from it achieved. If the search one move later found something
// the search before it missed, carry that result back, so a winning idea is never marked down as an error.
export function settle(moves, evals) {
  for (let i = moves.length - 1; i >= 0; i--) {
    const { color, uci: u } = moves[i], sgn = color === 'w' ? 1 : -1, was = evals[i].lines[0], next = evals[i + 1].lines[0];
    if (pov(winPct(next), color) - pov(winPct(was), color) < 1) continue;
    const line = { pv: [u, ...next.pv].slice(0, 10) };
    if (next.mate != null) line.mate = next.over ? sgn : next.mate + sgn; else line.cp = next.cp;
    evals[i] = { ...evals[i], gap: 0, lines: [line] };
  }
}

// Index of the last move that is still known opening theory, or -1.
export const lastBookMove = (moves, openings) => moves.slice(0, 40).map(m => !!openings[m.after.split(' ').slice(0, 2).join(' ')]).lastIndexOf(true);

export function phaseOf(fen, ply) {
  const pieces = new Chess(fen).board().flat().filter(p => p && !'pk'.includes(p.type)).length;
  return pieces <= 6 ? 'Endgame' : ply < 24 ? 'Opening' : 'Middlegame';
}

// PGN text to games. Throws an Error with a message fit to show.
export function splitGames(text) {
  const t = text.replace(/\r/g, '').trim();
  const parts = t.split(/\n\s*\n(?=\[Event )/);
  return parts.filter(Boolean);
}
export function parseGame(text) {
  const t = text.trim();
  if (/^https?:\/\/\S+$/.test(t)) throw new Error('That’s a link. Open it, choose Share or Export, and copy the PGN text here instead.');
  const c = new Chess();
  try { c.loadPgn(t.replace(/\}\s*\{/g, ' ')); }  // Lichess writes several comments in a row, which the reader doesn't take
  catch (e) { throw new Error('Those moves can’t be read as a chess game' + (/Invalid move in PGN: (\S+)/.exec(e.message)?.[1] ? `: “${/Invalid move in PGN: (\S+)/.exec(e.message)[1]}” isn’t legal where it appears.` : '. Paste the full PGN, including the move numbers.')); }
  const H = c.getHeaders();
  if (H.Variant && !/^(standard|from position)$/i.test(H.Variant)) throw new Error(`This is a ${H.Variant} game. Only standard chess can be reviewed.`);
  const hist = c.history({ verbose: true });
  if (!hist.length) throw new Error('No moves found in that text.');
  const clocks = {}, inc = +(/\+(\d+)/.exec(H.TimeControl || '')?.[1] || 0);
  for (const { fen, comment } of c.getComments()) {
    const k = /\[%clk\s+(\d+):(\d+):([\d.]+)\]/.exec(comment || '');
    if (k) clocks[fen] = +k[1] * 3600 + +k[2] * 60 + +k[3];
  }
  const last = { w: +(/^(\d+)/.exec(H.TimeControl || '')?.[1] || 0) || null }; last.b = last.w;
  const known = v => v && !/^\?+$/.test(v) ? v : '';
  const moves = hist.map((m, i) => {
    const left = clocks[m.after] ?? null;
    let spent = null;
    if (left != null) { if (last[m.color] != null) spent = Math.max(0, last[m.color] + inc - left); last[m.color] = left; }
    return { ply: i, no: +m.before.split(' ')[5], color: m.color, san: m.san, uci: m.lan, before: m.before, after: m.after, left, spent,
      legal: new Chess(m.before).moves().length, recapture: !!(m.captured && hist[i - 1]?.captured && hist[i - 1].to === m.to) };
  });
  return { white: known(H.White) || 'White', black: known(H.Black) || 'Black', result: known(H.Result) || '*',
    date: known(H.UTCDate || H.Date).replace(/\.?\?+/g, '').replaceAll('.', '-'), welo: known(H.WhiteElo), belo: known(H.BlackElo),
    event: known(H.Event), start: hist[0].before, moves, pgn: t };
}

// Combine a parsed game with its engine evals into a finished review.
export function buildReview(game, evals, side, openings) {
  let opening = null;
  const recs = game.moves.map((m, i) => {
    const key = m.after.split(' ').slice(0, 2).join(' '), name = openings[key];
    if (name) opening = name;
    return { ...m, E: evals[i], A: evals[i + 1] };
  });
  const used = new Map();  // the coach’s words so far in this game
  const lastBook = lastBookMove(game.moves, openings);  // a line stays "book" until the last named position on it
  recs.forEach((r, i) => {
    Object.assign(r, rate(r, i <= lastBook), { phase: phaseOf(r.before, i) });
    if (RATINGS[r.rating].bad) Object.assign(r, explain(r.before, r.uci, r.E, r.A, voice(r.color, side, game), used));
  });
  const mine = recs.filter(r => side.includes(r.color)), bad = mine.filter(r => RATINGS[r.rating].bad);
  // Guided stops: every mistake and blunder, topped up with the worst inaccuracies, at most ten.
  const serious = bad.filter(r => r.rating !== 'inaccuracy'), rest = bad.filter(r => r.rating === 'inaccuracy').sort((a, b) => b.loss - a.loss);
  const stops = [...serious.sort((a, b) => b.loss - a.loss).slice(0, 10), ...rest.slice(0, Math.max(0, 4 - serious.length))].sort((a, b) => a.ply - b.ply).map(r => r.ply);
  const counts = { w: {}, b: {} }, themes = {};
  for (const r of recs) counts[r.color][r.rating] = (counts[r.color][r.rating] || 0) + 1;
  for (const r of bad) themes[r.theme] = (themes[r.theme] || 0) + 1;
  return { ...game, side, evals, recs, opening, stops, counts, themes, acc: gameAccuracy(recs) };
}
export function voice(color, side, game) {
  if (side === color) return { subj: 'You', poss: 'your', have: 'have' };
  const n = color === 'w' ? 'White' : 'Black';
  return { subj: n, poss: n + '’s', have: 'has' };
}
