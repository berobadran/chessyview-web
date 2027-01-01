// The coach's guide to one opening: the idea, the moves, the mistakes people make, and famous games to play through.
import { Chess } from './vendor/chess.js';
import { mv } from './figures.js';
import * as R from './review.js';
import { pick } from './coach.js';
import { earn } from './deeds.js';

const parse = a => ({ lines: [{ [a[0] === 'm' ? 'mate' : 'cp']: a[1], pv: a[2].split(' ').filter(Boolean) }] }), other = c => c === 'w' ? 'b' : 'w', NAME = { w: 'White', b: 'Black' };
// Good reasons for each side of the course, said in different ways.
const say = (used, key, seed, ...o) => pick(used, key, o, seed);
export function openGuide({ h, btn, open, board, show, coach, arrow, quiet, current, practise, another, back, why, keep }, l, data, total, from) {
  const c = new Chess(), ms = l.moves.map(m => c.move(m)), d = data.lines[l.id], used = new Map(), flip = l.color === 'b', you = R.voice(l.color, l.color), them = R.voice(other(l.color), l.color);
  const me = { fen: () => ms[0].before, move() {}, foe: NAME[other(l.color)] }; let part = 'idea', at = 0, k = 0, step = 0, timer = 0;
  const num = (i, san) => `${(i >> 1) + 1}${i % 2 ? '…' : '.'} ${san}`, name = `${l.name}`;
  const PARTS = [['idea', 'Idea'], ['moves', 'Moves'], ['slips', 'Mistakes'], ...(d.games.length ? [['games', 'Games']] : [])];
  const seg = () => h('div', { class: 'segment', role: 'group', 'aria-label': 'Parts of the guide' }, PARTS.map(([v, t]) => h('button', { id: 'gd-' + v, 'aria-pressed': String(v === part), onclick: () => go(v) }, t)));
  const go = v => { stop(); part = v; at = 0; k = 0; step = 0; draw(); }, stop = () => clearTimeout(timer), live = () => current() === me;
  const page = (sub, acts, ...kids) => show(name, sub, seg(), h('div', { class: 'acts' }, ...acts), ...kids);
  const pct = (a, b) => Math.round(a / b * 100);

  function idea() {
    const at = d.at, fen = ms[at - 1].after, first = l.moves.slice(0, at).map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m).join(' ');
    board(ms.at(-1).after, { last: ms.at(-1).lan, flip });
    page('With the coach', [btn('gd-next', 'Show me the moves', () => go('moves'), 'main'), btn('gd-other', 'Another opening', another)],
      coach('on', name, `You play ${NAME[l.color]}`, h('p', { class: 'why' }, l.about), h('p', { class: 'fix' }, h('b', {}, 'Your plan: '), l.plan)),
      h('p', {}, `The board shows where this line ends. Up to ${first}, it was played ${d.n.toLocaleString('en-US')} times in ${total.toLocaleString('en-US')} online games from early 2013. White won ${pct(d.w, d.n)}% of them, Black ${pct(d.b, d.n)}%, and ${pct(d.d, d.n)}% were drawn.`));
  }
  function moves() {
    const m = ms[at - 1], end = at === ms.length, mine = m?.color === l.color; if (end) earn('guide', l.id);
    board(m ? m.after : ms[0].before, { last: m?.lan, flip });
    page(m ? `Move ${at} of ${ms.length}` : 'The moves', [btn('gd-prev', 'Back', () => { at = Math.max(0, at - 1); draw(); }), end ? btn('gd-next', 'Common mistakes', () => go('slips'), 'main') : btn('gd-next', at ? 'Next move' : 'Start', () => { at++; draw(); }, 'main')],
      !m ? coach('on', 'Step by step', 'Coach', h('p', { class: 'why' }, `We’ll go through ${ms.length} moves together. For each one, ask yourself what it does before you read on.`))
        : coach('on', mine ? `Why you play ${mv(m.san)}` : `${NAME[m.color]} plays ${mv(m.san)}`, num(at - 1, m.san), h('p', { class: 'why' }, why(l, ms, at - 1)), slipAt(at - 1), end && h('p', { class: 'fix' }, h('b', {}, 'What comes next: '), l.plan)),
      strip(ms, at, i => { at = i + 1; draw(); }));
  }
  // A mistake that belongs to this moment, as a pointer to the next part.
  const slipAt = i => { const x = d.mis.find(x => x.i === i); if (!x) return null; const s = R.san(ms[i].before, x.m); return h('p', { class: 'fix' }, h('b', {}, 'Not '), btn('gd-slip', s, () => { part = 'slips'; k = d.mis.indexOf(x); step = 0; draw(); }, 'link'), x.n ? `, though ${share(x)}.` : ', tempting as it is.'); };
  const share = x => { const p = x.n / x.of; return p >= .095 ? `${Math.round(p * 100)}% of players choose it here` : `about 1 in ${Math.round(1 / p)} players chooses it here`; };
  function slips() {
    const x = d.mis[k], fen = ms[x.i].before, E = parse(x.E), A = parse(x.A), side = fen.split(' ')[1], bad = new Chess(fen).move({ from: x.m.slice(0, 2), to: x.m.slice(2, 4), promotion: x.m[4] }), mine = side === l.color, who = mine ? you : them;
    x.said ||= R.explain(fen, x.m, E, A, who, used); const line = R.play(bad.after, A.lines[0].pv).slice(0, 6), shown = step ? line[step - 1] : bad;
    board(shown.after, { last: shown.lan, flip, shapes: step ? [] : [arrow(x.m, 'bad')] });
    const wb = Math.round(R.pov(R.winPct(E.lines[0]), side)), wa = Math.round(R.pov(R.winPct(A.lines[0]), side)), s = mv(bad.san);
    page(`Mistake ${k + 1} of ${d.mis.length}`, [step < line.length ? btn('gd-play', step ? 'Next move' : mine ? 'See what happens' : 'How to punish it', () => { step++; draw(); }, step ? 'main' : '') : btn('gd-again', 'Back to the mistake', () => { step = 0; draw(); }),
      k < d.mis.length - 1 ? btn('gd-next', 'Next mistake', () => { k++; step = 0; draw(); }, step ? '' : 'main') : btn('gd-next', d.games.length ? 'Famous games' : 'Play it yourself', () => d.games.length ? go('games') : practise(l.id), step ? '' : 'main')],
      step ? coach(mine ? 'off' : 'on', `${num(x.i + step, shown.san)}`, `After ${s}`, h('p', { class: 'why' }, R.quickPoint(shown, step > 1 ? line[step - 2] : bad)))
        : coach(mine ? 'off' : 'on', mine ? `Why not ${s}` : `If ${NAME[side]} plays ${s}`, `Move ${(x.i >> 1) + 1}, instead of ${mv(ms[x.i].san)}`,
          h('p', { class: 'why' }, x.n ? say(used, 'share', s + x.i, `A very human move: ${share(x)}.`, `You’ll see this one often. In real games ${share(x)}.`, `Plenty of people fall for it, and ${share(x)}.`) : say(used, 'tempt', s + x.i, 'It looks natural, and that is what makes it dangerous.', 'Tempting, but the position doesn’t allow it.', 'Many people would play it without thinking. Here is why it fails.'), ' ', x.said.why),
          h('p', { class: 'fix' }, h('b', {}, mine ? 'Play this instead: ' : `${NAME[side]} should play: `), x.said.better || `${mv(ms[x.i].san)}.`), h('p', { class: 'fix' }, h('b', {}, mine ? 'What it costs you: ' : 'What you gain: '), mine ? `your winning chances drop from ${wb}% to ${wa}%.` : `your winning chances go from ${100 - wb}% to ${100 - wa}%.`)));
  }
  const loaded = new Map();
  function games() {
    const g = d.games[k]; let gm = loaded.get(k); if (!gm) { const c = new Chess(); loaded.set(k, gm = g.ms.split(' ').map(m => c.move(m))); }
    const m = gm[at - 1], key = m && g.keys.find(x => x.i === at - 1), nextKey = g.keys.find(x => x.i >= at), end = at === gm.length, left = gm.findIndex((x, i) => i < ms.length ? x.san !== ms[i].san : true), res = { '1-0': 'White won', '0-1': 'Black won' }[g.r] || 'Draw';
    board(m ? m.after : gm[0].before, { last: m?.lan, flip, shapes: key?.k === 'x' ? [arrow(m.lan, 'bad'), arrow(key.E[2].split(' ')[0], 'best')] : key ? [arrow(m.lan, 'best')] : [], names: { w: g.w, b: g.b } });
    const names = { w: { subj: g.w.split(' ').at(-1), poss: g.w.split(' ').at(-1) + '’s' }, b: { subj: g.b.split(' ').at(-1), poss: g.b.split(' ').at(-1) + '’s' } };
    let box;
    if (!m) box = coach('on', `${g.w} vs ${g.b}`, [g.ev, g.y].filter(Boolean).join(', '), h('p', { class: 'why' }, g.about), h('p', { class: 'fix' }, h('b', {}, `${res} `), `after ${Math.ceil(gm.length / 2)} moves. ${g.keys.length ? `I’ll stop you at ${g.keys.length === 1 ? 'the moment' : `the ${g.keys.length} moments`} that decided it.` : ''}`));
    else if (key?.k === 'x') { key.said ||= R.explain(m.before, m.lan, parse(key.E), parse(key.A), names[m.color], used); box = coach('off', say(used, 'slip', m.after, `${mv(m.san)} is where it slips`, `A mistake: ${mv(m.san)}`, `${mv(m.san)} gives it away`), `${num(at - 1, m.san)}, ${names[m.color].subj}`, h('p', { class: 'why' }, key.said.why), h('p', { class: 'fix' }, h('b', {}, 'Better was: '), key.said.better)); }
    else if (key) box = coach('on', say(used, 'great', m.after, `${mv(m.san)} is the key move`, `Look at ${mv(m.san)}`, `Remember ${mv(m.san)}`), `${num(at - 1, m.san)}, ${names[m.color].subj}`, h('p', { class: 'why' }, `${R.gist(m.before, key.E[2].split(' '), m.color, key.E[0] === 'm' ? Math.abs(key.E[1]) : 0)}. `, say(used, 'only', m.after, 'Every other move is clearly weaker.', 'Nothing else works nearly as well.', 'It is the only move that keeps the advantage.')));
    else box = coach('on', `${names[m.color].subj} plays ${mv(m.san)}`, num(at - 1, m.san), h('p', { class: 'why' }, at <= left ? why(l, ms, at - 1) : R.quickPoint(m, gm[at - 2])), at - 1 === left && h('p', { class: 'fix' }, `Here the game leaves the line you’re learning${left < ms.length ? `, which goes ${mv(ms[left].san)}` : ''}.`));
    page(`Game ${k + 1} of ${d.games.length}`, [btn('gd-prev', 'Back', () => { at = Math.max(0, at - 1); draw(); }), end ? k < d.games.length - 1 ? btn('gd-next', 'Next game', () => { k++; at = 0; draw(); }, 'main') : btn('gd-next', 'Play it yourself', () => practise(l.id), 'main') : btn('gd-next', at ? 'Next move' : 'Start', () => { at++; draw(); }, 'main'), nextKey ? btn('gd-key', 'Key moment', () => { at = nextKey.i + 1; draw(); }) : !end && btn('gd-key', 'To the end', () => { at = gm.length; draw(); })],
      box, end && h('p', { class: 'verdict' }, `${res}.${m.san.endsWith('#') ? ' Checkmate.' : ''}`), strip(gm, at, i => { at = i + 1; draw(); }));
  }
  function strip(list, now, jump) {
    const el = h('div', { class: 'line played' }, list.map((m, i) => h('button', { 'aria-current': i === now - 1 || null, onclick: () => jump(i) }, (i % 2 ? '' : i / 2 + 1 + '. ') + m.san)));
    requestAnimationFrame(() => { const cur = el.querySelector('[aria-current]'); if (cur) el.scrollLeft = cur.offsetLeft - el.offsetLeft - el.clientWidth / 2; }); return el;
  }
  if (from && PARTS.some(([v]) => v === from.part)) { part = from.part; const n = (x, max) => Number.isInteger(x) && x >= 0 && x <= max ? x : 0; k = n(from.n, (part === 'games' ? d.games : d.mis).length - 1); at = n(from.at, part === 'games' ? d.games[k].ms.split(' ').length : ms.length); step = part === 'slips' ? n(from.step, 1) : 0; }
  const draw = () => { if (live()) keep?.({ part, at, n: k, step, of: part === 'moves' ? ms.length : part === 'games' ? d.games.length : d.mis.length }); if (live()) ({ idea, moves, slips, games })[part](); };
  open(me); draw();
}
