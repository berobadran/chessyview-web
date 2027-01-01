// Two people, one phone, with a chess clock. Either the phone lies between them and the whole screen turns to whoever is to move,
// or it's passed along and only the board's sides switch.
import { earn } from './deeds.js';
import { Chess } from './vendor/chess.js';
import { mark } from './recent.js';
import { lookback } from './lookback.js';
import { mv } from './figures.js';
import { countdown, lookLine, lookButton, LOOK, NAME } from './cipher.js';
const TIMES = [[0, 0], [1, 0], [2, 1], [3, 0], [3, 2], [5, 0], [5, 3], [10, 0], [10, 5], [15, 10], [30, 0]], MIN = 60000;
export const label = ([m, s]) => (!m ? 'No clock' : s ? `${m} | ${s}` : `${m} min`);
const kind = ([m, s]) => { const t = m + s * 40 / 60; return !m ? 'Take your time' : t < 3 ? 'Bullet' : t < 10 ? 'Blitz' : t < 30 ? 'Rapid' : 'Classical'; };
export const show = ms => { const t = Math.max(0, ms); if (t < 10000) return (Math.floor(t / 100) / 10).toFixed(1); const s = Math.ceil(t / 1000), m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
// A side that has run out of time only loses if the other one could still give mate.
export const canMate = (c, side) => { const l = c.board().flat().filter(p => p && p.color === side && p.type !== 'k').map(p => p.type); return l.length > 1 || l.length === 1 && !'nb'.includes(l[0]); };

// The time formats as a grid. get() gives { time, own }, set() keeps a change to them.
export function timePicker(h, id, get, set) {
  const m = get(), same = (a, b) => a[0] === b[0] && a[1] === b[1], custom = !!m.time[0] && (m.own || !TIMES.some(t => same(t, m.time))), box = h('div');
  const redraw = v => { const f = document.activeElement?.id; set(v); box.replaceWith(timePicker(h, id, get, set)); document.getElementById(f)?.focus({ preventScroll: true }); };
  const num = (key, text, list, i, unit) => h('label', { for: key }, text, h('select', { id: key, onchange: e => { const t = [...get().time]; t[i] = +e.target.value; redraw({ time: t, own: true }); } }, list.map(n => h('option', { value: n, selected: n === m.time[i] }, `${n} ${unit}`))));
  box.append(h('div', { class: 'times', role: 'group', 'aria-label': 'Time for each player' }, TIMES.map((t, i) => h('button', { id: id + '-t' + i, 'aria-pressed': String(!custom && same(t, m.time)), onclick: () => redraw({ time: t, own: false }) }, h('b', {}, label(t)), h('small', {}, kind(t)))), h('button', { id: id + '-own', 'aria-pressed': String(custom), onclick: () => redraw({ own: true, time: m.time[0] ? m.time : [20, 0] }) }, h('b', {}, 'Custom'), h('small', {}, custom ? label(m.time) : 'Set your own'))),
    custom ? h('div', { class: 'two-acts own-time' }, num(id + '-min', 'Each player', [1, 2, 3, 4, 5, 7, 10, 15, 20, 25, 30, 45, 60, 90, 120], 0, 'min'), num(id + '-inc', 'Added per move', [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60], 1, 's')) : '');
  return box;
}
export const clockface = (h, id, name, ms, on) => h('div', { class: 'clockface' + (on ? ' now' : '') + (ms != null && ms < 20000 ? ' low' : ''), id }, h('small', {}, name), h('b', { role: 'timer' }, ms != null ? show(ms) : on ? 'To move' : ''));

export function sharedBoard({ $, h, btn, prefs, open, board, show: panel, review, now }) {
  const mem = () => ({ time: [5, 0], table: true, own: false, ...prefs.get().shared }), keep = v => prefs.set({ ...prefs.get(), shared: { ...mem(), ...v } });
  let lock = null, wants = false;
  const awake = async on => { wants = on; try { if (self.ChessyApp) self.ChessyApp.awake?.(on); else if (on) { lock ||= await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); if (!wants) awake(false); } else { const l = lock; lock = null; await l?.release(); } } catch { /* the screen follows its own timer */ } };

  // mode 'mask' is Memory chess; it keeps a game of its own.
  const slot = mode => (mode ? 'masked' : 'game');
  function menu(mode) {
    const m = mem(), g = m[slot(mode)], x = mode ? 'mh' : 'sh', small = h('small'), say = on => { small.textContent = on ? 'Sit across from each other. Everything turns to face whoever is to move.' : 'Hold the same phone. Only the board switches between White and Black.'; }; say(m.table);
    return h('div', { class: 'shared' }, ...[g && h('div', { class: 'going' }, h('span', {}, `You have a game going, ${label(g.time).toLowerCase()}.`), btn(x + '-resume', 'Continue', () => play(g), 'main')),
      timePicker(h, x, () => mem(), keep),
      h('label', { class: 'switch' }, h('span', {}, h('b', {}, 'Turn the whole screen'), small), h('input', { id: x + '-flip', type: 'checkbox', checked: m.table, onchange: e => { keep({ table: e.target.checked }); say(e.target.checked); } })),
      h('div', { class: 'acts' }, btn(x + '-new', 'Start the game', () => play({ mode, time: mem().time, moves: [], left: [] }), 'main'))].filter(Boolean));
  }

  // left: the time on both clocks before each move, so taking a move back also gives the time back.
  function play(g) {
    if (!g.mode) mark({ k: 'shared' }); const seeing = lookback({ h, btn });
    const c = new Chess(); for (const m of g.moves) c.move(m);
    const full = g.time[0] * MIN, clocked = full > 0, left = g.now ? { ...g.now } : { w: full, b: full }, was = [...g.left];
    let running = false, paused = clocked && g.moves.length > 0, from = 0, tick = 0, turning = 0, over = null, asking = false, view = c.turn();
    // In the phone layout the page turns as one; on a wide screen the board and its panel do.
    const table = mem().table, turned = on => document.documentElement.classList.toggle('turned', on);
    let paid = false, counting = !!g.mode && !g.moves.length, slip = '', eye = null, eyes = 0; const looks = { ...g.looks }; const title = g.mode ? NAME : 'Two players', D = { fen: () => c.fen(), move, back: () => seeing.close() && (draw(), true) };
    if (g.mode) D.wrong = swap => { slip = swap ? slip : 'That piece can’t go there.'; draw(); };
    const side = s => (s === 'w' ? 'White' : 'Black'), rest = s => left[s] - (running && c.turn() === s ? performance.now() - from : 0);
    const stop = () => { if (running) { left[c.turn()] = rest(c.turn()); running = false; } clearInterval(tick); };
    const go = () => { if (!clocked || over || paused || eye || running || !c.history().length) return; running = true; from = performance.now(); tick = setInterval(() => { if (now() !== D) return away(); if (rest(c.turn()) <= 0) return flag(); faces(); }, 100); };
    const save = () => keep({ [slot(g.mode)]: over || !c.history().length ? undefined : { mode: g.mode, looks, time: g.time, moves: c.history(), left: was, now: { ...left } } });
    const flag = () => { stop(); const s = c.turn(), o = s === 'w' ? 'b' : 'w'; left[s] = 0; end(canMate(c, o) ? { res: o === 'w' ? '1-0' : '0-1', why: `${side(s)} ran out of time.` } : { res: '1/2-1/2', why: `${side(s)} ran out of time, but ${side(o)} doesn’t have enough left to give mate.` }); };
    const end = r => { stop(); if (c.history().length >= 16 && !paid) { paid = true; earn(g.mode ? 'mask' : 'shared'); } clearTimeout(turning); over = r; asking = false; save(); awake(false); draw(); };
    const pause = () => { if (over || paused || !clocked) return; stop(); paused = true; save(); if (now() === D) draw(); };
    const away = () => { pause(); clearInterval(tick); awake(false); };
    const natural = () => !c.isGameOver() ? null : c.isCheckmate() ? { res: c.turn() === 'w' ? '0-1' : '1-0', why: `Checkmate on move ${Math.ceil(c.history().length / 2)}.` } : { res: '1/2-1/2', why: c.isStalemate() ? 'Stalemate: no legal move and no check.' : c.isInsufficientMaterial() ? 'Neither side has enough left to give mate.' : c.isThreefoldRepetition() ? 'The same position came up three times.' : 'Fifty moves without a capture or pawn move.' };
    // Each player's one look: the clocks stop, and the real pieces stand there for five seconds.
    const eyeLeft = () => (eye ? LOOK - (performance.now() - eye.t) : 0), shut = () => { clearInterval(eyes); eye = null; lookLine(h, $('pr-board'), 0); };
    const look = s => {
      if (over || paused || counting || eye || looks[s] || c.turn() !== s) return; stop(); clearTimeout(turning); looks[s] = true; slip = ''; asking = false; eye = { s, t: performance.now() }; save(); draw(); let sec = 5;
      eyes = setInterval(() => { if (now() !== D) return shut(); const n = Math.ceil(eyeLeft() / 1000); if (n <= 0) { shut(); draw(); return turn(); } if (n !== sec) { sec = n; draw(); } }, 100);
    };
    // The move is shown first, then the board turns, and only then does the next player's clock start.
    const turn = () => { clearTimeout(turning); const f = c.turn(); if (f === view) return go(); turning = setTimeout(() => { if (now() !== D || over) return; view = f; draw(); go(); }, 420); };
    function move(m) {
      if (over || paused || counting || eye) return draw(); slip = ''; const s = c.turn(); if (clocked && rest(s) <= 0) return flag();
      const before = { w: rest('w'), b: rest('b') }; stop(); if (clocked && c.history().length) left[s] += g.time[1] * 1000; was.push(before); c.move(m.san); asking = false;
      const r = natural(); if (r) return end(r); save(); draw(); turn();
    }
    const back = () => { stop(); clearTimeout(turning); over = null; c.undo(); slip = ''; const t = was.pop(); if (t) Object.assign(left, t); if (clocked && left[c.turn()] <= 0) left[c.turn()] = 1000; paused = false; save(); awake(true); draw(); turn(); };
    const face = s => clockface(h, 'sh-' + s, side(s), clocked ? rest(s) : null, c.turn() === s && !over);
    const faces = () => { for (const s of 'wb') $('sh-' + s)?.replaceWith(face(s)); };
    function draw() {
      if (now() !== D) return; const l = c.history({ verbose: true }), last = l.at(-1), low = view === 'w' ? 'b' : 'w';
      const about = table && view === 'b'; turned(about);
      board(c.fen(), { turned: about, last: last?.lan, flip: view === 'b', mine: !over && !paused && !counting && !eye, masked: !!g.mode && !over && !counting && !eye, names: { w: 'White', b: 'Black' } });
      const clocks = h('div', { class: 'clocks' }, face(view), face(low));
      if (g.mode) lookLine(h, $('pr-board'), eyeLeft());
      if (!l.length || g.mode && !over) seeing.close();
      if (seeing.on) { $('pr-promo').hidden = true; return seeing.draw({ draw, labels: l.map(x => x.san), live: over ? 'Back to the result' : 'Back to the live game', show: (...k) => panel(title, 'History', ...k), board: k => board(k ? l[k - 1].after : l[0].before, { turned: about, last: l[k - 1]?.lan, flip: view === 'b', mine: false, names: { w: 'White', b: 'Black' } }), about: k => `${side(l[k - 1].color)} played ${mv(l[k - 1].san)}.`, extra: [!over && paused && h('p', {}, 'The clocks are paused.')] }); }
      const past = h('button', { id: 'sh-past', disabled: !l.length, onclick: () => { clearTimeout(turning); view = c.turn(); pause(); seeing.open(c.history().length); draw(); } }, 'History');
      const undo = h('button', { id: 'sh-undo', disabled: !l.length || !!eye, onclick: back }, 'Take back');
      if (over) return panel(title, label(g.time), h('h2', {}, over.res === '1-0' ? 'White won' : over.res === '0-1' ? 'Black won' : 'A draw'), h('p', {}, over.why), clocks,
        h('div', { class: 'acts' }, l.length > 1 && btn('pr-review', 'Review', () => review(`[Event "${title}"]\n[Date "${new Date().toLocaleDateString('en-CA').replaceAll('-', '.')}"]\n[White "White"]\n[Black "Black"]\n[Result "${over.res}"]\n${clocked ? `[TimeControl "${g.time[0] * 60}+${g.time[1]}"]\n` : ''}\n${c.history().map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ')} ${over.res}`, 'wb'), 'main'), btn('sh-again', 'Play again', () => play({ mode: g.mode, time: g.time, moves: [], left: [] })), undo), h('div', { class: 'aside' }, past));
      if (asking) return panel(title, label(g.time), h('h2', {}, 'End this game?'), clocks, h('div', { class: 'acts' }, btn('sh-res', `${side(c.turn())} resigns`, () => end({ res: c.turn() === 'w' ? '0-1' : '1-0', why: `${side(c.turn())} resigned.` })), btn('sh-draw', 'Draw', () => end({ res: '1/2-1/2', why: 'You agreed to a draw.' })), btn('sh-on', 'Keep playing', () => { asking = false; draw(); }, 'main')));
      panel(title, label(g.time), h('h2', { 'aria-live': 'polite' }, counting ? 'Remember the pieces' : eye ? `${side(eye.s)}’s look: ${Math.max(1, Math.ceil(eyeLeft() / 1000))}` : paused ? 'Paused' : `${side(c.turn())} to move${c.inCheck() ? ', in check' : ''}`), clocks,
        g.mode && h('div', { class: 'two-acts peeks' }, [view, low].map(s => lookButton(h, 'sh-look-' + s, looks[s] ? `${side(s)}: used` : `${side(s)}: show pieces`, !!looks[s] || counting || paused || !!eye || c.turn() !== s, () => look(s)))),
        slip && h('p', { role: 'status' }, slip), clocked && !l.length && !counting && h('p', {}, 'The clock starts after White’s first move.'),
        !g.mode && h('div', { class: 'aside' }, past),
        h('div', { class: 'acts' }, clocked && (paused ? btn('sh-pause', 'Continue', () => { paused = false; awake(true); draw(); go(); }, 'main') : h('button', { id: 'sh-pause', disabled: !l.length || !!eye, onclick: pause }, 'Pause')), undo, h('button', { id: 'sh-end', class: 'quiet', disabled: !!eye, onclick: () => { asking = true; draw(); } }, 'End game')));
    }
    // A phone that is put away stops the clock.
    const hidden = () => { if (now() !== D) return document.removeEventListener('visibilitychange', hidden); if (document.visibilityState === 'hidden') away(); else if (!over && !paused) awake(true); if (eye && document.visibilityState === 'hidden') { shut(); draw(); } };
    document.addEventListener('visibilitychange', hidden);
    open(D); D.leave = () => { shut(); away(); turned(false); clearTimeout(turning); }; draw(); if (!paused) awake(true);
    if (counting) countdown(h, $('pr-board'), null, ok => { counting = !ok; if (ok) draw(); });
  }
  const going = () => { const g = mem().game; return g ? { time: label(g.time), n: g.moves.length, go: () => play(g) } : null; };
  return { menu, awake, going };
}
