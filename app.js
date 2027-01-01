import { Chess } from './vendor/chess.js';
import { mv, figures, plain } from './figures.js';
import { follow, tint } from './squares.js';
import { Chessground } from './vendor/chessground.js';
import { Engine } from './engine.js';
import { store, prefs } from './store.js';
import { Estimate, cost } from './eta.js';
import * as R from './review.js';
import './native.js';
import * as Lichess from './lichess.js';
import * as Players from './players.js';
import { openingsSection } from './openings.js';
import { practiceSection } from './practice.js';
import * as Sound from './sound.js';
import { strips } from './strips.js';
import { mobile, parts } from './mobile.js';
import * as Deeds from './deeds.js';
import { emblem } from './emblems.js';
import { liquid } from './liquid.js';

const $ = id => document.getElementById(id);
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : plain(v));
  }
  if (tag === 'button' && !props?.type) e.type = 'button';
  kids = kids.flat(9).filter(k => k != null && k !== false); e.append(.../^(option|select|textarea)$/.test(tag) ? kids.map(plain) : kids.map(figures));
  return e;
}
const btn = (id, text, onclick, cls) => h('button', { id, onclick, class: cls }, text);
const EXAMPLE = `[Event "Paris Opera"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl and Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

const engine = new Engine();
const names = fetch('vendor/openings.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
const PHONE = matchMedia('(pointer:coarse) and (max-width:719px), (pointer:coarse) and (max-height:480px)').matches;
let bestArrow = !!prefs.get().bestArrow;
let ground, homeGround, job, S = null, sample = null;
let games = [], picked = null;

const BRUSHES = { best: { key: 'best', color: '#0f9d58', opacity: 1, lineWidth: 11 }, bad: { key: 'bad', color: '#e03a1a', opacity: 1, lineWidth: 11 }, mine: { key: 'mine', color: '#2b62c9', opacity: .5, lineWidth: 8 }, slip: { key: 'slip', color: '#e03a1a', opacity: .45, lineWidth: 8 } };

/* ---------- Theme ---------- */
// Dark unless the person switches to light. The button names the theme it switches to.
const MOON = '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/>', SUN = '<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>';
function theme() {
  const dark = prefs.get().theme !== 'light', b = $('theme');
  document.documentElement.dataset.mode = dark ? 'dark' : 'light'; self.ChessyApp?.bars?.(dark);
  b.firstElementChild.innerHTML = dark ? SUN : MOON; b.lastElementChild.textContent = dark ? 'Light' : 'Dark'; b.setAttribute('aria-label', `Switch to the ${dark ? 'light' : 'dark'} theme`);
}
$('theme').onclick = () => { prefs.set({ ...prefs.get(), theme: prefs.get().theme === 'light' ? 'dark' : 'light' }); theme(); };
theme();
Sound.setup({ $, prefs });

/* ---------- Home ---------- */
const NAV = ['home', 'games', 'openings', 'practice', 'mini'];
const navigate = v => { for (const n of NAV) (v === 'progress' ? 'games' : v) === n ? $('go-' + n).setAttribute('aria-current', 'page') : $('go-' + n).removeAttribute('aria-current'); };
function view(v) {
  document.body.dataset.view = v;
  if (v !== 'review') { delete document.body.dataset.tab; delete document.body.dataset.quiz; }  // those styles hide boards
  navigate(v);
  if (v === 'home') homeGround?.redrawAll();
  v === 'openings' ? openings.list() : openings.stop();
  v === 'practice' || v === 'mini' ? practice.list() : practice.stop();
  library(); scrollTo(0, 0);
}
const ICONS = {
  pad: '<path d="M7.500 7h9c3 0 4.500 3.500 4.500 7 0 4-3.500 4.500-5 1.500l-.5-1h-7l-.5 1C6.500 18.500 3 18 3 14c0-3.500 1.500-7 4.500-7zM8 9.500v3M6.500 11h3"/>',
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>', trend: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
  phases: '<path d="M5 20V11M12 20V4M19 20v-6"/>', bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', flag: '<path d="M6 21V4M6 5h11l-2.500 4L17 13H6"/>',
  star: '<path d="M12 4l2.500 5.200 5.600.8-4 4 1 5.600-5.100-2.700-5 2.700 1-5.600-4.100-4 5.600-.8z"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  chat: '<circle cx="8.500" cy="9" r="3"/><circle cx="16.500" cy="10" r="2.500"/><path d="M3 19c0-3 2.500-5 5.500-5s5.500 2 5.500 5M16 14.500c2.800 0 5 1.700 5 4.500"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>', book: '<path d="M12 6c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6zM12 6v13.500"/>',
};
function card(icon, tone, title, ...kids) {
  const i = h('span', { class: 'chip ' + tone, 'aria-hidden': 'true' }); i.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[icon]}</svg>`;
  return h('section', { class: 'card' }, h('h3', {}, i, title), ...kids);
}
function ring(pct, cls = '') {
  const r = h('span', { class: 'ring ' + cls }), v = pct == null ? 0 : Math.round(pct);
  r.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle class="v" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${v} 100"/></svg>`;
  r.append(h('b', {}, pct == null ? 'None' : v + '%')); return r;
}
const hbars = (rows, cls) => h('ul', { class: 'bars' }, rows.map(([l, v]) => h('li', {}, h('div', {}, h('span', {}, l), h('span', {}, Math.round(v) + '%')), h('i', { class: cls, style: `width:${v}%` }))));
const segment = (id, label, opts, now, set) => h('div', { class: 'segment', role: 'group', 'aria-label': label }, opts.map(([v, t]) => h('button', { id: id + '-' + v, 'aria-pressed': String(v === now), onclick: () => { set(v); library(); $(id + '-' + v)?.focus(); } }, t)));
const openings = openingsSection({ $, h, btn, card, prefs, names, brushes: BRUSHES, visible: () => document.body.dataset.view === 'openings', guide: id => { leave('practice'); practice.guide(id); } });
const practice = practiceSection({ $, h, btn, card, prefs, store, names, brushes: BRUSHES, engine: () => engine, navigate, isExample: g => isExample(g), review: reviewPgn, drill: (id, mode = 'practice', from) => { leave('openings'); openings.open(id, mode, from); } });
// Opens the finished review if this game has one, or analyses it now.
function reviewPgn(pgn, color) {
  const old = store.games.find(g => g.pgn.trim() === pgn.trim()); if (old) return reopen(old);
  homeMode('paste'); $('pgn').value = pgn; readText(); $('side-' + color).checked = true; homePreview(); analyse();
}
function msg(t, bad) { $('import-msg').textContent = t; $('import-msg').className = bad ? 'err' : ''; }

function readText() {
  const t = $('pgn').value;
  picked = null; games = []; $('pick-game').hidden = true; $('start').disabled = true;
  $('side-w-name').textContent = 'White'; $('side-b-name').textContent = 'Black';
  if (!t.trim()) { msg(''); return homePreview(); }
  const link = Lichess.offered() && navigator.onLine && Lichess.linkId(t);
  if (link) {
    msg('Getting that game from Lichess.'); homePreview();
    Lichess.open(link).then(g => { if ($('pgn').value !== t) return; $('pgn').value = g.pgn; readText(); }, e => { if ($('pgn').value === t) msg(e.status ? e.message : 'Lichess couldn’t be reached. Copy the PGN text here instead.', true); });
    return;
  }
  games = R.splitGames(t);
  if (games.length > 1) {
    $('pick-game').hidden = false;
    $('game-no').replaceChildren(...games.slice(0, 300).map((g, i) => {
      const tag = n => new RegExp(`\\[${n} "([^"]*)"`).exec(g)?.[1] || '?';
      return h('option', { value: i }, `${tag('White')} vs ${tag('Black')}, ${tag('Date')}`);
    }));
  }
  choose(0);
}
function choose(i) {
  try {
    picked = R.parseGame(games[i]);
    $('side-w-name').textContent = picked.white === 'White' ? 'White' : `White (${picked.white})`;
    $('side-b-name').textContent = picked.black === 'Black' ? 'Black' : `Black (${picked.black})`;
    matchName();
    msg(`${picked.moves.length > 1 ? Math.ceil(picked.moves.length / 2) + ' moves' : '1 move'} read${picked.result !== '*' ? ', result ' + picked.result.replaceAll('1/2', '½').replace('-', '–') : ''}.`);
    $('start').disabled = false; prepareSoon();
  } catch (e) { picked = null; $('start').disabled = true; msg(e.message, true); }
  homePreview();
}
function matchName() {
  const u = $('player').value.trim().toLowerCase();
  if (!picked || !u) return;
  if (picked.white.toLowerCase() === u) $('side-w').checked = true;
  else if (picked.black.toLowerCase() === u) $('side-b').checked = true;
}
const side = () => document.querySelector('[name=side]:checked').value;
function homePreview() {
  const last = picked?.moves.at(-1);
  const g = last || { after: '1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17', uci: 'd1d8' };
  $('home-caption').textContent = last ? 'Final position of your game.' : 'Morphy’s mate at the Paris Opera, 1858. It’s the example game.';
  homeGround.set({ fen: g.after, lastMove: [g.uci.slice(0, 2), g.uci.slice(2, 4)], turnColor: g.after.split(' ')[1] === 'w' ? 'white' : 'black', orientation: side() === 'b' && last ? 'black' : 'white', check: new Chess(g.after).inCheck() });
}
const isExample = g => g.date === '1858' && g.white === 'Paul Morphy';
const outcome = g => g.side === 'wb' || !/^(1-0|0-1|1\/2-1\/2)$/.test(g.result) ? '' : g.result[1] === '/' ? 'Draw' : (g.result === '1-0') === (g.side === 'w') ? 'Win' : 'Loss';
const slips = g => (g.counts?.[g.side]?.blunder || 0) + (g.counts?.[g.side]?.mistake || 0);
const mean = l => l.reduce((x, y) => x + y, 0) / l.length;
let gameFilter = 'all', sideFilter = 'all';
function library() { const v = document.body.dataset.view; if (v === 'games') { $('progress').replaceChildren(); gamesPage(); } if (v === 'progress') { $('games').replaceChildren(); progressPage(); } }
const empty = (title, text) => h('div', { class: 'card empty' }, h('h2', {}, title), h('p', {}, text), btn('empty-go', 'Review a game', () => view('home'), 'main'));

// My games has three sections: the games, how you play across them, and the achievements.
let deeds = false;
const sections = now => h('div', { class: 'parts tiles mine-parts', role: 'group', 'aria-label': 'Sections' }, [['games', 'Games', 'list'], ['stats', 'How I play', 'trend'], ['deeds', 'Achievements', 'star']].map(([k, t]) => h('button', { id: 'pg-' + k, 'aria-pressed': String(k === now), onclick: () => { deeds = k === 'deeds'; view(k === 'games' ? 'games' : 'progress'); $('pg-' + k)?.focus({ preventScroll: true }); } }, emblem('p-' + k), h('span', {}, t))));

