// The phone layout of the Android app and the web app: one bar at the top, one scrolling area, and the buttons within reach of a thumb.
// Everywhere else this file does nothing. It moves the page's own controls, so they keep working as they are.
const app = self.ChessyApp || (self.CHESSY_WEB && matchMedia('(pointer:coarse) and (max-width:719px)').matches ? { web: true, paste: () => navigator.clipboard.readText() } : null);
import { emblem } from './emblems.js';
import { quip } from './quips.js';
export const parts = {};  // the part shown of each long list
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h7M18 7h1M5 17h1M12 17h7"/><circle cx="15" cy="7" r="2.700"/><circle cx="9" cy="17" r="2.700"/></svg>', BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
export function mobile({ $, h, prefs, store, isExample, points }) {
  if (!app) return;
  const root = document.documentElement, main = document.querySelector('main'), body = document.body, dialog = $('settings'); root.classList.add('app');
  const whole = self.scrollTo.bind(self); self.scrollTo = (x, y) => innerWidth > 719 ? typeof x === 'object' ? whole(x) : whole(x, y) : main.scrollTo(typeof x === 'object' ? x : { left: x, top: y });

  /* The bar at the top */
  const back = h('button', { id: 'bar-back', 'aria-label': 'Back', onclick: () => self.chessyBack() }), title = h('div', { id: 'bar-title', role: 'heading', 'aria-level': '1' });
  back.innerHTML = BACK; document.querySelector('header>div').prepend(back, title);
  // Anywhere in a review, one tap takes the last move back.
  const step = (id, name, d, path) => { const b = h('button', { id, 'aria-label': name, title: name, onclick: () => self.chessyStep(d) }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`; return b; };
  document.querySelector('header .tools').prepend(step('bar-undo', 'Back one move', -1, 'M9 5L4 10l5 5M4 10h10a5.500 5.500 0 0 1 0 11h-3'), step('bar-redo', 'Forward one move', 1, 'M15 5l5 5-5 5M20 10H10a5.500 5.500 0 0 0 0 11h3'));
  $('sound').innerHTML = GEAR; $('sound').setAttribute('aria-label', 'Settings');

  /* Settings: everything that is chosen once */
  const part = (t, ...kids) => [h('h3', {}, t), ...kids], flip = (id, t, on, set) => h('label', { class: 'switch' }, h('span', {}, t), h('input', { id, type: 'checkbox', checked: on, onchange: e => set(e.target.checked) }));
  const p = prefs.get(); if (p.depth) $('depth').value = p.depth;
  $('depth').addEventListener('change', () => prefs.set({ ...prefs.get(), depth: $('depth').value }));
  $('set-title').after(...[...part('Reviews', $('depth-box'), $('engine-box'), $('player-box')), ...part('Look and sound', flip('light-on', 'Light theme', p.theme === 'light', () => $('theme').click()), !app.web && flip('buzz-on', 'Vibrate on moves', p.buzz !== false, v => { prefs.set({ ...prefs.get(), buzz: v }); if (v) app.tick?.(); }))].filter(Boolean));
  $('sound-on').parentNode.after(h('h3', {}, 'About'), document.querySelector('footer'));
  $('player-box').querySelector('small').textContent = 'picks your side for you';

  // The sheet follows a finger pulling it down: from the little bar at any time, from the rest of it once it's scrolled to the top.
  for (const dialog of document.querySelectorAll('dialog.card')) {
  const grip = h('div', { class: 'grip', 'aria-hidden': 'true' }); dialog.prepend(grip); let pull = null;
  const slide = (y, ease) => { dialog.style.transition = ease && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'transform .17s cubic-bezier(.2,.7,.3,1)' : 'none'; dialog.style.transform = y ? `translateY(${y}px)` : ''; dialog.style.setProperty('--dim', String(Math.max(0, 1 - y / dialog.offsetHeight))); };
  dialog.addEventListener('touchstart', e => { const t = e.touches[0]; pull = e.touches.length === 1 && t.clientY >= dialog.getBoundingClientRect().top ? { x: t.clientX, y: t.clientY, bar: e.target === grip, on: false, y0: t.clientY, t0: e.timeStamp, d: 0, v: 0 } : null; }, { passive: true });
  dialog.addEventListener('touchmove', e => {
    if (!pull) return; const t = e.touches[0], d = t.clientY - pull.y;
    if (!pull.on) { if (Math.hypot(d, t.clientX - pull.x) < 6) return; if (d <= 0 || Math.abs(t.clientX - pull.x) > d || !pull.bar && dialog.scrollTop > 0) { pull = pull.bar && d <= 0 ? pull : null; return; } pull.on = true; dialog.style.animation = 'none'; }
    if (e.cancelable) e.preventDefault(); const dt = e.timeStamp - pull.t0; if (dt > 0) pull.v = (t.clientY - pull.y0) / dt; pull.y0 = t.clientY; pull.t0 = e.timeStamp; slide(pull.d = Math.max(0, d));
  }, { passive: false });
  const drop = e => {
    const p = pull; pull = null; if (!p?.on) return; const away = e.type === 'touchend' && (p.d > Math.min(140, dialog.offsetHeight * .3) || p.v > .5 && p.d > 24);
    slide(away ? dialog.offsetHeight : 0, true); if (away) setTimeout(() => dialog.open && dialog.close(), 200);
  };
  dialog.addEventListener('touchend', drop); dialog.addEventListener('touchcancel', drop);
  dialog.addEventListener('close', () => dialog.removeAttribute('style'));
  }

  /* Home: a greeting, one box, then only what this game needs */
  const greet = () => { $('greet').innerHTML = $('knight').outerHTML.replace(' id="knight"', ''); $('greet').append(h('span', {}, quip(store.games.filter(g => !isExample(g)), prefs)), points()); }; greet();
  // A new line each time the home screen comes back.
  let view = body.dataset.view; new MutationObserver(() => { const v = body.dataset.view; if (v === 'home' && view !== 'home') greet(); view = v; }).observe(body, { attributes: true, attributeFilter: ['data-view'] });
  $('pgn').placeholder = 'Paste a game to review'; const file = document.querySelector('.file'), input = $('pgn-file'); file.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'; file.append(input); input.setAttribute('aria-label', 'Open a PGN file'); $('example').textContent = 'Try an example';
  const paste = h('button', { id: 'paste', class: 'main', onclick: async () => { try { take(await app.paste?.()); } catch { $('import-msg').textContent = 'The phone didn’t allow reading the clipboard. Touch and hold the box above and choose Paste.'; $('import-msg').className = 'err'; } } }, 'Paste'), other = h('button', { id: 'other', class: 'quiet', onclick: () => { $('pgn').value = ''; $('pgn').dispatchEvent(new Event('input')); } }, 'Choose another game');
  $('by-paste').querySelector('.row').prepend(paste); $('start').before(other);
  function take(t) {
    if (!t?.trim()) { $('import-msg').textContent = 'There’s no text on the clipboard. Copy the game’s PGN first.'; $('import-msg').className = 'err'; return; }
    $('pgn').value = t; $('pgn').dispatchEvent(new Event('input'));
  }
  // A game shared to this app from another one.
  self.chessyShared = () => { const t = app.shared?.(); if (!t) return; while (body.dataset.view !== 'home' && self.chessyBack()); $('mode-paste').click(); take(t); };
  setTimeout(self.chessyShared);
  $('import-form').prepend(document.querySelector('.preview'));
  for (const [id, pic] of [['mode-player', 's-Find a player'], ['mode-paste', 's-Paste a game'], ['with-friend', 's-Friend'], ['with-mini', 's-Game modes']]) { $(id).querySelector('svg')?.remove(); $(id).prepend(emblem(pic)); }
  const ready = () => root.classList.toggle('ready', !$('start').disabled); new MutationObserver(ready).observe($('start'), { attributes: true, attributeFilter: ['disabled'] }); ready();

  /* Long lists show one part at a time */
  const MAIN = ['Learn with the coach', 'Play a friend', 'Play a bot'];
  const pickPart = (box, key, short) => {
    const cards = [...box.querySelectorAll(':scope > .cards > .card')]; if (cards.length < 2) return;
    const names = cards.map(c => c.querySelector('h3').textContent), now = names.includes(parts[key]) ? parts[key] : names[0];
    const row = h('div', { class: 'parts tiles' + (key === 'pr' ? ' areas' : ''), style: `--n:${names.length > 5 ? 3 : names.length}`, role: 'group', 'aria-label': 'Sections' }, (key === 'pr' ? [...MAIN.filter(n => names.includes(n)), ...names.filter(n => !MAIN.includes(n))] : names).map(n => h('button', { 'aria-pressed': String(n === now), onclick: () => { parts[key] = n; box.querySelector('.parts').remove(); pickPart(box, key, short); main.scrollTo(0, 0); } }, emblem('s-' + (short[n] || n)), h('span', {}, short[n] || n))));
    cards.forEach((c, i) => c.hidden = names[i] !== now); (box.querySelector('.carry') || box.querySelector('.pagehead')).after(row);
  };
  const watch = (id, key, short) => new MutationObserver(() => { if (!$(id).querySelector('.parts')) pickPart($(id), key, short); }).observe($(id), { childList: true });
  watch('pr-list', 'pr', { 'Learn with the coach': 'Coach', 'From your games': 'Your games', 'Puzzle library': 'Puzzles', 'Play a bot': 'Bots', 'Play a friend': 'Friend', 'Your bot games': 'History' });

  /* Which screen this is */
  const NAMES = { games: 'My games', progress: 'My games', mini: 'Game modes', openings: 'Openings', practice: 'Practice', busy: 'Reviewing' };
  let seen = '';
  function sync() {
    const v = body.dataset.view, drill = v === 'openings' && !$('drill').hidden, play = (v === 'practice' || v === 'mini') && !$('pr-play').hidden, focus = v === 'review' || v === 'busy' || drill || play;
    root.classList.toggle('focus', focus);
    title.textContent = v === 'review' ? $('game-title').querySelector('b')?.textContent || 'Review' : drill ? $('drill-name').querySelector('b')?.textContent : play ? $('pr-name').querySelector('b')?.textContent : NAMES[v] || '';
    // New text starts at its beginning; stepping through one lesson stays put.
    const key = v + body.dataset.tab + body.dataset.quiz + (body.dataset.tab === 'guided' ? $('panel').querySelector('h2')?.textContent : '');
    if (key + title.textContent !== seen) { seen = key + title.textContent; for (const s of [main, ...document.querySelectorAll('.side')]) s.scrollTop = 0; }
  }
  // Keeps the coach's words in view. Longer ones get slightly smaller type. The board keeps the full width, and what still doesn't fit scrolls.
  function fit() {
    if (!root.classList.contains('focus')) return;
    const box = [...document.querySelectorAll('.side.card')].find(s => s.offsetParent), words = box && [...box.querySelectorAll('.lesson')].at(-1); if (!words) return;
    const bar = body.dataset.tab === 'moves' && body.dataset.view === 'review' ? document.querySelector('#review .nav') : box.querySelector(':scope > .acts') || box.querySelector('#panel > .acts');
    const over = () => Math.ceil(words.getBoundingClientRect().bottom + box.scrollTop + 6 - (bar ? Math.min(innerHeight, box.getBoundingClientRect().bottom) - bar.offsetHeight : box.getBoundingClientRect().bottom));
    box.classList.remove('snug', 'tight'); if (over() <= 0) return;
    box.classList.add('snug'); if (over() > 0) box.classList.add('tight');
  }
  // Where the whole page scrolls, it comes back up when something happens on the board.
  const up = () => { if (main.scrollTop > 0 && root.classList.contains('focus')) main.scrollTo({ top: 0, behavior: 'smooth' }); };
  for (const id of ['board', 'drill-board', 'pr-board']) new MutationObserver(l => { if (l.some(m => m.target.localName === 'piece' || [...m.addedNodes].some(n => n.localName === 'piece'))) up(); }).observe($(id), { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  for (const id of ['panel', 'drill-panel', 'pr-panel']) new MutationObserver(fit).observe($(id), { childList: true, subtree: true });
  addEventListener('resize', fit);
  const o = new MutationObserver(sync); o.observe(body, { attributes: true, attributeFilter: ['data-view', 'data-tab', 'data-quiz'] });
  for (const id of ['drill', 'pr-play']) o.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
  for (const id of ['game-title', 'drill-name', 'pr-name', 'panel']) o.observe($(id), { childList: true });
  sync();

  /* The keyboard needs the room the bottom bar takes */
  const text = e => e.matches?.('textarea,input:not([type=radio],[type=checkbox],[type=range],[type=file])');
  // It comes back a moment after the last field is left, so it never slides under a finger that is already pressing a button.
  let typing = 0; const bar = () => { clearTimeout(typing); if (text(document.activeElement)) root.classList.add('typing'); else typing = setTimeout(() => root.classList.remove('typing'), 350); };
  addEventListener('focusin', bar); addEventListener('focusout', () => setTimeout(bar));
}
