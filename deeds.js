// Achievements: everything done in the app earns points. The list of what was done stays on this device, like the rest of the settings.
import { ALL } from './course.js';
import { prefs, store } from './store.js';
import { emblem } from './emblems.js';
import * as R from './review.js';

const KEY = 'chess-review-deeds', day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// What earns points: the points, what it's called, and where it belongs.
const KINDS = {
  puzzle: [10, 'Puzzle solved first try', 'Puzzles'], coached: [6, 'Puzzle solved with the coach', 'Puzzles'], fixed: [15, 'Own mistake put right', 'Puzzles'], tried: [2, 'Puzzle tried', 'Puzzles'],
  learned: [40, 'Opening learned by heart', 'Openings'], applied: [30, 'Learned opening played in a game', 'Openings'], guide: [15, 'Opening guide finished', 'Openings'], drill: [5, 'Opening practised', 'Openings'],
  review: [20, 'Game reviewed', 'Reviews'], moment: [5, 'Big moment gone through', 'Reviews'], found: [10, 'Better move found yourself', 'Reviews'], through: [25, 'All big moments of a game done', 'Reviews'], sharp: [30, 'Game with 90% accuracy or more', 'Reviews'],
  bot: [10, 'Game with a bot finished', 'Games'], botwin: [50, 'Bot beaten', 'Games'], friend: [20, 'Game with a friend finished', 'Games'], friendwin: [30, 'Friend beaten', 'Games'], shared: [10, 'Game on one phone finished', 'Games'],
  mask: [20, 'Memory chess game finished', 'Game modes'], round: [3, 'Arena round fought', 'Game modes'], fight: [12, 'Arena round won', 'Game modes'], arena: [60, 'Arena chess game won', 'Game modes'],
  day: [5, 'Day you trained', 'Showing up'],
};
const ORDER = ['Reviews', 'Openings', 'Puzzles', 'Games', 'Game modes', 'Showing up'], TIER = ['Bronze', 'Silver', 'Gold', 'Diamond'], BONUS = [25, 75, 200, 500];
const n = k => d => d.n[k] || 0, b = k => d => d.best[k] || 0, lines = ALL.length;
const BADGES = [
  ['moments', 't-d', 'Big moments', 'Go through the big moments of your reviews', n('moment'), [10, 50, 250, 1000]],
  ['found', 't-e', 'Found it', 'Find the better move yourself in a review', n('found'), [5, 25, 100, 400]],
  ['review', 't-f', 'Reviewer', 'Review your own games', n('review'), [1, 10, 50, 200]],
  ['sharp', 's-Your games', 'Sharp', 'Review a game with 90% accuracy or more', n('sharp'), [1, 5, 20, 50]],
  ['learned', 's-Coach', 'By heart', 'Play an opening line from memory without a slip', n('learned'), [1, 5, 15, lines]],
  ['applied', ALL[0].id, 'Put to work', 'Play an opening you learned in a real game', n('applied'), [1, 5, 20, 60]],
  ['guide', ALL[20].id, 'Student', 'Finish the coach’s guide to an opening', n('guide'), [1, 5, 15, lines]],
  ['puzzle', 's-Puzzles', 'Puzzle solver', 'Solve library puzzles at the first try', n('puzzle'), [5, 25, 100, 500]],
  ['streak', 't-s', 'On a roll', 'Solve puzzles in a row without a slip', b('streak'), [3, 7, 15, 30]],
  ['fixed', 't-q', 'Second chance', 'Put right the mistakes from your own games', n('fixed'), [5, 25, 100, 300]],
  ['bots', 's-Bots', 'Bot hunter', 'Beat different bots', b('bots'), [1, 5, 12, 20]],
  ['friend', 's-Friend', 'Good company', 'Finish games with friends', n('friend'), [1, 5, 20, 50]],
  ['fight', 's-Game modes', 'Warrior', 'Win rounds in the arena', n('fight'), [1, 10, 50, 200]],
  ['arena', 't-m', 'King slayer', 'Win whole games of Arena chess', n('arena'), [1, 5, 15, 40]],
  ['mask', 'g-mask', 'Good memory', 'Finish games of Memory chess', n('mask'), [1, 5, 15, 40]],
  ['days', 's-History', 'Regular', 'Train on days in a row', b('days'), [3, 7, 30, 100]],
];
const RANKS = [[0, 'pawn', 'Pawn'], [250, 'knight', 'Knight'], [750, 'bishop', 'Bishop'], [1750, 'rook', 'Rook'], [4000, 'queen', 'Queen'], [8000, 'king', 'King']];