function gamesPage() {
  const all = store.games, list = all.filter(g => gameFilter === 'all' || outcome(g) === gameFilter), box = $('games');
  if (!all.length) return box.replaceChildren(sections('games'), empty('No games yet', 'Every game you review is kept here, so you can come back to it.'));
  box.replaceChildren(sections('games'),
    h('div', { class: 'pagehead' }, h('h2', {}, 'My games'), segment('gf', 'Show', [['all', 'All'], ['Win', 'Wins'], ['Loss', 'Losses'], ['Draw', 'Draws']], gameFilter, v => gameFilter = v)),
    list.length ? h('ul', { class: 'games' }, list.map(g => {
      const n = slips(g), res = outcome(g), del = h('button', { class: 'quiet', 'aria-label': `Delete ${g.white} vs ${g.black}`, onclick: async () => {
        if (del.textContent === 'Delete') { del.textContent = 'Really delete?'; setTimeout(() => del.textContent = 'Delete', 4000); return; }
        try { await store.remove(g.id); library(); } catch { del.textContent = 'Couldn’t delete'; }
      } }, 'Delete');
      return h('li', { class: 'card' }, ring(g.side === 'wb' ? mean([g.acc.w ?? 0, g.acc.b ?? 0]) : g.acc[g.side], 'small'),
        h('div', { class: 'about' }, h('b', {}, `${g.white} vs ${g.black}`), h('small', {}, [g.opening?.slice(4), g.date].filter(Boolean).join(' · ')),
          h('p', { class: 'tags' }, res && h('span', { class: 'tag ' + res }, res), isExample(g) && h('span', { class: 'tag' }, 'Example'), h('span', { class: 'tag' }, g.side === 'wb' ? 'Both sides' : n ? `${n} big slip${n > 1 ? 's' : ''}` : 'No big slips'))),
        h('div', { class: 'acts' }, h('button', { onclick: () => reopen(g), 'aria-label': `Open the review of ${g.white} vs ${g.black}` }, 'Open review'), del));
    })) : h('p', { class: 'card' }, 'No games match this filter.'));
}

/* How I play: everything that looks across games */
const phaseCache = new Map();
async function phasesOf(g) {
  if (g.phases) return g.phases;
  if (!phaseCache.has(g.id)) { try { phaseCache.set(g.id, phaseTotals(R.buildReview(R.parseGame(g.pgn), JSON.parse(g.evals), g.side, await names))); } catch { phaseCache.set(g.id, {}); } }
  return phaseCache.get(g.id);
}
// Accuracy in each phase, worked out the same way as for the whole game: { Opening: [accuracy × moves, moves] }
function phaseTotals(rev, who = rev.side) {
  const out = {};
  for (const ph of ['Opening', 'Middlegame', 'Endgame']) {
    const part = rev.recs.filter(r => r.phase === ph), acc = R.gameAccuracy(part);
    for (const c of who) { const n = part.filter(r => r.color === c).length; if (n) { const p = out[ph] ||= [0, 0]; p[0] += acc[c] * n; p[1] += n; } }
  }
  return out;
}
const one = v => v.toFixed(1), perGame = (l, f) => one(mean(l.map(f)));
const habitBars = (list, themes, pick) => h('ul', { class: 'bars' }, themes.map(([k, n]) => h('li', {}, h('div', {}, h('button', { class: 'link', id: 'cause-' + k, onclick: () => pick(k) }, R.THEMES[k].label), h('span', {}, `${one(n / list.length)} a game`)), h('i', { style: `width:${n / themes[0][1] * 100}%` }))));
// Every move, from great to blunder, as slices of one pie.
function pie(list) {
  const sum = {}; let all = 0; for (const g of list) for (const [k, n] of Object.entries(g.counts?.[g.side] || {})) if (R.RATINGS[k] && n) { sum[k] = (sum[k] || 0) + n; all += n; }
  if (!all) return null; const kinds = Object.keys(R.RATINGS).filter(k => sum[k]), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), pct = k => { const v = sum[k] / all * 100; return v < 1 ? 'under 1%' : Math.round(v) + '%'; }, tip = h('p', { class: 'pick', role: 'status' }), rows = {}, parts = {};
  svg.setAttribute('viewBox', '-100 -100 200 200'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'All your moves: ' + kinds.map(k => `${R.RATINGS[k].label} ${pct(k)}`).join(', '));
  const pickOne = k => { for (const q of kinds) { parts[q].classList.toggle('on', q === k); rows[q].classList.toggle('on', q === k); } tip.textContent = k ? `${R.RATINGS[k].label}: ${sum[k]} of your ${all} moves` : `${all} moves in ${list.length} game${list.length > 1 ? 's' : ''}`; };
  let a = -Math.PI / 2; const at = (r, t) => `${(Math.cos(t) * r).toFixed(2)} ${(Math.sin(t) * r).toFixed(2)}`;
  for (const k of kinds) {
    const part = sum[k] / all, b = a + part * 2 * Math.PI, e = document.createElementNS(svg.namespaceURI, part > .9999 ? 'circle' : 'path'); if (part > .9999) e.setAttribute('r', 96); else e.setAttribute('d', `M0 0L${at(96, a)}A96 96 0 ${part > .5 ? 1 : 0} 1 ${at(96, b)}Z`);
    e.setAttribute('class', 'slice r-' + k); e.onpointerenter = () => pickOne(k); e.onclick = () => pickOne(k); svg.append(parts[k] = e);
    if (part >= .055) { const t = document.createElementNS(svg.namespaceURI, 'text'), m = (a + b) / 2; t.setAttribute('x', Math.cos(m) * 68); t.setAttribute('y', Math.sin(m) * 68 + 4.5); t.textContent = R.RATINGS[k].sym; svg.append(t); } a = b;
  }
  svg.onpointerleave = () => pickOne(null);
  const table = h('table', { class: 'shares' }, h('thead', {}, h('tr', {}, h('th', {}, 'Move'), h('th', {}, 'Share'), h('th', {}, 'A game'))), h('tbody', {}, kinds.map(k => (rows[k] = h('tr', { onpointerenter: () => pickOne(k), onpointerleave: () => pickOne(null) }, h('td', {}, h('i', { class: 'swatch r-' + k }), mark(k), ' ' + R.RATINGS[k].label), h('td', {}, pct(k)), h('td', {}, one(sum[k] / list.length)))))));
  pickOne(null); return h('div', { class: 'pie' }, h('div', {}, svg, tip), table);
}
async function progressPage() {
  const top = sections(deeds ? 'deeds' : 'stats');
  if (deeds) return $('progress').replaceChildren(top, h('div', { class: 'pagehead' }, h('h2', {}, 'Achievements')), ...Deeds.page({ h, card }));
  const box = $('progress'), own = store.games.filter(g => g.side !== 'wb' && !isExample(g)), list = own.filter(g => sideFilter === 'all' || g.side === sideFilter);
  if (!own.length) return box.replaceChildren(top, h('div', { class: 'pagehead' }, h('h2', {}, 'How I play')), empty('Your playing profile starts here', 'Review one of your own games and pick the side you played. Your accuracy, habits and openings will build up on this page. The example game doesn’t count.'));
  const head = h('div', { class: 'pagehead' }, h('h2', {}, 'How I play'), segment('sf', 'Games as', [['all', 'All games'], ['w', 'As White'], ['b', 'As Black']], sideFilter, v => sideFilter = v));
  if (!list.length) return box.replaceChildren(top, head, h('p', { class: 'card' }, `No reviewed games as ${sideFilter === 'w' ? 'White' : 'Black'} yet.`));
  if (!box.firstChild) box.replaceChildren(top);
  const ph = {}, at = sideFilter;
  for (const p of await Promise.all(list.map(phasesOf))) for (const [k, [s, n]] of Object.entries(p)) { const t = ph[k] ||= [0, 0]; t[0] += s; t[1] += n; }
  if (at !== sideFilter || deeds || document.body.dataset.view !== 'progress') return;
  const sum = {}; for (const g of list) for (const [k, n] of Object.entries(g.themes || {})) if (R.THEMES[k]) sum[k] = (sum[k] || 0) + n;
  const themes = Object.entries(sum).sort((a, b) => b[1] - a[1]), avg = mean(list.map(g => g.acc[g.side] ?? 0)), wdl = r => list.filter(g => outcome(g) === r).length;
  const op = {}; for (const g of list) if (g.opening) (op[g.opening.slice(4).split(':')[0]] ||= []).push(g.acc[g.side] ?? 0);
  const phases = ['Opening', 'Middlegame', 'Endgame'].filter(p => ph[p]).map(p => [p, ph[p][0] / ph[p][1]]), chart = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), moves = pie(list);
  const stat = (v, l) => h('div', {}, h('strong', {}, v), h('span', {}, l));
  chart.id = 'trend'; chart.setAttribute('role', 'img'); chart.setAttribute('aria-label', 'Accuracy in each reviewed game, oldest first: ' + [...list].reverse().map(g => Math.round(g.acc[g.side] ?? 0) + '%').join(', '));
  box.replaceChildren(top, head,
    h('div', { class: 'hero' }, ring(avg, 'big'), h('div', {}, h('h3', {}, 'Average accuracy'), h('p', {}, `Across ${list.length} reviewed game${list.length > 1 ? 's' : ''}.`)),
      h('div', { class: 'stats' }, stat(`${wdl('Win')}–${wdl('Draw')}–${wdl('Loss')}`, 'wins, draws, losses'), h('div', {}, h('strong', {}, perGame(list, slips)), h('span', {}, 'big slips a game, on average')))),
    h('div', { class: 'cards' },
      themes[0] && h('section', { class: 'card focus' }, h('h3', {}, 'Work on this next'), h('p', { class: 'lead' }, R.THEMES[themes[0][0]].label), h('p', {}, `It happens ${one(themes[0][1] / list.length)} times a game on average. ${R.THEMES[themes[0][0]].tip}`)),
      card('trend', 'sky', 'Accuracy in each game', list.length > 1 ? h('div', { class: 'plot' }, chart, h('div', { id: 'trend-tip', class: 'tip', hidden: true })) : h('p', {}, 'Review one more game to compare them.')),
      moves && card('target', 'mint', 'All your moves', moves),
      card('phases', 'teal', 'Average accuracy by phase', hbars(phases, 'ok')),
      themes.length > 0 && card('bolt', 'coral', 'What costs you', h('p', {}, 'Your average per game.'), habitBars(list, themes.slice(0, 5), k => causeMoves(k, list)), h('small', {}, 'Select a cause to see the moves behind it.'), h('div', { id: 'cause-moves', role: 'status' })),
      Object.keys(op).length > 0 && card('book', 'butter', 'Your openings', h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Opening'), h('th', {}, 'Games'), h('th', {}, 'Average'))), h('tbody', {}, Object.entries(op).sort((x, y) => y[1].length - x[1].length).slice(0, 6).map(([n, v]) => h('tr', {}, h('td', {}, n), h('td', {}, String(v.length)), h('td', {}, Math.round(mean(v)) + '%'))))))));
  if (list.length > 1) trend(chart, list.slice(0, 30).reverse());
}
async function causeMoves(k, list) {
  const box = $('cause-moves'), book = await names, out = [];
  for (const g of list) {
    if (!g.themes?.[k]) continue;
    try { const rev = R.buildReview(R.parseGame(g.pgn), JSON.parse(g.evals), g.side, book); out.push([g, rev.recs.filter(r => r.color === g.side && r.theme === k)]); } catch (e) { console.warn('Skipped a saved game', e); }
    if (out.length === 20) break;
  }
  if (!box.isConnected) return;
  box.closest('.cards').classList.add('open');
  box.replaceChildren(h('h4', {}, R.THEMES[k].label), ...out.filter(([, l]) => l.length).map(([g, l]) => h('div', { class: 'from' }, h('span', {}, `${g.side === 'w' ? g.black : g.white}${g.date ? ', ' + g.date : ''}`), h('div', { class: 'row' }, l.map(r => h('button', { class: 'move', onclick: async () => { await reopen(g); if (S) { openTypes('theme', g.side, k); S.types.sel = r.ply; goTo(r.ply); } } }, numbered(r), ' ', mark(r.rating)))))));
}
function trend(svg, list) {
  const W = svg.parentNode.clientWidth, H = 200, L = 40, vals = list.map(g => g.acc[g.side] ?? 0), lo = Math.max(0, Math.floor((Math.min(...vals) - 5) / 20) * 20), tip = $('trend-tip');
  const x = i => L + 8 + i / (list.length - 1) * (W - L - 56), y = v => 12 + (100 - v) / (100 - lo) * (H - 28), NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, s) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (s) e.textContent = s; svg.append(e); return e; };
  svg.replaceChildren(); svg.setAttribute('height', H);
  for (let v = lo; v <= 100; v += 20) { el('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'grid' }); el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v + '%'); }
  el('polyline', { points: vals.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: 'trend' });
  const dots = vals.map((v, i) => el('circle', { cx: x(i), cy: y(v), r: 5, class: 'dot' }));
  el('text', { x: x(vals.length - 1) + 10, y: y(vals.at(-1)) + 4, class: 'last' }, Math.round(vals.at(-1)) + '%');
  const near = e => Math.max(0, Math.min(list.length - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - x(0)) / ((x(1) - x(0)) || 1))));
  svg.onpointermove = e => { const i = near(e), g = list[i]; dots.forEach((d, k) => d.setAttribute('r', k === i ? 8 : 5)); tip.hidden = false; tip.textContent = `${Math.round(vals[i])}%, ${g.white} vs ${g.black}`; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x(i) - tip.offsetWidth / 2)) + 'px'; tip.style.top = (y(vals[i]) > 70 ? y(vals[i]) - 52 : y(vals[i]) + 14) + 'px'; };
  svg.onpointerleave = () => { tip.hidden = true; dots.forEach(d => d.setAttribute('r', 5)); };
  svg.onclick = e => reopen(list[near(e)]);
}
const themeBars = (list, tips = true, pick) => h('ul', { class: 'bars' }, list.map(([k, n]) => h('li', {}, h('div', {}, pick ? h('button', { class: 'link', id: 'cause-' + k, onclick: () => pick(k) }, R.THEMES[k].label) : h('span', {}, R.THEMES[k].label), h('span', {}, `${n}×`)), h('i', { style: `width:${n / list[0][1] * 100}%` }), tips && h('p', {}, R.THEMES[k].tip))));

