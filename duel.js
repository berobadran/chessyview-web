// Arena chess: how the board, the fights and the line between the phones come together.
import { CAST, begin, power } from './brawl.js';
import { Fray, castOf, stageOf, think } from './fray.js';
import { token, portrait, uri, gem, TITLE } from './fighters.js';
import { COUNT } from './stages.js';
import { arena, dissolve, PIECE } from './arena.js';
import { clash } from './clash.js';
import { duet, line } from './duet.js';
import { pending, replay } from './match.js';
import { win } from './sound.js';
import { newCode } from './wire.js';
import { earn } from './deeds.js';

export const ARENA = 'Arena chess', ARENA_HOOK = 'Every attack is a fight to the death!', ARENA_RULE = 'Every kind of piece is a fighter, and the cast changes each game. When a piece attacks another, you both fight one round in the arena. If the attacker wins, it takes the piece. If the defender wins, the attacker is gone. Pieces worth more hit harder: a pawn has strength 1, a knight 3, a bishop 3.5, a rook 5, a queen 9 and the king 10. There’s no check: beat the king to win. Play a friend, each on your own phone, or the computer.';
export const tile = h => { const i = h('i', { class: 'face', 'aria-hidden': 'true' }); i.innerHTML = portrait('gnash'); return i; };

/* Pieces with faces */
const style = document.createElement('style'); document.head.append(style); let worn = '';
export function fray($, cast) {
  for (const id of ['pr-board', 'pr-top', 'pr-bottom']) $(id)?.classList.toggle('fray', !!cast); if (!cast) return; const key = Object.values(cast).join(); if (key === worn) return; worn = key;
  style.textContent = Object.entries(cast).flatMap(([k, n]) => ['w', 'b'].map(c => `.fray piece.${PIECE[k]}.${c === 'w' ? 'white' : 'black'}{background-image:${uri(token(CAST[n].id, k, c))}!important}`)).join('\n');
}

const last_ = m => PIECE[m.piece];
// In words: a fight that is about to start, or how one ended.
export function told(m, mine, who) {
  if (!m) return ''; if (m.won == null) return m.color === mine ? `Your ${last_(m)} attacks ${who}’s ${PIECE[m.captured]}` : `${who}’s ${last_(m)} attacks your ${PIECE[m.captured]}`;
  return m.won ? `took the ${PIECE[m.captured]} on ${m.hit} with the ${last_(m)}` : `lost the ${last_(m)} against the ${PIECE[m.captured]} on ${m.hit}`;
}

/* Trying a fighter against the computer */
export function trials({ h, btn, prefs }) {
  const box = h('details', { class: 'trials' }, h('summary', { id: 'mg-try' }, 'Practise a fighter first'), h('p', {}, 'Pick one to learn its moves against the computer.'), h('ul', { class: 'roster' }, CAST.map((c, i) => { const f = h('span', { class: 'face', 'aria-hidden': 'true' }); f.innerHTML = portrait(c.id); return h('li', {}, h('button', { id: 'try-' + c.id, onclick: () => { let foe = Math.floor(Math.random() * (CAST.length - 1)); if (foe >= i) foe++; clash({ open: () => arena({ h, btn, me: 0, who: [i, foe], names: ['You', 'Computer'], stageNo: Math.floor(Math.random() * COUNT), title: 'Practice fight', buzz: buzzer(prefs), closed: () => document.getElementById('try-' + c.id)?.focus({ preventScroll: true }) }).loaded }); } }, f, TITLE[c.id])); })));
  return box;
}
const buzzer = prefs => ms => { if (prefs.get().buzz !== false) try { if (self.ChessyApp) self.ChessyApp.tick?.(); else navigator.vibrate?.(ms); } catch { /* it stays still */ } };

// The piece that lost comes apart on the board.
function fallen(b, x, team, flip) { const s = x.won ? x.hit : x.from, w = b.getBoundingClientRect().width / 8, f = s.charCodeAt(0) - 97, r = +s[1] - 1, t = x.won ? x.captured : x.piece; dissolve(b, { x: (flip ? 7 - f : f) * w, y: (flip ? r : 7 - r) * w, w }, token(CAST[team[t]].id, t, x.won === (x.color === 'w') ? 'b' : 'w')); }
// The way into a fight: the two pieces burn on the darkened board, and the swirl opens the arena.
function charge(b, x, team, flip, open) {
  b.scrollIntoView({ block: 'nearest' }); const box = b.getBoundingClientRect(), w = box.width / 8, same = team[x.piece] === team[x.captured], one = (s, t, c, alt) => { const f = s.charCodeAt(0) - 97, r = +s[1] - 1, id = CAST[team[t]].id; return { x: box.left + (flip ? 7 - f : f) * w, y: box.top + (flip ? r : 7 - r) * w, w, svg: uri(token(id, t, c)).slice(5, -2), gem: gem(id, alt) }; };
  return clash({ board: b, pieces: [one(x.from, x.piece, x.color, 0), one(x.ep ? x.to[0] + x.from[1] : x.to, x.captured, x.color === 'w' ? 'b' : 'w', same ? 1 : 0)], open });
}

