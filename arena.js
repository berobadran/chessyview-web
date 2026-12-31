// The arena: the fight on the screen, with an arcade stick and five buttons under it.
import { step, begin, power, WORTH, finished, rival, CAST, A, G, f as S, SIZE, STAGE, VIEW, HZ, INTRO, FULL, L, R, U, D, HP, LP, BL, HK, LK, QUIT } from './brawl.js';
import { man as paintMan, pixels, posing, warm, warmFx, effect, growing, many, gem, portrait, uri, TITLE, DENSE } from './fighters.js';
import { drawStage, drawAir, stage, TALL, FLOOR } from './stages.js';
import { fightSound } from './sound.js';
import { carve, carved, keys as keycaps, surfaces } from './stone.js';

const P = 256, BTN = [['hp', HP, 'High', 'punch'], ['hk', HK, 'High', 'kick'], ['bl', BL, 'Block', ''], ['lp', LP, 'Low', 'punch'], ['lk', LK, 'Low', 'kick']], SHORT = { [HP]: 'HP', [LP]: 'LP', [HK]: 'HK', [LK]: 'LK' };
export const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const KEYBOARD = { ArrowLeft: L, ArrowRight: R, ArrowUp: U, ArrowDown: D, KeyA: L, KeyD: R, KeyW: U, KeyS: D, KeyU: HP, KeyO: HK, KeyK: BL, KeyJ: LP, KeyL: LK };
const WORDS = { D: 'down', F: 'toward them', B: 'away from them', U: 'up' }, BUTTON = { [HP]: 'high punch', [LP]: 'low punch', [HK]: 'high kick', [LK]: 'low kick' };

// The special moves of a fighter, as arrows. dir says which way they are facing.
export function moveList(h, who, dir = 1, px = 1.5) {
  const side = c => (c === 'F' || c === 'B' ? ((c === 'F') === dir > 0 ? 'R' : 'L') : c);
  return h('ul', { class: 'combos' }, CAST[who].specials.map(m => h('li', {}, carved(h, 'span', m.n, 14, 'bone', px), h('span', { class: 'keys', role: 'img', 'aria-label': [...m.q].map(c => WORDS[c]).join(', ') + ', ' + BUTTON[m.b] }, keycaps([...m.q].map(side).join(''), SHORT[m.b], px)))));
}

/* What flies and flashes */
const hash = n => { n = Math.imul(n ^ n >>> 15, 2246822519); return ((n ^ n >>> 13) >>> 0) / 4294967296; };
// Magic in flight. It faces right here; the caller turns the picture round.
const FLIGHT = { 'Bone shard': 'shard', Fireball: 'fireball', Wildfire: 'runfire', 'Cursed skull': 'skull', 'Venom spit': 'venom', 'Plague cloud': 'plague', 'Returning blade': 'blade', 'Shadow orb': 'orb' };

/* One visit to the arena.
   me: which fighter is yours, 0 for the attacker. who, names, types: a list for both. link: the shared fight from duet.js, or null to play against the computer. */