/* ---------- Analysis ---------- */
const slim = e => ({ depth: e.depth, gap: e.gap, lines: e.lines.map(l => ({ ...l, pv: l.pv.slice(0, 8) })) });
const hash = s => { let a = 5381, b = 52711; for (const c of s) { a = a * 33 ^ c.charCodeAt(0); b = b * 31 ^ c.charCodeAt(0); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
let run = null;  // the analysis in progress or finished for the game in the form
// One line per position is about 2.5 times faster than two. A second line is only needed where the engine's own move was played, to see if it was the only good one.
function prepare(game, depth) {
  const eng = engine, speedKey = String(depth), key = speedKey + ' ' + game.start + game.moves.map(m => m.uci).join('');
  if (run?.key === key && !run.failed) return run;
  run?.abort.abort();
  const me = run = { key, abort: new AbortController(), n: 0, total: game.moves.length + 1, tick() {} }, signal = me.abort.signal;
  me.done = (async () => {
    const [book] = await Promise.all([names, eng.start()]), fens = [game.start, ...game.moves.map(m => m.after)], last = R.lastBookMove(game.moves, book);
    const evals = [], first = [], again = new Map();
    me.eta = new Estimate(fens.map((f, i) => cost(f, depth, { theory: i <= last, last: !!R.terminal(f) })), eng.workers.length, depth, prefs.get().speed?.[speedKey]);
    const caps = { 12: 1500, 18: 5000, 22: 15000 };
    const recheck = k => {
      if (again.has(k) || !first[k].depth) return;
      me.eta.recheck(k);
      again.set(k, eng.analyse(fens[k], { depth: Math.max(18, depth + 2), ms: PHONE && depth === 12 ? 1200 : Math.max(2500, caps[depth] / 2), lines: 1, signal }).then(e => {
        if (e.depth >= first[k].depth) evals[k] = { ...e, gap: e.lines[0].pv[0] === first[k].lines[0].pv[0] ? first[k].gap : 0 };
        me.eta.redone(k, e.took); me.last = { i: k, e, again: true }; me.tick();
      }));
      again.get(k).catch(() => {});
    };
    // A swing means either a real mistake or a search that stopped too early. Look deeper on both sides of each swing before blaming a move.
    const judge = i => {
      if (!first[i] || !first[i + 1]) return;
      const [x, y] = [first[i], first[i + 1]].map(e => e.lines[0]), mates = (x.mate == null) !== (y.mate == null) && x.pv[0] !== game.moves[i].uci && Math.abs(x.cp ?? y.cp) < 1000;
      me.eta.judge(i);
      const sure = [x, y].map(R.winPct); if (Math.min(...sure) > 96 || Math.max(...sure) < 4) me.eta.settled(i + 1);
      if (mates || Math.abs(R.winPct(x) - R.winPct(y)) >= 4.5) { recheck(i); recheck(i + 1); }
    };
    await Promise.all(fens.map(async (f, i) => {
      signal.throwIfAborted();
      let e = R.terminal(f), ms = 0;
      if (!e) {
        const m = game.moves[i], theory = i <= last;
        e = await eng.analyse(f, { depth: theory ? Math.min(12, depth) : depth, ms: caps[depth], lines: 1, signal });
        ms = e.took;
        if (m && !theory && m.legal > 1 && !m.recapture && e.lines[0].pv[0] === m.uci) {
          const two = await eng.analyse(f, { depth: 12, ms: 1500, lines: 2, urgent: true, signal }), w = two.lines.map(l => R.pov(R.winPct(l), m.color));
          ms += two.took;
          e.gap = two.lines[0].pv[0] === m.uci && w.length > 1 ? w[0] - w[1] : 0;
        }
      }
      me.n++; me.eta.done(i, ms); me.last = { i, e };
      evals[i] = first[i] = e;
      if (i) judge(i - 1);
      if (i < game.moves.length) judge(i);
      me.tick();
    }));
    await Promise.all(again.values());
    R.settle(game.moves, evals);
    const old = prefs.get(), was = old.speed?.[speedKey];
    prefs.set({ ...old, speed: { ...old.speed, [speedKey]: was ? (was + me.eta.learned) / 2 : me.eta.learned } });
    return evals.map(slim);
  })();
  me.done.catch(() => { me.failed = true; });
  return me;
}
let headStart;
function prepareSoon() { clearTimeout(headStart); headStart = setTimeout(() => { if (picked && document.body.dataset.view === 'home') prepare(picked, +$('depth').value); }, 400); }
function wheel(f) {
  const p = Math.min(99, Math.round(f * 100)), w = $('wheel');
  w.style.setProperty('--p', Math.max(8, p)); w.setAttribute('aria-valuenow', p); $('wheel-pct').textContent = p + '%';
}
// The engine thinking aloud: one short line at a time, typed out, always about a position it has just looked at.
function mutter(r, game, signal) {
  const box = $('mutter'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let said = null, timer;
  const line = ({ i, e, again }) => {
    const m = game.moves[i], l = e.lines[0]; if (!m) return 'That’s the final position. Looking back over the game…';
    const pv = R.play(m.before, l.pv.slice(0, 3)).map(x => mv(x.san)), at = `${m.no}${m.color === 'w' ? '.' : '…'} ${mv(m.san)}`, ev = R.evalText(l);
    if (!pv.length) return `${at}…`;
    if (again) return `Going deeper on ${at}… ${pv.join(' ')} (${ev})`;
    return l.pv[0] === m.uci ? `${at}… yes, I’d play that. ${pv[1] ? `Then ${pv.slice(1).join(' ')} ` : ''}(${ev})` : `${at}… what about ${pv.join(' ')}? (${ev})`;
  };
  const type = (t, n) => {
    if (signal.aborted) return;
    box.replaceChildren(figures(still ? t : t.slice(0, n)));
    timer = !still && n < t.length ? setTimeout(type, 16, t, n + 1) : setTimeout(next, still ? 1500 : 450);
  };
  const next = () => { if (signal.aborted) return; if (r.last && r.last !== said) { said = r.last; type(line(said), 1); } else timer = setTimeout(next, 120); };
  type('Setting up the board…', 1);
  return () => { clearTimeout(timer); };
}
const gameKey = v => hash(v.recs.map(m => m.uci).join(' ') + v.white + v.black + v.date);
async function analyse() {
  if (!picked) return;
  clearTimeout(headStart);
  const game = picked, who = side(), depth = +$('depth').value;
  prefs.set({ ...prefs.get(), player: $('player').value.trim(), [PHONE ? 'phoneDepth' : 'depth']: depth });
  job?.abort(); const me = job = new AbortController();
  $('busy-note').textContent = ''; wheel(0);
  const r = prepare(game, depth);
  $('busy-note').textContent = ''; $('busy-title').textContent = `${game.white} vs ${game.black}`;
  let far = 0;  // new second looks can add work; the wheel still never turns back
  r.tick = () => { if (job === me && !me.signal.aborted) wheel(far = Math.max(far, r.eta ? r.eta.finished : 0)); };
  const hush = mutter(r, game, me.signal);
  const beat = setInterval(r.tick, 1000);
  r.tick(); view('busy');
  try {
    const evals = await r.done.finally(() => { clearInterval(beat); hush(); });
    if (me.signal.aborted) return;
    const rev = R.buildReview(game, evals, who, await names);
    open(rev, depth);
    const ok = await store.save({ v: 2, id: hash(game.moves.map(m => m.uci).join(' ') + game.white + game.black + game.date), created: Date.now(), white: game.white, black: game.black, result: game.result, date: game.date, side: who, opening: rev.opening, acc: rev.acc, counts: rev.counts, themes: rev.themes, phases: phaseTotals(rev), depth, pgn: game.pgn, evals: JSON.stringify(evals) });
    if (who !== 'wb' && !isExample(game)) { const id = gameKey(rev); Deeds.earn('review', id); if (rev.acc[who] >= 90) Deeds.earn('sharp', id); Deeds.applied(game.moves.map(m => m.san), who, id); }
    if (!ok && S?.rev === rev) { S.unsaved = true; render(); }
  } catch (e) {
    if (me.signal.aborted) return;
    me.abort(); view('home'); msg(e.message, true);
  }
}
async function reopen(g) {
  try { open(R.buildReview(R.parseGame(g.pgn), JSON.parse(g.evals), g.side, await names), g.depth, g.engine); engine.start().catch(() => {}); }
  catch (e) { console.error(e); view('home'); msg('That saved review couldn’t be opened. Paste the game again to redo it.', true); }
}

/* ---------- Review ---------- */
function open(rev, depth) {
  S = { rev, depth, tab: 'overview', ply: rev.recs.length - 1, stop: -1, quiz: null, types: { by: 'rating', who: rev.side === 'wb' ? 'both' : rev.side, sel: null }, branch: [], live: null, flip: rev.side === 'b', seen: new Set(), coach: {}, q: '' };
  view('review');
  ground ||= follow(Sound.listen(Chessground($('board'), { movable: { free: false, showDests: true, events: { after: dropped } }, premovable: { enabled: false }, drawable: { brushes: BRUSHES }, animation: { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 180 } })), $('panel'));
  render(); ground.redrawAll();
}
const fenNow = () => S.branch.at(-1)?.after ?? (S.ply < 0 ? S.rev.start : S.rev.recs[S.ply].after);
const evalNow = () => S.branch.length ? S.live : S.rev.evals[S.ply + 1];
const curStop = () => S.rev.recs[S.rev.stops[S.stop]];
// The position the panel talks about. Stepping back through the game from there leaves the question or the chosen move open.
const base = () => S.quiz ? curStop().ply - 1 : S.tab === 'types' ? S.types.sel : null, away = () => !S.branch.length && base() != null && S.ply !== base();
const lookingBack = text => { const r = S.rev.recs[S.ply]; return [h('h2', {}, r ? [numbered(r) + ' ', mark(r.rating)] : 'Starting position'), h('p', {}, S.ply < base() ? 'You’re looking at an earlier move.' : 'You’re looking at a later move.', ' Step with the arrows, or go straight back.'), h('div', { class: 'acts' }, btn('to-base', text, () => goTo(base()), 'main'))]; };

function stopLive() { if (S.worst) { S.worst.ab.abort(); clearTimeout(S.worst.timer); S.worst = null; } S.abort?.abort(); S.abort = null; S.live = null; }
function goTo(ply) { stopLive(); S.branch = []; S.quiz = S.tab === 'guided' ? S.quiz : null; S.ply = Math.max(-1, Math.min(S.rev.recs.length - 1, ply)); render(); }
function setBranch(moves) { S.branch = moves; stopLive(); if (moves.length) live(); render(); }
async function live() {
  const me = S, fen = fenNow(), ab = S.abort = new AbortController(), show = e => { if (S === me && !ab.signal.aborted) { S.live = e; bar(); liveLine(); arrows(); } };
  const t = R.terminal(fen);
  if (t) { S.live = t; return t; }
  try {
    await engine.start();
    const e = await engine.analyse(fen, { depth: Math.max(16, S.depth), ms: 3000, urgent: true, signal: ab.signal, onInfo: show });
    show(e); return ab.signal.aborted ? null : e;
  } catch (e) { if (S === me && !ab.signal.aborted) { S.liveError = e.message; liveLine(); } return null; }
}
function dropped(from, to) {
  const c = new Chess(fenNow()), p = c.get(from);
  if (p?.type === 'p' && '18'.includes(to[1])) {
    const box = $('promo'); box.hidden = false;
    box.replaceChildren(...['q', 'r', 'b', 'n'].map(t => btn('promo-' + t, R.NAME[t][0].toUpperCase() + R.NAME[t].slice(1), () => { box.hidden = true; made(from, to, t); })));
    $('promo-q').focus(); return;
  }
  made(from, to);
}
async function made(from, to, promotion) {
  const c = new Chess(fenNow()), m = c.move({ from, to, promotion });
  if (S.quiz?.phase === 'ask') return tryAnswer(m);
  if (!S.branch.length && S.rev.recs[S.ply + 1]?.uci === m.lan) return goTo(S.ply + 1);
  setBranch([...S.branch, m]);
}

/* Guided review */
const narrow = () => innerWidth < 720;
function startStop(i) {
  S.tab = 'guided'; S.stop = i; S.branch = []; stopLive();
  if (i >= S.rev.stops.length) { S.quiz = null; S.ply = S.rev.recs.length - 1; return render(); }
  S.ply = S.rev.stops[i] - 1; S.quiz = { phase: 'ask', hint: 0, tries: [] };
  if (S.rev.side === 'wb') S.flip = curStop().color === 'b';
  render(); if (narrow()) scrollTo(0, 0);
}
async function tryAnswer(m) {
  const rec = curStop(), q = S.quiz, best = rec.E.lines[0];
  S.branch = [m]; stopLive(); q.phase = 'checking'; render();
  const known = rec.E.lines.find(l => l.pv[0] === m.lan);
  let e = await live();
  if (S.quiz !== q || q.phase !== 'checking') return;
  if (!e) { q.phase = 'ask'; S.branch = []; q.note = 'The engine couldn’t check that move. Try it again.'; return render(); }
  const wb = R.pov(R.winPct(best), rec.color), wa = R.pov(R.winPct(known || e.lines[0]), rec.color), loss = m.lan === best.pv[0] ? 0 : wb - wa;
  if (loss < 5) {
    q.phase = 'done'; q.solved = m.lan === best.pv[0] ? `${mv(m.san)} is the engine’s top choice.` : `${mv(m.san)} works too. The engine’s first pick is ${mv(R.san(rec.before, best.pv[0]))}, the green arrow. Yours is the faint blue one.`;
    // Back to the question's position, so both moves can be seen side by side.
    if (m.lan !== best.pv[0]) { q.mine = m.lan; S.branch = []; }
    S.seen.add(rec.ply); passed(rec, true); Sound.win($('board'));
  } else {
    q.phase = 'wrong';
    q.note = m.lan === rec.uci ? 'That’s the move from the game.' : `${mv(m.san)} doesn’t solve it. ` + R.explain(rec.before, m.lan, rec.E, e, R.voice(rec.color, S.rev.side, S.rev)).why;
  }
  render();
}
// The question once more, as if it had never been answered.
function afresh() { S.ply = curStop().ply - 1; S.quiz = { phase: 'ask', hint: 0, tries: [] }; setBranch([]); if (narrow()) scrollTo(0, 0); }
function reveal() { S.quiz.phase = 'done'; S.quiz.solved = ''; S.seen.add(curStop().ply); passed(curStop()); S.branch = []; stopLive(); render(); lift(); }
// A big moment gone through earns points once, more when the better move was found, and again when it was the last one of the game.
function passed(rec, found) { if (isExample(S.rev)) return; const id = gameKey(S.rev), k = `${id}.${rec.ply}`; if (found) Deeds.earn('found', k); Deeds.earn('moment', k); if (S.rev.stops.every(p => S.seen.has(p))) Deeds.earn('through', id); }
// On a phone, slide the tabs away once there's something to read, so the board and the coach's box fill the screen.
function lift() { if (narrow()) scrollTo(0, document.querySelector('.stage').parentNode.offsetTop + document.querySelector('.gamehead').offsetHeight); }

const mark = r => h('span', { class: 'r r-' + r, title: R.RATINGS[r].label }, R.RATINGS[r].sym);
const numbered = r => `${r.no}${r.color === 'w' ? '.' : '…'} ${mv(r.san)}`;
function pvLine(label, fen, moves, ply) {
  const ms = R.play(fen, moves), shown = S.branch;
  return h('div', { class: 'line' }, h('span', {}, label), ms.map((m, i) => h('button', { id: `pv-${label.slice(0, 4)}-${i}`,
    'aria-current': shown.length === i + 1 && shown.at(-1).after === m.after || null,
    onclick: () => { S.ply = ply; setBranch(ms.slice(0, i + 1)); } }, (m.color === 'w' || !i ? m.before.split(' ')[5] + (m.color === 'w' ? '. ' : '… ') : '') + m.san)));
}
function odds(rec) {
  const row = (l, v, c) => [h('span', {}, l), h('span', {}, h('i', { class: c, style: `width:${v}%` })), h('b', {}, Math.round(v) + '%')];
  return h('div', { class: 'odds', role: 'group', 'aria-label': 'Winning chances' }, row('Before', rec.wb), row(`After ${mv(rec.san)}`, rec.wa, 'after'));
}
// The teacher's box: why the move was good or bad, what to do instead, and a way to the other moves with the same cause.
function lesson(rec, brief) {
  if (!brief && S.worst?.rec === rec) return worstBox();
  const kind = R.RATINGS[rec.rating], v = R.voice(rec.color, S.rev.side, S.rev), pt = R.point(rec), name = { inaccuracy: 'an inaccuracy', mistake: 'a mistake', blunder: 'a blunder' }[rec.rating];
  const icon = h('span', { class: 'chip', 'aria-hidden': 'true' }); icon.innerHTML = $('knight').outerHTML.replace(' id="knight"', '');
  const why = kind.bad ? rec.why
    : rec.rating === 'book' ? `Known theory${S.rev.opening ? ' in the ' + S.rev.opening.slice(4) : ''}.${pt ? ` ${pt}.` : ''}`
    : rec.rating === 'forced' ? 'It was the only legal move, so there was nothing to choose.'
    : rec.rating === 'good' ? `${pt ? pt + '.' : 'A solid move.'} It keeps the position healthy, though the engine slightly prefers ${mv(R.san(rec.before, rec.E.lines[0].pv[0]))}, the green arrow.` : R.praise(rec);
  const same = kind.bad ? S.rev.recs.filter(r => r.color === rec.color && r.theme === rec.theme).length : 0, theme = R.THEMES[rec.theme];
  return h('section', { class: 'lesson ' + (kind.bad ? 'off' : 'on'), 'aria-label': 'Coach' },
    h('h3', {}, icon, h('span', {}, h('small', {}, brief ? `Coach on ${numbered(rec)}` : 'Coach'), kind.bad ? `Why ${mv(rec.san)} is ${name}` : rec.rating === 'forced' ? `${mv(rec.san)} was forced` : rec.rating === 'book' ? `Why ${mv(rec.san)} is played` : `Why ${mv(rec.san)} is ${rec.rating === 'great' ? 'a great move' : rec.rating === 'best' ? 'the best move' : 'a good move'}`)),
    h('p', { class: 'why' }, why),
    rec.better && h('p', { class: 'fix' }, h('b', {}, `${v.subj === 'You' ? 'Play this instead' : 'Better was'}: `), rec.better),
    kind.bad && !brief && h('p', { class: 'fix' }, h('b', {}, 'Remember: '), rec.tip || theme.tip),
    kind.bad && rec.A.lines[0].pv.length > 0 && h('div', { class: 'acts' }, btn('worst-' + rec.ply, S.rev.side === rec.color ? 'Show the worst outcome' : 'Show how it gets punished', () => { if (S.tab === 'overview') { S.tab = 'moves'; S.ply = rec.ply; narrow() && scrollTo(0, 0); } showWorst(rec); }, 'main')),
    kind.bad && !(S.tab === 'types' && S.types.by === 'theme') && btn('same-' + rec.ply, same > 1 ? `${theme.label}: see all ${same}` : `Filed under ${theme.label}`, () => openTypes('theme', rec.color, rec.theme), 'link'));
}
// "What if my opponent plays it right?": best play from the bad move, on the board, one move at a time, then the coach sums up.
async function showWorst(rec) {
  stopLive(); S.branch = [];
  const me = S, w = S.worst = { rec, ab: new AbortController(), step: 0, out: null }, played = R.play(rec.before, [rec.uci])[0]; S.branch = [played]; S.live = rec.A; render(); lift();
  let line = rec.A.lines[0];
  try {
    await engine.start();
    const e = await engine.analyse(rec.after, { depth: 20, ms: 2500, lines: 1, urgent: true, signal: w.ab.signal }), l = e.lines[0];
    // A longer look is used only if it agrees that the move was bad.
    if (l.pv.length >= 3 && R.pov(R.winPct(l), rec.color) < rec.wb - 3) line = l;
  } catch (e) { if (w.ab.signal.aborted) return; }
  if (S !== me || S.worst !== w) return;
  const foe = rec.color === 'w' ? 'b' : 'w', mine = S.rev.side === rec.color, n = foe === 'w' ? 'White' : 'Black';
  w.out = R.outcome(rec, line, R.voice(rec.color, S.rev.side, S.rev), mine ? { subj: 'Your opponent', poss: 'your opponent’s' } : S.rev.side === foe ? { subj: 'You', poss: 'your' } : { subj: n, poss: n + '’s' });
  w.played = played; w.eval = { lines: [{ ...line, pv: [] }] };
  worstStep(1, true); lift();
}
function worstStep(k, go) {
  const w = S.worst; clearTimeout(w.timer);
  w.step = k; w.seen = Math.max(w.seen || 0, k); w.going = !!go && k < w.out.moves.length;
  S.branch = [w.played, ...w.out.moves.slice(0, k)]; S.live = w.eval; render();
  if (w.going) w.timer = setTimeout(() => S?.worst === w && worstStep(k + 1, true), 1700);
}
function worstBox() {
  const w = S.worst, { rec, out } = w, mine = S.rev.side === rec.color, back = () => { stopLive(); S.branch = []; render(); };
  const icon = h('span', { class: 'chip', 'aria-hidden': 'true' }); icon.innerHTML = $('knight').outerHTML.replace(' id="knight"', '');
  const title = t => h('h3', {}, icon, h('span', {}, h('small', {}, `Coach, after ${numbered(rec)}`), t));
  if (!out) return h('section', { class: 'lesson off' }, title('Finding the best reply…'));
  const n = out.moves.length, end = w.step === n;
  return h('section', { class: 'lesson off', 'aria-label': 'Coach', 'aria-live': 'polite' }, title(end ? 'Where it leads' : mine ? 'If your opponent plays it right' : 'How it gets punished'),
    h('div', { class: 'line' }, out.moves.map((m, i) => h('button', { id: 'worst-m' + i, 'aria-current': i === w.step - 1 || null, onclick: () => worstStep(i + 1) }, (m.color === 'w' || !i ? m.before.split(' ')[5] + (m.color === 'w' ? '. ' : '… ') : '') + m.san))),
    end ? [h('p', { class: 'fix' }, h('b', {}, 'How we got here: '), out.how), h('p', { class: 'why' }, h('b', {}, 'Why it’s bad: '), out.why), rec.better && h('p', { class: 'fix' }, h('b', {}, 'What avoids it: '), rec.better)]
      : h('p', { class: 'why' }, out.notes[w.step - 1]),
    h('div', { class: 'acts' }, end ? btn('worst-again', 'Play it again', () => worstStep(1, true)) : w.going ? btn('worst-pause', 'Pause', () => worstStep(w.step)) : btn('worst-go', 'Continue', () => worstStep(w.step + 1, true), 'main'), btn('worst-back', `Back to ${mv(rec.san)}`, back)));
}
function moment(rec) {
  if (S.worst?.rec === rec) return [worstBox()];
  const poss = R.voice(rec.color, S.rev.side, S.rev).poss;
  return [lesson(rec), pvLine('Best line', rec.before, rec.E.lines[0].pv, rec.ply - 1), rec.A.lines[0].pv.length > 0 && pvLine('What the game move allows', rec.before, [rec.uci, ...rec.A.lines[0].pv], rec.ply - 1),
    h('p', { class: 'cap' }, `${poss[0].toUpperCase() + poss.slice(1)} winning chances`), odds(rec)];
}
function guided() {
  const { stops, recs } = S.rev;
  if (!stops.length) return [h('h2', {}, 'Nothing to fix here'), h('p', {}, 'The engine found no inaccuracies, mistakes or blunders on your side. Step through all the moves to see how the game went.'), btn('see-moves', 'Show all moves', () => tab('moves'), 'main')];
  const strip = h('div', { class: 'stops', role: 'group', 'aria-label': 'Key moments' }, stops.map((p, i) => h('button', { id: 'stop-' + i, 'aria-current': i === S.stop || null, class: S.seen.has(p) ? 'seen' : null, 'aria-label': `Move ${recs[p].no}, ${R.RATINGS[recs[p].rating].label}`, onclick: () => startStop(i) }, `${recs[p].no}${recs[p].color === 'w' ? '' : '…'} `, mark(recs[p].rating))));
  if (S.stop >= stops.length) {
    const top = Object.entries(S.rev.themes).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return [strip, h('h2', {}, 'Take these into your next game'), themeBars(top), h('div', { class: 'acts' }, btn('again', 'Go through them again', () => startStop(0)), btn('another', 'Review another game', () => leave(), 'main'), btn('to-progress', 'See how I play', () => { deeds = false; leave('progress'); }))];
  }
  if (away()) return [strip, lookingBack(S.quiz.phase === 'done' ? `Back to move ${curStop().no}` : 'Back to the question')];
  const rec = curStop(), q = S.quiz, v = R.voice(rec.color, S.rev.side, S.rev), bestU = rec.E.lines[0].pv[0], last = S.stop === stops.length - 1;
  const next = btn('next-stop', last ? 'Finish' : 'Next moment', () => startStop(S.stop + 1), 'main');
  const head = h('h2', {}, `Move ${rec.no}: ${v.subj} played ${mv(rec.san)} `, mark(rec.rating));
  if (q.phase === 'done') return [strip, head, q.solved && h('p', { class: 'verdict' }, q.solved), moment(rec), liveBox(), h('div', { class: 'acts stick' }, next, !S.worst && btn('back-pos', 'Back to the position', afresh)), coach(rec)];
  const piece = new Chess(rec.before).get(bestU.slice(0, 2)).type;
  // The question first, in big letters, beside what the move cost. The small line holds the details, or what the coach has to say about a try.
  const you = v.subj === 'You', from = Math.round(rec.wb), to = Math.round(rec.wa);
  return [strip,
    h('div', { class: 'solve' }, h('div', { class: 'fell', role: 'img', 'aria-label': `${v.poss[0].toUpperCase() + v.poss.slice(1)} chances of winning fell from ${from}% to ${to}%` }, h('span', {}, 'Chances of winning'), h('div', {}, h('b', {}, from + '%'), h('i', {}, '→'), h('b', { class: 'to' }, to + '%'))),
      h('h2', {}, h('span', {}, 'Solve: '), `what could ${you ? 'you' : v.subj} have done better?`)),
    q.phase === 'checking' ? h('p', { class: 'verdict' }, `Checking ${mv(S.branch[0].san)}…`) : q.note ? h('p', { class: 'verdict' + (q.phase === 'wrong' ? ' lesson off' : '') }, q.note) : q.hint ? h('p', { class: 'verdict' }, q.hint > 1 ? `Move the ${R.NAME[piece]} on ${bestU.slice(0, 2)}.` : `Look for a ${R.NAME[piece]} move.`)
      : h('p', { class: 'ask' }, `On move ${rec.no}, ${you ? 'you' : v.subj} played ${mv(rec.san)} `, mark(rec.rating), rec.spent != null && h('span', { class: 'wide' }, ` in ${Math.round(rec.spent)} seconds`), `, the red arrow. Play a better move for ${rec.color === 'w' ? 'White' : 'Black'} on the board.`),
    h('div', { class: 'acts' }, q.phase === 'wrong' ? btn('retry', 'Try again', () => { q.phase = 'ask'; q.note = ''; setBranch([]); }, 'main') : btn('hint', q.hint ? 'Another hint' : 'Hint', () => { q.hint++; q.note = ''; render(); }), btn('show', 'Show me', reveal), S.seen.has(rec.ply) ? btn('skip', last ? 'Finish' : 'Next moment', () => startStop(S.stop + 1), 'quiet') : last ? null : btn('skip', 'Skip', () => startStop(S.stop + 1), 'quiet'))];
}

/* Moves by type: the same moves as All moves, sorted into groups */
function openTypes(by, who, focus) {
  S.tab = 'types'; S.quiz = null; S.types = { by, who, focus };
  const first = typeGroups().find(g => g.key === focus)?.list[0];
  S.types.sel = first?.ply ?? null; S.branch = []; stopLive();
  if (first) S.ply = first.ply;
  render(); $('grp-' + focus)?.scrollIntoView({ block: 'start' });
}
function typeGroups() {
  const { by, who, focus } = S.types, list = S.rev.recs.filter(r => who === 'both' || r.color === who);
  const defs = by === 'rating' ? R.RATINGS : R.THEMES, of = r => by === 'rating' ? r.rating : r.theme;
  return Object.entries(defs).map(([key, d]) => ({ key, ...d, list: list.filter(r => of(r) === key) })).filter(g => g.list.length && (by === 'rating' || g.key === focus));
}
function typesTab() {
  // Your own moves, from the best to the worst. A link from the overview can bring up the opponent's, or the moves with one cause.
  const t = S.types, me = S.rev.side, own = me === 'wb' ? 'both' : me, home = t.by === 'rating' && t.who === own, whose = t.who === own ? '' : t.who === 'both' ? 'Both sides' : me === 'wb' ? (t.who === 'w' ? 'White’s moves' : 'Black’s moves') : 'Your opponent’s moves', groups = typeGroups();
  return [!home && h('div', { class: 'only' }, whose && h('p', {}, whose), btn('ty-home', me === 'wb' ? 'Show all moves' : 'Show all your moves', () => { S.types = { by: 'rating', who: own, sel: null }; S.branch = []; stopLive(); render(); }, 'link')),
    !groups.length && h('p', {}, 'No moves here.'),
    groups.map(g => { const r = g.list.find(r => r.ply === t.sel); return h('section', { class: 'group', id: 'grp-' + g.key },
      h('h3', {}, g.sym && mark(g.key), g.label, h('small', {}, `${g.list.length} move${g.list.length > 1 ? 's' : ''}`)),
      h('div', { class: 'row' }, g.list.map(m => h('button', { id: 'ty-' + m.ply, class: 'move', 'aria-current': m === r || null, onclick: () => { t.sel = m.ply; goTo(m.ply); } }, numbered(m), t.by === 'theme' && [' ', mark(m.rating)]))),
      r && h('div', { class: 'detail' }, away() ? h('div', { class: 'back-there' }, lookingBack(`Back to ${numbered(r)}`)) : null, about(r), liveBox(), S.branch.length && !S.worst ? btn('back-pos', 'Back to the position', () => goTo(r.ply)) : null, coach(r))); })];
}
const about = r => R.RATINGS[r.rating].bad ? moment(r) : [lesson(r), pvLine('Best line', r.before, r.E.lines[0].pv, r.ply - 1)];

/* Overview */
function overview() {
  const { rev } = S, both = rev.side === 'wb', me = both ? 'w' : rev.side, foe = me === 'w' ? 'b' : 'w', nm = { w: rev.white, b: rev.black };
  const mine = rev.recs.filter(r => rev.side.includes(r.color)), n = rev.stops.length, bad = mine.filter(r => R.RATINGS[r.rating].bad);
  const byPhase = c => { const t = phaseTotals(rev, c); return ['Opening', 'Middlegame', 'Endgame'].filter(p => t[p]).map(p => [p, t[p][0] / t[p][1]]); };
  const great = mine.filter(r => r.rating === 'great').slice(0, 4), themes = Object.entries(rev.themes).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const avg = l => l.reduce((a, r) => a + r.spent, 0) / l.length, tb = bad.filter(r => r.spent != null), tg = mine.filter(r => r.spent != null && !bad.includes(r));
  const worst = [...bad].sort((a, b) => b.loss - a.loss)[0], score = rev.acc[me] ?? 0;
  const verdict = both ? 'Both sides at a glance' : score >= 90 ? 'You played a sharp game' : score >= 78 ? 'Solid, with a few slips' : score >= 60 ? 'A scrappy one, with clear things to fix' : 'A tough game with plenty to learn from';
  const who = (c, cls) => h('div', { class: 'who' }, ring(rev.acc[c], cls), h('span', {}, h('b', {}, c === me && !both ? 'You' : nm[c]), h('small', {}, 'accuracy')));
  const spot = h('div', { class: 'board' });
  if (worst) requestAnimationFrame(() => { const best = worst.E.lines[0].pv[0], g = Chessground(spot, { viewOnly: true, coordinates: false, fen: worst.before, orientation: S?.flip ? 'black' : 'white', drawable: { brushes: BRUSHES } }); g.setAutoShapes([{ orig: worst.uci.slice(0, 2), dest: worst.uci.slice(2, 4), brush: 'bad' }, { orig: best.slice(0, 2), dest: best.slice(2, 4), brush: 'best' }]); tint(g, spot.parentNode); });
  return [
    h('div', { class: 'hero' }, who(me, 'big'), who(foe, 'them'), h('div', { class: 'say' }, h('h2', {}, verdict),
      S.unsaved && h('p', { class: 'err' }, 'This review couldn’t be saved, so it will be gone when you leave the page.'),
      btn('begin', n ? `Start guided review, ${n} moment${n > 1 ? 's' : ''}` : 'Step through the moves', () => n ? startStop(0) : (S.ply = -1, tab('moves')), 'main'))),
    h('div', { class: worst ? 'cards' : 'cards solo' },
      worst && card('flag', 'coral', worst.loss >= 10 ? 'Where the game turned' : both ? 'The biggest slip' : 'Your biggest slip', h('div', { class: 'turn' }, spot, h('div', {}, lesson(worst, true)))),
      card('trend', 'sky', 'How the game went', (() => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.id = 'mini'; g.setAttribute('class', 'graph'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', 'Winning chances for White through the game'); g.onclick = pick; return g; })(), h('small', {}, 'White’s winning chances, move by move. Select a point to open that move.')),
      card('phases', 'teal', both ? 'White’s accuracy by phase' : 'Your accuracy by phase', hbars(byPhase(me), 'ok')),
      card('phases', 'sky', both ? 'Black’s accuracy by phase' : 'Opponent’s accuracy by phase', hbars(byPhase(foe), 'foe')),
      themes.length > 0 && card('bolt', 'coral', both ? 'What went wrong' : 'What cost you', themeBars(themes, true, k => openTypes('theme', both ? 'both' : me, k)), h('small', {}, 'Select a cause to see those moves on the board.')),
      card('list', 'teal', 'Move ratings', h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Rating'), h('th', {}, both ? 'White' : 'You'), h('th', {}, both ? 'Black' : 'Opponent'))),
        h('tbody', {}, Object.entries(R.RATINGS).filter(([k]) => rev.counts.w[k] || rev.counts.b[k]).map(([k, r]) => h('tr', {}, h('td', {}, h('button', { class: 'link', id: 'rate-' + k, onclick: () => openTypes('rating', rev.counts[me][k] && !both ? me : both ? 'both' : foe, k) }, mark(k), ' ' + r.label)),
          [me, foe].map(c => h('td', {}, rev.counts[c][k] ? h('button', { class: 'link', id: `rate-${k}-${c}`, 'aria-label': `${r.label}, ${c === me && !both ? 'you' : nm[c]}: ${rev.counts[c][k]}. Show on the board`, onclick: () => openTypes('rating', c, k) }, String(rev.counts[c][k])) : '0')))))), h('small', {}, 'Select a rating or a number to see those moves on the board.')),
      great.length > 0 && card('star', 'butter', both ? 'Best finds' : 'Your best finds', h('p', {}, 'Moves where every alternative was clearly worse.'), h('div', { class: 'row' }, great.map(r => btn('great-' + r.ply, numbered(r), () => { S.tab = 'moves'; goTo(r.ply); })))),
      tb.length > 0 && tg.length > 0 && card('clock', 'butter', both ? 'Time' : 'Your time', h('p', {}, `${both ? 'The weak moves took' : 'Your weak moves took you'} ${Math.round(avg(tb))} seconds on average, against ${Math.round(avg(tg))} for the rest.` + (avg(tb) < avg(tg) * .7 ? ' Slowing down at critical moments would help.' : '')))),
    h('div', { class: 'acts' }, drillFor(rev), btn('copy', 'Copy annotated PGN', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(annotated()); b.textContent = 'Copied'; } catch { b.textContent = 'Copying was blocked'; } }))];
}
// If the game followed one of the lines in Openings, offer to practice it.
function drillFor(rev) {
  const l = rev.side !== 'wb' && openings.match(rev.recs.map(r => r.san), rev.side);
  return l && btn('drill-it', `Practice the opening: ${l.name}`, () => { leave('openings'); openings.open(l.id); });
}
function annotated() {
  const nag = { great: '$1', inaccuracy: '$6', mistake: '$2', blunder: '$4' }, { rev } = S;
  const head = (rev.pgn.match(/^\[.*\]$/gm) || []).join('\n');
  const body = rev.recs.map((r, i) => `${r.color === 'w' ? r.no + '. ' : i === 0 || R.RATINGS[rev.recs[i - 1].rating].bad ? r.no + '... ' : ''}${r.san}${nag[r.rating] ? ' ' + nag[r.rating] : ''}${r.why ? ` { ${plain(r.why + ' ' + (r.better ? 'Better: ' + r.better : '')).trim()} }` : ''}`).join(' ');
  return `${head}\n\n${body} ${rev.result}`;
}

/* All moves */
function movesTab() {
  const { recs } = S.rev, rows = [], cell = r => h('button', { id: 'mv-' + r.ply, 'aria-current': r.ply === S.ply && !S.branch.length || null, onclick: () => goTo(r.ply) }, r.san, mark(r.rating));
  for (let i = 0; i < recs.length;) { const r = recs[i]; rows.push(h('span', {}, r.no + '.')); if (r.color === 'b') { rows.push(h('span', {}, '…'), cell(r)); i++; } else { rows.push(cell(r), recs[i + 1] ? cell(recs[i + 1]) : h('span')); i += 2; } }
  const r = recs[S.ply];
  return [h('div', { class: 'movelist' }, rows),
    S.branch.length && !S.worst ? [h('h2', {}, 'Your own line'), h('p', {}, S.branch.map(m => mv(m.san)).join(' ')), h('div', { class: 'acts' }, btn('undo', 'Undo move', () => setBranch(S.branch.slice(0, -1))), btn('back-game', 'Back to the game', () => setBranch([])))]
      : r ? [h('h2', {}, numbered(r) + ' ', h('span', { class: 'r r-' + r.rating }, R.RATINGS[r.rating].label)),
        about(r), coach(r)]
      : h('p', {}, 'Starting position. Use the arrow keys or the buttons to step through, or move a piece to try your own line.'),
    liveBox()];
}
const liveBox = () => S.branch.length && !S.worst ? h('div', { id: 'live' }) : null;
function liveLine() {
  const box = $('live'); if (!box) return;
  const e = S.live, fen = fenNow();
  box.replaceChildren(...(S.liveError ? [h('p', { class: 'err' }, S.liveError)] : !e ? [h('p', {}, 'Stockfish is looking…')] : [h('p', {}, 'From this position:')].concat(e.lines.map(l => h('p', {}, h('b', {}, R.evalText(l) + ' '), R.play(fen, l.pv.slice(0, 6)).map(m => mv(m.san)).join(' '))))));
}

/* Claude, given only what the engine found */
function coach(rec) {
  if (!sample) return null;
  const st = S.coach[rec.ply] ||= {};
  const ask = async ev => {
    ev.preventDefault();
    if (st.busy) return;
    const question = $('coach-q').value.trim() || 'Explain this moment: what was I likely missing, and what should I look for next time?', me = S;
    st.busy = true; st.text = 'Thinking…'; render();
    const line = (l, f) => `${R.evalText(l)}: ${R.play(f, l.pv).map(m => m.san).join(' ')}`;
    const prompt = `You are a friendly chess coach talking to a club player about one moment in a finished game. Answer their question in under 130 words of plain text, no markdown, no headings. Every tactical claim must follow from the engine lines below; if they don’t settle something, say so. Don’t invent variations.\n\nPosition before the move (FEN): ${rec.before}\nMoves so far: ${S.rev.recs.slice(0, rec.ply).map(numbered).join(' ')}\nMove played: ${rec.san} by ${rec.color === 'w' ? 'White' : 'Black'} (rated ${R.RATINGS[rec.rating].label}; winning chances ${Math.round(rec.wb)}% to ${Math.round(rec.wa)}%)\nThe player you are talking to ${S.rev.side === 'wb' ? 'is reviewing both sides' : 'played ' + (S.rev.side === 'w' ? 'White' : 'Black')}\nStockfish lines before the move (evaluations are from White’s side):\n${rec.E.lines.map(l => line(l, rec.before)).join('\n')}\nStockfish lines after the move:\n${rec.A.lines.map(l => line(l, rec.after)).join('\n')}\n${rec.why ? 'App’s own note: ' + rec.why + ' ' + rec.better : ''}\n\nQuestion: ${question}`;
    const show = t => { st.text = t; const a = $('coach-a'); if (S === me && a?.dataset.ply == rec.ply) a.replaceChildren(figures(t)); };
    try { show((await sample(plain(prompt), { onText: ({ text }) => show(text) })).text); }
    catch (e) { show(e?.code === 'rate_limited' ? 'You’ve reached your Claude limit for now. Try again later.' : e?.code === 'not_granted' ? 'Claude isn’t allowed on this page, so this question wasn’t sent.' : 'Claude couldn’t answer just now. Try again in a moment.'); }
    st.busy = false;
  };
  return h('div', { class: 'coach' }, h('form', { onsubmit: ask }, h('label', { for: 'coach-q' }, 'Ask Claude about this move'), h('input', { id: 'coach-q', placeholder: 'What was I missing?', autocomplete: 'off' }), h('button', { id: 'coach-go', type: 'submit' }, 'Ask')), h('p', { id: 'coach-a', class: 'answer', 'data-ply': rec.ply, role: 'status' }, st.text || ''));
}

/* Drawing */
function tab(t) { narrow() && scrollTo(0, 0); if (t === 'guided' && S.rev.stops.length) return startStop(S.stop < 0 ? 0 : S.stop); if (t === 'types') S.types = { by: 'rating', who: S.rev.side === 'wb' ? 'both' : S.rev.side, sel: null }; S.tab = t; S.quiz = null; S.branch = []; stopLive(); render(); }
function bar() {
  const e = evalNow(); if (!e) return;
  const w = R.winPct(e.lines[0]), b = $('bar');
  b.className = S.flip ? 'flip' : ''; b.firstElementChild.style.height = w + '%';
  b.setAttribute('aria-label', `Evaluation ${R.evalText(e.lines[0])}`); b.title = `Evaluation ${R.evalText(e.lines[0])}, from White’s side`;
}
function clock(c) {
  for (let i = S.ply; i >= 0; i--) if (S.rev.recs[i].color === c) { const t = S.rev.recs[i].left; return t == null ? '' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }
  return '';
}
function players() {
  const v = S.rev, name = c => { const n = v[c === 'w' ? 'white' : 'black']; return (v.side === c && /^(white|black|\?+|)$/i.test(n) ? prefs.get().player || 'You' : n) + (v[c + 'elo'] ? ` (${v[c + 'elo']})` : ''); };
  strips(h, $('top-player'), $('bottom-player'), { fen: fenNow(), flip: S.flip, names: { w: name('w'), b: name('b') }, more: { w: clock('w'), b: clock('b') } });
}
function gameTitle() {
  const v = S.rev, res = v.result === '*' ? '' : v.result.replaceAll('1/2', '½').replace('-', '–');
  $('game-title').replaceChildren(h('b', {}, `${v.white} vs ${v.black}`), h('small', {}, [res, v.opening?.slice(4), v.date].filter(Boolean).join(' · ')));
}
// Your own lines: the engine's best move for the position on the board, if you've switched the arrow on.
const exploring = () => S.branch.length > 0 && !S.worst && !(S.quiz && S.quiz.phase !== 'done');
function arrows() {
  const shapes = [], arrow = (u, brush) => shapes.push({ orig: u.slice(0, 2), dest: u.slice(2, 4), brush }), q = S.quiz;
  if (exploring()) { const u = bestArrow && S.live?.lines[0].pv[0]; if (u) arrow(u, 'best'); }
  if (S.worst?.out) { const m = S.branch.at(-1); arrow(m.lan, m.color === S.worst.rec.color ? 'best' : 'bad'); }
  if (!S.branch.length && !(q && away())) {
    if (q?.phase === 'done') { q.mine ? arrow(q.mine, 'mine') : arrow(curStop().uci, 'bad'); arrow(curStop().E.lines[0].pv[0], 'best'); }
    else if (q?.phase === 'ask') { arrow(curStop().uci, 'bad'); if (q.hint > 1) shapes.push({ orig: curStop().E.lines[0].pv[0].slice(0, 2), brush: 'best' }); }
    else if ((S.tab === 'moves' || S.tab === 'types') && S.ply >= 0) { const r = S.rev.recs[S.ply], bad = R.RATINGS[r.rating].bad, u = r.E.lines[0].pv[0]; if ((bad || r.rating === 'good') && u !== r.uci) { arrow(r.uci, bad ? 'slip' : 'mine'); arrow(u, 'best'); } }
  }
  ground.setAutoShapes(shapes);
  $('n-best').hidden = !exploring(); $('n-best').setAttribute('aria-pressed', String(bestArrow));
}
function drawBoard() {
  const fen = fenNow(), c = new Chess(fen), dests = new Map(), lm = S.branch.at(-1)?.lan ?? S.rev.recs[S.ply]?.uci, turn = c.turn() === 'w' ? 'white' : 'black';
  for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
  const q = S.quiz;
  const locked = q && (q.phase === 'checking' || q.phase === 'wrong' || q.phase === 'ask' && away());
  ground.set({ fen, orientation: S.flip ? 'black' : 'white', turnColor: turn, check: c.inCheck(), lastMove: lm ? [lm.slice(0, 2), lm.slice(2, 4)] : [], movable: { color: locked ? undefined : turn, dests: locked ? new Map() : dests } });
  arrows();
}
const miniGraph = () => $('mini') && graph($('mini'));
function graph(svg = $('graph')) {
  const W = svg.clientWidth, H = svg.clientHeight || 84; if (!W || !S) return;
  const { evals, recs, side } = S.rev, x = i => i / (evals.length - 1) * (W - 12) + 6, y = e => H - 4 - R.winPct(e.lines[0]) / 100 * (H - 8), NS = 'http://www.w3.org/2000/svg';
  const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  svg.replaceChildren(el('path', { fill: '#cfe8e4', d: `M0 ${H}L0 ${y(evals[0]).toFixed(1)}` + evals.map((e, i) => `L${x(i).toFixed(1)} ${y(e).toFixed(1)}`).join('') + `L${W} ${y(evals.at(-1)).toFixed(1)}L${W} ${H}Z` }),
    el('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, stroke: '#7fa6ae', 'stroke-dasharray': '3 4' }),
    el('line', { x1: x(S.ply + 1), x2: x(S.ply + 1), y1: 0, y2: H, stroke: '#ff5a36', 'stroke-width': 2 }),
    ...recs.filter(r => side.includes(r.color) && (r.rating === 'blunder' || r.rating === 'mistake')).map(r => el('circle', { cx: x(r.ply + 1), cy: y(evals[r.ply + 1]), r: 5, fill: r.rating === 'blunder' ? '#e0203c' : '#f08020', stroke: '#fff', 'stroke-width': 1.5 })));
}
function render() {
  document.body.dataset.tab = S.tab; document.body.dataset.quiz = S.quiz?.phase || ''; S.liveError = null; $('promo').hidden = true;
  const focus = document.activeElement?.id, list = document.querySelector('.movelist')?.scrollTop, typed = $('coach-q')?.value;
  for (const t of ['overview', 'guided', 'types', 'moves']) $('t-' + t).setAttribute('aria-selected', S.tab === t);
  $('panel').setAttribute('aria-labelledby', 't-' + S.tab);
  $('panel').replaceChildren(...[S.tab === 'overview' ? overview() : S.tab === 'guided' ? guided() : S.tab === 'types' ? typesTab() : movesTab()].flat(9).filter(Boolean));
  gameTitle(); players(); drawBoard(); bar(); graph(); miniGraph(); liveLine();
  for (const [id, off] of [['bar-undo', S.ply < 0 && !S.branch.length], ['bar-redo', S.branch.length > 0 && !S.worst?.out || S.ply >= S.rev.recs.length - 1 || S.quiz && S.quiz.phase !== 'done' && S.ply >= base()]]) if ($(id)) $(id).disabled = off || S.quiz?.phase === 'checking';
  if (S.tab !== S.drawn) { S.drawn = S.tab; ground.redrawAll(); }
  if ($('coach-q') && typed) $('coach-q').value = typed;
  if (focus && focus !== document.activeElement?.id) $(focus)?.focus({ preventScroll: true });
  const strip = document.querySelector('.stops'), on = strip?.querySelector('[aria-current]'); if (on) strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2;
  const ml = document.querySelector('.movelist'), cur = ml?.querySelector('[aria-current]');
  if (ml) { ml.scrollTop = list || 0; if (cur && (cur.offsetTop < ml.scrollTop || cur.offsetTop + 40 > ml.scrollTop + ml.clientHeight)) ml.scrollTop = cur.offsetTop - ml.clientHeight / 2; if (cur && ml.scrollWidth > ml.clientWidth) ml.scrollLeft = cur.offsetLeft - ml.clientWidth / 2 + cur.offsetWidth / 2; }
}
function leave(to = 'home') { if (document.body.dataset.view === 'busy') { run?.abort.abort(); run = null; } job?.abort(); if (S) stopLive(); S = null; view(to); }
function step(d) {
  if (!S) return;
  if (S.worst && d < 0 && S.worst.step < 2) { stopLive(); S.branch = []; return render(); }
  if (S.worst) return S.worst.out && worstStep(Math.max(1, Math.min(S.worst.out.moves.length, S.worst.step + d)));
  const q = S.quiz; if (q?.phase === 'checking') return;
  if (S.branch.length) { if (d > 0) return; if (q?.phase === 'wrong') { q.phase = 'ask'; q.note = ''; } return setBranch(S.branch.slice(0, -1)); }
  if (S.tab === 'overview' || S.tab === 'guided' && !q) { S.tab = 'moves'; S.quiz = null; }
  goTo(q && q.phase !== 'done' ? Math.min(base(), S.ply + d) : S.ply + d);
}

function pick(e) {
  const b = e.currentTarget.getBoundingClientRect();
  if (S.tab !== 'moves') { S.tab = 'moves'; S.quiz = null; }
  goTo(Math.round((e.clientX - b.left - 6) / (b.width - 12) * S.rev.recs.length) - 1);
}

/* Wiring */
self.chessyStep = d => step(d);
$('n-first').onclick = () => step(-1e4); $('n-prev').onclick = () => step(-1); $('n-next').onclick = () => step(1); $('n-last').onclick = () => step(1e4);
$('n-best').onclick = () => { bestArrow = !bestArrow; prefs.set({ ...prefs.get(), bestArrow }); arrows(); };
$('n-flip').onclick = () => { S.flip = !S.flip; render(); };
for (const t of ['overview', 'guided', 'types', 'moves']) $('t-' + t).onclick = () => tab(t);
$('graph').onclick = pick;
addEventListener('keydown', e => {
  if (!S || document.body.dataset.view !== 'review' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const d = { ArrowLeft: -1, ArrowRight: 1, Home: -1e4, End: 1e4 }[e.key];
  if (d) { e.preventDefault(); step(d); } else if (e.key === 'f') $('n-flip').click();
});
$('depth').onchange = prepareSoon; $('pgn').oninput = readText; $('game-no').onchange = e => choose(+e.target.value); $('player').oninput = () => { matchName(); homePreview(); };
document.querySelectorAll('[name=side]').forEach(r => r.onchange = homePreview);
$('example').onclick = () => { $('pgn').value = EXAMPLE; readText(); $('side-b').checked = true; homePreview(); };
/* Find a player: their public games, and one tap to review one */
let found = null, looking = null;
const site = () => document.querySelector('[name=site]:checked').value;
function homeMode(m) { $('by-paste').hidden = m !== 'paste'; $('by-player').hidden = m !== 'player'; $('mode-paste').setAttribute('aria-pressed', String(m === 'paste')); $('mode-player').setAttribute('aria-pressed', String(m === 'player')); for (const id of ['side-box', 'player-box', 'start', 'help']) $(id).hidden = m !== 'paste'; }
function finder() {
  const st = site(), u = $('who').value.trim(), reach = Players.offered();
  $('find').hidden = !reach; $('mine-box').hidden = !reach;
  $('find-open').hidden = reach; $('find-far').hidden = reach;
  $('find-open').textContent = `Open on ${Players.SITES[st].label}`; u ? $('find-open').href = Players.SITES[st].page(u) : $('find-open').removeAttribute('href');
  const own = prefs.get().accounts?.[st]; if (u) $('mine').checked = !own || own.toLowerCase() === u.toLowerCase();
}
const findNote = (t, bad) => { $('find-note').textContent = t; $('find-note').className = bad ? 'err' : ''; };
async function find(more) {
  const user = $('who').value.trim(), st = site();
  if (!more && !/^[\w-]{2,30}$/.test(user)) return findNote('Type a username first. It has only letters, numbers, - and _.', true);
  looking?.abort(); const ab = looking = new AbortController(); $('find-open').hidden = true;
  if (!more) { found = null; foundList(); }
  findNote(more ? 'Getting older games.' : `Looking up ${user} on ${Players.SITES[st].label}.`);
  try {
    const page = more ? await more(ab.signal) : await Players.search(st, user, ab.signal); if (ab.signal.aborted) return;
    found = { user: more ? found.user : user, site: st, games: [...(more ? found.games : []), ...page.games], more: page.more };
    findNote(found.games.length ? `${found.games.length} latest games. Choose one to review it.` : 'That player has no standard chess games to show.'); foundList();
  } catch (e) { if (!ab.signal.aborted) { console.warn('Player search', e); if (e.status !== 404) $('find-open').hidden = false; findNote(e.shown ? e.message : 'That answer couldn’t be read. Try again in a moment.', true); } }
}
function foundList() {
  $('found').replaceChildren(...(found?.games || []).map((g, i) => {
    const c = g.white.toLowerCase() === found.user.toLowerCase() ? 'w' : 'b', res = !g.win ? 'Draw' : g.win === c ? 'Win' : 'Loss', foe = c === 'w' ? [g.black, g.belo] : [g.white, g.welo];
    return h('li', {}, h('button', { id: 'found-' + i, type: 'button', onclick: () => choosePlayed(g, c) }, h('span', { class: 'res ' + res.toLowerCase() }, res), h('span', { class: 'foe' }, h('b', {}, `vs ${foe[0]}${foe[1] ? ` (${foe[1]})` : ''}`), h('small', {}, [`as ${c === 'w' ? 'White' : 'Black'}`, g.kind, g.when, g.analysis && 'already analysed'].filter(Boolean).join(' · ')))));
  }));
  $('found').hidden = !found?.games.length; $('find-more').hidden = !found?.more;
}
function choosePlayed(g, c) {
  const mine = $('mine').checked, p = prefs.get();
  if (mine) prefs.set({ ...p, accounts: { ...p.accounts, [found.site]: found.user } });
  $('pgn').value = g.pgn; readText(); clearTimeout(headStart);
  if (!picked) return findNote($('import-msg').textContent, true);
  // Someone else's game is reviewed for both sides, so it never counts toward this person's own profile.
  $('side-' + (mine ? c : 'wb')).checked = true; homePreview(); analyse();
}
$('mode-paste').onclick = () => { homeMode('paste'); };
$('mode-player').onclick = () => { homeMode('player'); };
document.querySelectorAll('[name=site]').forEach(x => x.onchange = () => { looking?.abort(); found = null; foundList(); findNote(''); $('names').replaceChildren(); $('who').value = prefs.get().accounts?.[site()] || $('who').value; finder(); });
$('find').onclick = () => find(); $('find-more').onclick = () => find(found.more);
$('who').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); Players.offered() ? find() : $('find-open').click(); } };
let hint; $('who').oninput = () => {
  finder(); clearTimeout(hint); const t = $('who').value.trim();
  if (site() === 'lichess' && Players.offered() && t.length > 2) hint = setTimeout(() => Players.suggest(t, AbortSignal.timeout(5000)).then(l => $('names').replaceChildren(...l.slice(0, 8).map(n => h('option', { value: n }))), () => {}), 300);
};
homeMode('paste'); $('who').value = prefs.get().accounts?.[site()] || ''; finder();
async function readFile(f) { if (!f) return; if (f.size > 5e6) return msg('That file is over 5 MB. Export a smaller set of games.', true); $('pgn').value = await f.text(); readText(); }
$('pgn-file').onchange = e => { readFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); if (S) leave(); readFile(e.dataTransfer.files[0]); } });
$('import-form').onsubmit = e => { e.preventDefault(); analyse(); };
$('cancel').onclick = () => leave();
for (const n of NAV) $('go-' + n).onclick = () => leave(n);
let width = 0;
const ro = new ResizeObserver(() => { graph(); miniGraph(); const w = innerWidth; if (w !== width) { width = w; if ($('trend')) progressPage(); } }); ro.observe($('graph')); ro.observe(document.querySelector('main'));

