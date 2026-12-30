// The Cipher: the one shape every piece hides behind in Memory chess. A bishop's foot, a rook's weight, a crown opened into two horns, and a gem that floats like a queen's jewel.
const art = (body, edge, mark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45"><g fill="${body}" stroke="${edge}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M10.500 39.500h24c0-3-1.500-4.500-4-5h-16c-2.500.5-4 2-4 5z"/><path d="M15.500 34.500c4.500-2.500 5-6 3.500-10h7c-1.500 4-1 7.500 3.500 10z"/><path d="M9.500 9C7 18 12.500 26 22.500 26S38 18 35.500 9c-1.500 5.500-6.500 9.500-13 9.500S11 14.500 9.500 9z"/><path d="M22.500 4.500l4.500 5.500-4.500 5.500L18 10z"/></g><path d="M13.500 19c2.500 2.700 5.500 3.900 9 3.900s6.500-1.200 9-3.900M15.500 37h14M22.500 28.500v3" fill="none" stroke="${mark}" stroke-width="1.300" stroke-linecap="round"/></svg>`;
export const WHITE = art('#fff', '#000', '#000'), BLACK = art('#000', '#000', '#fff');
const url = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const css = document.createElement('style');
css.textContent = `.masked piece.white{background-image:${url(WHITE)}!important}.masked piece.black{background-image:${url(BLACK)}!important}`;
document.head.append(css);

// Turns the pieces on a board into Ciphers, or back again: each one narrows to a line and opens as the other.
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
export const NAME = 'Memory chess', RULE = 'You get three seconds with a normal board. Then every piece turns into the same mystery shape, and you both have to remember which is which.';