export function arena({ h, btn, me, who, names, types, white = 0, stageNo, link = null, direct = () => true, relayed = () => {}, buzz = () => {}, title, won = () => {}, closed = () => {}, text, level = .35, once = false, exit = null }) {
  document.querySelector('#arena')?.remove();
  const alt = [0, who[0] === who[1] ? 1 : 0], ids = who.map(w => CAST[w].id), box = h('div', { id: 'arena', role: 'dialog', 'aria-label': 'The arena', 'data-part': 'meet' }), view = h('canvas', { role: 'img', 'aria-label': 'The fight' }), low = document.createElement('canvas'); low.width = VIEW * DENSE; low.height = TALL * DENSE;
  const x = low.getContext('2d'), X = view.getContext('2d'), snap = v => Math.round(v * DENSE) / DENSE; let gone = false, raf = 0, last = 0, spare = 0, frames = 0, local = null, cpu = null, told = false, stalled = 0, sent = 0, quitting = 0, quit = false, ended = 0;
  let art = false, seen; const loaded = new Promise(r => { seen = r; }), load = () => Promise.all([...ids.map((id, k) => warm(id, alt[k])), ...ids.map((id, k) => warmFx(id, alt[k])), stage(stageNo).ready]).then(() => { if (!gone) { art = true; seen(); say2(); draw(); } }, () => { if (!gone) setTimeout(load, 2500); });
  const faces = ids.map(id => { const i = new Image(); i.src = uri(portrait(id, 96)).slice(5, -2); return i; });

  /* The controls. A thumb can slide from one direction or button to the next without lifting. */
  const down = new Map(); let keys = 0, latch = 0;
  const pad = h('div', { class: 'joy', role: 'group', 'aria-label': 'Move' }), nub = h('i'); pad.append(nub);
  const five = h('div', { class: 'five', role: 'group', 'aria-label': 'Attack' }, BTN.map(([k, bit, a, b]) => h('div', { class: 'hit ' + k, 'data-bit': bit }, carved(h, 'b', a, 16, 'bone', 1.25), b && carved(h, 'b', b, 16, 'bone', 1.25))));
  const held = () => { let v = keys; for (const b of down.values()) v |= b; return v; };
  const paint = () => { const v = held(); for (const b of five.children) b.classList.toggle('on', !!(v & b.dataset.bit)); const dx = (v & R ? 1 : 0) - (v & L ? 1 : 0), dy = (v & D ? 1 : 0) - (v & U ? 1 : 0), n = dx && dy ? .72 : 1; nub.style.transform = `translate(${dx * n * 62}%,${dy * n * 62}%)`; pad.classList.toggle('on', !!(dx || dy)); };
  const where = e => { const b = pad.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2; if (Math.hypot(dx, dy) < b.width * .11) return 0; const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) & 7; return [R, R | D, D, D | L, L, L | U, U, U | R][a]; };
  const which = e => { let best = 0, near = 1e9; for (const b of five.children) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < near && d < r.width * .95) { near = d; best = +b.dataset.bit; } } return best; };
  const hold = (el, read) => {
    const set = e => { const v = read(e), was = down.get(e.pointerId); down.set(e.pointerId, v); if (v !== was) { latch |= v; paint(); if (el === five && v && v & ~(was || 0)) buzz(6); } };
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ } down.delete(e.pointerId); set(e); });
    el.addEventListener('pointermove', e => { if (down.has(e.pointerId)) set(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, e => { if (down.delete(e.pointerId)) paint(); });
  };
  hold(pad, where); hold(five, which);
  const key = e => { const k = KEYBOARD[e.code]; if (!k || box.dataset.part !== 'fight' || e.metaKey || e.ctrlKey) return; e.preventDefault(); if (e.type === 'keydown') { keys |= k; if (!e.repeat) latch |= k; } else keys &= ~k; paint(); };
  addEventListener('keydown', key); addEventListener('keyup', key); const blur = () => { keys = 0; down.clear(); paint(); }; addEventListener('blur', blur);
  for (const t of ['contextmenu', 'touchmove', 'gesturestart', 'dblclick']) box.addEventListener(t, e => { if (t !== 'touchmove' || !e.target.closest?.('.meet')) e.preventDefault(); }, { passive: false });

  /* What the fight says about itself. A frame may be played twice when the other phone's buttons arrive, so everything is told only once. */
  const heard = new Map(), bits = [], flashes = []; let numbers = [];
  const say = (s0 => (kind, k, more) => {
    const F = s0()[G.F], id = kind + k, old = heard.get(id); if (old != null && Math.abs(F - old) < 6) return; heard.set(id, F); fightSound(kind);
    const s = s0(), o = k * SIZE, px = s[o + S.X] / P, py = FLOOR - s[o + S.Y] / P, puff = (n, c, y, v, up = 0) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = Math.random() * v; bits.push({ x: px, y: py - y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - up, t: 14 + Math.random() * 14, c: c[i % c.length], s: 1 + (i % 3 > 1) }); } };
    const flash = (name, y, slow = 3, dx = 0) => flashes.push({ k, name, x: px + dx, y: py - y, t: 0, slow, dir: s[o + S.DIR] });
    if (kind === 'hit' || kind === 'smash') { const hard = kind === 'smash', y = s[o + S.LOW] ? 46 : 66; flash('spark', y, hard ? 4 : 2.500, s[o + S.DIR] * 10); flash('blood', y, hard ? 5 : 3.500, s[o + S.DIR] * 6); puff(hard ? 16 : 5, ['#a80f14', '#7c0a10', '#d42a22'], y, hard ? 3.6 : 2.2, 1); if (hard) buzz(18); } if (kind === 'block') flash('guard', 62, 3, s[o + S.DIR] * 16); if (kind === 'thud' || kind === 'quake') flash('dust', 0, 5); if (kind === 'land') flash('dust', -3, 3);
    if (kind === 'freeze') puff(26, ['#ffffff', '#aeeeff', '#5fd0f5'], 50, 3.4); if (kind === 'ice') flashes.push({ k, name: 'snow', x: s[o + S.SX] / P, y: FLOOR, t: 0, slow: 5, dir: 1 }); if (kind === 'thunder') buzz(12); if (kind === 'vanish' || kind === 'appear') flash(ids[k] === 'tempest' ? 'sparks' : 'smoke', ids[k] === 'tempest' ? 52 : 0, 4);
    if ((kind === 'hit' || kind === 'smash') && k === me) buzz(kind === 'smash' ? 40 : 14); if (kind === 'clash') bits.push(...Array.from({ length: 18 }, () => ({ x: s[S.SX] / P, y: FLOOR - s[S.SY] / P, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 6, t: 18, c: '#ffffff', s: 2 })));
    if (more && (kind === 'hit' || kind === 'smash')) numbers.push({ x: px, y: py - 100, n: more, t: 40 });
  })(() => state());
  const state = () => link?.sync ? link.sync.s : local || rest, might = types ? types.map(power) : [100, 100], rest = begin(who[0], who[1], ...might);

  function man(s, k, cam) {
    const o = k * SIZE, q = s[o + S.ACT], t = s[o + S.T], id = ids[k], m = q === A.SPEC ? CAST[who[k]].specials[s[o + S.MV]] : null, dir = s[o + S.DIR]; let px = snap(s[o + S.X] / P - cam), py = snap(FLOOR - s[o + S.Y] / P);
    if ((m?.k === 'port' || m?.k === 'blink') && t >= m.s && t < m.s + 12) return;
    if ((q === A.HURT || q === A.ICE && s[G.STOP]) && s[G.STOP]) px += s[G.STOP] & 2 ? 2 : -2;
    const how = posing(s, o), gone_ = s[G.OVER] && s[G.OVER] !== k + 1 ? Math.max(0, s[G.OT] - 66) : 0, c = gem(id, alt[k]), rushing = m?.k === 'rush' && t > m.s && t < m.s + m.len, rising = m?.k === 'rise' && t > m.s && t < m.s + 26;
    x.save(); x.translate(px, py); if (dir < 0) x.scale(-1, 1);
    if (gone_) crumble(x, id, alt[k], how, gone_, c); else {
      const fx = (name, n, a, b, turn) => effect(x, id, alt[k], name, n, a, b, turn), F = s[G.F], cutting = m?.k === 'cut' && t >= m.s && t < m.s + m.len, whirl = m?.k === 'whirl' && t >= m.s && t < m.s + m.len ? t - m.s : -1;
      // Behind the fighter: wings, wind and whatever they drag along.
      if (rising) fx('phoenix', t / 4, 2, -66); if (rushing && id === 'tempest') fx('storm', t / 3, 34, -62); if (rushing && id === 'gnash') fx('charge', t / 3, 40, -54); if (rushing && id === 'mire') fx('roll', t / 3, 4, -34);
      if (whirl >= 0) swing(whirl, fx, false);
      if (rushing || rising || cutting) for (const d of [24, 16, 8]) { x.globalAlpha = d === 8 ? .45 : d === 16 ? .28 : .14; paintMan(x, id, alt[k], how, -d * (cutting ? 3 : 1), rising ? d : 0); } x.globalAlpha = 1; paintMan(x, id, alt[k], how);
      if (whirl >= 0) swing(whirl, fx, true);
      if (rushing && id === 'rime') { fx('snow', t / 3, 34, 2); fx('snow', t / 3 + 2, -14, 2); }
      // Magic gathers in the hands before it is thrown.
      const at = !m || t >= m.s ? null : m.k === 'shot' && id !== 'gnash' && FLIGHT[m.n] ? [10 + 24 * t / m.s, -Math.max(24, m.y)] : m.k === 'cone' ? [22, -72] : m.k === 'pillar' ? [34, -18] : m.k === 'sky' ? [6, -118] : m.k === 'slam' ? (m.under ? [30, -46] : [16, -100]) : m.k === 'cut' ? [-6, -50] : m.k === 'port' ? [0, -50] : null;
      if (at && t > 3) fx('gather-' + id, t / 3, ...at);
      if (m?.k === 'flurry' && t >= m.s && t < m.s + m.len) fx('claw', (t - m.s) / 2, 14, -64);
      if (m?.k === 'cone' && t >= m.s && t < m.s + m.len + 6) fx('breath', Math.min(5, (t - m.s) / 3), 16, -74);
      if (q === A.ATK && s[o + S.MV] === 4 && t > 5 && t < 15) fx('arc', (t - 6) / 3, 0, -62);
      if (q === A.ICE) { x.globalAlpha = .72; fx('frozen', 0, 0, 2); x.globalAlpha = 1; }
      if (q === A.DIZZY) for (let i = 0; i < 4; i++) { const a = F / 9 + i * 1.57; fx('star', (F >> 3) + i, Math.cos(a) * 17 + 6, -112 + Math.sin(a) * 4); }
    }
    x.restore();
    // What happens away from the hands.
    const there = snap(s[o + S.SX] / P - cam), foe = (1 - k) * SIZE, z = m ? t - m.s : -1;
    if (m?.k === 'slam' && z >= 0 && z < 18) {
      if (m.under) growing(x, id, alt[k], 'hands', z >> 3, snap(s[foe + S.X] / P - cam), FLOOR + 3, Math.sin(z / 18 * Math.PI) * 1.25);
      else for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const n = z - i * 2.5; if (n >= 0 && n < 12) effect(x, id, alt[k], 'quake', n / 2.5, px + e * (28 + i * 34), FLOOR + 3); }
    }
    if (m?.k === 'pillar' && z >= 0 && z < m.len + 18) { x.globalAlpha = z > m.len + 12 ? .5 : 1; growing(x, id, alt[k], 'spikes', 0, there, FLOOR + 3, z < 4 ? (z + 1) / 4 : z > m.len + 9 ? 1 - (z - m.len - 9) / 9 : 1); x.globalAlpha = 1; }
    if (m?.k === 'sky' && t >= m.aim && z < 0) effect(x, id, alt[k], 'mark', (t - m.aim) / 6, there, FLOOR + 1); if (m?.k === 'sky' && z >= 0 && z < 12) effect(x, id, alt[k], 'skybolt', z / 2.5, there, FLOOR + 4);
    if (m?.k === 'cut' && z >= 2 && z < m.len + m.wait + 9 && (z < m.len + 4 || z >= m.len + m.wait)) { x.save(); x.translate((there + px) / 2, FLOOR - 58); if (dir < 0) x.scale(-1, 1); effect(x, id, alt[k], 'cut', z < m.len + 4 ? 3 : 1 + (z - m.len - m.wait) / 3, 0, 0, z < m.len + 4 ? 0 : -.12); x.restore(); }
  }
  // An anchor on its chain, going round overhead: behind the fighter for half of the way, in front for the other half.
  function swing(n, fx, front) { const a = n / 16 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); if (d > 0 !== front) return; const X1 = 8, Y1 = -112, X2 = c * 62, Y2 = -78 + d * 12, l = Math.hypot(X2 - X1, Y2 - Y1), g = Math.atan2(Y2 - Y1, X2 - X1); for (let i = 5; i < l - 10; i += 9) fx('link', 0, X1 + (X2 - X1) * i / l, Y1 + (Y2 - Y1) * i / l, g); fx('anchor', 0, X2, Y2, g - Math.PI / 2); }
  // The loser comes apart into pixels, which drift up and away.
  let dust = null; function crumble(x, id, other, how, t, c) {
    dust ||= pixels(id, other, how).map(([a, b, q, o]) => [a, b, q, hash(o)]); const u = 2;
    for (const [a, b, q, r] of dust) { const z = t - r * 34 - (84 + a) * .09; if (z > 34) continue; if (z <= 0) { x.fillStyle = q; x.fillRect(a, b, u, u); } else { x.fillStyle = z > 4 && r > .6 ? `rgb(${c[3]})` : q; x.globalAlpha = Math.max(0, 1 - z / 34); x.fillRect(snap(a + (r - .3) * z * 1.1), snap(b - z * z * .035 - r * z), u, u); } } x.globalAlpha = 1;
  }
  let cam = (STAGE - VIEW) / 2;
  function draw() {
    x.setTransform(DENSE, 0, 0, DENSE, 0, 0); x.imageSmoothingEnabled = false;
    const s = state(), F = s[G.F], mid = (s[S.X] + s[SIZE + S.X]) / 2 / P - VIEW / 2; cam += (Math.max(0, Math.min(STAGE - VIEW, mid)) - cam) * .25;
    drawStage(x, stageNo, cam); for (const o of [0, SIZE]) if (!(s[G.OVER] && s[G.OVER] !== o / SIZE + 1 && s[G.OT] > 90)) { const w = Math.max(10, 34 - s[o + S.Y] / P / 5), a = s[o + S.X] / P - cam; for (const [k, l] of [[1, .25], [.78, .3]]) { x.fillStyle = `rgba(2,1,6,${l})`; x.beginPath(); x.ellipse(a, FLOOR + 1, w * k, 5 * k, 0, 0, 7); x.fill(); } }
    const top = [A.ATK, A.SPEC, A.THROW].includes(s[S.ACT]) ? 0 : 1; man(s, 1 - top, cam); man(s, top, cam);
    for (const k of [0, 1]) {
      const o = k * SIZE; if (!s[o + S.SHOT]) continue; const m = CAST[who[k]].specials[s[o + S.SFX]], a = s[o + S.SX] / P - cam, b = FLOOR - s[o + S.SY] / P, t = s[o + S.ST], dir = s[o + S.SVX] < 0 ? -1 : 1, fx = (name, n, c, d, turn) => effect(x, ids[k], alt[k], name, n, c, d, turn);
      if (s[o + S.SHOT] === 2) { x.globalAlpha = t > m.pool - 14 ? .5 : 1; fx('pool', t / 6, a, FLOOR + 5); x.globalAlpha = 1; continue; }
      if (m.fx === 5) {
        const e = s[o + S.DIR], hx = s[o + S.X] / P - cam + e * 54, hy = FLOOR - s[o + S.Y] / P - 102, end = b - (102 - m.y) * Math.max(0, 1 - t / 13), far = (a - hx) * e, long = Math.hypot(far, end - hy);
        x.save(); x.translate(snap(hx), snap(hy)); x.scale(e, 1); if (far > 0) for (let q = 2; q < long; q += 8) fx('link', 0, far * q / long, (end - hy) * q / long + Math.sin(q / 14 + s[G.F] / 3) * 1.5, Math.atan2(end - hy, far)); fx('hook', 0, far, end - hy); x.restore(); continue;
      }
      const lift = m.y > 50 && m.y < 74 ? (76 - m.y) * Math.max(0, 1 - t / 16) : 0; x.save(); x.translate(snap(a), snap(b - lift)); x.scale(dir, 1); const name = FLIGHT[m.n];
      if (name === 'blade') fx(name, 0, 0, 0, t / 2.2); else if (name === 'runfire') for (const [d, n] of [[-26, 4], [-13, 2], [0, 0]]) fx(name, t / 3 + n, d, 14 + (d ? 1 : 0)); else fx(name, t / 3, 0, 0, name === 'skull' || name === 'venom' ? Math.max(-.6, Math.min(.8, -s[o + S.SVY] / 1900)) : 0); x.restore();
    }
    for (const f of flashes) { x.save(); x.translate(snap(f.x - cam), snap(f.y)); if (f.dir < 0) x.scale(-1, 1); effect(x, ids[f.k], 0, f.name, Math.min(many(f.name) - 1, f.t / f.slow), 0, 0); x.restore(); }
    for (let i = bits.length; i--;) { const b = bits[i]; x.fillStyle = b.c; x.fillRect(snap(b.x - cam), snap(b.y), b.s * 1.34, b.s * 1.34); } drawAir(x, stageNo, cam, F);
    const W = view.width, k = W / VIEW, shake = s[G.STOP] > 6 ? (s[G.STOP] & 2 ? 3 : -3) * k : 0; X.imageSmoothingEnabled = false; X.drawImage(low, 0, shake, W, view.height); X.imageSmoothingEnabled = true; hud(s, k, F);
  }
  const lag = [FULL, FULL];
  function hud(s, k, F) {
    X.save(); X.scale(k, k); X.imageSmoothingEnabled = false;
    const say = (t, a, b, n, c = 'bone', al = 'left') => { const p = carve(t, Math.round(n * DENSE), c), w = p.width / DENSE, l = p.height / DENSE; X.drawImage(p, al === 'center' ? a - w / 2 : al === 'right' ? a - w : a, b - l / 2, w, l); };
    const framed = (a, b, w, l) => { for (const [c, g] of [['#0c0a0e', 3.4], ['#6f6250', 2.7], ['#d9caa0', 2], ['#8d7a58', 1.34], ['#0c0a0e', .67]]) { X.fillStyle = c; X.fillRect(a - g, b - g, w + g * 2, l + g * 2); } };
    for (const i of [0, 1]) {
      const hp = s[i * SIZE + S.HP], w = 112, a = i ? VIEW - 8 - 26 - 3 - w : 37; lag[i] += (hp - lag[i]) * (hp > lag[i] ? 1 : .06); framed(a, 10, w, 10); const part = (v, c) => { const z = w * v / FULL; X.fillStyle = c; X.fillRect(i ? a : a + w - z, 10, z, 10); }; X.fillStyle = '#3a1020'; X.fillRect(a, 10, w, 10); part(lag[i], '#ffd9a0'); part(hp, hp > FULL * .5 ? '#54d08a' : hp > FULL * .22 ? '#f0b43c' : '#ee5148'); X.fillStyle = 'rgba(255,255,255,.28)'; const z = w * hp / FULL; X.fillRect(i ? a : a + w - z, 10, z, 3);
      const fx = i ? VIEW - 34 : 8; framed(fx, 8, 26, 26); if (faces[i].complete && faces[i].naturalWidth) X.drawImage(faces[i], fx, 8, 26, 26); say(`${names[i]}${types ? ', ' + PIECE[types[i]] : ''}`, i ? VIEW - 38 : 38, 30, 8.7, i === me ? 'gold' : 'bone', i ? 'right' : 'left');
    }
    const left = Math.ceil(s[G.TIME] / HZ); say(String(left), VIEW / 2, 17, 18, left < 10 ? 'blood' : 'bone', 'center');
    if (box.dataset.part !== 'fight') return X.restore();
    for (const n of numbers) say('-' + n.n, n.x - cam, n.y - (40 - n.t) * .4, 11, 'gold', 'center');
    if (F < INTRO) { const t = F < 55; say(t ? 'Get ready' : 'Fight!', VIEW / 2, 86, t ? 28 : 40 + Math.max(0, 62 - F) * 1.6, t ? 'bone' : 'gold', 'center'); }
    if (s[G.OVER]) { const w = s[G.OVER] - 1, t = s[G.OT]; if (t < 62) say(s[S.HP] && s[SIZE + S.HP] ? 'Time!' : 'Knockout!', VIEW / 2, 84, 40 + Math.max(0, 9 - t) * 3, 'blood', 'center'); else say(`${TITLE[ids[w]]} wins`, VIEW / 2, 84, 32, 'gold', 'center'); }
    if (stalled > 25) say(`Waiting for ${names[1 - me]}…`, VIEW / 2, 120, 12, 'bone', 'center');
    X.restore();
  }

  /* The loop: sixty steps a second, however often the screen is drawn */
  let dirWas = 0; function loop(t) {
    if (gone) return; raf = requestAnimationFrame(loop); const ms = Math.min(120, t - (last || t)); last = t; spare += ms * HZ / 1000;
    if (box.dataset.part === 'meet' && (link ? link.sync : set[0] && set[1])) { if (!both) { both = Date.now(); say2(); } else if (Date.now() - both > 550) start(); } if (box.dataset.part !== 'fight') { spare = 0; if (++frames % 2) draw(); return; }
    let n = 0; while (spare >= 1 && n++ < 6) {
      spare--; frames++; const v = (held() | latch | (quit ? QUIT : 0)) & (1023 ^ (quit ? 0 : QUIT)); latch = 0; let went = true;
      if (link) { went = link.sync.tick(v, say); if (frames % (direct() ? 1 : 3) === 0) link.send(); } else { const c = cpu(local, 1 - me); step(local, me ? c : v, me ? v : c, say); }
      stalled = went ? 0 : stalled + 1; for (let i = bits.length; i--;) { const b = bits[i]; b.x += b.vx; b.y += b.vy; b.vy += .16; if (--b.t <= 0) bits.splice(i, 1); } for (let i = flashes.length; i--;) if (++flashes[i].t >= many(flashes[i].name) * flashes[i].slow) flashes.splice(i, 1); numbers = numbers.filter(q => --q.t > 0);
    }
    if (spare > 6) spare = 0;
    const s = link ? link.sync.sure() : local, dir = state()[me * SIZE + S.DIR]; if (dir !== dirWas) { dirWas = dir; strip.replaceChildren(moveList(h, who[me], dir, 1.2)); }
    give.hidden = link ? !(stalled > HZ * 20 && link.quiet > 15000) : true;
    if (s[G.OVER] && s[G.OT] > 2 && !told) { told = true; over(s[G.OVER] - 1); } if (finished(s) && !ended) { ended = Date.now(); done(s[G.OVER] - 1); } draw();
  }
  const fit = () => { const w = Math.round(Math.min(1280, view.clientWidth * Math.min(3, devicePixelRatio || 1))); if (w && w !== view.width) { view.width = w; view.height = Math.round(w * TALL / VIEW); draw(); } };
  let watcher = null; const start = () => { box.dataset.part = 'fight'; last = 0; spare = 0; if (!link) { local = begin(who[0], who[1], ...might); cpu = rival(level); dust = null; } heard.clear(); told = false; ended = 0; fit(); };
  // The winner is certain here, though the ending is still playing.
  const over = w => won(w === 0); const done = w => { if (link || once) return close(true); box.dataset.part = 'after'; after.replaceChildren(h('h2', {}, w === me ? 'You won the round' : `${TITLE[ids[w]]} won the round`), h('div', { class: 'acts' }, btn('ar-again', 'Fight again', start, 'main'), btn('ar-close', 'Done', () => close(true)))); after.querySelector('button').focus({ preventScroll: true }); };
  const claim = () => { won(me === 0); close(true); };

  /* Before the fight both stand still in the arena. Over each stone slab, where that player says they're ready, hang the special moves of their fighter. */
  const set = [false, false]; let both = 0, lost = 0;
  const status = h('p', { class: 'hush', role: 'status' }), marks = [0, 1].map(() => carved(h, 'span', 'Ready?', 20, 'ash', 1.5));
  const slabs = [0, 1].map(k => (k === me ? h('button', { id: 'ar-ready', class: 'slab', onclick: () => { fightSound('ready'); buzz(16); if (link) link.ready(); else set[me] = true; say2(); } }, marks[k]) : h('div', { class: 'slab' }, marks[k]))), ready = slabs[me];
  const say2 = () => {
    if (gone || box.dataset.part !== 'meet') return; const foe = names[1 - me], mine = link ? link.isReady || !!both : set[me], theirs = link ? link.theirsReady || !!both : set[1 - me], was = slabs[1 - me].classList.contains('lit');
    ready.disabled = mine || !art; ready.classList.toggle('lit', mine); slabs[1 - me].classList.toggle('lit', theirs); if (theirs && !was) fightSound('ready');
    marks[me].write(mine ? 'Ready!' : art ? 'Ready?' : 'Loading', mine ? 'gold' : 'bone'); marks[1 - me].write(theirs ? 'Ready!' : link && !link.met ? 'Waiting' : 'Not yet', theirs ? 'gold' : 'ash');
    const say = !art ? 'The fighters are on their way…' : link?.old ? link.old === 'you' ? 'Your app is older than theirs. Close it and open it again to get the new version.' : `${foe} has an older version of the app. They need to close it and open it again.` : mine && theirs ? 'Here we go…' : link && !link.met ? `Waiting for ${foe} to come to the arena.` : mine ? `${foe} is still getting ready.` : theirs ? `${foe} is ready. Tap your slab when you are too.` : 'Tap your slab when you’re ready.'; const plain = link && link.met && !theirs && !mine && art && !link.old ? `${foe} is here. Tap your slab when you’re ready.` : say; if (status.textContent !== plain && Date.now() - lost > 3000) status.textContent = plain;
    // Someone whose friend stays away isn't kept here: their game waits for them.
    away.hidden = !(link && exit && link.quiet > 15000 && Date.now() - began > 15000);
  };
  const began = Date.now(), away = btn('ar-away', 'Close this game for now', () => leaveIt(), 'quiet'), leaveIt = () => { close(false); exit?.(); }; away.hidden = true; if (!link) setTimeout(() => { set[1 - me] = true; say2(); }, 1500);
  const corner = k => h('section', { class: 'corner' + (k === me ? ' mine' : ''), 'aria-label': k === me ? 'You' : names[k] }, h('div', { class: 'tablet' }, carved(h, 'h3', TITLE[ids[k]], 26, k === me ? 'gold' : 'bone', 1.5), h('small', {}, k === me ? 'You' : names[k], types && `, ${k === white ? 'White' : 'Black'}’s ${PIECE[types[k]]}`), types && h('small', { class: 'might' }, `Strength ${WORTH[types[k]]}`), moveList(h, who[k], k ? -1 : 1, 1.5)), slabs[k]);
  const meet = h('div', { class: 'meet' }, h('h2', {}, title), corner(0), corner(1), h('div', { class: 'foot' }, status, text && h('p', {}, text), h('p', { class: 'hush' }, 'Throw: get close, hold toward them and press low punch. Uppercut: down and high punch.'), away, !link && !once && btn('ar-back', 'Cancel', () => close(false), 'quiet')));
  const strip = h('div', { class: 'strip' }, moveList(h, who[me], me ? -1 : 1, 1.2)), after = h('div', { class: 'after' }), give = btn('ar-claim', `Take the win, ${names[1 - me]} is gone`, claim); give.hidden = true;
  const leaving = carved(h, 'span', 'Give up', 13, 'ash', 1.2), out = h('button', { id: 'ar-quit', class: 'quiet', onclick: () => { if (Date.now() - quitting < 3000) { quit = true; leaving.write('Give up', 'ash'); } else { quitting = Date.now(); leaving.write('Sure?', 'blood'); setTimeout(() => { if (!gone) leaving.write('Give up', 'ash'); }, 3000); } } }, leaving);
  box.append(h('div', { class: 'screen' }, view, after), h('div', { class: 'bar' }, strip, out), h('div', { class: 'deck' }, pad, five), give, meet); surfaces(box); document.body.append(box); document.documentElement.classList.add('fighting');
  // There's no way back to the board from here. Going back twice closes the whole game, which is saved and comes back to this fight.
  box.addEventListener('leave', () => {
    if (box.dataset.part === 'fight' && (link || once)) return out.click(); if (box.dataset.part !== 'meet' || !exit) return close(box.dataset.part === 'after');
    if (Date.now() - lost < 3000) return leaveIt(); lost = Date.now(); status.textContent = 'Go back once more to close this game. It’s saved, and this fight will be waiting.';
  });
  watcher = new ResizeObserver(fit); watcher.observe(view); fit(); raf = requestAnimationFrame(loop); const beat = () => { if (gone) return; link?.beat(); say2(); relayed(); }; const pulse = setInterval(beat, 350); link?.beat(); say2(); load(); ready.focus({ preventScroll: true });
  function close(finished_) { if (gone) return; gone = true; cancelAnimationFrame(raf); clearInterval(pulse); watcher.disconnect(); removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur); box.remove(); document.documentElement.classList.remove('fighting'); closed(finished_); }
  if (self.chessyTest) self.chessyTest.ring = { state, link, direct };
  return { close, loaded, get open() { return !gone; }, get fighting() { return box.dataset.part === 'fight'; }, state };
}

