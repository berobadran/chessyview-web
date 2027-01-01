// The Practice section: positions from the person's own games, a library of open puzzles, and bots to play against.
import { Chess } from './vendor/chess.js';
import { mv } from './figures.js';
import { follow } from './squares.js';
import { Chessground } from './vendor/chessground.js';
import { listen, win } from './sound.js';
import { strips } from './strips.js';
import * as R from './review.js';
import { BOTS, pick, strength } from './bots.js';
import { face } from './faces.js';
import { emblem } from './emblems.js';
import { mask, NAME as MEMORY, HOOK, RULE } from './cipher.js';
import { fray, ARENA, ARENA_HOOK, ARENA_RULE, tile, trials, solo } from './duel.js';
import { ALL } from './course.js';
import { whyMove } from './openings.js';
import { openGuide } from './guide.js';
import { friends } from './friend.js';
import { recent, mark } from './recent.js';
import * as Deeds from './deeds.js';
import { notice, nudge, pick as word } from './coach.js';

const library = () => fetch('vendor/puzzles.json').then(r => r.json());
const guides = () => fetch('vendor/guides.json').then(r => r.json());
// What the coach teaches about each kind of puzzle once it's solved.
const LESSONS = {
  m: ['Mates start with the king’s escape squares. Count them, then look for a check that covers the last one.', 'It fails when a defender can block or capture the checking piece, so look for that first.'],
  f: ['A fork works because your opponent has one move and two problems. Knights are best at it, but every piece can do it, even the king.', 'It fails when one of the two targets can move away with a threat of its own, or when the forking piece can be taken.'],
  p: ['A pinned piece can’t move without giving up something bigger behind it. Attack it again, ideally with a pawn.', 'It fails when the pinned piece can be protected enough times, or when the line gets blocked.'],
  h: ['A piece nobody protects is worth attacking even when it looks safe today. Two threats at once usually win one.', 'Before you take, check why it was left there. Sometimes the free piece is bait.'],
  d: ['When one piece steps aside, two pieces attack: the one that moved and the one behind it. The strongest version comes with check.', 'It fails when the piece that moved can simply be taken while the line gets closed.'],
  s: ['Material is only useful if it can join the fight. A sacrifice works when what remains is faster than what your opponent has.', 'It fails when the king finds one quiet move. Look for that move before you give anything up.'],
  q: ['The strongest move isn’t always loud. Ask what your opponent would play if you passed, then stop it or prepare something bigger.', 'It fails when there was a forcing win all along, so look at checks and captures first.'],
  e: ['In an endgame one tempo decides. Count how many moves each pawn needs, and use your king as a fighter.', 'It fails when you count without the enemy king. Check whether it steps into the pawn’s path in time.'],
};
const THEMES = {
  m: ['Checkmates', 'Look at every check first, and follow each one to its end.'], f: ['Forks', 'Look for one move that attacks two things at once.'],
  p: ['Pins and skewers', 'Look for two pieces standing on the same line.'], h: ['Loose pieces', 'Find the piece nobody is protecting, or that has nowhere to go.'],
  d: ['Discovered attacks', 'A piece that steps aside can open a line for the one behind it.'], s: ['Sacrifices and lures', 'Giving something up can drag a defender away or open the king.'],
  q: ['Quiet and defensive moves', 'The answer isn’t always a check or a capture. Ask what your opponent wants.'], e: ['Endgames', 'Count pawn races and use your king.'],
};
const ALIKE = { hanging: 'h', tactic: 'fpd', mate: 'mq', missmate: 'm', missed: 'fhps', king: 'mq', opening: 'hf', plan: 'qe' };  // library themes that train each kind of slip
const DAY = 864e5, WAIT = [0, 1, 3, 7, 21, 60], START = 1200;
const cap = s => s[0].toUpperCase() + s.slice(1);

