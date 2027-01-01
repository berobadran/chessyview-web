// The shape around the chosen button of a group flows to the next one like a drop of liquid: it runs ahead through a thin neck, and the rest is pulled after it.
// It works on any group below, also when the page draws the whole group again, so the code behind the buttons knows nothing about it.
const GROUPS = '.segment,.tabs,.tiles,.parts,.times,.pills,.stops,nav', NS = 'http://www.w3.org/2000/svg', KEEP = 250;
const clamp = x => Math.max(0, Math.min(1, x)), mix = (a, b, p) => a + (b - a) * p, ease = x => (x = clamp(x)) < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, out = x => 1 - (1 - clamp(x)) ** 3;

// Distance from a point to a shape, below zero inside it. Joining two shapes with some softness k gives the liquid its curves.
const box = (x, y, b) => { const r = Math.min(b.r, b.w, b.h), qx = Math.abs(x - b.x) - b.w + r, qy = Math.abs(y - b.y) - b.h + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
const join = (a, b, k) => { if (k < .01) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };

// The outline at time t (0 to 1) on the way from one box to another. Boxes have a middle (x, y), half a width and height (w, h) and a corner r.
export function flow(from, to, t) {
  const dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, p1 = out(t / .66), p0 = ease((t - .2) / .8);
  const at = (p, s) => ({ x: from.x + dx * p, y: from.y + dy * p, w: mix(from.w, to.w, p) * s, h: mix(from.h, to.h, p) * s, r: mix(from.r, to.r, p) * s });
  const swell = t > .7 ? 1 + .025 * Math.sin((t - .7) / .3 * Math.PI) : 1;
  const a = at(p1, mix(.5, 1, ease((t - .12) / .66)) * swell), b = at(p0, mix(1, .4, ease(t / .75))), gap = (p1 - p0) * far, size = Math.min(from.h, to.h, from.w, to.w);
  const open = clamp(gap / (size * 1.6)), neck = size * mix(.5, .17, open), k = size * .75 * open;
  const f = (x, y) => {
    const s = clamp(((x - b.x) * ux + (y - b.y) * uy) / (gap || 1)), line = Math.hypot(x - b.x - ux * gap * s, y - b.y - uy * gap * s) - neck;
    return join(join(box(x, y, a), line, k), box(x, y, b), k);
  };
  const reach = (b, x, y) => { const r = Math.min(b.r, b.w, b.h); return Math.abs(x) * (b.w - r) + Math.abs(y) * (b.h - r) + r; };
  const along = b => b.x * ux + b.y * uy, end = (b, way) => { let m = reach(b, ux, uy) + k; for (let j = 0; j < 40; j++) { const d = f(b.x + ux * m * way, b.y + uy * m * way); if (d < .05) break; m -= d; } return along(b) + m * way; };
  const lo = Math.min(along(a) - reach(a, ux, uy), along(b) - reach(b, ux, uy), end(b, -1)), hi = Math.max(along(a) + reach(a, ux, uy), along(b) + reach(b, ux, uy), end(a, 1));
  const side = a.x * -uy + a.y * ux, wide = Math.max(reach(a, -uy, ux), reach(b, -uy, ux)) + k, N = 44, up = [], down = [];
  // Cuts across the way, closer together near the two ends. On each one, walk in from both sides until the shape begins.
  for (let i = 0; i <= N; i++) {
    const s = mix(lo, hi, (1 - Math.cos(Math.PI * i / N)) / 2);
    for (const [list, way] of [[up, 1], [down, -1]]) {
      let m = wide, hit = false; for (let j = 0; j < 40; j++) { const q = side + m * way, d = f(s * ux - q * uy, s * uy + q * ux); if (d < .05) { hit = true; break; } m -= d; if (m < -wide) break; }
      if (hit) { const q = side + m * way; list.push([s * ux - q * uy, s * uy + q * ux]); }
    }
  }
  return { a, d: 'M' + [...up, ...down.reverse()].map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z' };
}

export function liquid() {
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), seen = new Map(), root = document.documentElement;
  const keyOf = g => g.matches('.mine-parts') ? 'mine' : [g.parentNode.closest('[id]')?.id, g.className.replace(/ ?\b(liq|flowing)\b/g, ''), g.getAttribute('aria-label')].join('|');
  const chosen = b => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true' || !['false', null].includes(b.getAttribute('aria-current'));
  // In the bar at the bottom the shape sits behind the icon, everywhere else it is the button itself.
  const spot = (g, b) => g.localName === 'nav' && root.classList.contains('app') ? b.querySelector('svg') : b;
  const spotBox = (g, b) => { const o = g.getBoundingClientRect(), r = spot(g, b).getBoundingClientRect(), w = r.width / 2, h = r.height / 2; return { x: r.left - o.left - g.clientLeft + g.scrollLeft + w, y: r.top - o.top - g.clientTop + g.scrollTop + h, w, h, r: Math.min(parseFloat(getComputedStyle(spot(g, b)).borderTopLeftRadius) || 0, w, h) }; };
  const clear = c => c === 'transparent' || /,\s*0\)$|\/ 0\)$/.test(c), el = (n, o) => { const e = document.createElementNS(NS, n); for (const k in o) e.setAttribute(k, o[k]); return e; };

  function stop(m) { cancelAnimationFrame(m.raf); m.svg?.remove(); m.g.classList.remove('flowing'); m.raf = 0; m.svg = null; m.now = null; }
  function start(m, g, old, b) {
    const from = m.now || spotBox(g, old), to = spotBox(g, b); stop(m); m.g = g;
    const look = getComputedStyle(spot(g, b)), fill = look.backgroundColor, ring = /inset/.test(look.boxShadow) ? [look.boxShadow.match(/(?:rgb|color|oklab|lab)a?\([^)]*\)|#\w+/)?.[0], 1.5] : parseFloat(look.borderTopWidth) > 0 && !clear(look.borderTopColor) ? [look.borderTopColor, parseFloat(look.borderTopWidth)] : null;
    if (clear(fill) && !ring) return;
    const svg = el('svg', { class: 'flow', 'aria-hidden': 'true' }), all = [...g.querySelectorAll('button')].filter(x => x.offsetWidth), path = el('path', { fill, ...(ring && { stroke: ring[0], 'stroke-width': ring[1] }) });
    // Buttons with a color of their own would cover the liquid, so that color is drawn underneath it for now.
    g.classList.add('liq'); if (getComputedStyle(g).position === 'static') g.style.position = 'relative';
    for (const x of all) { const s = getComputedStyle(spot(g, x === b ? old : x)).backgroundColor; if (!clear(s)) { const q = spotBox(g, x); svg.append(el('rect', { x: q.x - q.w, y: q.y - q.h, width: q.w * 2, height: q.h * 2, rx: q.r, fill: s })); } }
    svg.append(path); g.prepend(svg); g.classList.add('flowing'); m.svg = svg;
    const inset = ring ? ring[1] / 2 : 0; for (const q of [from, to]) if (inset && !q.cut) { q.w -= inset; q.h -= inset; q.r = Math.max(0, q.r - inset); q.cut = true; }
    const time = 230 + Math.min(80, Math.hypot(to.x - from.x, to.y - from.y) * .3); let last = 0, done = 0;
    const frame = now => {
      // A late frame slows it down instead of making it jump.
      done += last ? Math.min(now - last, 25) : 8; last = now; const t = done / time; if (t >= 1 || !m.g.isConnected && done > 60) return stop(m);
      const s = flow(from, to, t); path.setAttribute('d', s.d); m.now = { ...s.a, cut: inset > 0 }; m.raf = requestAnimationFrame(frame);
    };
    path.setAttribute('d', flow(from, to, 0).d); m.raf = requestAnimationFrame(frame);
  }

  function scan() {
    const now = performance.now(), here = new Set();
    for (const g of document.querySelectorAll(GROUPS)) {
      if (!g.offsetWidth) continue; const all = [...g.querySelectorAll('button')], on = all.filter(chosen); if (on.length !== 1 || !on[0].offsetWidth) continue;
      const key = keyOf(g), b = on[0], name = b.id || b.textContent; if (here.has(key)) continue; here.add(key);
      const m = seen.get(key); if (!m) { seen.set(key, { g, name, raf: 0 }); continue; }
      const old = m.name, fresh = !m.gone || now - m.gone < KEEP; m.gone = 0; m.name = name;
      if (old !== name) { const o = fresh && !calm.matches && all.find(x => (x.id || x.textContent) === old); if (o?.offsetWidth) start(m, g, o, b); else { stop(m); m.g = g; } }
      // The same group drawn again while it was still flowing: the liquid moves over to the new one.
      else if (m.g !== g) { if (m.svg) { m.g.classList.remove('flowing'); g.classList.add('liq', 'flowing'); if (getComputedStyle(g).position === 'static') g.style.position = 'relative'; g.prepend(m.svg); } m.g = g; }
    }
    for (const [key, m] of seen) if (!here.has(key) && !m.gone) m.gone = now;
  }
  const has = n => n.nodeType === 1 && n.localName !== 'piece' && n.localName !== 'square' && (n.matches(GROUPS) || n.querySelector(GROUPS));
  new MutationObserver(l => {
    if (l.some(r => r.type === 'attributes' ? r.attributeName === 'hidden' || r.attributeName === 'data-view' || r.target.closest(GROUPS) : [...r.addedNodes].some(n => has(n) || n.localName === 'button' && r.target.closest?.(GROUPS)))) scan();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected', 'aria-current', 'hidden', 'data-view'] });
  scan();
}
