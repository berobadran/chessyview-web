// Opponents built on Stockfish: it scores the moves, and each bot picks among them with its own strength and taste.
import { Chess } from './vendor/chess.js';
import { winPct, pov, VAL } from './review.js';

// look: how deep Stockfish reads. lines: how many moves the bot considers. loose: how readily it takes a weaker one.
// will: how much its style counts against the score. book: openings it likes, played as far as the game follows them.
// slip: how often it plays the first thing it sees. rating is measured against Stockfish's own rated levels, so it's a guide.
export const BOTS = [
  { id: 'pip', name: 'Pip', style: 'Beginner', about: 'Just learned the moves. Grabs anything in reach and forgets what’s under attack.', look: 1, lines: 24, loose: 24, slip: .45, taste: 'greedy', rating: 650 },
  { id: 'momo', name: 'Momo', style: 'Speedster', about: 'Plays fast and for fun. Leaves a piece hanging most games.', look: 3, lines: 16, loose: 13, slip: .22, taste: 'greedy', rating: 800 },
  { id: 'rocco', name: 'Rocco', style: 'Queen raider', about: 'Brings the queen out on move two and goes hunting. Attack her while you develop.', look: 3, lines: 24, loose: 9, slip: .14, will: 1.5, taste: 'queen', rating: 850,
    book: ['e4 e5 Qh5 Nc6 Bc4', 'e4 c5 Qh5', 'e4 e6 Qh5', 'e4 d5 exd5 Qxd5 Qf3', 'e4 c6 Qf3', 'd4 d5 Qd3', 'e4 e5 Nf3 Qf6', 'd4 e6 c4 Qf6', 'd4 d5 c4 Qd6', 'd4 d5 Nf3 Qd6'] },
  { id: 'kiki', name: 'Kiki', style: 'Copycat', about: 'Copies your moves for as long as it can. Find the moment when copying goes wrong.', look: 5, lines: 24, loose: 7, slip: .06, taste: 'mirror', rating: 900 },
  { id: 'fern', name: 'Fern', style: 'Pawn stormer', about: 'Would rather push a pawn than develop a piece. Look for the holes left behind.', look: 4, lines: 24, loose: 7, slip: .1, will: 1.6, taste: 'pawns', rating: 950,
    book: ['h4', 'g4', 'a4 e5 h4', 'f4 d5 g4', 'e4 a5', 'e4 h5', 'd4 h5', 'd4 f5', 'e4 g5', 'd4 b5'] },
  { id: 'juno', name: 'Juno', style: 'Trader', about: 'Knows the basics and loves to swap pieces off.', look: 5, lines: 12, loose: 7, slip: .06, taste: 'trader', rating: 1100 },
  { id: 'hugo', name: 'Hugo', style: 'Turtle', about: 'Builds a wall on three rows and stays behind it. Take the space, and don’t rush.', look: 6, lines: 24, loose: 5, slip: .04, will: 1.5, taste: 'turtle', rating: 1100,
    book: ['e3 e5 d3 d5 Be2', 'd3 d5 e3', 'e3 d5 b3', 'e4 e6 d4 d6', 'e4 d6 d4 e6', 'd4 e6 c4 d6', 'd4 d6 c4 e6', 'e4 g6 d4 Bg7 Nc3 d6'] },
  { id: 'nell', name: 'Nell', style: 'Knight lover', about: 'Keeps both knights at any price and jumps them into your half. Watch out for forks.', look: 6, lines: 20, loose: 5.5, slip: .03, will: 1.4, taste: 'knights', rating: 1200,
    book: ['Nf3 d5 Nc3', 'Nc3 d5 Nf3', 'Nc3 e5 Nf3', 'e4 Nc6 d4 Nf6', 'e4 Nf6', 'd4 Nf6 c4 Nc6', 'e4 e5 Nf3 Nc6 Bc4 Nd4', 'e4 e5 Nf3 Nc6 Bb5 Nd4'] },
  { id: 'dash', name: 'Dash', style: 'Attacker', about: 'Attacks your king at every chance, sound or not.', look: 7, lines: 10, loose: 6.5, slip: .03, taste: 'attacker', rating: 1350 },
  { id: 'bruno', name: 'Bruno', style: 'Gambler', about: 'Gives up pawns in the opening to get at your king fast. Take them, then finish developing.', look: 7, lines: 16, loose: 5, slip: .01, will: 1.3, taste: 'gambit', rating: 1400,
    book: ['e4 e5 f4 exf4 Nf3', 'e4 e5 f4 exf4 Bc4', 'e4 e5 d4 exd4 c3 dxc3 Bc4', 'e4 c5 d4 cxd4 c3 dxc3 Nxc3', 'e4 c5 b4', 'e4 e6 b4', 'e4 c6 d4 d5 f3', 'e4 d5 d4 dxe4 Nc3', 'e4 e5 Nf3 f5', 'e4 e5 Nf3 d5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5', 'd4 e5 dxe5 Nc6 Nf3 Qe7', 'd4 Nf6 c4 e5', 'd4 Nf6 c4 c5 d5 b5', 'd4 d5 c4 e5'] },
  { id: 'lola', name: 'Lola', style: 'Trickster', about: 'Sets a small trap with every move. Ask what each one threatens before you reply.', look: 7, lines: 16, loose: 4.5, slip: .01, will: 1.4, taste: 'tricks', rating: 1450,
    book: ['e4 e5 Nf3 Nc6 Bc4 Nd4', 'e4 e5 Bc4 Nf6 d4 exd4 Nf3', 'e4 c5 Nf3 d6 Bc4', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5', 'd4 d5 Bf4 Nf6 Nc3 c5 e4', 'd4 d5 c4 e5 dxe5 d4', 'd4 Nf6 c4 e5 dxe5 Ng4', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6'] },
  { id: 'finn', name: 'Finn', style: 'Long-range sniper', about: 'Puts bishops on the long diagonals, lets you take the center, then shoots at it from far away.', look: 8, lines: 14, loose: 4, slip: 0, will: 1.2, taste: 'sniper', rating: 1600,
    book: ['g3 d5 Bg2 Nf6 Nf3', 'g3 e5 Bg2 d5 d3', 'b3 e5 Bb2 Nc6 e3', 'b3 d5 Bb2', 'Nf3 d5 g3 Nf6 Bg2', 'e4 g6 d4 Bg7 Nc3 d6', 'e4 b6 d4 Bb7', 'd4 Nf6 c4 g6 Nc3 Bg7', 'd4 g6 c4 Bg7', 'c4 g6 Nc3 Bg7', 'Nf3 g6 d4 Bg7'] },
  { id: 'otis', name: 'Otis', style: 'Rock', about: 'Patient and solid. Castles early and waits for you to overreach.', look: 8, lines: 8, loose: 4.5, slip: 0, taste: 'solid', rating: 1700 },
  { id: 'nova', name: 'Nova', style: 'Shape-shifter', about: 'A different character every game: attacker, turtle, gambler, sniper. Work out which one you got.', look: 9, lines: 14, loose: 3.4, slip: 0, will: 1.3, taste: 'moods', rating: 1800 },
  { id: 'maud', name: 'Maud', style: 'Squeezer', about: 'Takes squares away from you, one by one, until your pieces can’t move. Make trades to breathe.', look: 9, lines: 12, loose: 3, slip: 0, will: 1.3, taste: 'squeeze', rating: 1800,
    book: ['d4 Nf6 c4 e6 g3 d5 Bg2', 'c4 e5 Nc3 Nf6 g3', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 c4', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4', 'd4 d5 c4 c6', 'e4 c6 d4 d5'] },
  { id: 'ivy', name: 'Ivy', style: 'Endgame grinder', about: 'Swaps queens as soon as possible, marches the king up the board and wins with one extra pawn.', look: 9, lines: 12, loose: 3.4, slip: 0, will: 1.3, taste: 'endgame', rating: 1900,
    book: ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4', 'd4 Nf6 c4 g6 Nc3 d6 e4 e5 dxe5 dxe5 Qxd8+', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Qe2 Qe7', 'd4 d5 c4 c6 cxd5 cxd5', 'e4 e6 d4 d5 exd5 exd5'] },
  { id: 'vera', name: 'Vera', style: 'All-rounder', about: 'A strong club player with no obvious weakness.', look: 9, lines: 7, loose: 2.8, slip: 0, taste: '', rating: 2100 },
  { id: 'rune', name: 'Rune', style: 'Counterpuncher', about: 'Lets you come forward and hits back at whatever you left behind. Check your loose pieces.', look: 9, lines: 9, loose: 2.4, slip: 0, will: 1.4, taste: 'counter', rating: 2250,
    book: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'e4 Nf6 e5 Nd5', 'd4 Nf6 c4 g6 Nc3 d5', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'd4 Nf6 c4 c5 d5 e6', 'c4 e5 g3', 'Nf3 d5 g3', 'c4 c5 Nf3'] },
  { id: 'sable', name: 'Sable', style: 'Finisher', about: 'Sharp and exact. Punishes most mistakes on the spot.', look: 9, lines: 5, loose: 2.2, slip: 0, taste: 'attacker', rating: 2400 },
  { id: 'titan', name: 'Titan', style: 'Engine', about: 'Stockfish with nothing held back. Good for seeing how long you last.', look: 20, lines: 1, loose: 0, slip: 0, taste: '' },
];
export const strength = b => b.rating ? `about ${b.rating}` : 'full strength';
const MOODS = ['attacker', 'turtle', 'gambit', 'sniper', 'tricks', 'squeeze', 'endgame', 'counter'];
// What Nova feels like today. The same number gives the same character for the whole game.
export const mood = n => MOODS[Math.floor(n * MOODS.length) % MOODS.length];

