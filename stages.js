// The four arenas: one wide picture each. The ground slides faster than the walls behind it, which gives the room its depth.
import { STAGE, VIEW } from './brawl.js';
import { picture, DENSE } from './fighters.js';
export const TALL = 222, FLOOR = 192;
const EDGE = 160, WALL = .74, WIDE = 586;
const STAGES = [{ name: 'The Blood Court', air: 'ash' }, { name: 'Frostgate', air: 'snow' }, { name: 'The Pit of Embers', air: 'ember' }, { name: 'The Drowned Temple', air: 'mist' }];
export const COUNT = STAGES.length;
const made = [];
export const stage = n => made[n] ||= (() => { const s = { name: STAGES[n].name, img: null }; s.ready = picture(`stage${n}.webp`).then(i => { s.img = i; }, () => { made[n] = null; }); return s; })();
const noise = n => { n = Math.imul(n ^ n >>> 15, 2246822519); return ((n ^ n >>> 13) >>> 0) / 4294967296; };
// x is scaled so that one step is one step of the arena; the picture itself is finer than that.
export function drawStage(x, n, cam) {
  const { img } = stage(n), mid = (STAGE - VIEW) / 2, D = DENSE; if (!img) { x.fillStyle = '#0a0810'; x.fillRect(0, 0, VIEW, TALL); return; }
  const at = k => Math.round(((WIDE - VIEW) / 2 + (cam - mid) * k) * D), w = VIEW * D, top = EDGE * D; x.drawImage(img, at(WALL), 0, w, top, 0, 0, VIEW, EDGE);
  for (let y = top; y < TALL * D; y++) x.drawImage(img, at(WALL + (1.06 - WALL) * (y - top) / (TALL * D - top)), y, w, 1, 0, y / D, VIEW, 1 / D);
}
// What drifts through the air in front of the fighters.
export function drawAir(x, n, cam, F) {
  const kind = STAGES[n].air; x.save();
  if (kind === 'mist') { for (let i = 0; i < 5; i++) { const w = 150 + noise(i) * 90, a = ((noise(i + 9) * 600 + F * (.12 + i * .03) - cam * 1.1) % 620 + 620) % 620 - 200, g = x.createRadialGradient(0, 0, 0, 0, 0, w / 2); g.addColorStop(0, 'rgba(120,190,140,.13)'); g.addColorStop(1, 'rgba(120,190,140,0)'); x.setTransform(DENSE, 0, 0, DENSE * .22, a * DENSE, (188 + i * 6) * DENSE); x.fillStyle = g; x.fillRect(-w / 2, -w / 2, w, w); } x.restore(); return; }
  const many = kind === 'snow' ? 46 : 30, up = kind === 'ember'; for (let i = 0; i < many; i++) { const v = .25 + noise(i * 3 + 1) * .6, y = ((noise(i) * TALL + F * v * (up ? -.8 : kind === 'snow' ? .8 : .35)) % TALL + TALL) % TALL, a = ((noise(i + 77) * 340 + Math.sin(F / 40 + i) * 7 - cam * (.7 + v * .7)) % 340 + 340) % 340 - 10, z = v > .6 ? 1.34 : .67; x.globalAlpha = up ? .5 + .5 * Math.sin(F / 6 + i) ** 2 : .3 + v * .5; x.fillStyle = up ? i & 1 ? '#ffb04a' : '#ff6a22' : kind === 'snow' ? '#e8f4ff' : '#b9a79c'; x.fillRect(Math.round(a * DENSE) / DENSE, Math.round(y * DENSE) / DENSE, z, z); }
  x.restore();
}