const blank = () => ({ n: {}, once: {}, best: {}, won: {}, log: [], pts: 0 });
let D = null; const read = () => { if (D) return D; try { D = { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { D = blank(); } return D; }, write = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { /* it counts until the app closes */ } };
const watchers = new Set(); export const onEarn = f => watchers.add(f);

function put(kind, key, quiet, t = Date.now()) {
  const d = read(), id = key == null ? null : kind + ':' + key; if (id && d.once[id]) return 0; if (id) d.once[id] = 1;
  const p = KINDS[kind][0]; d.n[kind] = (d.n[kind] || 0) + 1; d.pts += p; if (!quiet) { d.log.unshift([kind, t, p]); d.log.length = Math.min(d.log.length, 40); } return p;
}
// Which badges have reached a new level.
function levels() {
  const d = read(), fresh = []; for (const [id, , name, , have, goals] of BADGES) { const v = have(d); let k = d.won[id] || 0; while (k < goals.length && v >= goals[k]) { d.pts += BONUS[k]; fresh.push([name, k, BONUS[k]]); k++; } if (k) d.won[id] = k; } return fresh;
}
const rankOf = p => RANKS.findLastIndex(r => p >= r[0]);
// Something was done. key: only the first time counts, so the same thing can't be counted twice.
export function earn(kind, key) {
  const d = read(), was = rankOf(d.pts); const p = put(kind, key); if (!p) return;
  const today = day(); let first = false; if (put('day', today)) { first = true; const y = day(Date.now() - 864e5); d.run = d.last === y ? (d.run || 0) + 1 : 1; d.last = today; d.best.days = Math.max(d.best.days || 0, d.run); }
  const fresh = levels(); write(); for (const f of watchers) f(); toast(KINDS[kind][1], p); if (first) toast('First of the day', KINDS.day[0]); for (const [name, k, extra] of fresh) toast(`${name}: ${TIER[k]}`, extra, k); if (rankOf(d.pts) > was) toast(`You are a ${RANKS[rankOf(d.pts)][2]} now`, 0, 3);
}
export function best(k, v) { const d = read(); if (v > (d.best[k] || 0)) { d.best[k] = v; write(); } }
const known = () => { const o = prefs.get().openings || {}, d = read(); return ALL.filter(l => o[l.id]?.clean || d.once['guide:' + l.id]); };
// A game that begins with a line the person has learned, for as long as eight moves of both sides together.
export function applied(sans, side, key, quiet) { const l = known().filter(l => l.color === side && sans.length >= Math.min(8, l.moves.length) && l.moves.slice(0, 8).every((m, i) => m === sans[i]))[0]; if (l) quiet ? put('applied', key, true) : earn('applied', key); }
export function bot(id, won, long) { if (long) earn('bot'); if (won) { const d = read(); d.once['beat:' + id] = 1; d.best.bots = Object.keys(d.once).filter(k => k.startsWith('beat:')).length; earn('botwin'); } }

// The first time, what's already saved on this device counts too.
export function begin(isExample, names) {
  const d = read(); if (d.start) return; d.start = Date.now(); const p = prefs.get(), pr = p.practice || {}, each = (l, f) => { for (const x of l || []) f(x); };
  for (const [id, r] of Object.entries(p.openings || {})) if (r.clean) put('learned', id, true); each(pr.guided, id => put('guide', id, true));
  for (let i = 0; i < (pr.played || 0); i++) put('tried', null, true); for (const [id, m] of Object.entries(pr.mine || {})) if (m.box > 0) put('fixed', id + '.' + m.box, true);
  each(pr.bots, x => { if (x.n >= 10) put('bot', null, true); if (x.won === 1) { put('botwin', null, true); d.once['beat:' + x.bot] = 1; } }); d.best.bots = Object.keys(d.once).filter(k => k.startsWith('beat:')).length;
  each(p.friendGames, x => { put('friend', x.key, true); if (x.won === 1) put(x.duel ? 'arena' : 'friendwin', x.key, true); });
  for (const g of store.games) if (g.side !== 'wb' && !isExample(g)) { put('review', g.id, true); if ((g.acc?.[g.side] || 0) >= 90) put('sharp', g.id, true); try { applied(R.parseGame(g.pgn).moves.map(m => m.san), g.side, g.id, true); } catch { /* an unreadable game */ } }
  levels(); write();
}

/* What was just earned, for a moment at the top of the screen. It waits while a fight is on. */
const queue = []; let box = null, timer = 0;
function toast(text, p, tier) { const same = queue.find(q => q.text === text); if (same) { same.p += p; same.n++; } else queue.push({ text, p, tier, n: 1 }); if (!timer) timer = setTimeout(next, 350); }
function next() {
  if (!queue.length) { box?.remove(); box = null; timer = 0; return; } if (document.querySelector('#arena,#clash')) { timer = setTimeout(next, 700); return; }
  const q = queue.shift(); if (!box) { box = document.createElement('div'); box.id = 'earned'; box.setAttribute('role', 'status'); document.body.append(box); }
  box.className = q.tier == null ? '' : 'badge t' + q.tier; box.replaceChildren(); const s = document.createElement('span'); s.textContent = q.text; if (q.p) { const e = document.createElement('b'); e.textContent = '+' + q.p; box.append(e); } box.append(s); box.style.animation = 'none'; box.offsetWidth; box.style.animation = '';
  timer = setTimeout(next, q.tier == null ? 1400 : 2200);
}

/* The page */
const num = v => v.toLocaleString('en-US');
export const total = () => read().pts;
const pieceOf = (h, k) => h('span', { class: 'cg-wrap rankpiece', 'aria-hidden': 'true' }, h('piece', { class: 'white ' + RANKS[k][1] }));
export const chip = (h, open) => { const p = total(), k = rankOf(p); return h('button', { id: 'my-points', type: 'button', onclick: open, 'aria-label': `Achievements: ${num(p)} points, ${RANKS[k][2]}` }, pieceOf(h, k), h('b', {}, num(p)), ' points'); };
// The rules stay out of the way until someone asks for them.
function explain(h) {
  const box = document.getElementById('points'), l = Object.values(KINDS).sort((a, z) => z[0] - a[0]);
  document.getElementById('pts-list').replaceChildren(h('p', {}, 'Everything you do here earns points, and points raise your rank.'), h('div', { class: 'tally' }, h('ul', {}, l.map(x => h('li', {}, h('span', {}, x[1]), h('span', {}, '+' + x[0]))))),
    h('h3', {}, 'Medals'), h('p', {}, 'Each medal has four levels. Reaching a new level brings extra points.'), h('div', { class: 'tally' }, h('ul', {}, TIER.map((x, i) => h('li', {}, h('span', {}, x), h('span', {}, '+' + BONUS[i]))))));
  document.getElementById('pts-done').onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); }; if (!box.open) box.showModal();
}
export function page({ h, card, go }) {
  const d = read(), k = rankOf(d.pts), up = RANKS[k + 1], from = RANKS[k][0], part = up ? (d.pts - from) / (up[0] - from) * 100 : 100, medals = Object.values(d.won).reduce((a, x) => a + x, 0), when = t => { const g = Math.round((new Date(day()) - new Date(day(t))) / 864e5); return g ? g === 1 ? 'Yesterday' : `${g} days ago` : 'Today'; };
  const earned = Object.entries(KINDS).filter(([q]) => d.n[q]), groups = ORDER.map(g => [g, earned.filter(([, x]) => x[2] === g)]).filter(([, l]) => l.length), sum = l => l.reduce((a, [q, x]) => a + d.n[q] * x[0], 0), extra = Object.values(d.won).reduce((a, x) => a + BONUS.slice(0, x).reduce((s, y) => s + y, 0), 0);
  const all = [...BADGES].map(x => { const w = d.won[x[0]] || 0, v = x[4](d), goal = x[5][w]; return { id: x[0], art: x[1], name: x[2], text: x[3], w, v, goal, part: goal ? Math.min(1, v / goal) : 1 }; });
  const tile = q => h('li', { class: 'medal' + (q.w ? ' t' + (q.w - 1) : ' none') }, h('span', { class: 'art' }, emblem(q.art)), h('div', {}, h('b', {}, q.name), h('small', {}, q.text), h('i', { class: 'track' }, h('i', { style: `width:${q.part * 100}%` })), h('small', { class: 'goal' }, h('span', {}, q.w ? TIER[q.w - 1] : 'Not yet'), h('span', {}, q.goal ? `${num(q.v)} of ${num(q.goal)} for ${TIER[q.w]}` : `${num(q.v)}, all done`))));
  const next = all.filter(q => q.goal).sort((a, z) => z.part - a.part).slice(0, 3);
  const big = (art, n, of, text) => h('div', { class: 'feat' }, emblem(art), h('p', {}, h('b', {}, num(n)), h('span', {}, ` of ${num(of)}`)), h('small', {}, text), h('i', { class: 'track', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, n / of * 100)}%` })));
  return [
    h('div', { class: 'hero rank' }, pieceOf(h, k), h('div', { class: 'climb' }, h('div', { class: 'top' }, h('h3', {}, `${num(d.pts)} points`), h('button', { id: 'pts-info', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'How points work', onclick: () => explain(h) }, h('span', { 'aria-hidden': 'true' }, '!'))), h('p', {}, up ? `You’re a ${RANKS[k][2]}. ${num(up[0] - d.pts)} more points and you’re a ${up[2]}.` : 'You’re a King, the highest rank there is.'), h('i', { class: 'track', role: 'img', 'aria-label': `${Math.round(part)}% of the way` }, h('i', { style: `width:${part}%` }))),
      h('div', { class: 'stats' }, h('div', {}, h('strong', {}, String(d.last === day() || d.last === day(Date.now() - 864e5) ? d.run || 0 : 0)), h('span', {}, d.run === 1 ? 'day in a row' : 'days in a row')))),
    h('section', { class: 'bigs', 'aria-label': 'The big achievements' },
      big('t-m', medals, BADGES.length * TIER.length, 'medals won'), big('s-Coach', d.n.learned || 0, lines, 'openings by heart'), big('s-Bots', d.best.bots || 0, 20, 'bots beaten'), big('t-e', k + 1, RANKS.length, 'ranks reached')),
    h('div', { class: 'cards' },
      h('div', { class: 'widecard' }, card('star', 'butter', 'Medals', h('ul', { class: 'levels' }, TIER.map((t, i) => { const n = all.filter(q => q.w > i).length; return h('li', { class: `t${i}` + (n ? '' : ' none') }, h('i', { 'aria-hidden': 'true' }), h('b', {}, `${n} of ${all.length}`), h('small', {}, t)); })),
        next.length > 0 && h('h4', {}, 'Closest to a new level'), next.length > 0 && h('ul', { class: 'medals' }, next.map(tile)),
        h('details', { id: 'all-medals' }, h('summary', {}, `See all ${all.length} medals`), h('ul', { class: 'medals' }, [...all].sort((a, z) => z.w - a.w || z.part - a.part).map(tile))))),
      card('list', 'teal', 'Everything you’ve done', groups.length ? groups.map(([g, l]) => h('div', { class: 'tally' }, h('h4', {}, h('span', {}, g), h('span', {}, num(sum(l)))), h('ul', {}, l.map(([q, x]) => h('li', {}, h('span', {}, x[1]), h('span', {}, `${num(d.n[q])} × ${x[0]}`)))))) : h('p', {}, 'Nothing yet. Review a game or solve a puzzle to earn your first points.'), extra > 0 && h('div', { class: 'tally' }, h('h4', {}, h('span', {}, 'Medal levels'), h('span', {}, num(extra))))),
      d.log.length > 0 && card('clock', 'sky', 'Lately', h('div', { class: 'tally' }, h('ul', {}, d.log.slice(0, 12).map(([q, t, p]) => h('li', {}, h('span', {}, KINDS[q][1], h('small', {}, when(t))), h('span', {}, '+' + p))))))) ];
}
