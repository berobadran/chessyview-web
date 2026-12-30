// The line above and below a board: whose side it is, what they have captured, and how far ahead they are.
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 }, START = { p: 8, n: 2, b: 2, r: 2, q: 1 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
export function material(fen) {
  const n = { w: {}, b: {} }, sum = { w: 0, b: 0 };
  for (const c of fen.split(' ')[0]) { const k = c.toLowerCase(); if (!VALUE[k]) continue; const s = c === k ? 'b' : 'w'; n[s][k] = (n[s][k] || 0) + 1; sum[s] += VALUE[k]; }
  // A promoted pawn is off the board but wasn't captured, so extra pieces are taken off the missing pawns.
  const lost = s => { const extra = 'nbrq'.split('').reduce((t, k) => t + Math.max(0, (n[s][k] || 0) - START[k]), 0); return 'pnbrq'.split('').flatMap(k => Array(Math.max(0, START[k] - (n[s][k] || 0) - (k === 'p' ? extra : 0))).fill(k)); };
  return { took: { w: lost('b'), b: lost('w') }, ahead: { w: sum.w - sum.b, b: sum.b - sum.w } };
}
export function strips(h, top, bottom, { fen, flip, names, more = {}, masked }) {
  const m = material(fen);
  const fill = (el, c) => {
    const took = m.took[c], count = {}; for (const k of took) count[k] = (count[k] || 0) + 1;
    // In Memory chess the row only says how many pieces are gone.
    if (masked) { const n = took.length; el.replaceChildren(h('span', { class: 'whose' }, h('i', { class: 'side ' + c, role: 'img', 'aria-label': c === 'w' ? 'White' : 'Black' }), h('span', {}, names[c])), h('span', { class: 'took cg-wrap masked', role: 'img', 'aria-label': n ? `Captured ${n}` : null, hidden: !n }, h('span', {}, Array.from({ length: n }, () => h('piece', { class: `pawn ${c === 'w' ? 'black' : 'white'}` }))))); return; }
    el.replaceChildren(h('span', { class: 'whose' }, h('i', { class: 'side ' + c, role: 'img', 'aria-label': c === 'w' ? 'White' : 'Black' }), h('span', {}, names[c])),
      h('span', { class: 'took cg-wrap', role: 'img', 'aria-label': took.length ? 'Captured ' + Object.entries(count).map(([k, v]) => `${v} ${NAME[k]}${v > 1 ? 's' : ''}`).join(', ') : null, hidden: !took.length }, Object.entries(count).map(([k, v]) => h('span', {}, Array.from({ length: v }, () => h('piece', { class: `${NAME[k]} ${c === 'w' ? 'black' : 'white'}` }))))),
      m.ahead[c] > 0 && h('b', { class: 'ahead', 'aria-label': `${m.ahead[c]} ahead` }, '+' + m.ahead[c]) || '', more[c] ? h('span', { class: 'clock' }, more[c]) : '');
  };
  fill(top, flip ? 'w' : 'b'); fill(bottom, flip ? 'b' : 'w');
}