homeGround = Chessground($('home-board'), { viewOnly: true, coordinates: false });
const p = prefs.get(); if (p.player) $('player').value = p.player; $('depth').value = PHONE ? p.phoneDepth || 12 : p.depth || 18;
homePreview(); view('home');
// Reviews saved before the accuracy formula was corrected get their numbers worked out again, once.
async function recount() {
  const old = store.games.filter(g => g.v !== 2); if (!old.length) return;
  const book = await names;
  for (const g of old) {
    try { const rev = R.buildReview(R.parseGame(g.pgn), JSON.parse(g.evals), g.side, book), p = phaseTotals(rev); phaseCache.set(g.id, p); await store.save({ ...g, acc: rev.acc, phases: p, v: 2 }); } catch (e) { console.warn('Couldn’t update a saved review', e); }
    await new Promise(r => setTimeout(r));
  }
  if (!S) library();
}
store.connect(() => { if (!S) library(); }).then(recount);
self.claude?.use?.('sample').then(s => { sample = s; if (S) render(); }, () => {});

// The Android app's back button: out of a board first, then to the home screen, then out of the app.
self.chessyBack = () => {
  if (document.querySelector('#clash')) return true; const ring = document.querySelector('#arena'); if (ring) { ring.dispatchEvent(new Event('leave')); return true; }
  const open = document.querySelector('dialog[open]'); if (open) { open.close(); return true; }
  const b = ['drill-back', 'pr-back'].map($).find(x => x.offsetParent || !x.closest('[hidden]') && x.closest('section').offsetParent); if (b) { b.click(); return true; }
  if (document.body.dataset.view === 'home') return false; leave(); return true;
};
Deeds.begin(isExample); mobile({ $, h, prefs, store, isExample, points: () => Deeds.chip(h, () => { deeds = true; view('progress'); }) });
Deeds.onEarn(() => { if (deeds && document.body.dataset.view === 'progress') progressPage(); });
// Keep typed text and the open review when a new version of the page loads.
const hot = self.claude?.hot;
hot?.snapshot(() => ({ pgn: $('pgn').value, side: side(), player: $('player').value, depth: $('depth').value, open: S && { pgn: S.rev.pgn, evals: S.rev.evals, side: S.rev.side, depth: S.depth, tab: S.tab, ply: S.ply } }));
const boot = async d => {
  if (!d?.side) return;
  $('pgn').value = d.pgn; $('player').value = d.player; $('depth').value = d.depth; readText(); $('side-' + d.side).checked = true; homePreview();
  if (d.open) { open(R.buildReview(R.parseGame(d.open.pgn), d.open.evals, d.open.side, await names), d.open.depth); S.tab = d.open.tab === 'moves' ? 'moves' : 'overview'; goTo(d.open.ply); }
};
hot?.ready ? hot.ready(boot) : boot(hot?.data);
// Playing a friend: the button at home, and links that carry an invite code.
$('with-friend').onclick = () => { parts.pr = 'Play a friend'; leave('practice'); };
$('with-mini').onclick = () => { leave('mini'); };
if (practice.friend.offered()) {
  const join = () => { if (/[#&]join=/i.test(location.hash)) { leave('practice'); practice.friend.invited(); } }; addEventListener('hashchange', join); setTimeout(join);
}
liquid();