/* A whole game against the computer, which plays the chess and the fights */
const LEVELS = [['Easy', .12], ['Medium', .45], ['Hard', .9]], FOE = 'Computer';
export function solo({ $, h, btn, prefs, open, board, show, now, list }) {
  const mem = () => ({ level: 0, side: '?', ...prefs.get().arena }), keep = v => prefs.set({ ...prefs.get(), arena: { ...mem(), ...v } });
  const pick = (id, name, opts, get, set) => h('div', { class: 'segment', role: 'group', 'aria-label': name }, opts.map(([v, t], i) => h('button', { id: id + i, 'aria-pressed': String(get() === v), onclick: e => { set(v); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, t)));
  const menu = () => [mem().game && h('div', { class: 'going' }, h('span', {}, `You have a game going, ${LEVELS[mem().game.level][0].toLowerCase()}.`), btn('ac-resume', 'Continue', () => play(mem().game), 'main')),
    h('p', { class: 'lab' }, 'How strong'), pick('ac-level-', 'How strong', LEVELS.map(([t], i) => [i, t]), () => mem().level, v => keep({ level: v })), h('p', { class: 'lab' }, 'Your side'), pick('ac-side-', 'Your side', [['w', 'White'], ['?', 'Random'], ['b', 'Black']], () => mem().side, v => keep({ side: v })),
    h('div', { class: 'acts' }, btn('ac-new', 'Start the game', () => fresh(), 'main'))].filter(Boolean);
  const fresh = side => { const code = mem().code || newCode(), n = (mem().n || 0) + 1; keep({ code, n }); play({ code, n, side: side || (mem().side === '?' ? 'wb'[Math.random() < .5 ? 0 : 1] : mem().side), level: mem().level, moves: [], duel: null }); };

  function play(g) {
    let c, on = null, timer = 0, sure = false, quit = false, was = g.moves.length, cheered = false; try { c = new Fray(g.moves); } catch { c = new Fray(); g.moves = []; g.duel = null; }
    const team = castOf(g.code, g.n || 1), D = { foe: FOE, fen: () => c.fen(), rules: () => c, move, leave: () => { clearTimeout(timer); on?.close(false); } }, over = () => (quit ? { res: g.side === 'w' ? '0-1' : '1-0', why: 'quit' } : c.outcome()), mine = () => c.turn() === g.side, save = () => keep({ game: over() || !g.moves.length && !g.duel ? undefined : { ...g } });
    const note = t => { c.play(t); g.moves = c.history(); };
    function move(m) { if (!m || on || g.duel || over()) return draw(); sure = false; if (m.captured) g.duel = m.lan; else note(m.lan); save(); draw(); if (g.duel) timer = setTimeout(enter, 350); else answer(); }
    const answer = (ms = 650) => { if (mine() || over() || g.duel) return; timer = setTimeout(() => { if (now() === D) move(think(c, g.level)); }, ms); };
    function enter() {
      if (on || !g.duel || now() !== D) return; const x = c.find(g.duel), me = x.color === g.side ? 0 : 1; let won = null;
      const exit = () => $('pr-back').click(), fight = () => (on = arena({ exit, h, btn, me, who: [team[x.piece], team[x.captured]], types: [x.piece, x.captured], names: me ? [FOE, 'You'] : ['You', FOE], white: x.color === 'w' ? 0 : 1, stageNo: stageOf(g.code, g.n || 1, g.moves.length, COUNT), level: LEVELS[g.level][1], once: true, title: told(x, g.side, 'the computer'), text: STAKES[me], buzz: buzzer(prefs),
        won: w => { won = w; }, closed: () => { on = null; if (won != null) { round(g.code + g.n + '.' + g.moves.length, won === (me === 0)); note(g.duel + (won ? '+' : '-')); g.duel = null; save(); } if (now() !== D) return; draw(); answer(1700); } }));
      const go = charge($('pr-board'), x, team, g.side === 'b', () => fight().loaded); on = { close: () => { go.close(); on = null; } };
    }
    function draw() {
      if (now() !== D) return; const x = c.history({ verbose: true }).at(-1), r = over(), flip = g.side === 'b', f = g.duel && c.find(g.duel), who = x && (x.color === g.side ? 'You' : 'The computer');
      board(c.fen(), { last: f ? f.lan : x?.lan, flip, mine: mine() && !r && !f, rules: c, cast: team, names: { w: flip ? FOE : 'You', b: flip ? 'You' : FOE } }); if (g.moves.length === was + 1 && x?.won != null) fallen($('pr-board'), x, team, flip); was = g.moves.length;
      const last = x && h('p', {}, `${who} ${x.won == null ? `moved ${x.from} to ${x.to}` : told(x)}.`), sub = LEVELS[g.level][0];
      if (r) { const won = r.res === '1/2-1/2' ? .5 : (r.res === '1-0') === (g.side === 'w') ? 1 : 0; if (won === 1 && !cheered) { cheered = true; earn('arena', g.code + '.' + g.n); win($('pr-board')); } return show(ARENA, sub, h('h2', {}, won === 1 ? 'You beat the computer' : won ? 'A draw' : 'The computer won'), h('p', {}, r.why === 'quit' ? 'You resigned.' : r.why === 'stale' ? 'Nobody can move, so it’s a draw.' : won ? 'You beat its king in the arena.' : 'Your king lost its fight in the arena.'), h('div', { class: 'acts' }, btn('ac-again', 'Play again', () => fresh(g.side === 'w' ? 'b' : 'w'), 'main'), btn('ac-done', 'Done', list))); }
      show(ARENA, sub, h('h2', { 'aria-live': 'polite' }, f ? told(f, g.side, 'the computer') : mine() ? c.inCheck() ? 'Your move, and your king is in danger' : 'Your move' : 'The computer is thinking'), !f && (last || h('p', {}, `You have ${g.side === 'w' ? 'White' : 'Black'}. Your game is saved if you leave.`)),
        h('div', { class: 'acts' }, sure ? btn('ac-quit', 'Yes, resign', () => { quit = true; g.duel = null; clearTimeout(timer); save(); draw(); }, 'main') : btn('ac-quit', 'Resign', () => { sure = true; draw(); }, 'quiet')));
    }
    open(D); draw(); if (g.duel) timer = setTimeout(enter, 350); else answer();
  }
  return { menu };
}
// A round of a real game was fought to its end.
export const round = (key, won) => { earn('round', key); if (won) earn('fight', key); };
const STAKES = ['Win the round and you take it. Lose, and your piece is gone.', 'Win the round and their piece is gone. Lose, and yours is.'];

/* The fights of one game with a friend */
export function bouts({ $, h, btn, prefs, m, me, pal, colour, send, done, closed }) {
  let way = null, link = null, on = null, at = '', opened = '', soon = 0, seen = null, late = 0;
  const key = g => [g.n, g.r, g.moves.length].join('.'), cast = g => castOf(m.code, g.n);
  const road = () => way ||= line({ host: m.seat === 'h', relay: send, got: x => link?.hear(x) });
  function follow(g, here) {
    const d = pending(g);
    if (!d) { if (on && !late) late = setTimeout(() => on?.close(true), 5000); if (!on) link = null; at = ''; if (here && g.moves.length < 2) road().poke(); return; }
    const k = key(g) + d.m; if (k !== at) {
      at = k; clearTimeout(late); late = 0; on?.close(false); const c = replay(g.moves, 'duel'), x = c.find(d.m), team = cast(g), mine = x.color === colour(), id = key(g), who = [team[x.piece], team[x.captured]];
      const l = link = duet({ me: mine ? 0 : 1, key: k, state: begin(...who, power(x.piece), power(x.captured)), delay: () => (road().direct ? 3 : 6), send: q => road().send(q) });
      l.move = x; l.team = team; link.bout = { me: mine ? 0 : 1, who, types: [x.piece, x.captured], names: mine ? [me() || 'You', pal()] : [pal(), me() || 'You'], white: x.color === 'w' ? 0 : 1, stageNo: stageOf(m.code, g.n, g.moves.length, COUNT), link: l, title: told(x, colour(), pal()), text: STAKES[mine ? 0 : 1], won: w => { round(m.code + id, w === mine); done(id, w); } };
    }
    // The fight opens by itself, once.
    if (here && opened !== k) { opened = k; clearTimeout(soon); soon = setTimeout(enter, 350); }
  }
  function enter() {
    if (on || !link || !at) return; road().poke(); const l = link, fight = () => (on = arena({ h, btn, exit: () => $('pr-back').click(), ...l.bout, direct: () => road().direct, buzz: buzzer(prefs), closed: () => { on = null; clearTimeout(late); late = 0; closed(); } }));
    const go = charge($('pr-board'), l.move, l.team, colour() === 'b', () => fight().loaded); on = { close: () => { go.close(); on = null; } };
  }
  function shown(g, c, flip) {
    const l = g.moves.length, was = seen; seen = { n: g.n, l }; const x = c.history({ verbose: true }).at(-1); if (!was || was.n !== g.n || was.l !== l - 1 || x?.won == null) return;
    fallen($('pr-board'), x, cast(g), flip);
  }
  return { key, cast, follow, shown, hear: x => road().hear(x), get busy() { return !!on; }, get direct() { return !!way?.direct; }, close() { clearTimeout(soon); on?.close(false); opened = ''; }, end() { clearTimeout(soon); on?.close(false); way?.close(); } };
}
