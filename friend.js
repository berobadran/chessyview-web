// Play a friend: a private game between two phones, found with an invite code. wire.js carries it, match.js keeps both copies the same.
import { Chess } from './vendor/chess.js';
import { mv } from './figures.js';
import { sharedBoard, timePicker, clockface, canMate, label } from './shared.js';
import { countdown, lookLine, lookButton, LOOK, NAME as MEMORY } from './cipher.js';
import { ARENA, bouts, told } from './duel.js';
import { earn, applied } from './deeds.js';
import { win } from './sound.js';
import { mark } from './recent.js';
import { connect, newCode, tidy, pretty } from './wire.js';
import { chatRoom, unread, outgoing, incoming } from './chat.js';
import { lookback } from './lookback.js';
import { start, replay, merge, result, seatToMove, spot, behind, undone, left, pending, FREE } from './match.js';

const HOME = self.CHESSY_WEB && !self.ChessyApp ? location.origin + location.pathname : 'https://chessyview-web.vercel.app/';
const arenaOf = m => m.game.mode === 'duel', NAME = { mask: MEMORY, duel: ARENA };
const clean = s => typeof s === 'string' ? s.replace(/[\p{C}"\\\[\]]/gu, '').trim().slice(0, 24) : '';
const other = s => (s === 'h' ? 'g' : 'h'), PING = 20000;

export function friends({ place, $, h, btn, card, prefs, open, board, show, review, list, now }) {
  const all = () => prefs.get().friends || [], me = () => { let { me: id } = prefs.get(); if (!id) { id = newCode(); prefs.set({ ...prefs.get(), me: id }); } return id; };
  const past = () => prefs.get().friendGames || [];
  const save = m => prefs.set({ ...prefs.get(), friends: [m, ...all().filter(x => x.code !== m.code)].slice(0, 12) });
  const forget = code => prefs.set({ ...prefs.get(), friends: all().filter(x => x.code !== code) });
  const you = () => clean(prefs.get().friendName ?? prefs.get().player), pal = m => m.friend || 'Your friend', colour = m => (m.game.white === m.seat ? 'w' : 'b');
  const table = sharedBoard({ $, h, btn, prefs, open, board, show, review, now }), offered = () => self.STANDALONE === true;
  const room = chatRoom({ $, h }), seeing = lookback({ h, btn });
  let live = null, side = '?', typed = '', trouble = '';

  /* The menu */
  // The same choices for a normal game and for a minigame; x keeps their ids apart.
  function menu(mode) {
    const x = mode ? 'mg' : 'fr';
    if (mode === 'duel') return offered() ? online(mode, x) : [h('p', {}, 'Playing a friend works in the web app and the Android app, each of you on your own phone.')];
    if (!offered()) return [table.menu(mode)];
    const box = h('div', {}), here = () => prefs.get().friendHere === true, fill = () => box.replaceChildren(...(here() ? [table.menu(mode)] : online(mode, x)).filter(Boolean));
    fill(); return [h('div', { class: 'segment', role: 'group', 'aria-label': 'Where you play' }, [[false, 'On two phones', x + '-two'], [true, 'On this phone', x + '-one']].map(([v, t, id]) => h('button', { id, 'aria-pressed': String(here() === v), onclick: e => { prefs.set({ ...prefs.get(), friendHere: v }); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fill(); } }, t))), box];
  }
  function online(mode, x) {
    const name = h('input', { id: x + '-name', autocomplete: 'off', spellcheck: 'false', maxlength: '24', placeholder: 'What your friend sees', onchange: e => prefs.set({ ...prefs.get(), friendName: clean(e.target.value) }) }); name.value = you();
    const code = h('input', { id: x + '-code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'ABCD-2345', oninput: e => { typed = e.target.value; }, onkeydown: e => { if (e.key === 'Enter') go(); } }); code.value = typed;
    const pickTime = timePicker(h, x, () => ({ time: [0, 0], own: false, ...prefs.get().friendTime }), v => prefs.set({ ...prefs.get(), friendTime: { time: [0, 0], own: false, ...prefs.get().friendTime, ...v } }));
    const go = () => { const c = tidy(code.value); if (!c) { trouble = code.value.trim() ? 'That code isn’t complete. It has 8 letters and numbers.' : 'Type the code your friend sent you.'; $(x + '-msg').textContent = trouble; return code.focus(); } typed = trouble = ''; code.blur(); join(c); };
    const ms = all().filter(m => (m.game?.mode || null) === (mode || null)), sides = [['w', 'White'], ['?', 'Random'], ['b', 'Black']];
    return [ms.length > 0 && h('ul', { class: 'lines going-on' }, ms.map((m, i) => h('li', {}, h('button', { id: x + '-game-' + i, onclick: () => enter(m) }, h('span', {}, h('b', {}, m.friend ? `You and ${m.friend}` : m.seat === 'h' ? 'Waiting for your friend' : 'Joining your friend'), h('small', {}, m.game && m.friend ? result(m.game) ? 'Finished' : pending(m.game) ? 'A fight is waiting' : (seatToMove(m.game) === m.seat ? 'Your move' : 'Their move') + (unread(m).length ? `, ${unread(m).length} new message${unread(m).length > 1 ? 's' : ''}` : '') + (m.game.time ? `, ${label(m.game.time)}` : '') : `Code ${pretty(m.code)}`)))))),
      h('label', { for: x + '-code' }, 'Got a code?'), h('div', { class: 'seek' }, code, btn(x + '-join', 'Join', go, 'main')), h('p', { id: x + '-msg', class: 'err', role: 'status' }, trouble),
      h('h4', {}, 'Start a new game'), h('p', {}, 'You get a link to send, or a code to read out. Only someone who has it can join.'),
      h('label', { for: x + '-name' }, 'Your name'), name,
      h('div', { class: 'segment', role: 'group', 'aria-label': 'Your side' }, sides.map(([k, t]) => h('button', { id: x + '-side-' + (k === '?' ? 'r' : k), 'aria-pressed': String(side === k), onclick: e => { side = k; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, t))),
      h('p', { class: 'lab' }, 'Time for each player'), pickTime,
      h('div', { class: 'acts' }, btn(x + '-new', 'Create the invite', () => create(mode), 'main'))];
  }
  function history() {
    const l = past(); if (!l.length) return null;
    return h('div', {}, h('h4', {}, 'Games you’ve played'), h('ul', { class: 'lines' }, l.map((x, i) => h('li', {}, h('button', { id: 'fr-past-' + i, disabled: x.duel, onclick: () => review(x.pgn, x.side) }, h('span', {}, h('b', {}, `${x.friend}: ${x.won === 1 ? 'you won' : x.won ? 'draw' : 'you lost'}`), h('small', {}, `${x.moves} moves, ${x.date}. ${x.duel ? ARENA : 'Review it'}`)))))));
  }

  /* One game */
  const create = mode => { const white = side === 'w' || side === '?' && Math.random() < .5 ? 'h' : 'g'; const m = { code: newCode(), seat: 'h', game: start(white, prefs.get().friendTime?.time[0] ? prefs.get().friendTime.time : null, mode), t: 0, heard: 0 }; save(m); enter(m); };
  function join(code) { const m = all().find(x => x.code === code); enter(m || { code, seat: 'g', game: null, t: 0, heard: 0, looking: true }); }

  function enter(m) {
    if (m.code && !m.game?.mode) mark({ k: 'friend', code: m.code });
    if (live && live.m.code !== m.code) live.close();
    if (live) { live.show(); return; }
    let wire = null, up = false, seen = 0, beat = 0, drop = 0, asked = 0, named = !!you(), shut = false, sure = false, taken = false, note = '', copied = '', seats = {}, wait = 0, wonAt = null, counting = false, slip = false;
    const masked = () => m.game?.mode === 'mask', duel = () => m.game?.mode === 'duel', ring = bouts({ $, h, btn, prefs, m, me: you, pal: () => pal(m), colour: () => colour(m), send: x => { if (!m.looking && !taken) wire?.ping({ v: 1, id: me(), duel: x }); }, done: (key, won) => { const g = m.game, d = pending(g); if (d && ring.key(g) === key) change({ moves: [...g.moves, d.m + (won ? '+' : '-')], spent: g.time ? [...g.spent, d.u] : [], duel: null }); }, closed: () => { if (now() === D) draw(); } }), D = { get foe() { return pal(m); }, fen: () => (m.game ? replay(m.game.moves, m.game.mode) : new Chess()).fen(), get rules() { return duel() ? () => replay(m.game.moves, 'duel') : undefined; }, get wrong() { return masked() ? swap => { slip ||= !swap; draw(); } : undefined; }, move: x => { if (taken || counting || eye() || !x || duel() && (m.old || pending(m.game)) || !m.game || result(m.game) || seatToMove(m.game) !== m.seat) return draw(); const g = m.game, used = running() ? Math.max(0, Date.now() - since() - still()) : 0; if (running() && left(g, m.seat) - used <= 0) return flag(m.seat);
      if (offer()) m.no = m.their.id; note = ''; sure = slip = false; if (duel() && x.captured) return change({ duel: { r: g.r, l: g.moves.length, m: x.lan, u: g.time ? used : 0 } }); change({ moves: [...g.moves, x.san], spent: g.time ? [...g.spent, used] : [] }); }, back: () => seeing.close() && (draw(), true), leave: () => { seeing.close(); room.close(); ring.close(); table.awake(false); } };
    // The clock. Each phone times its own side; since says when the player to move got the move, on this phone's clock.
    let tick = 0, upAt = 0, lag = null, lit = false;
    const key = g => [g.n, g.r, g.moves.length].join('.'), timed = () => !!(m.game?.time && m.friend && !m.plain), running = () => timed() && m.game.moves.length >= FREE && !result(m.game) && !pending(m.game);
    const since = () => m.game.by === m.seat ? m.game.at : m.mark?.key === key(m.game) ? m.mark.t : Math.min(Date.now(), m.game.at + (m.skew || 0));
    // A look: who is looking and how long it still lasts, on this phone's clock. While it lasts nobody moves and the clocks stand still.
    const eye = () => { if (!masked() || over()) return null; for (const s of 'hg') { const e = m.eyes?.[s], ms = e && e.n === m.game.n && m.game.looks?.[s] ? e.t + LOOK - Date.now() : 0; if (ms > 0 && ms <= LOOK) return { s, ms }; } return null; };
    const still = () => { let t = 0; for (const s of 'hg') { const l = m.game.looks?.[s], e = m.eyes?.[s]; if (l && l[0] === m.game.r && l[1] === m.game.moves.length) t += e?.n === m.game.n ? Math.max(0, Math.min(LOOK, Date.now() - e.t)) : LOOK; } return t; };
    const look = () => { const g = m.game; if (taken || counting || !g || !m.friend || result(g) || eye() || g.looks?.[m.seat] || seatToMove(g) !== m.seat) return; const t = Date.now(); m.eyes = { ...m.eyes, [m.seat]: { n: g.n, t } }; slip = sure = false; change({ looks: { ...g.looks, [m.seat]: [g.r, g.moves.length, t] } }); };
    const rest = seat => left(m.game, seat) - (pending(m.game) && seatToMove(m.game) === seat && m.game.moves.length >= FREE ? pending(m.game).u : 0) - (running() && seatToMove(m.game) === seat ? Math.max(0, Date.now() - since() - still()) : 0);
    const flag = seat => { const win = other(seat), c = m.game.white === win ? 'w' : 'b'; sure = false; change({ end: { res: duel() || canMate(replay(m.game.moves, m.game.mode), c) ? c === 'w' ? '1-0' : '0-1' : '1/2-1/2', why: 'time' } }); };
    // A friend who is out of time says so themselves; if they're gone, this phone does, but only when it's surely up to date.
    let sec = 0; const watch = () => { const e = eye(), n = e ? Math.ceil(e.ms / 1000) : 0; if (n !== sec) { sec = n; draw(); } if (!running() || taken) return; const t = seatToMove(m.game), r = rest(t); if (r <= 0 && t === m.seat) return flag(t); if (r < -4000 && up && Date.now() - upAt > 7000) return flag(t); if (now() === D) for (const s of 'hg') $('fr-clock-' + s)?.replaceWith(face(s)); };
    const face = s => clockface(h, 'fr-clock-' + s, s === m.seat ? you() || 'You' : pal(m), rest(s), !result(m.game) && seatToMove(m.game) === s);
    const over = () => m.game && m.friend ? result(m.game) : null, here = () => Date.now() - seen < 50000 && up;
    // What the friend asks for, while it still fits the position.
    const offer = () => { const a = m.their, g = m.game; if (!a || !g || a.id === m.no || a.n !== g.n || a.r !== g.r) return null; const d = g.moves.length - a.l; return a.k === 'again' ? result(g) && a : a.k === 'back' ? d === 0 && !g.end && a : a.k === 'draw' ? d >= 0 && d < 2 && !result(g) && a : null; };
    const waiting = () => { const a = m.ask, g = m.game; if (!a || a.n !== g.n || a.r !== g.r) return null; const d = g.moves.length - a.l; return a.k === 'again' ? result(g) && a : a.k === 'back' ? d === 0 && !g.end && a : d < 2 && !result(g) && a; };

    const change = g => { m.game = { ...m.game, ...(g.moves ? { at: Date.now(), by: m.seat } : null), ...g }; settle(); publish(); draw(); };
    const publish = () => { if (m.looking || taken) return; m.t = Math.max(Date.now(), (m.t || 0) + 1); save(m); wire?.keep({ v: 1, id: me(), t: m.t, name: you(), game: m.friend || m.seat === 'g' ? m.game : null, ask: waiting() ? m.ask : null, no: m.no || 0, c: 1, time: m.game?.time || null, mode: m.game?.mode || null, mg: 1, ar: 1, chat: outgoing(m) }); };
    const ping = hi => { if (!m.looking && !taken) wire?.ping({ v: 1, id: me(), hi, now: Date.now(), at: m.game && spot(m.game) }); };
    // Finished games go into the history. Taking a move back after mate takes the result out again.
    function settle() {
      const g = m.game, r = over(), key = m.code + g.n, rest = past().filter(x => x.key !== key), was = rest.length !== past().length; if (!r) { wonAt = null; if (was) prefs.set({ ...prefs.get(), friendGames: rest }); return; }
      const c = colour(m), won = r.res === '1/2-1/2' ? .5 : (r.res === '1-0') === (c === 'w') ? 1 : 0, d = new Date(), date = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')], mine = you() || 'You';
      const pgn = `[Event "${NAME[g.mode] || 'Game with a friend'}"]\n[Date "${date.join('.')}"]\n[White "${c === 'w' ? mine : pal(m)}"]\n[Black "${c === 'b' ? mine : pal(m)}"]\n[Result "${r.res}"]\n${g.time ? `[TimeControl "${g.time[0] * 60}+${g.time[1]}"]\n` : ''}\n${g.moves.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ')} ${r.res}`;
      m.pgn = pgn; const extra = g.mode === 'duel' ? { duel: true, pgn: '' } : null; if (g.moves.length > 1) prefs.set({ ...prefs.get(), friendGames: [{ key, friend: pal(m), side: c, won, pgn, moves: Math.ceil(g.moves.length / 2), date: date.join('-'), ...extra }, ...rest].slice(0, 40) });
      if (g.moves.length >= (g.mode === 'duel' ? 6 : 16)) { earn('friend', key); if (g.mode === 'mask') earn('mask', key); if (won === 1) earn(g.mode === 'duel' ? 'arena' : 'friendwin', key); if (!g.mode) applied(g.moves, c, 'friend' + key); }
      if (won === 1 && wonAt !== key) { wonAt = key; if (now() === D) win($('pr-board')); }
    }
    function hear(seat, n) {
      if (shut || n?.v !== 1 || typeof n.id !== 'string') return; if (n.duel) { if (seat !== m.seat && !m.looking && !taken) ring.hear(n.duel); return; }
      if (m.looking) { if (n.t) { if (!(seats[seat]?.n.t > n.t)) seats[seat] = { id: n.id, name: clean(n.name), n }; if (seats.h && !wait) wait = setTimeout(found, 1300); } return; }
      if (seat === m.seat) { if (n.id !== me() && n.t > m.t) { taken = true; draw(); } return; }
      if ('hi' in n) { const was = here(); seen = Date.now(); if (Number.isFinite(n.now) && n.now !== lag) { lag = n.now; m.skew = seen - n.now; } if (n.hi) ping(false); if (m.game && (!n.at || behind(m.game, n.at))) publish(); if (!was) draw(); clearTimeout(drop); drop = setTimeout(draw, 51000); return; }
      if (!(n.t > m.heard)) return;
      const first = !m.friend; m.heard = n.t; m.friend = clean(n.name) || 'Your friend';
      m.plain = n.c !== 1; m.old = (n.mode === 'duel' || duel() ? n.ar : n.mg) !== 1; if (seat === 'h' && n.mode === 'duel' && m.game && !duel()) m.game = null; const before = m.game; if (n.game) m.game = merge(m.game, n.game, seat);
      // A move that just arrived starts the clock now; one that waited while this phone was away has been running since it was played.
      if (m.game?.time && m.game !== before && m.game.by !== m.seat && m.mark?.key !== key(m.game)) { const t = Date.now(), at = m.game.at + (m.skew || 0); m.mark = { key: key(m.game), t: Math.abs(t - at) < (m.skew == null ? 15000 : 3000) ? t : Math.min(t, at) }; }
      const s = other(m.seat), l = m.game?.looks?.[s]; if (l && m.eyes?.[s]?.n !== m.game.n) { const t = Date.now(), at = l[2] + (m.skew || 0); m.eyes = { ...m.eyes, [s]: { n: m.game.n, t: Math.abs(t - at) < (m.skew == null ? 15000 : 3000) ? t : Math.min(t, at) } }; }
      m.their = n.ask && ['draw', 'back', 'again'].includes(n.ask.k) ? n.ask : null;
      const fresh = incoming(m, n.chat, seat); if (fresh.length) { publish(); if (room.shows(m)) room.ping(); else if (now() === D && !ring.busy) room.ping(); } room.draw();
      if (m.ask && n.no === m.ask.id) { note = { draw: 'would rather play on.', back: 'doesn’t want to take it back.', again: 'doesn’t want another game right now.' }[m.ask.k]; m.ask = null; } else if (m.game !== before) note = '';
      if (m.game && before && m.game !== before) { if (m.game.n > before.n) note = 'A new game, with the colours swapped.'; else if (m.game.r > before.r) note = 'The move was taken back.'; sure = false; if (m.game.n > before.n) seeing.close(); }
      save(m); if (m.game) settle(); if (first && seat === 'g' || m.game && n.game && behind(m.game, spot(n.game))) publish(); draw();
    }
    // Someone holds this code: take the free seat, or say who is already playing.
    const sit = seat => {
      m.looking = false; m.seat = wire.seat = seat; if (seats[seat]?.n.game) m.game = merge(null, seats[seat].n.game, seat); if (seat === 'h') m.game ||= start('h');
      const n = seats[other(seat)]?.n; publish(); if (n) hear(other(seat), n); ping(true); draw();
    };
    const found = () => { if (m.looking && !shut) { if (!named) return draw(); if (!seats.g || seats.g.id === me()) sit('g'); else if (seats.h.id === me()) sit('h'); else draw(); } };
    const enterAs = () => { prefs.set({ ...prefs.get(), friendName: clean($('fr-me').value) }); named = true; found(); };
    const ask = k => { m.ask = { k, id: Date.now(), n: m.game.n, r: m.game.r, l: m.game.moves.length }; note = ''; publish(); draw(); };
    const accept = a => { m.no = a.id; if (a.k === 'draw') change({ end: { res: '1/2-1/2', why: 'agreed' } }); else if (a.k === 'back') { const l = undone(m.game, other(m.seat)); if (l) change({ moves: l, spent: m.game.spent.slice(0, l.length), r: m.game.r + 1 }); } else again(); };
    const again = () => change({ n: m.game.n + 1, r: 0, white: other(m.game.white), moves: [], spent: [], end: null, looks: {}, duel: null });

    function draw() {
      if (m.game && now() === D) place(m.game.mode);
      if (shut) return; if (duel() && m.friend) ring.follow(m.game, now() === D && !taken && !m.old); if (now() !== D || ring.busy) return;
      if (m.friend && m.game?.mode && prefs.get().mini !== m.game.mode) prefs.set({ ...prefs.get(), mini: m.game.mode, ...(arenaOf(m) && { arenaBot: false }) });  // so it's in sight the next time
      const g = m.game, fightOn = pending(g), state = !up ? h('p', { class: 'near off' }, asked && Date.now() - asked > 12000 ? 'No connection yet. Check your internet; it keeps trying.' : 'Connecting…') : null;
      const you_ = you() || 'You', flip = g && m.friend ? colour(m) === 'b' : false, names = g && m.friend ? { w: flip ? pal(m) : you_, b: flip ? you_ : pal(m) } : { w: 'White', b: 'Black' };
      const c = g && m.friend ? replay(g.moves, g.mode) : new Chess(), h2 = c.history({ verbose: true }), last = h2.at(-1), r = over(), mine = g && m.friend && !r && !taken && seatToMove(g) === m.seat;
      if (fightOn || taken || !r && (masked() || !h2.length)) seeing.close(); if (fightOn || taken) room.close();
      if (seeing.on && g && m.friend) return looking({ g, h2, r, mine, names, flip });
      // Each phone shows the pieces once per game, before they hide.
      const peek = masked() && m.friend && !r && !taken && !g.moves.length && m.saw !== g.n, e = eye(), hide = !!(g && m.friend && masked() && !r && !peek && !(e && e.s === m.seat));
      if (!hide) slip = false; board(c.fen(), { last: last?.lan, flip, mine: mine && !peek && !e && !fightOn && !(duel() && m.old), masked: hide, names, ...(duel() && m.friend && { rules: c, cast: ring.cast(g) }) }); if (duel() && m.friend) ring.shown(g, c, flip);
      if (masked()) lookLine(h, $('pr-board'), e?.s === m.seat ? e.ms : 0);
      if (peek && !counting) { counting = true; countdown(h, $('pr-board'), null, ok => { counting = false; if (ok) { m.saw = g.n; save(m); } if (now() === D) draw(); }); }
      const kind = NAME[g?.mode] || 'Playing a friend', arena = duel();
      if (taken) return show('Play a friend', pretty(m.code), h('h2', {}, 'This game is open on another device'), h('p', {}, 'Only one of your devices can hold your side of the board.'), h('div', { class: 'acts' }, btn('fr-here', 'Continue here', () => { taken = false; publish(); ping(true); draw(); }, 'main')));
      if (m.looking) {
        if (seats.h && seats.g) return show('Join a friend', pretty(m.code), h('h2', {}, 'This game already has two players'), h('p', {}, 'If one of them is you, on another device or after clearing the app, you can carry on from here.'), h('div', { class: 'acts' }, btn('fr-as-h', `I’m ${seats.h.name || 'the one who started it'}`, () => sit('h')), btn('fr-as-g', `I’m ${seats.g.name || 'the one who joined'}`, () => sit('g'))));
        if (seats.h && !named) { const old = $('fr-me')?.value || '', focus = document.activeElement?.id === 'fr-me', f = h('input', { id: 'fr-me', autocomplete: 'off', spellcheck: 'false', maxlength: '24', enterkeyhint: 'go', onkeydown: e => { if (e.key === 'Enter') { e.target.blur(); enterAs(); } } }); f.value = old;
          show('Join a friend', pretty(m.code), h('h2', {}, `${seats.h.name || 'A friend'} invited you to ${NAME[seats.h.n.mode] || 'a game'}`), seats.h.n.mode === 'duel' && h('p', {}, 'Every capture is a fight in the arena, and the winner stays on the board. Beat the king to win.'), seats.h.n.mode === 'mask' && h('p', {}, 'After three seconds all pieces look the same. Remember which is which.'), seats.h.n.time && h('p', {}, `${label(seats.h.n.time)} for each player.`), h('label', { for: 'fr-me' }, 'Your name'), f, h('div', { class: 'acts' }, btn('fr-go', 'Join the game', enterAs, 'main'), btn('fr-cancel', 'Cancel', leave, 'quiet'))); if (focus) f.focus(); return; }
        return show('Join a friend', pretty(m.code), h('h2', {}, seats.h ? 'Joining…' : 'Looking for your friend’s game'), h('p', { class: 'code' }, pretty(m.code)), h('p', {}, up && Date.now() - asked > 9000 ? 'No game with this code yet. Check the code with your friend, or keep this open until they start it.' : 'This takes a few seconds.'), state, h('div', { class: 'acts' }, btn('fr-cancel', 'Cancel', leave, 'quiet')));
      }
      if (!m.friend || !g) return m.seat === 'g' ? show('Join a friend', pretty(m.code), h('h2', {}, 'Joining…'), state, h('div', { class: 'acts' }, btn('fr-cancel', 'Cancel', leave, 'quiet')))
        : show('Play a friend', pretty(m.code), h('h2', {}, 'Invite your friend'), h('p', { class: 'code', id: 'fr-shown' }, pretty(m.code)), h('p', {}, `${g.mode ? NAME[g.mode] + '. ' : ''}${g.time ? `${label(g.time)} for each player. ` : ''}Send the link, or have your friend type this code under ${g.mode ? 'Minigames' : 'Practice, Friend'}. The game starts here as soon as they join.`), state, copied && h('p', { role: 'status' }, copied), h('div', { class: 'acts' }, navigator.share && btn('fr-share', 'Send the link', share, 'main'), btn('fr-copy', 'Copy the link', copy, navigator.share ? '' : 'main'), btn('fr-cancel', 'Cancel', leave, 'quiet')));
      const a = offer(), w = waiting(), who = pal(m), sans = h2.map(m => m.san);
      const strip = sans.length && !arena && !(masked() && !r) ? seeing.strip(sans, sans.length, k => { seeing.open(k); draw(); }) : null, talk = talking(!!sans.length && !fightOn && !(masked() && !r));
      const box = a && h('section', { class: 'offer', role: 'status' }, h('p', {}, a.k === 'draw' ? `${who} offers a draw.` : a.k === 'back' ? `${who} asks to take back the last move.` : `${who} wants to play again.`), h('div', { class: 'two-acts' }, btn('fr-yes', { draw: 'Accept the draw', back: 'Allow it', again: 'Play again' }[a.k], () => accept(a), 'main'), btn('fr-no', a.k === 'again' ? 'Not now' : 'Decline', () => { m.no = a.id; publish(); draw(); })));
      const said = w ? { draw: `You offered a draw. ${who} can accept or play on.`, back: `You asked ${who} to take the move back.`, again: `You asked ${who} for another game.` }[w.k] : note ? /^[A-Z]/.test(note) ? note : `${who} ${note}` : '';
      const away = state || h('p', { class: 'near ' + (here() ? 'on' : 'off') }, here() ? `${who} is here` : `${who} isn’t in the app right now. ${r ? '' : running() ? 'The clocks keep running.' : 'Your moves reach them when they open the game.'}`);
      const clocks = timed() && h('div', { class: 'clocks' }, face(m.seat), face(other(m.seat))), old = g.time && m.plain && !r && h('p', {}, `${who} has an older version of the app, so there’s no clock yet. It starts once they reopen the app.`);
      if ((timed() && !r) !== lit) table.awake(lit = timed() && !r);
      if (r) {
        const won = r.res === '1/2-1/2' ? .5 : (r.res === '1-0') === (colour(m) === 'w') ? 1 : 0, why = r.why === 'time' ? won === .5 ? 'Time ran out, but there isn’t enough left on the board to give mate.' : won ? `${who} ran out of time.` : 'You ran out of time.' : r.why === 'resign' ? won ? `${who} resigned.` : 'You resigned.' : { mate: `Checkmate on move ${Math.ceil(sans.length / 2)}.`, stale: arena ? 'Nobody can move, so it’s a draw.' : 'Stalemate: no legal move and no check.', few: 'Neither side has enough left to give mate.', king: won ? `You beat ${who}’s king in the arena.` : `${who} beat your king in the arena.`, three: 'The same position came up three times.', fifty: 'Fifty moves without a capture or pawn move.', agreed: 'You agreed to a draw.' }[r.why];
        show(who, kind, h('h2', {}, won === 1 ? `You beat ${who}` : won ? 'A draw' : `${who} won`), box, h('p', {}, why, sans.length > 1 && !arena ? ' The review shows where the game turned.' : ''), clocks, said && h('p', { role: 'status' }, said), away, strip, talk,
          h('div', { class: 'acts' }, sans.length > 1 && !arena && btn('pr-review', 'Review', () => review(m.pgn, colour(m)), 'main'), h('button', { id: 'fr-again', disabled: !!w || a?.k === 'again', onclick: () => ask('again') }, 'Play again'), !g.end && !arena && h('button', { id: 'fr-back', disabled: !!w || !undone(g, m.seat), onclick: () => ask('back') }, 'Take back'), btn('fr-drop', 'Remove', () => { forget(m.code); if (here()) wire.wipe(); setTimeout(close, 500); list(); }, 'quiet')));
      } else show(who, kind, h('h2', { 'aria-live': 'polite' }, peek ? 'Remember the pieces' : e ? `${e.s === m.seat ? 'Your look' : `${who} is looking`}: ${Math.ceil(e.ms / 1000)}` : fightOn ? told(c.find(fightOn.m), colour(m), who) : mine ? c.inCheck() ? arena ? 'Your move, and your king is in danger' : 'You’re in check' : 'Your move' : `${who} to move`), box, arena && m.old && h('p', {}, `${who} has an older version of the app without this game. They need to close it and open it again.`), clocks, talk, said && h('p', { role: 'status' }, said), slip && h('p', { role: 'status' }, 'That piece can’t go there.'), old, masked() && m.old && h('p', {}, `${who} has an older version of the app and sees normal pieces.`), !box && !said && timed() && !running() && h('p', {}, 'The clocks start once you’ve both made a move.'), masked() && lookButton(h, 'fr-look', g.looks?.[m.seat] ? 'You’ve used your look' : mine || e || peek ? 'Show me the pieces, once' : 'One look left, on your turn', !!g.looks?.[m.seat] || peek || !!e || !mine, look), e && e.s !== m.seat && h('p', {}, 'The game is paused. Only they can see the real pieces.'), !box && !said && (!clocks || arena && last) && !e && !fightOn && h('p', {}, last ? `${last.color === colour(m) ? 'You' : who} ${masked() || arena && last.won == null ? `moved ${last.from} to ${last.to}` : arena ? told(last) : `played ${mv(last.san)}`}.` : `You have ${colour(m) === 'w' ? 'White' : 'Black'}.`), away, strip,
        h('div', { class: 'acts' }, !arena && h('button', { id: 'fr-back', disabled: !!e || !!w || !undone(g, m.seat), onclick: () => ask('back') }, 'Take back'), h('button', { id: 'fr-draw', disabled: !!w || a?.k === 'draw' || sans.length < 2, onclick: () => ask('draw') }, 'Offer draw'), sure ? btn('fr-quit', 'Yes, resign', () => change({ end: { res: colour(m) === 'w' ? '0-1' : '1-0', why: 'resign' } }), 'main') : btn('fr-quit', 'Resign', () => { sure = true; draw(); }, 'quiet')));
    }
    // The chat and the history, side by side, with the newest unread message above them.
    const chat = () => { room.open({ m, who: () => pal(m), send: () => { publish(); draw(); }, seen: () => save(m), closed: () => { if (now() === D) draw(); } }); draw(); };
    const pic = d => { const i = h('i', { 'aria-hidden': 'true' }); i.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; return i; };
    const talking = past => {
      const u = room.shows(m) ? [] : unread(m), x = u.at(-1), go = h('button', { id: 'fr-chat', onclick: chat }, pic('M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z'), 'Chat', u.length > 0 && h('b', { class: 'unread', 'aria-label': `${u.length} new` }, String(u.length)));
      return h('div', { class: 'aside' }, x && h('button', { id: 'fr-said', class: 'bubble theirs', onclick: chat }, h('span', { class: 'says-who' }, pal(m) + ': '), x.t), h('div', { class: 'two-acts' }, go, h('button', { id: 'fr-past', 'aria-label': masked() && !over() ? 'History, after the game' : 'History', disabled: !past, onclick: () => { seeing.open(m.game.moves.length); draw(); } }, pic('M3.500 12a8.500 8.500 0 1 0 2.600-6.100L3.500 8.500M3.500 4v4.500H8M12 7.500V12l3 2'), masked() && !over() ? 'After the game' : 'History')));
    };
    const short = x => (x.piece === 'p' ? x.captured ? x.from[0] : '' : x.piece.toUpperCase()) + (x.captured ? 'x' : '') + x.to;
    // The history: any earlier position, while the game goes on underneath.
    function looking({ g, h2, r, mine, names, flip }) {
      const arena = duel(), who = pal(m), a = offer(), name = x => x.color === colour(m) ? 'You' : who;
      $('pr-promo').hidden = true; lookLine(h, $('pr-board'), 0);
      seeing.draw({ draw, labels: h2.map(x => !arena ? x.san : x.won == null ? short(x) : `${short(x)} ${x.won ? '✓' : '✗'}`), live: r ? 'Back to the result' : 'Back to the live game', show: (...k) => show(who, 'History', ...k),
        board: k => { const c = replay(g.moves.slice(0, k), g.mode); board(c.fen(), { last: h2[k - 1]?.lan, flip, mine: false, names, ...(arena && { rules: c, cast: ring.cast(g) }) }); },
        about: k => { const x = h2[k - 1]; return `${name(x)} ${arena ? x.won == null ? `moved ${x.from} to ${x.to}` : told(x) : `played ${mv(x.san)}`}.`; },
        extra: [timed() && !r && h('div', { class: 'clocks' }, face(m.seat), face(other(m.seat))), !r && h('p', { class: 'near ' + (mine ? 'on' : 'off'), role: 'status' }, a ? { draw: `${who} offers a draw.`, back: `${who} asks to take back the last move.` }[a.k] || '' : mine ? 'It’s your move in the live game.' : `${who} is to move in the live game.`)] });
    }
    const url = HOME + '#join=' + m.code, text = `Play ${NAME[m.game?.mode] || 'chess'} with me on Chessyview. If the link doesn’t open the game, the code is ${pretty(m.code)}.`;
    const share = () => navigator.share({ title: 'Chessyview', text, url }).catch(e => { if (e.name !== 'AbortError') copy(); });
    const copy = async () => { try { await navigator.clipboard.writeText(url); copied = 'Link copied. Paste it in a message to your friend.'; } catch { copied = 'Couldn’t copy the link. Read out the code instead.'; } draw(); };
    const leave = () => { forget(m.code); if (!m.looking) wire?.wipe(); setTimeout(close, 400); list(); };
    async function link() {
      asked = Date.now();
      try { wire = await connect(m.code, m.seat, { hear, change: on => { const was = up; up = on; if (on && !was) upAt = Date.now(); if (on && !was) setTimeout(() => ping(true)); if (on !== was) draw(); } }); }
      catch { trouble = 'Playing a friend needs a secure connection, and this copy of the app isn’t on one.'; close(); return list(); }
      if (shut) return wire.close(); publish();
    }
    const wake = () => { if (document.visibilityState === 'visible') { upAt = Date.now(); lit = false; if (now() === D) draw(); wire?.wake(); ping(true); } };
    const close = () => { if (shut) return; shut = true; if (now() === D) room.close(); ring.end(); if (live === s) live = null; clearInterval(beat); clearInterval(tick); clearTimeout(wait); clearTimeout(drop); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); wire?.close(); };
    const s = live = { m, close, show: () => { open(D); lit = false; wake(); draw(); } };
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake); beat = setInterval(() => ping(false), PING); tick = setInterval(watch, 200); setTimeout(draw, 12500); setTimeout(draw, 9500);
    open(D); draw(); link();
  }
  // A link with a code in it opens the game.
  const invited = () => { const c = /[#&]join=/i.test(location.hash) && tidy(location.hash); if (!c) return false; historyClean(); join(c); return true; };
  const historyClean = () => { try { self.history.replaceState(null, '', location.pathname + location.search); } catch { /* the address keeps the code */ } };
  // The normal game with a friend that Practice can offer to go on with.
  const going = code => { const m = all().find(x => x.code === code); if (!offered() || !m?.friend || !m.game || m.game.mode || result(m.game)) return null; const u = unread(m).length; return { who: m.friend, mine: seatToMove(m.game) === m.seat, unread: u, go: () => enter(m) }; };
  return { offered, menu, past: history, invited, join, going, table };
}