/* A piece on the chessboard comes apart into pixels. at: its square, as a box inside the board. */
export function dissolve(board, at, svg) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; const N = 48, c = document.createElement('canvas'), i = new Image(), z = 3; c.width = c.height = N * z; c.className = 'crumbs'; c.style.cssText = `left:${at.x - at.w}px;top:${at.y - at.w}px;width:${at.w * 3}px;height:${at.w * 3}px`;
  i.onload = () => {
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, N, N, N, N); const d = x.getImageData(0, 0, N * z, N * z).data, l = []; for (let y = N; y < N * 2; y += 2) for (let q = N; q < N * 2; q += 2) { const o = (y * N * z + q) * 4; if (d[o + 3] > 90) l.push([q, y, `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`, Math.random(), Math.random()]); }
    board.append(c); const t0 = performance.now(), go = t => { const n = (t - t0) / 1000; if (n > 1.5 || !c.isConnected) return c.remove(); x.clearRect(0, 0, N * z, N * z); for (const [a, b, k, r, v] of l) { const w = n - r * .5; if (w > .9) continue; x.fillStyle = k; if (w <= 0) x.fillRect(a, b, 2, 2); else { x.globalAlpha = 1 - w / .9; x.fillRect(a + (v - .5) * w * 60, b - w * 26 * r + w * w * 34, 2, 2); } } x.globalAlpha = 1; requestAnimationFrame(go); }; requestAnimationFrame(go);
  }; i.src = uri(svg).slice(5, -2);
}
