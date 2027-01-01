// The Openings section: a list of main lines by color and character, and a board to watch or practice each one.
import { mark, unmark } from './recent.js';
import { earn } from './deeds.js';
import { Chess } from './vendor/chess.js';
import { mv } from './figures.js';
import { says, coachBox, finished } from './say.js';
import { Chessground } from './vendor/chessground.js';
import { listen, win } from './sound.js';
import { strips } from './strips.js';
import { COURSE, ALL } from './course.js';
import { emblem } from './emblems.js';
import { quickPoint } from './review.js';

// The course's own note for this move, or a plain description of what it does.
export function whyMove(l, ms, i) {
  const m = ms[i], own = m.color === l.color && l.notes[m.san];
  return own && ms.findIndex(x => x.color === l.color && x.san === m.san) === i ? own : quickPoint(m, ms[i - 1]);
}

// A few words for the openings whose name says nothing about the line.
export const IN_SHORT = {
  'qgd-w': 'Slow squeeze in the center', catalan: 'Long-diagonal bishop', evans: 'A pawn for a fast attack', vienna: 'Early kingside attack', morra: 'A pawn for open files', london: 'One solid setup', kia: 'Castle first, attack later',
  najdorf: 'Sharp, plays to win', slav: 'Solid pawn chain', berlin: 'Early queen trade', nimzo: 'Pieces fight for e4', petroff: 'Calm and symmetrical', kid: 'Attack on the king', dragon: 'Fierce g7 bishop',
  marshall: 'A pawn for an attack', benko: 'A pawn for long pressure', budapest: 'Surprise weapon', scandi: 'Hits e4 at once', qga: 'Take it, then develop',
  alapin: 'Builds a big center', reti: 'Quiet and flexible', tromp: 'Bishop out on move two', danish: 'Two pawns for two bishops', bdg: 'A pawn to attack the king', colle: 'Simple setup, late attack', 'four-knights': 'All the knights first',
  sveshnikov: 'Active and daring', qid: 'Calm, eyes on e4', benoni: 'Unbalanced from the start', albin: 'Strikes back at once', philidor: 'Small and sturdy',
};
export const inShort = l => { const [name, kind] = l.name.split(/, | (?=against)/); return [name, kind || IN_SHORT[l.id]]; };
export function openingsSection({ $, h, btn, card, prefs, names, brushes, visible, guide }) {
  let color = 'w', D = null, ground = null, timer = 0, book = {};
  names.then(b => { book = b; });
  const TONE = { popular: ['star', 'butter'], secure: ['flag', 'teal'], confrontational: ['bolt', 'coral'], gambits: ['target', 'sky'], simple: ['book', 'teal'] };
  const record = id => prefs.get().openings?.[id];
  const save = (id, r) => { const p = prefs.get(); prefs.set({ ...p, openings: { ...p.openings, [id]: r } }); };
  const cap = s => s[0].toUpperCase() + s.slice(1);

  function list() {
    clearTimeout(timer); D = null; $('drill').hidden = true; $('op-list').hidden = false;
    const seg = h('div', { class: 'segment', role: 'group', 'aria-label': 'Which side you play' }, [['w', 'As White'], ['b', 'As Black']].map(([v, t]) => h('button', { id: 'op-' + v, 'aria-pressed': String(v === color), onclick: () => { color = v; list(); $('op-' + v).focus(); } }, t)));
    const all = COURSE[color].flatMap(g => g.lines), known = all.filter(l => record(l.id)?.clean).length;
    $('op-list').replaceChildren(h('div', { class: 'pagehead' }, h('h2', {}, 'Openings'), seg),
      h('p', {}, `Watch a main line with the coach, then play it from memory. ${known ? `You know ${known} of ${all.length} lines as ${color === 'w' ? 'White' : 'Black'}.` : ''}`),
      h('div', { class: 'cards open' }, COURSE[color].map(g => card(...TONE[g.key], g.title, h('p', {}, g.about), h('ul', { class: 'bots openings two' }, g.lines.map(l => {
        const r = record(l.id), n = mine(l).length, [name, kind] = inShort(l);
        return h('li', {}, h('button', { id: 'line-' + l.id, onclick: () => open(l.id) }, emblem(l.id), h('b', {}, name), kind && h('small', {}, cap(kind)), r && h('span', { class: 'res ' + (r.clean ? 'win' : '') }, `${r.clean ? n : r.best}/${n}`)));
      }))))));
  }
  const mine = l => l.moves.map((_, i) => i).filter(i => (i % 2 === 0) === (l.color ? l.color === 'w' : color === 'w'));

  function open(id, mode, from) {
    const l = ALL.find(x => x.id === id); if (!l) return;
    color = l.color; const c = new Chess(), ms = l.moves.map(m => c.move(m));
    D = { l, ms, turns: mine(l), at: 0, slips: new Set(), said: null, note: '', hint: 0, mode: mode || (record(id) ? 'practice' : 'watch') };
    $('op-list').hidden = true; $('drill').hidden = false;
    ground ||= listen(Chessground($('drill-board'), { drawable: { brushes }, premovable: { enabled: false }, movable: { free: false, showDests: true, events: { after: tried } }, animation: { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 200 } }));
    begin(D.mode, from); ground.redrawAll(); scrollTo(0, 0);
  }
  // from: where this line was left, and which moves had been missed until then.
  function begin(mode, from) {
    clearTimeout(timer); Object.assign(D, { mode, at: 0, slips: new Set((from?.slips || []).filter(Number.isInteger)), said: null, note: '', hint: 0, saved: false }); if (from?.at > 0 && from.at < D.ms.length) D.at = from.at;
    draw(); if (mode === 'practice') reply();
  }
  const isMine = i => D.turns.includes(i), num = i => `${(i >> 1) + 1}${i % 2 ? '…' : '.'} ${mv(D.ms[i].san)}`;
  const why = i => whyMove(D.l, D.ms, i);
  // In practice the other side answers by itself after a short pause.
  function reply() {
    clearTimeout(timer);
    if (D.at >= D.ms.length || isMine(D.at)) return;
    const me = D; timer = setTimeout(() => { if (D === me && D.mode === 'practice') { D.at++; draw(); } }, D.at ? 900 : 500);
  }
  function tried(from, to) {
    const want = D.ms[D.at], c = new Chess(want.before), m = c.move({ from, to, promotion: 'q' });
    if (m.san === want.san) { D.said = D.at; D.at++; D.note = ''; D.hint = 0; draw(); return reply(); }
    D.slips.add(D.at);
    const known = book[m.after.split(' ').slice(0, 2).join(' ')];
    D.note = known ? `${mv(m.san)} is played too (${known.slice(4)}), but this line goes another way. Try again.` : `${mv(m.san)} leaves the main line. Try again, or ask for a hint.`;
    draw();
  }
  function board() {
    const last = D.ms[D.at - 1], fen = last ? last.after : D.ms[0].before, c = new Chess(fen), turn = c.turn() === 'w' ? 'white' : 'black', go = D.mode === 'practice' && D.at < D.ms.length && isMine(D.at), dests = new Map();
    if (go) for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    const me = D.l.color, you = prefs.get().player || 'You'; strips(h, $('drill-top'), $('drill-bottom'), { fen, flip: me === 'b', names: { w: me === 'w' ? you : 'White', b: me === 'b' ? you : 'Black' } });
    ground.set({ fen, orientation: D.l.color === 'w' ? 'white' : 'black', turnColor: turn, check: c.inCheck(), lastMove: last ? [last.from, last.to] : [], movable: { color: go ? turn : undefined, dests } });
    const w = D.ms[D.at];
    ground.setAutoShapes(go && D.hint ? [D.hint > 1 ? { orig: w.from, dest: w.to, brush: 'best' } : { orig: w.from, brush: 'best' }] : []);
  }
  // One mark for each of your moves: right the first time, missed or helped, or still to come.
  const beads = () => h('div', { class: 'beads', role: 'img', 'aria-label': `${D.turns.filter(i => i < D.at).length} of ${D.turns.length} moves played, ${D.slips.size} missed` }, D.turns.map(i => h('i', { class: D.slips.has(i) ? 'miss' : i < D.at ? 'ok' : i === D.at ? 'now' : null })));
  const coach = (title, small, ...kids) => coachBox('on', title, small, ...kids);
  function draw() {
    const { l, ms, mode, at } = D, end = at >= ms.length, focus = document.activeElement?.id; if (end) unmark('drill'); else mark({ k: 'drill', id: l.id, mode, at, slips: [...D.slips] });
    const seg = h('div', { class: 'segment', role: 'group', 'aria-label': 'Mode' }, [['watch', 'Watch'], ['practice', 'Practice']].map(([v, t]) => h('button', { id: 'dm-' + v, 'aria-pressed': String(v === mode), onclick: () => begin(v) }, t)));
    $('drill-name').replaceChildren(h('b', {}, l.name), h('small', {}, `You play ${l.color === 'w' ? 'White' : 'Black'}. ${l.about}`));
    const shown = mode === 'watch' ? ms.length : at;
    const strip = h('div', { class: 'line played' }, ms.slice(0, shown).map((m, i) => h('button', { id: 'dl-' + i, 'aria-current': i === at - 1 || null, disabled: mode !== 'watch', onclick: () => { D.at = i + 1; draw(); } }, (i % 2 ? '' : i / 2 + 1 + '. ') + m.san)));
    const panel = end ? [finished(mode === 'watch' ? `You’ve seen all ${ms.length} moves. You’re done.` : `You’ve played all ${D.turns.length} of your moves. You’re done.`)] : [];
    if (mode === 'watch') {
      panel.push(at ? coach(isMine(at - 1) ? `Why you play ${mv(ms[at - 1].san)}` : `${l.color === 'w' ? 'Black' : 'White'} plays ${mv(ms[at - 1].san)}`, num(at - 1), says('The reason', why(at - 1)), end && says('From here, in a real game', l.plan))
        : coach(l.name, 'Coach', says('The opening', l.about), says('Your plan', l.plan), h('p', { class: 'more' }, btn('d-guide', 'Full guide with mistakes and famous games', () => guide(l.id), 'link'))));
      panel.push(h('div', { class: 'acts' }, btn('d-prev', 'Back', () => { D.at = Math.max(0, D.at - 1); draw(); }), end ? btn('d-try', 'Now play it yourself', () => begin('practice'), 'main') : btn('d-next', at ? 'Next move' : 'Start', () => { D.at++; draw(); }, 'main')), strip);
    } else if (end) {
      const n = D.turns.length, good = n - D.slips.size, was = record(l.id);
      if (!D.saved) { D.saved = true; if (good === n) win($('drill-board')); save(l.id, { best: Math.max(good, was?.best || 0), clean: was?.clean || good === n }); earn('drill', l.id + new Date().toDateString()); if (good === n) earn('learned', l.id); }
      panel.push(beads(), coach(good === n ? `${n} of ${n}, you know this line` : `${good} of ${n} moves from memory`, 'Coach', says('How it went', good === n ? 'Every move right the first time.' : `The ones to look at again: ${[...D.slips].sort((a, b) => a - b).map(num).join(', ')}.`), says('From here, in a real game', l.plan)),
        h('div', { class: 'acts' }, btn('d-again', 'Practice again', () => begin('practice'), good === n ? '' : 'main'), btn('d-list', 'Choose another line', list, good === n ? 'main' : '')), strip);
    } else {
      const k = D.turns.indexOf(at), go = isMine(at);
      panel.push(h('h2', {}, go ? 'Your move' : 'Your opponent is thinking', h('small', {}, go ? ` ${k + 1} of ${D.turns.length}` : ` ${D.turns.filter(i => i < at).length} of ${D.turns.length} played`)), beads());
      if (D.note) panel.push(h('p', { class: 'verdict', role: 'status' }, D.note));
      else if (go && D.hint) panel.push(h('p', { class: 'verdict', role: 'status' }, D.hint > 1 ? `It’s ${mv(ms[at].san)}.` : 'Move the marked piece.'));
      if (D.said != null) panel.push(coach(`Yes, ${mv(ms[D.said].san)}`, num(D.said), says('The reason', why(D.said)), go && at - 1 > D.said && says(`${l.color === 'w' ? 'Black' : 'White'} answered ${mv(ms[at - 1].san)}`, why(at - 1))));
      else if (k === 0) panel.push(h('p', {}, 'Play the line from memory. The other side answers by itself.'));
      const help = () => { D.slips.add(D.at); D.note = ''; D.hint = Math.min(2, D.hint + 1); draw(); };
      panel.push(h('div', { class: 'acts' }, h('button', { id: 'd-hint', disabled: !go || D.hint > 1, onclick: help }, D.hint ? 'Show the move' : 'Hint'), btn('d-restart', 'Start over', () => begin('practice'), 'quiet')), strip);
    }
    // The buttons sit above the coach, so they stay put while the text changes length.
    const acts = panel.find(x => x.className === 'acts'), rest = panel.filter(x => x !== acts), head = rest[0].tagName === 'H2' || end ? [rest.shift()] : [];
    $('drill-panel').replaceChildren(seg, ...head, acts, ...rest); board();
    const cur = strip.querySelector('[aria-current]'); if (cur && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = cur.offsetLeft - strip.clientWidth / 2;
    if (focus) ($(focus) || $(focus === 'd-next' ? 'd-try' : 'd-hint'))?.focus({ preventScroll: true });
  }
  $('drill-back').onclick = list;
  addEventListener('keydown', e => {
    if (!visible() || !D || D.mode !== 'watch' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !/^Arrow(Left|Right)$/.test(e.key)) return;
    e.preventDefault(); D.at = Math.max(0, Math.min(D.ms.length, D.at + (e.key === 'ArrowRight' ? 1 : -1))); draw();
  });
  return {
    list, open, stop: () => clearTimeout(timer), resume: () => { if (D) { draw(); if (D.mode === 'practice') reply(); } },
    // The course line a reviewed game followed the longest, at least two full moves of it.
    match(moves, side) {
      let best = null, most = 3;
      for (const l of ALL) if (l.color === side) { let n = 0; while (n < l.moves.length && l.moves[n] === moves[n]) n++; if (n > most) { most = n; best = l; } }
      return best && { ...best, shared: most };
    },
  };
}