const far = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a[1] - b[1]));
const men = c => c.board().flat().filter(Boolean);
// What a move is worth to a bot beyond its score, in points of winning chances.
function taste(kind, m, king) {
  const cap = m.captured ? VAL[m.captured] : 0, check = /[+#]/.test(m.san), castle = /O-O/.test(m.san), me = m.color, foe = me === 'w' ? 'b' : 'w', no = +m.before.split(' ')[5];
  const row = s => me === 'w' ? +s[1] : 9 - s[1], on = row(m.to) - row(m.from);  // rows forward
  if (kind === 'greedy') return cap * 2 + (check ? 3 : 0);
  if (kind === 'trader') return m.captured ? 2 + (cap >= VAL[m.piece] ? 3 : 0) : 0;
  if (kind === 'attacker') return (check ? 3 : 0) + (m.captured ? 1 : 0) + Math.max(0, far(m.from, king) - far(m.to, king)) * .8;
  if (kind === 'solid') return (castle ? 5 : 0) + (m.piece === 'p' && 'fgh'.includes(m.to[0]) ? -1.5 : 0) + (m.piece === 'k' && !castle ? -2 : 0);
  if (kind === 'queen') return m.piece === 'q' ? 4 + (check ? 4 : 0) + cap + Math.max(0, far(m.from, king) - far(m.to, king)) : 0;
  if (kind === 'pawns') return m.piece === 'p' ? 3 + on + (row(m.to) >= 5 ? 2 : 0) + (m.promotion ? 4 : 0) : castle ? -3 : 0;
  if (kind === 'turtle') return (row(m.to) > 4 ? -4 : 0) + (m.piece === 'p' && row(m.to) === 3 ? 3 : 0) + (m.piece === 'p' && row(m.to) >= 4 ? -1.5 : 0) + (castle ? 5 : 0) + (m.captured && row(m.to) <= 4 ? 2 : 0);
  if (kind === 'knights') return (m.piece === 'n' ? 2 + Math.max(0, on) * .8 + (m.captured === 'n' ? -1 : 0) + (m.captured === 'b' ? -2 : 0) : 0) + (m.piece === 'b' && m.captured === 'n' ? 5 : 0);
  if (kind === 'sniper') return m.piece === 'b' ? (['b2', 'g2', 'b7', 'g7'].includes(m.to) ? 6 : row(m.from) === 2 && no < 25 ? -2.5 : 0) + (m.captured ? 1.5 : 0) : m.piece === 'p' && /[bg][36]/.test(m.to) && no < 10 ? 4 : m.piece === 'p' && 'cf'.includes(m.to[0]) && on > 0 ? 1.5 : 0;
  if (kind === 'counter') return (m.captured ? 2 + (row(m.to) <= 4 ? 2 : 0) : 0) + (check ? 1.5 : 0) + (m.piece === 'p' && 'cdef'.includes(m.to[0]) && row(m.to) >= 4 ? 1 : 0);
  const after = new Chess(m.after);
  if (kind === 'gambit') { const loose = m.piece !== 'k' && after.attackers(m.to, foe).length > 0 && (m.piece === 'p' || !after.attackers(m.to, me).length || after.attackers(m.to, foe).some(s => VAL[after.get(s).type] < VAL[m.piece])) && cap < VAL[m.piece];
    return (loose ? 3.5 : 0) + (check ? 2.5 : 0) + Math.max(0, far(m.from, king) - far(m.to, king)) * .7 + (no < 14 && 'nb'.includes(m.piece) && row(m.from) === 1 ? 2 : 0) + (castle ? 2 : 0) - (m.piece === 'p' && cap === 1 && no < 12 ? 1.5 : 0); }
  if (kind === 'tricks') return (check ? 2 : 0) + Math.min(6, men(after).filter(p => p.color === foe && p.type !== 'p' && after.attackers(p.square, me).includes(m.to) && (p.type === 'k' || VAL[p.type] > VAL[m.piece] || !after.attackers(p.square, foe).length)).length * 2.5);
  if (kind === 'endgame') { const big = men(after).filter(p => !'pk'.includes(p.type)).length;
    return (m.captured === 'q' && m.piece === 'q' ? 9 : 0) + (m.piece === 'q' && men(after).some(p => p.type === 'q' && p.color === foe && after.attackers(p.square, me).includes(m.to) && after.attackers(m.to, me).length) ? 4 : 0) + (m.captured && cap >= VAL[m.piece] ? 2 : 0) + (big <= 6 && m.piece === 'k' && on > 0 ? 3 : 0) + (big <= 6 && m.piece === 'p' ? 1.2 : 0); }
  if (kind === 'squeeze') { const room = m.san.includes('+') ? 0 : after.moves().length, before = new Chess(m.before.replace(/ [wb] /, ` ${foe} `).replace(/ (-|[a-h][36]) (\d+ \d+)$/, ' - $2'), { skipValidation: true }); let was = room; try { was = before.moves().length; } catch { /* an odd position, no bonus */ } return Math.max(-3, Math.min(5, (was - room) * .5)) + (m.piece === 'p' && row(m.to) >= 4 && on > 0 ? 1.2 : 0) - (m.captured ? 1 : 0); }
  return 0;
}
// lines: Stockfish's best moves here. known(fen) says whether a position has an opening name, which keeps early moves natural and varied.
// moves: the game so far, for a bot with openings of its own. feel: a number for this game, which decides Nova's character.
export function pick(fen, lines, bot, { rnd = Math.random, known, moves = [], feel = 0 } = {}) {
  const c = new Chess(fen), all = c.moves({ verbose: true }), color = c.turn(), ply = (+fen.split(' ')[5] - 1) * 2 + (color === 'b' ? 1 : 0);
  const king = c.findPiece({ type: 'k', color: color === 'w' ? 'b' : 'w' })[0], best = pov(winPct(lines[0]), color), kind = bot.taste === 'moods' ? mood(feel) : bot.taste, like = bot.taste === 'moods' ? BOTS.find(b => b.taste === kind && b.book) : bot;
  const draw = list => { let r = rnd() * list.reduce((s, x) => s + x[1], 0); for (const x of list) if ((r -= x[1]) <= 0) return x[0]; return list.at(-1)[0]; };
  let list = lines.map(l => ({ m: all.find(m => m.lan === l.pv[0]), loss: best - pov(winPct(l), color) })).filter(x => x.m);
  if (like?.book && moves.length === ply) {
    const said = moves.join(' '), next = [...new Set(like.book.filter(b => !said || b.startsWith(said + ' ')).map(b => b.split(' ')[ply]))].map(s => all.find(m => m.san === s)).filter(Boolean);
    if (next.length) return next[Math.floor(rnd() * next.length)];
  }
  if (kind === 'mirror' && color === 'b' && moves.length) {
    const h = new Chess(); let last; try { for (const s of moves) last = h.move(s); } catch { last = null; }
    const flip = s => s[0] + (9 - s[1]), copy = last && all.find(m => m.from === flip(last.from) && m.to === flip(last.to) && m.piece === last.piece), at = copy && list.find(x => x.m.lan === copy.lan);
    if (copy && (at ? at.loss < 22 : ply < 12)) return copy;
  }
  if (rnd() < bot.slip && ply > 3) return draw(all.map(m => [m, Math.exp(taste(kind, m, king) / 4)]));
  const book = known && ply < 10 ? list.filter(x => x.loss < 6 && known(x.m.after)) : [];
  if (book.length) return draw(book.map(x => [x.m, Math.exp((taste(kind, x.m, king) * (bot.will ? .5 : 0) - x.loss) / 2.5)]));
  if (!bot.loose) return list[0].m;
  const t = bot.loose, w = bot.will ?? Math.min(1, t / 4);
  return draw(list.map(x => [x.m, Math.exp((taste(kind, x.m, king) * w - x.loss) / t)]));
}