const LEVELS = [['All', () => true], ['Easy', b => b.rating < 1150], ['Medium', b => b.rating >= 1150 && b.rating < 1750], ['Hard', b => !b.rating || b.rating >= 1750]];
export function practiceSection({ $, h, btn, card, prefs, store, names, brushes, engine, navigate, isExample, review, drill }) {
  let D = null, ground = null, timer = 0, abort = null, book = {}, puzzles = null, found = null, theme = '', level = 0, tier = 0, build = 0;
  names.then(b => { book = b; });
  const mem = () => ({ rating: START, played: 0, seen: [], mine: {}, bots: [], ...prefs.get().practice }), keep = v => prefs.set({ ...prefs.get(), practice: { ...mem(), ...v } });
  const quiet = () => { clearTimeout(timer); abort?.abort(); abort = null; };
  const get = async () => puzzles ||= (await library()).split('\n').map(l => { const [id, fen, moves, rating, themes] = l.split('|'); return { id, fen: fen + ' 0 1', moves: moves.split(' '), rating: +rating, themes }; });

  /* Positions where the person went wrong */
  const cache = new Map();
  async function mistakes() {
    const out = [];
    for (const g of store.games) {
      if (g.side === 'wb' || isExample(g)) continue;
      if (!cache.has(g.id)) {
        let l = [];
        try {
          const rev = R.buildReview(R.parseGame(g.pgn), JSON.parse(g.evals), g.side, book);
          l = rev.recs.filter(r => r.color === g.side && 'mistake blunder'.includes(r.rating) && r.legal > 1 && r.E.lines[0].pv?.length).map(r => ({ id: g.id + ':' + r.ply, rec: r, prev: rev.recs[r.ply - 1], game: `${g.white} vs ${g.black}`, date: g.date }));
        } catch (e) { console.warn('Couldn’t read a saved game', e); }
        cache.set(g.id, l); await new Promise(r => setTimeout(r));
      }
      out.push(...cache.get(g.id));
    }
    return out;
  }
  const due = l => { const m = mem().mine, now = Date.now(); return l.filter(x => (m[x.id]?.due || 0) <= now).sort((a, b) => !!m[b.id] - !!m[a.id] || b.rec.loss - a.rec.loss); };
  function remember(id, right) {
    const m = mem().mine, b = right ? Math.min(WAIT.length - 1, (m[id]?.box || 0) + 1) : 0;
    if (right) Deeds.earn('fixed', `${id}.${b}`); else Deeds.earn('tried');
    keep({ mine: { ...m, [id]: { box: b, due: Date.now() + (WAIT[b] - (b ? .3 : 0)) * DAY } } });
  }

  /* What was going on last, as one big button */
  // Each kind says what it's called and how to go on, or nothing when it can't go on any more.
  const GOING = {
    guide: x => { const l = ALL.find(l => l.id === x.id); return l && { pic: emblem(l.id), title: l.name, sub: { moves: x.at ? `Coach, move ${x.at} of ${x.of}` : 'Coach, the moves', slips: `Coach, mistake ${x.n + 1} of ${x.of}`, games: `Coach, famous game ${x.n + 1} of ${x.of}` }[x.part] || 'Opening with the coach', go: () => lesson(l.id, x) }; },
    drill: x => { const l = ALL.find(l => l.id === x.id); return l && { pic: emblem(l.id), title: l.name, sub: `${x.mode === 'watch' ? 'Watching the line' : 'From memory'}${x.at ? `, move ${x.at} of ${l.moves.length}` : ''}`, go: () => drill(l.id, x.mode, x) }; },
    train: x => ({ pic: emblem(x.guided ? 's-Puzzles' : 't-' + (x.codes?.length === 1 ? x.codes : 'x')), title: x.guided ? 'Puzzles with the coach' : x.title || (THEMES[x.codes]?.[0] ?? 'Mixed puzzles'), sub: x.puzzle ? 'Your puzzle is still open' : x.guided ? 'On to the next one' : `On to the next one, level ${Math.round(mem().rating)}`, go: () => train(x.codes || '', x.title, x.guided, x.puzzle) }),
    mine: () => { const n = found && due(found).length; return !store.games.length || found && !n ? null : { pic: emblem('s-Your games'), title: 'Positions from your games', sub: n ? `${n} still to solve` : 'Your own mistakes, solved better', go: async () => { found ||= await mistakes(); const l = due(found); l.length ? own10(l) : list(); } }; },
    bot: () => { const g = mem().game, b = g && BOTS.find(b => b.id === g.bot); return b && { pic: face(b.id), title: `Your game against ${b.name}`, sub: `Move ${(g.moves.length >> 1) + 1}, you have ${g.side === 'w' ? 'White' : 'Black'}`, go: () => resume(g) }; },
    friend: x => { const f = friend.going(x.code); return f && { pic: emblem('s-Friend'), title: `Your game with ${f.who}`, sub: (f.mine ? 'Your move' : 'Their move') + (f.unread ? `, ${f.unread} new message${f.unread > 1 ? 's' : ''}` : ''), go: f.go }; },
    shared: () => { const s = friend.table.going(); return s && { pic: emblem('s-Friend'), title: 'Your game on this phone', sub: `Move ${(s.n >> 1) + 1}, ${s.time.toLowerCase()}`, go: s.go }; },
  };
  function carry() {
    let x = null; for (const r of [...recent(), { k: 'bot' }, { k: 'guide', id: mem().guide }]) { x = Object.hasOwn(GOING, r.k) ? GOING[r.k](r) : null; if (x) break; } if (!x) return '';
    const play = h('i', { class: 'onward', 'aria-hidden': 'true' }); play.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 6l9 6-9 6z"/></svg>';
    return h('button', { class: 'carry', id: 'pr-carry', onclick: () => x.go() }, x.pic, h('span', {}, h('small', {}, 'Continue'), h('b', {}, x.title), h('small', {}, x.sub)), play);
  }

  /* The menu */
  async function list() {
    quiet(); D?.leave?.(); D = null; $('pr-play').hidden = true; $('pr-list').hidden = false;
    const mini = document.body.dataset.view === 'mini'; $('pr-back').textContent = mini ? 'All game modes' : 'All practice';
    if (mini) { build++; $('pr-list').replaceChildren(h('div', { class: 'pagehead' }, h('h2', {}, 'Game modes')), h('div', { class: 'card' }, ...minigames())); return; }
    const me = ++build, m = mem(), g = m.game, wide = store.games.some(x => x.side !== 'wb' && !isExample(x));
    const draw = () => {
      const mine = found || [], ready = due(mine), slips = {}; for (const x of mine) slips[x.rec.theme] = (slips[x.rec.theme] || 0) + 1;
      const top = Object.entries(slips).sort((a, b) => b[1] - a[1])[0]?.[0], later = mine.length - ready.length;
      const own = !wide ? [h('p', {}, 'Review one of your own games first. The moves you got wrong turn into puzzles here.')]
        : !found ? [h('p', { role: 'status' }, 'Looking through your games…')]
        : !mine.length ? [h('p', {}, 'No mistakes or blunders in your reviewed games yet. Review another one to get puzzles from it.')]
        : [h('p', {}, ready.length ? `${ready.length} position${ready.length > 1 ? 's' : ''} where you went wrong. Find the better move. The ones you miss come back until you get them right.` : `All done for now. ${later} position${later > 1 ? 's' : ''} will come back over the next days.`),
          h('div', { class: 'acts' }, ready.length ? btn('pr-mine', ready.length > 10 ? 'Practice 10 of them' : 'Practice them', () => own10(ready), 'main') : null, top && btn('pr-alike', 'Similar puzzles', () => train([...ALIKE[top]].join(''), `Like your slips: ${R.THEMES[top].label.toLowerCase()}`))),
          top && h('small', {}, `Your most common slip is ${R.THEMES[top].label.toLowerCase()}, so similar puzzles train that.`)];
      const chips = h('div', { class: 'tiles', role: 'group', 'aria-label': 'Kind of puzzle' }, [['', 'Mixed'], ...Object.entries(THEMES).map(([k, v]) => [k, v[0]])].map(([k, t]) => h('button', { id: 'th-' + k, 'aria-pressed': String(theme === k), onclick: () => { theme = k; draw(); $('th-' + k).focus(); } }, emblem('t-' + (k || 'x')), h('span', {}, t))));
      const hard = h('div', { class: 'segment', role: 'group', 'aria-label': 'Difficulty' }, [[-250, 'Easier'], [0, 'My level'], [250, 'Harder']].map(([v, t]) => h('button', { id: 'lv' + v, 'aria-pressed': String(level === v), onclick: () => { level = v; draw(); $('lv' + v).focus(); } }, t)));
      const past = m.bots.slice(0, 5);
      $('pr-list').replaceChildren(h('div', { class: 'pagehead' }, h('h2', {}, 'Practice')), carry(),
        h('div', { class: 'cards open' }, card('book', 'teal', 'Learn with the coach', h('p', {}, 'The coach sits next to you and explains every step.'),
            h('div', { class: 'acts learn' }, btn('pr-opening', 'Random opening', () => lesson(), 'main'), btn('pr-puzzle', 'Random puzzle', () => train('', 'Puzzle with the coach', true), 'main')),
            h('p', {}, h('b', {}, 'Openings: '), 'the idea, every move, the mistakes people really make, and famous games to play through.'), h('p', {}, h('b', {}, 'Puzzles: '), 'hints that make you think, and afterwards why the answer works and why other moves don’t.'),
            h('label', { for: 'pr-pick' }, 'Or choose an opening'), h('select', { id: 'pr-pick', onchange: e => e.target.value && lesson(e.target.value) }, h('option', { value: '' }, 'All openings'), ...[['w', 'As White'], ['b', 'As Black']].map(([c, t]) => h('optgroup', { label: t }, ALL.filter(l => l.color === c).map(l => h('option', { value: l.id }, l.name)))))),
          card('chat', 'teal', 'Play a friend', ...friend.menu(), friend.past()),
          card('target', 'coral', 'From your games', ...own),
          card('star', 'butter', 'Puzzle library', h('p', {}, `Real positions from Lichess. Your puzzle level is ${Math.round(m.rating)}${m.played ? '' : ' to start with'}, and it moves as you solve.`), chips, hard, h('div', { class: 'acts' }, btn('pr-lib', 'Start solving', () => train(theme), 'main'))),
          card('bolt', 'sky', 'Play a bot', g && h('div', { class: 'going' }, h('span', {}, `You have a game going against ${BOTS.find(b => b.id === g.bot)?.name}.`), btn('pr-resume', 'Continue', () => resume(g), 'main')),
            h('p', {}, 'Twenty characters, each with its own openings and habits. You can review any game afterwards.'),
            h('div', { class: 'pills', role: 'group', 'aria-label': 'How strong' }, LEVELS.map(([t], i) => h('button', { id: 'lv-' + i, 'aria-pressed': String(tier === i), onclick: () => { tier = i; draw(); $('lv-' + i).focus({ preventScroll: true }); } }, t))),
            h('ul', { class: 'bots' }, BOTS.filter(LEVELS[tier][1]).map(b => { const w = m.bots.filter(x => x.bot === b.id), won = w.filter(x => x.won === 1).length; return h('li', {}, h('button', { id: 'bot-' + b.id, onclick: () => choose(b) }, face(b.id), h('b', {}, b.name), h('small', {}, b.style), h('small', { class: 'elo' }, b.rating || 'Max'), won > 0 && h('span', { class: 'res win' }, won > 1 ? `Won ${won}` : 'Beaten'))); }))),
          past.length > 0 && card('list', 'teal', 'Your bot games', h('ul', { class: 'lines' }, past.map((x, i) => h('li', {}, h('button', { id: 'past-' + i, onclick: () => review(x.pgn, x.side) }, face(x.bot), h('span', {}, h('b', {}, `${BOTS.find(b => b.id === x.bot)?.name || 'Bot'}, you had ${x.side === 'w' ? 'White' : 'Black'}`), h('small', {}, `${x.n} move${x.n > 1 ? "s" : ""}, ${x.date}`)), h('span', { class: 'res ' + (x.won === 1 ? 'win' : '') }, x.won === 1 ? 'Win' : x.won ? 'Draw' : 'Loss')))))) ));
    };
    draw(); if (!wide) return;
    book = await names; const l = await mistakes(); if (me !== build || D) return; found = l; draw();
  }

  /* The board, shared by everything here */
  function open(d) {
    quiet(); if (D !== d) D?.leave?.(); build++; D = d; $('pr-play').dataset.n = build; $('pr-list').hidden = true; $('pr-play').hidden = false; $('pr-promo').hidden = true; for (const e of $('pr-board').querySelectorAll('.count,.look')) e.remove(); mask($('pr-board'), false, true); fray($, null);
    const fresh = !ground;
    ground ||= follow(listen(Chessground($('pr-board'), { drawable: { brushes }, premovable: { enabled: false }, movable: { free: false, showDests: true, events: { after: moved } }, animation: { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 200 } })), $('pr-panel'));
    if (fresh) ground.redrawAll(); scrollTo(0, 0);
  }
  function board(fen, { last, flip, mine, shapes = [], names, turned, masked = false, rules, cast }) {
    const c = rules || new Chess(fen), turn = c.turn() === 'w' ? 'white' : 'black', dests = new Map();
    if (mine) for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    const you = prefs.get().player || 'You', foe = D?.foe; strips(h, $('pr-top'), $('pr-bottom'), { fen, flip, masked, names: names || { w: flip ? foe || 'White' : you, b: flip ? you : foe || 'Black' } });
    mask($('pr-board'), masked); fray($, cast);
    // Hidden pieces give nothing away: no dots for where they can go, and no glow on the king in check.
    ground.state.dom.bounds.clear(); ground.set({ fen, orientation: flip && !turned ? 'black' : 'white', turnColor: turn, check: !masked && c.inCheck(), lastMove: last ? [last.slice(0, 2), last.slice(2, 4)] : [], movable: { color: mine ? turn : undefined, dests, free: masked, showDests: !masked } });
    ground.setAutoShapes(shapes);
  }
  const arrow = (u, brush) => ({ orig: u.slice(0, 2), dest: u.slice(2, 4), brush });
  function moved(from, to) {
    const me = D, c = D.rules?.() || new Chess(D.fen()), go = p => { $('pr-promo').hidden = true; if (D === me) D.move(D.rules ? D.rules().moves().find(m => m.from === from && m.to === to && m.promotion === p) : new Chess(D.fen()).move({ from, to, promotion: p })); };
    if (D.wrong && !c.moves({ verbose: true }).some(m => m.from === from && m.to === to)) { const swap = c.get(to)?.color === c.turn(); D.wrong(swap); if (swap) ground.selectSquare(to); return; }
    if (c.get(from)?.type !== 'p' || !'18'.includes(to[1])) return go();
    $('pr-promo').hidden = false; $('pr-promo').replaceChildren(...[...'qrbn'].map(t => btn('pp-' + t, cap(R.NAME[t]), () => go(t)))); $('pp-q').focus();
  }
  function coach(tone, title, small, ...kids) {
    const icon = h('span', { class: 'chip', 'aria-hidden': 'true' }); icon.innerHTML = $('knight').outerHTML.replace(' id="knight"', '');
    return h('section', { class: 'lesson ' + tone, 'aria-label': 'Coach', 'aria-live': 'polite' }, h('h3', {}, icon, h('span', {}, h('small', {}, small), title)), kids);
  }
  function show(title, sub, ...kids) {
    const focus = document.activeElement?.id;
    $('pr-name').replaceChildren(h('b', {}, title), h('small', {}, sub)); $('pr-panel').replaceChildren(...kids.flat().filter(Boolean));
    if (focus && !document.activeElement?.id) $(focus)?.focus({ preventScroll: true });
  }
  const look = async (fen, opt) => { const t = R.terminal(fen); if (t) return t; const ab = abort ||= new AbortController(), e = engine(); await e.start(); return e.analyse(fen, { depth: 15, ms: 2500, lines: 1, urgent: true, signal: ab.signal, ...opt }); };

  /* Puzzles from the person's games: any move that keeps the position counts */
  function own10(l) {
    mark({ k: 'mine' });
    const queue = l.slice(0, 10), total = queue.length; let right = 0;
    const next = () => {
      const x = queue.shift(); if (!x) return finish();
      const { rec } = x, best = rec.E.lines[0], me = { phase: 'ask', hint: 0, slip: false, fen: () => rec.before };
      const draw = () => {
        const ask = me.phase === 'ask' || me.phase === 'wrong', from = best.pv[0].slice(0, 2), done = me.phase === 'done';
        board(me.phase === 'checking' ? me.tried.after : rec.before, { last: me.phase === 'checking' ? me.tried.lan : x.prev?.uci, flip: rec.color === 'b', mine: ask, shapes: me.phase === 'checking' ? [] : done ? [me.near ? arrow(me.near, 'mine') : arrow(rec.uci, 'bad'), arrow(best.pv[0], 'best')] : [arrow(rec.uci, 'bad'), ...(me.hint > 1 ? [{ orig: from, brush: 'best' }] : [])] });
        const piece = R.NAME[new Chess(rec.before).get(from).type];
        show('From your games', `${x.game}${x.date ? ', ' + x.date : ''}`,
          h('h2', {}, done ? me.slip ? 'This one will come back' : 'You found it' : me.phase === 'checking' ? 'Checking' : 'Find a better move', h('small', {}, ` ${total - queue.length > 0 ? `${queue.length} left` : ''}`)),
          h('div', { class: 'acts' }, done ? btn('pr-next', queue.length ? 'Next position' : 'Finish', next, 'main') : [h('button', { id: 'pr-hint', disabled: !ask || me.hint > 1, onclick: () => { me.hint++; me.slip = true; me.phase = 'ask'; me.note = me.hint > 1 ? `Move the ${piece} on ${from}.` : `Look for a ${piece} move.`; draw(); } }, me.hint ? 'Another hint' : 'Hint'), btn('pr-show', 'Show me', () => { me.slip = true; me.said = ''; end(); })]),
          done ? [me.said && h('p', { class: 'verdict', role: 'status' }, me.said), coach('off', `Why ${mv(rec.san)} went wrong`, `Move ${rec.no}`, h('p', { class: 'why' }, rec.why), rec.better && h('p', { class: 'fix' }, h('b', {}, 'Play this instead: '), rec.better))]
            : me.phase === 'wrong' ? coach('off', me.title, 'Coach', h('p', { class: 'why' }, me.note), h('p', { class: 'fix' }, 'Try something else.'))
            : [me.note && h('p', { class: 'verdict', role: 'status' }, me.note), !me.note && h('p', {}, `You played ${mv(rec.san)} here, the red arrow. ${rec.color === 'w' ? 'White' : 'Black'} has something better.`)]);
      };
      const end = () => { quiet(); me.phase = 'done'; if (!me.kept) { me.kept = true; remember(x.id, !me.slip); if (!me.slip) right++; else if (!x.again) queue.push({ ...x, again: true }); } draw(); };
      me.move = async m => {
        if (m.lan === best.pv[0]) { me.said = `${mv(m.san)} is the engine’s top choice.`; win($('pr-board')); return end(); }
        if (m.lan === rec.uci) { me.slip = true; me.phase = 'wrong'; me.title = `${mv(m.san)} is the move from the game`; me.note = rec.why; return draw(); }
        me.tried = m; me.phase = 'checking'; draw();
        let A; try { A = await look(m.after); } catch (e) { if (D === me && me.phase === 'checking') { me.phase = 'ask'; me.note = 'The engine couldn’t check that move. Try it again.'; draw(); } return; }
        if (D !== me || me.phase !== 'checking') return;
        const loss = R.pov(R.winPct(best), rec.color) - R.pov(R.winPct(A.lines[0]), rec.color);
        if (loss < 5) { me.near = m.lan; me.said = `${mv(m.san)} works. The engine’s first pick is ${mv(R.san(rec.before, best.pv[0]))}, the green arrow. Yours is the faint blue one.`; win($('pr-board')); return end(); }
        me.slip = true; me.phase = 'wrong'; me.title = `${mv(m.san)} doesn’t solve it`; me.note = R.explain(rec.before, m.lan, rec.E, A, R.voice(rec.color, rec.color)).why; draw();
      };
      open(me); draw();
    };
    const finish = () => {
      const left = due(found || []).length;
      open({ fen: () => l[0].rec.before, move() {} }); board(l[0].rec.before, { flip: l[0].rec.color === 'b' });
      show('From your games', 'Done', coach('on', `${right} of ${total} right the first time`, 'Coach', h('p', { class: 'why' }, right === total ? 'Those will come back in a few days, to check they’ve stuck.' : 'The ones you missed come back first next time. The rest return in a few days.')), h('div', { class: 'acts' }, left ? btn('pr-more', 'Keep going', () => own10(due(found)), 'main') : null, btn('pr-menu', 'Back to Practice', list, left ? '' : 'main')));
    };
    next();
  }

  /* An opening with the coach. The same one doesn't come back until the others have had a turn. */
  let library2 = null;
  async function lesson(id, from) {
    const data = library2 ||= await guides().catch(() => null); if (!data) { $('pr-opening').textContent = 'The guide didn’t load. Try again'; return; }
    const m = mem(); let seen = m.guided || []; if (!id) { let pool = ALL.filter(l => !seen.includes(l.id)); if (!pool.length) { seen = []; pool = ALL.filter(l => l.id !== m.guide); } id = pool[Math.floor(Math.random() * pool.length)].id; }
    keep({ guide: id, guided: [...new Set([...seen, id])] });
    openGuide({ h, btn, open, board, show, coach, arrow, current: () => D, practise: drill, another: () => lesson(), why: whyMove, keep: x => mark({ k: 'guide', id, ...x }) }, ALL.find(l => l.id === id), data, data.n, from);
  }

  /* The library */
  async function train(codes, title, guided, first) {
    const all = await get().catch(() => null);
    if (!all) { $('pr-lib').textContent = 'The puzzles didn’t load. Try again'; return; }
    const name = title || (codes ? THEMES[codes][0] : 'Mixed puzzles');
    let streak = 0; const used = new Map();
    const next = () => {
      const same = first && all.find(p => p.id === first); first = null; if (same) return play(same);
      const m = mem(), want = m.rating + level, seen = new Set(m.seen);
      let pool = all.filter(p => (!codes || [...codes].some(c => p.themes.includes(c))) && !seen.has(p.id));
      if (!pool.length) { keep({ seen: [] }); pool = all.filter(p => !codes || [...codes].some(c => p.themes.includes(c))); }
      pool.sort((a, b) => Math.abs(a.rating - want) - Math.abs(b.rating - want));
      play(pool[Math.floor(Math.random() * Math.min(25, pool.length))]);
    };
    const play = p => {
      const c = new Chess(p.fen), ms = p.moves.map(u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })), color = ms[1].color;
      const me = { at: 0, hint: 0, tips: [], slip: false, phase: 'ask', fen: () => me.at ? ms[me.at - 1].after : p.fen };
      const turns = ms.map((_, i) => i).filter(i => i % 2), side = color === 'w' ? 'White' : 'Black';
      const noted = id => mark({ k: 'train', codes, title, guided: !!guided, puzzle: id }); noted(p.id);
      const settle = right => {
        if (me.kept) return; me.kept = true; noted(null);
        if (guided) { Deeds.earn(right ? 'coached' : 'tried'); const m = mem(); return keep({ seen: [...m.seen, p.id].slice(-3000) }); }  // with the coach nothing is scored
        const m = mem(), k = m.played < 20 ? 48 : 24, exp = 1 / (1 + 10 ** ((p.rating - m.rating) / 400));
        me.delta = Math.round(Math.max(400, m.rating + k * (right - exp)) - m.rating); keep({ rating: m.rating + me.delta, played: m.played + 1, seen: [...m.seen, p.id].slice(-3000) });
        streak = right ? streak + 1 : 0; Deeds.best('streak', streak); Deeds.earn(right ? 'puzzle' : 'tried');
      };
      const draw = () => {
        const done = me.phase === 'done', w = ms[me.at], mine = !done && me.at % 2 === 1 && me.phase !== 'shown', from = w?.from;
        board(me.wrong ? me.wrong.after : me.fen(), { last: me.wrong ? me.wrong.lan : ms[me.at - 1]?.lan, flip: color === 'b', mine: mine && !me.wrong, shapes: me.wrong ? [] : mine && me.hint && !guided ? [{ orig: from, brush: 'best' }] : [] });
        const level = Math.round(mem().rating), n = turns.filter(i => i < me.at).length;
        show(name, guided ? 'Take your time' : `Your level ${level}${streak > 1 ? `, ${streak} in a row` : ''}`,
          h('h2', {}, done ? me.slip ? 'Here’s how it goes' : 'Solved' : `${side} to move`, h('small', {}, done ? guided ? '' : ` level ${me.delta >= 0 ? '+' : '−'}${Math.abs(me.delta)}` : turns.length > 1 && n ? ` ${n} of ${turns.length} found` : ` rated ${p.rating}`)),
          h('div', { class: 'acts' }, done ? btn('pr-next', guided ? 'Another puzzle' : 'Next puzzle', next, 'main') : me.wrong ? btn('pr-retry', 'Try again', () => { quiet(); me.wrong = null; me.why = ''; draw(); }, 'main') : h('button', { id: 'pr-hint', disabled: !mine || me.hint > (guided ? 2 : 0), onclick: () => { me.hint++; if (guided) me.tips[me.hint] ||= nudge(me.fen(), { pv: [ms[me.at].lan], ...(ms.at(-1).san.endsWith('#') ? { mate: color === 'w' ? 1 : -1 } : {}) }, me.hint, used); else { me.slip = true; settle(0); } draw(); } }, me.hint && guided ? 'Closer hint' : 'Hint'), done ? btn('pr-replay', 'Watch it again', () => { me.at = 1; me.phase = 'shown'; draw(); run(); }) : btn('pr-show', 'Show me', () => { quiet(); me.slip = true; settle(0); me.wrong = null; me.phase = 'shown'; draw(); run(); })),
          me.wrong ? coach('off', `${mv(me.wrong.san)} isn’t it`, 'Coach', h('p', { class: 'why' }, me.why || 'Looking at what happens next.'))
            : done ? coach('on', `Why ${mv(ms[1].san)} works`, 'Coach', h('p', { class: 'why' }, story()), guided && [h('p', { class: 'fix' }, h('b', {}, 'The idea: '), LESSONS[p.themes[0]][0]), h('p', { class: 'fix' }, h('b', {}, 'When it fails: '), LESSONS[p.themes[0]][1]), me.others?.slice(0, 1).map(x => h('p', { class: 'fix' }, h('b', {}, `Why not ${mv(x.san)}? `), x.why))], !(guided && me.others?.length) && h('p', { class: 'fix' }, h('b', {}, 'Remember: '), THEMES[p.themes[0]][1]), h('p', { class: 'fix' }, h('a', { href: 'https://lichess.org/training/' + p.id, target: '_blank', rel: 'noopener' }, 'See this puzzle on Lichess')))
            : me.phase === 'shown' ? h('p', {}, 'Watch the board.') : me.at > 1 ? h('p', { class: 'verdict', role: 'status' }, `Yes, ${mv(ms[me.at - 2]?.san ?? '')}. ${side === 'White' ? 'Black' : 'White'} answered ${mv(ms[me.at - 1].san)}. What now?`)
            : h('p', {}, me.at ? `${side === 'White' ? 'Black' : 'White'} just played ${mv(ms[0].san)}. Find the best answer.` : 'Your opponent is moving.'),
          guided && mine && me.at && !me.wrong && guiding(),
          me.at > 1 && !me.wrong && h('div', { class: 'line played' }, ms.slice(0, me.at).map((m, i) => h('button', { disabled: true, 'aria-current': i === me.at - 1 || null }, m.san))));
      };
      // The coach's side of a guided puzzle: something to look at first, then the hints asked for so far.
      const guiding = () => { me.seen ||= {}; const s = me.seen[me.at] ||= notice(me.fen(), used).text; return coach('on', me.hint ? 'Think about this' : 'Before you move', 'Coach', h('p', { class: 'why' }, s), me.tips.slice(1).filter(Boolean).map(t => h('p', { class: 'fix' }, t))); };
      // Two other moves that catch the eye, and what is wrong with them.
      const compare = async () => {
        const f = ms[1].before, take = new Chess(f).moves({ verbose: true }).filter(m => m.lan !== ms[1].lan && (m.captured || m.san.includes('+'))).sort((a, b) => (b.san.includes('+') + (R.VAL[b.captured] || 0) / 4) - (a.san.includes('+') + (R.VAL[a.captured] || 0) / 4)).slice(0, 2);
        try { const E = await look(f, { depth: 14, ms: 1500 }); me.others = []; for (const m of take) { const A = await look(m.after, { depth: 14, ms: 1500 }); if (D !== me) return; if (R.pov(R.winPct(E.lines[0]), color) - R.pov(R.winPct(A.lines[0]), color) < 10) continue; me.others.push({ san: m.san, why: R.explain(f, m.lan, E, A, R.voice(color, color), used).why }); if (me.phase === 'done') draw(); } } catch { /* the lesson stands without them */ }
      };
      const story = () => {
        const end = ms.at(-1), g = R.gist(ms[1].before, ms.slice(1).map(m => m.lan), color, end.san.endsWith('#') ? Math.ceil(turns.length) : 0), rest = ms.slice(1).map(m => mv(m.san)).join(' ');
        return `${g}.${ms.length > 2 ? ` The whole line is ${rest}.` : ''}`;
      };
      const over = () => { me.phase = 'done'; settle(me.slip ? 0 : 1); draw(); if (guided) compare(); };
      const run = () => { clearTimeout(timer); timer = setTimeout(() => { if (D !== me) return; if (me.at >= ms.length) return over(); me.at++; draw(); run(); }, 900); };
      me.move = async m => {
        const w = ms[me.at];
        if (m.lan === w.lan || m.san.endsWith('#')) {
          if (m.lan !== w.lan) { ms.splice(me.at, ms.length, m); }
          me.at++; me.hint = 0; me.tips = []; draw();
          if (me.at >= ms.length) { win($('pr-board')); return over(); }
          return void (timer = setTimeout(() => { if (D === me) { me.at++; draw(); } }, 700));
        }
        me.slip = true; settle(0); me.wrong = m; me.why = ''; draw();
        try {
          const [E, A] = await Promise.all([look(m.before, { depth: 14 }), look(m.after, { depth: 14 })]); if (D !== me || me.wrong !== m) return;
          me.why = R.explain(m.before, m.lan, E, A, R.voice(color, color), used).why;
        } catch { if (D === me && me.wrong === m) me.why = 'It leaves the best line. Look at checks and captures first.'; }
        if (D === me && me.wrong === m) draw();
      };
      open(me); draw(); timer = setTimeout(() => { if (D === me && !me.at) { me.at = 1; draw(); } }, 700);
    };
    next();
  }

  /* Bots */
  function choose(b) {
    const start = side => play(b, side === '?' ? (Math.random() < .5 ? 'w' : 'b') : side, []) || ($('pr-panel').scrollTop = 0);
    open({ foe: b.name, fen: () => new Chess().fen(), move() {} }); board(new Chess().fen(), {});
    show(b.name, `Plays at ${strength(b)}`, meet(b), h('h2', {}, 'Which side do you want?'), h('div', { class: 'acts' }, btn('side-W', 'White', () => start('w'), 'main'), btn('side-B', 'Black', () => start('b')), btn('side-R', 'Surprise me', () => start('?'))), coachSwitch());
  }
  const meet = b => { const x = coach('on', b.name, `${b.style}, ${strength(b)}`, h('p', { class: 'why' }, b.about)); x.classList.add('meet'); x.querySelector('.chip').replaceWith(face(b.id)); return x; };
  // The coach can watch along: it says what to think about, never what to play.
  const coachSwitch = done => h('label', { class: 'switch' }, h('span', {}, h('b', {}, 'Coach'), h('small', {}, 'Guides your thinking, never names the move')), h('input', { id: 'pr-coach', type: 'checkbox', checked: !!mem().coach, onchange: e => { keep({ coach: e.target.checked }); done?.(); } }));
  const resume = g => play(BOTS.find(b => b.id === g.bot) || BOTS[0], g.side, g.moves, g.feel);
  function play(b, side, before, feel = Math.random()) {
    const c = new Chess(); try { before.forEach(m => c.move(m)); } catch { /* keep what could be replayed */ }
    const used = new Map(), me = { foe: b.name, feel, fen: () => c.fen(), sure: false, tips: [] }, mine = () => c.turn() === side, foe = side === 'w' ? 'Black' : 'White', other = foe === 'White' ? 'b' : 'w';
    const result = () => me.quit ? (side === 'w' ? '0-1' : '1-0') : c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : c.isGameOver() ? '1/2-1/2' : '';
    const ending = () => me.quit ? 'You resigned.' : c.isCheckmate() ? `Checkmate on move ${Math.ceil(c.history().length / 2)}.` : c.isStalemate() ? 'Stalemate: no legal move and no check.' : c.isInsufficientMaterial() ? 'Neither side has enough left to give mate.' : c.isThreefoldRepetition() ? 'The same position came up three times.' : 'Fifty moves without a capture or pawn move.';
    const finish = () => {
      const r = result(), won = r === '1/2-1/2' ? .5 : (r === '1-0') === (side === 'w') ? 1 : 0, you = prefs.get().player || 'You', now = new Date(), date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')];
      const pgn = `[Event "Bot game"]\n[Date "${date.join('.')}"]\n[White "${side === 'w' ? you.replace(/["\\]/g, '') : b.name + ' (bot)'}"]\n[Black "${side === 'b' ? you.replace(/["\\]/g, '') : b.name + ' (bot)'}"]\n[Result "${r}"]\n\n${c.history().map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m).join(' ')} ${r}`;
      me.end = { won, pgn, before: mem().bots }; if (won === 1) win($('pr-board')); if (c.history().length > 1) keep({ game: undefined, bots: [{ bot: b.id, side, won, pgn, n: Math.ceil(c.history().length / 2), date: date.join('-') }, ...mem().bots].slice(0, 30) }); else keep({ game: undefined });
      // Taking the last move back and finishing again doesn't count twice.
      const n = c.history().length; Deeds.bot(b.id, won === 1 && !me.won, n >= 20 && !me.paid); me.won ||= won === 1; me.paid ||= n >= 20; Deeds.applied(c.history(), side, 'bot' + b.id + c.history().slice(0, 24).join());
    };
    const draw = () => {
      const h2 = c.history({ verbose: true }), last = h2.at(-1), over = !!me.end, sans = h2.map(m => m.san);
      board(c.fen(), { last: last?.lan, flip: side === 'b', mine: !over && mine(), shapes: me.best && !over ? [arrow(me.best, 'best')] : [] });
      const strip = sans.length ? h('div', { class: 'line played' }, sans.map((s, i) => h('button', { disabled: true, 'aria-current': i === sans.length - 1 || null }, (i % 2 ? '' : i / 2 + 1 + '. ') + s))) : null;
      if (over) show(b.name, cap(strength(b)), h('h2', {}, me.end.won === 1 ? `You beat ${b.name}` : me.end.won ? 'A draw' : `${b.name} won`),
        h('div', { class: 'acts' }, sans.length > 1 ? btn('pr-review', 'Review this game', () => review(me.end.pgn, side), 'main') : null, btn('pr-undo', me.quit ? 'Keep playing' : 'Take back', undoEnd), btn('pr-again', 'Play again', () => play(b, other, []))), h('p', {}, ending() + (sans.length > 1 ? ' The review shows where the game turned.' : '')), strip);
      else show(b.name, cap(strength(b)), h('h2', {}, mine() ? c.inCheck() ? 'You’re in check' : 'Your move' : `${b.name} is thinking`),
        h('div', { class: 'acts' }, h('button', { id: 'pr-undo', disabled: !mine() || h2.length < 2, onclick: () => { quiet(); c.undo(); c.undo(); me.best = null; me.word = ''; me.tips = []; saveGame(); draw(); guide(); } }, 'Take back'), h('button', { id: 'pr-tip', disabled: !mine() || (coached() ? me.tips.length > 2 || me.busy : !!me.best), onclick: tip }, coached() && me.tips.length ? 'Closer hint' : 'Hint'), me.sure ? btn('pr-quit', 'Yes, resign', () => { quiet(); me.quit = true; finish(); draw(); }, 'main') : btn('pr-quit', 'Resign', () => { me.sure = true; draw(); }, 'quiet')),
        me.error ? h('p', { class: 'err' }, me.error) : coachBox() || h('p', {}, h2.length ? `${last.color === side ? 'You' : b.name} played ${mv(last.san)}.` : `You have ${side === 'w' ? 'White' : 'Black'}. Your game is saved if you leave.`), strip, coachSwitch(() => { me.word = ''; me.tips = []; draw(); guide(); }));
      if (strip) strip.scrollLeft = strip.scrollWidth;
    };
    // A finished game can go on: the last move of yours comes back, or the resignation does, and the result is taken off the list.
    const undoEnd = () => {
      quiet(); keep({ bots: me.end.before }); me.end = null; me.best = null; me.sure = false; me.word = ''; me.tips = [];
      if (me.quit) me.quit = false; else do c.undo(); while (!mine() && c.history().length);
      saveGame(); draw(); mine() ? guide() : answer();
    };
    const saveGame = () => { if (c.history().length) mark({ k: 'bot' }); save2(); }, save2 = () => keep({ game: c.history().length ? { bot: b.id, side, moves: c.history(), feel: me.feel } : undefined });
    const coached = () => mem().coach;
    const best = async () => { const f = c.fen(); if (me.E?.f !== f) { const e = await look(f, { depth: 14, ms: 1500 }); me.E = { f, e }; } return me.E.e; };
    // What to think about on this move, chosen from the position alone.
    const guide = () => {
      if (!coached() || me.end || !mine()) return;
      const f = c.fen(), last = c.history({ verbose: true }).at(-1); if (me.note?.f !== f) { const n = notice(f, used, me.note?.k); me.note = { f, k: n.k, text: n.text, did: last && `${b.name} played ${mv(last.san)}. ${sentence(R.quickPoint(last, c.history({ verbose: true }).at(-2)), last.san)}` }; me.tips = []; }
      draw(); best().then(e => { const l = e.lines[0]; if (D === me && c.fen() === f && !me.big && R.pov(R.winPct(l), side) - (me.was ?? 50) >= 15) { me.big = f; draw(); } }).catch(() => {});
    };
    const sentence = (t, san) => t.startsWith(san + ' ') ? 'It ' + t.slice(san.length + 1) : t;
    // One line about the move just played, before the bot answers.
    const judge = async m => {
      const f = c.fen(); try {
        const E = me.E?.f === m.before ? me.E.e : await look(m.before, { depth: 13, ms: 1000 }), A = await look(f, { depth: 13, ms: 1000 }); if (D !== me || c.fen() !== f) return false;
        const wb = R.pov(R.winPct(E.lines[0]), side), wa = R.pov(R.winPct(A.lines[0]), side), loss = m.lan === E.lines[0].pv?.[0] ? 0 : wb - wa; me.was = wa;
        me.word = loss >= 10 ? { bad: true, t: word(used, 'oops', ['Careful with that one.', 'That one has a problem.', 'Hold on, look again.', 'I’d take another look at that.'], f), why: R.explain(m.before, m.lan, E, A, R.voice(side, side), used).why }
          : loss >= 5 ? { t: word(used, 'hm', ['Playable, but there was better.', 'Not bad, though you had something stronger.', 'It works. A more active move was there.'], f) }
          : loss < 1.5 ? { t: word(used, 'good', ['Good move.', 'Yes, that’s the one.', 'Strong. Keep that up.', 'I like it.', 'Exactly the right idea.', 'Well seen.', 'That fits the position.'], f) } : { t: word(used, 'fine', ['Solid.', 'That’s fine.', 'Sensible.', 'Nothing wrong with that.', 'A healthy move.'], f) };
        me.word.san = m.san; draw();
      } catch { me.word = ''; } return D === me && c.fen() === f;
    };
    const coachBox = () => !coached() || me.end ? null : mine() ? coach(me.word?.bad ? 'off' : 'on', me.word?.bad ? `${mv(me.word.san)}: ${me.word.t.toLowerCase().replace('i’d', 'I’d')}` : 'What to think about', 'Coach', me.word && h('p', { class: 'why' }, me.word.bad ? `${me.word.why} Press Take back if you want to try another move.` : `${mv(me.word.san)}: ${me.word.t}`), !me.tips.length && me.note?.did && h('p', { class: 'fix' }, me.note.did), me.note && h('p', { class: me.word ? 'fix' : 'why' }, me.big === c.fen() ? word(new Map(), 'big', ['Slow down here. Something good is waiting for you in this position.', 'Take your time on this move. There is a real chance here.', 'This is a moment to look deeper than usual.'], c.fen()) + ' ' : '', me.note.text), me.tips.map(t => h('p', { class: 'fix' }, h('b', {}, 'Hint: '), t)))
      : me.word ? coach(me.word.bad ? 'off' : 'on', `${mv(me.word.san)}: ${me.word.t}`, 'Coach', me.word.why && h('p', { class: 'why' }, me.word.why)) : null;
    const tip = async () => { if (coached()) { me.busy = true; const f = c.fen(); try { const e = await best(); if (D === me && c.fen() === f) me.tips.push(nudge(f, e.lines[0], me.tips.length + 1, used)); } catch { /* moved on */ } me.busy = false; if (D === me) draw(); return; } const f = c.fen(); try { const e = await look(f); if (D === me && c.fen() === f) { me.best = e.lines[0].pv[0]; draw(); } } catch { /* moved on */ } };
    const answer = async () => {
      const f = c.fen(), t = performance.now(), ab = abort ||= new AbortController(); me.error = '';
      try {
        await engine().start(); const e = await engine().analyse(f, { depth: b.look, ms: b.look > 15 ? 3000 : 1200, lines: b.lines, urgent: true, signal: ab.signal });
        await new Promise(r => setTimeout(r, Math.max(0, 650 - (performance.now() - t)))); if (D !== me || ab.signal.aborted || c.fen() !== f) return;
        c.move(pick(f, e.lines, b, { known: x => !!book[x.split(' ').slice(0, 2).join(' ')], moves: c.history(), feel: me.feel }).san); after(); guide();
      } catch (e) { if (D === me && !ab.signal.aborted) { me.error = e.message; draw(); } }
    };
    const after = () => { me.best = null; me.sure = false; if (c.isGameOver()) finish(); else saveGame(); draw(); };
    me.move = async m => { quiet(); me.word = ''; me.tips = []; c.move(m.san); after(); if (me.end) return; if (coached() && !await judge(m)) return; answer(); };
    open(me); draw(); mine() ? guide() : answer();
  }

  // The minigames: pick one, and its rules and invites appear below.
  function minigames() {
    const now = prefs.get().mini === 'duel' ? 'duel' : 'mask', pick = (id, icon, name) => h('button', { id: 'mini-' + id, 'aria-pressed': String(now === id), onclick: () => { prefs.set({ ...prefs.get(), mini: id }); const b = $('mini-games'); b.replaceChildren(...minigames()[0].childNodes); $('mini-' + id).focus({ preventScroll: true }); } }, icon, h('span', {}, name));
    return [h('div', { id: 'mini-games' }, h('div', { class: 'tiles', role: 'group', 'aria-label': 'Game modes' }, pick('mask', emblem('g-mask'), MEMORY), pick('duel', tile(h), ARENA)), h('p', {}, now === 'duel' ? ARENA_HOOK : HOOK), h('details', { class: 'howto' }, h('summary', {}, 'How to play'), h('p', {}, now === 'duel' ? ARENA_RULE : RULE)), ...(now === 'duel' ? arenaMenu() : friend.menu(now)))];
  }
  const alone = solo({ $, h, btn, prefs, open, board, show, now: () => D, list });
  function arenaMenu() {
    const bot = () => prefs.get().arenaBot !== false, box = h('div'), fill = () => box.replaceChildren(...(bot() ? alone.menu() : friend.menu('duel')).filter(Boolean)); fill();
    return [h('div', { class: 'segment', role: 'group', 'aria-label': 'Who you play' }, [[true, 'Against the computer', 'ar-bot'], [false, 'With a friend', 'ar-pal']].map(([v, t, id]) => h('button', { id, 'aria-pressed': String(bot() === v), onclick: e => { prefs.set({ ...prefs.get(), arenaBot: v }); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fill(); } }, t))), box, trials({ h, btn, prefs })];
  }
  // A code can be typed under either tab. The game belongs to the one it is a game of.
  const place = mode => { const v = mode ? 'mini' : 'practice', b = document.body.dataset; if (b.view !== v && (b.view === 'mini' || b.view === 'practice')) { b.view = v; navigate(v); $('pr-back').textContent = mode ? 'All game modes' : 'All practice'; } };
  const friend = friends({ place, $, h, btn, card, prefs, open, board, show, review, list, now: () => D });
  $('pr-back').onclick = () => D?.back?.() || list();
  return { list, stop: () => { quiet(); D?.leave?.(); }, guide: lesson, friend };
}
