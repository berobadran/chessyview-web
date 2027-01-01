// The hooded figure every piece hides behind in Memory chess, drawn after a picture. White and Black differ a little, as they do there.
const HOOD = 'M443 166c-33 0-51 30-57 62-4 28-6 38-14 55-4 9 0 16 8 21 18 13 40 20 63 24 23-4 45-11 63-24 8-5 12-12 8-21-9-17-11-27-15-55-6-32-23-62-56-62z', BODY = 'M376 306c-19 5-31 19-32 37l-15 138h228l-15-138c-1-18-13-32-32-37z';
const art = (x, w, fill, edge, face, collar, base) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} 118.200 487.600 487.600"><g fill="${fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"><path d="${BODY}"/><path d="M443 340v140"/><path d="${HOOD}"/>${face}${collar}${base}<circle cx="443" cy="330" r="12.500" fill="#e5bb5e"/></g></svg>`;
export const WHITE = art(199.2, 8, '#fef7ea', '#453d39', '<path d="M443 217c-12 0-21 5-29 12-7 12-9 29-13 47-1 6 1 10 5 14 14 10 27 18 37 27 10-9 23-17 37-27 4-4 6-8 5-14-4-18-6-35-13-47-8-7-17-12-29-12z" fill="#2a2523" stroke="#2a2523"/>', '<path d="M322 482h243q5 0 5 5v6q0 5-6 5c-3 14 4 18 10 23q3 3 3 9H309q0-6 3-9c6-5 13-9 10-23q-6 0-6-5v-6q0-5 6-5z"/>', '<rect x="301" y="530" width="284" height="29" rx="6"/>');
export const BLACK = art(199.2, 8, '#1f2022', '#808080', '<path d="M443 212l-29 14c-5 2-6 6-8 12-3 12-4 24-9 38-2 7-1 11 4 16 12 10 28 18 42 27 14-9 30-17 42-27 5-5 6-9 4-16-5-14-6-26-9-38-2-6-3-10-8-12z"/>', '<path d="M322 482h243q7 0 7 5v7q0 5-7 5v22H321v-22q-7 0-7-5v-7q0-5 8-5z"/>', '<rect x="297" y="521" width="293" height="38" rx="6"/>');
const url = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const css = document.createElement('style');
css.textContent = `.masked piece.white{background-image:${url(WHITE)}!important}.masked piece.black{background-image:${url(BLACK)}!important}`;
document.head.append(css);

// Turns the pieces on a board into hooded figures, or back again: each one narrows to a line and opens as the other.
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function mask(board, on, quick) {
  if (board.dataset.mask === String(on)) return; const first = board.dataset.mask == null; board.dataset.mask = on; clearTimeout(board.maskTimer); board.classList.remove('closing', 'opening');
  const swap = () => { board.classList.toggle('masked', on); };
  if (quick || first && !on || still()) return swap();
  board.classList.add('closing'); board.maskTimer = setTimeout(() => { swap(); board.classList.replace('closing', 'opening'); board.maskTimer = setTimeout(() => board.classList.remove('opening'), 320); }, 230);
}
// Three, two, one, in the middle of the board. done(true) once it has run; done(false) if the board was left meanwhile.
export function countdown(h, board, tick, done) {
  board.querySelector('.count')?.remove(); const el = h('div', { class: 'count', role: 'timer', 'aria-live': 'assertive' }); board.append(el); let n = 3;
  const step = () => { if (!el.isConnected) return done(false); if (!n) { el.remove(); return done(true); } el.replaceChildren(h('b', {}, String(n--))); tick?.(); setTimeout(step, 1000); }; step();
}
export const NAME = 'Memory chess', HOOK = 'Every piece goes undercover. Can you keep track of them all?', RULE = 'You get three seconds with a normal board. Then every piece turns into the same mystery shape, and you both have to remember which is which. Once per game, on your own turn, you can pause and see the real pieces for five seconds.';
// The one look each player has, on their own turn. The line along the top of the board shows how much of it is left.
export const LOOK = 5000;
export function lookLine(h, board, ms) {
  const old = board.querySelector('.look'); if (!(ms > 0)) return old?.remove(); if (old) return;
  const el = h('div', { class: 'look', 'aria-hidden': 'true' }); el.style.animationDelay = ms - LOOK + 'ms'; board.append(el);
}
export function lookButton(h, id, text, off, onclick) {
  const b = h('button', { id, class: 'peek', disabled: off, onclick }, h('span', {}, text)); b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12C6 6.500 18 6.500 21.500 12 18 17.500 6 17.500 2.500 12z"/><circle cx="12" cy="12" r="2.800"/></svg>'); return b;
};
