// Looking back through a game that is still going: the board steps through the moves, and one button leads back to the live position.
export function lookback({ h, btn }) {
  let at = null, redraw = () => {};
  const move = k => { at = k; redraw(); };
  return {
    get on() { return at != null; },
    open(k) { at = k; }, close() { const was = at != null; at = null; return was; },
    // The list of moves. Tapping one goes there.
    strip(labels, now, go = move) {
      const el = h('div', { class: 'line played' }, labels.map((t, i) => h('button', { 'aria-current': i === now - 1 || null, onclick: () => go(i + 1) }, (i % 2 ? '' : i / 2 + 1 + '. ') + t)));
      requestAnimationFrame(() => { const c = el.querySelector('[aria-current]'); el.scrollLeft = c ? c.offsetLeft - el.offsetLeft - el.clientWidth / 2 + c.offsetWidth / 2 : 0; }); return el;
    },
    // o: labels, board(k), about(k), show(...kids), extra, live: [text, go], draw
    draw(o) {
      redraw = o.draw; const n = o.labels.length, k = at = Math.max(0, Math.min(at, n)); o.board(k);
      const key = (id, name, to, path, off) => { const b = h('button', { id, 'aria-label': name, title: name, disabled: off, onclick: () => move(to) }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`; return b; };
      o.show(h('h2', { 'aria-live': 'polite' }, k ? `Move ${Math.ceil(k / 2)}, ${k % 2 ? 'White' : 'Black'}` : 'The start', h('small', {}, ` ${k} of ${n}`)), h('p', { class: 'then' }, k ? o.about(k) : 'The pieces before the first move.'),
        h('div', { class: 'stepper', role: 'group', 'aria-label': 'Step through the moves' }, key('lb-first', 'First position', 0, 'M6 5v14M18 5l-8 7 8 7', !k), key('lb-prev', 'Previous move', k - 1, 'M15 5l-8 7 8 7', !k), key('lb-next', 'Next move', k + 1, 'M9 5l8 7-8 7', k === n), key('lb-last', 'Latest move', n, 'M18 5v14M6 5l8 7-8 7', k === n)),
        this.strip(o.labels, k), ...(o.extra || []), h('div', { class: 'acts' }, btn('lb-live', o.live, () => { at = null; redraw(); }, 'main')));
    },
  };
}
