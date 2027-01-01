// The sounds of the pieces.
import { Chess } from './vendor/chess.js';
const app = self.ChessyApp;

// Made on the spot: a short click of noise for the contact and a low tone for the wood underneath.
let ctx, noise;
const loud = () => prefs.get().sounds !== false;
let prefs;
function unlock() {
  try { ctx ||= new (self.AudioContext || self.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { /* no sound here */ }
}
function knock(at, { tone = 190, bright = 2100, gain = .5, long = .07 } = {}) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + at, out = ctx.createGain(); out.gain.value = gain; out.connect(ctx.destination);
  const fade = (n, v, s) => { const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + s); n.connect(g).connect(out); n.start(t); n.stop(t + s + .02); };
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = bright; f.Q.value = .9;
  const g = ctx.createGain(); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .03); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + .05);
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(tone * 1.5, t); o.frequency.exponentialRampToValueAtTime(tone, t + .02); fade(o, .8, long);
}
function chime(at, hz, gain = .16, long = .35) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(gain, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long + .02);
}
const SOUNDS = {
  move: () => knock(0), castle: () => { knock(0); knock(.11, { tone: 170 }); },
  capture: () => { knock(0, { tone: 240, bright: 3200, gain: .65 }); knock(.045, { tone: 150, gain: .5, long: .1 }); },
  check: () => { knock(0); chime(.05, 784); }, mate: () => { knock(0, { gain: .65 }); chime(.06, 523, .16, .5); chime(.18, 392, .16, .7); },
  note: () => { chime(0, 880, .1, .18); chime(.09, 1175, .1, .28); },
  // The right answer: a quick climb up a major chord that ends in a held, sparkling top note. Nothing else climbs.
  win: () => { [523, 659, 784, 1047].forEach((hz, i) => chime(.14 + i * .085, hz, .2, .3)); for (const hz of [784, 1047, 1319]) chime(.5, hz, .13, .95); [2093, 2637, 3136].forEach((hz, i) => chime(.56 + i * .07, hz, .05, .5)); },
};
export function sound(kind) {
  if (prefs.get().buzz !== false) app?.tick?.();
  if (!loud()) return; unlock(); if (!ctx) return; self.chessyPlayed?.(kind); try { SOUNDS[kind](); } catch { /* no sound here */ } }
// The arena's sounds: short bursts of noise and falling tones, like an old cabinet.
function burst(at, hz, long, gain, q = .8, to = hz) { if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + long); s.connect(f).connect(g).connect(ctx.destination); s.start(t); s.stop(t + long + .02); }
function slide(at, a, b, long, gain, type = 'square') { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + long); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + long); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long + .02); }
const FIGHT = {
  whoosh: () => burst(0, 700, .11, .16, 1.2, 1900), jump: () => burst(0, 420, .12, .1, 1, 900), land: () => burst(0, 180, .08, .22, .8, 90),
  hit: () => { burst(0, 900, .09, .6, .7, 260); slide(0, 190, 60, .12, .3, 'triangle'); }, smash: () => { burst(0, 1200, .22, .8, .6, 140); slide(0, 150, 36, .3, .5, 'triangle'); }, block: () => { burst(0, 2300, .05, .4, 2.5, 1500); slide(0, 320, 210, .06, .12); },
  thud: () => { burst(0, 150, .16, .6, .7, 60); slide(0, 90, 40, .18, .4, 'triangle'); }, shot: () => { slide(0, 900, 210, .22, .1, 'sawtooth'); burst(0, 1800, .18, .2, 1, 500); }, dash: () => burst(0, 380, .3, .3, 1, 1700),
  freeze: () => { [2093, 2637, 3136, 3951].forEach((hz, i) => chime(i * .035, hz, .07, .35)); burst(0, 5200, .25, .2, 2, 2600); }, vanish: () => slide(0, 1300, 170, .24, .1, 'sine'), appear: () => slide(0, 180, 1300, .16, .1, 'sine'),
  ice: () => { burst(0, 3400, .2, .45, 2, 900); [1568, 2349, 3136].forEach((hz, i) => chime(i * .03, hz, .06, .3)); burst(.02, 160, .3, .5, .7, 60); }, thunder: () => { burst(0, 6000, .08, .6, 1, 2400); burst(.03, 260, .7, 1, .6, 50); slide(0, 90, 30, .6, .4, 'triangle'); },
  quake: () => { burst(0, 120, .5, 1, .6, 45); slide(0, 70, 28, .5, .5, 'triangle'); }, clash: () => { burst(0, 3000, .16, .4, 1, 700); slide(0, 1500, 300, .14, .1); }, splash: () => burst(0, 900, .12, .16, 1, 400), grab: () => burst(0, 500, .06, .3, 1, 300),
  ignite: () => { burst(0, 260, .9, .7, .6, 1500); slide(0, 60, 130, .5, .3, 'triangle'); for (const t of [.12, .3, .42, .66, .8]) burst(t, 2600, .05, .3, 2, 900); }, swirl: () => { burst(0, 240, 1.05, .8, 1.4, 3200); slide(0, 70, 420, 1, .1, 'sawtooth'); burst(1, 160, .5, .8, .6, 50); }, ready: () => { burst(0, 300, .16, .7, .7, 80); chime(.02, 147, .3, .9); chime(.02, 220, .16, .7); },
  bell: () => { for (const hz of [659, 988, 1318]) chime(0, hz, .16, 1.1); burst(0, 3000, .05, .3); }, ko: () => { slide(0, 440, 55, .9, .16, 'sawtooth'); burst(.02, 700, .8, .5, .5, 70); chime(.1, 98, .4, 1.4); }, time: () => { for (const i of [0, .22, .44]) chime(i, 784, .16, .3); },
};
export function fightSound(kind) { if (!FIGHT[kind] || !loud()) return; unlock(); if (!ctx) return; try { FIGHT[kind](); } catch { /* no sound here */ } }
const grid = fen => fen.split(' ')[0].replace(/\d/g, n => '.'.repeat(n)).replace(/\//g, '');
export function kindOf(a, b) {
  const x = grid(a), y = grid(b), n = s => s.replace(/\./g, '').length; let diff = 0; for (let i = 0; i < 64; i++) diff += x[i] !== y[i];
  if (!diff || diff > 4) return null;  // the same position, or a jump to somewhere else in the game
  let c; try { c = new Chess(b); } catch { return 'capture'; } return c.isCheckmate() ? 'mate' : c.inCheck() ? 'check' : n(x) !== n(y) ? 'capture' : diff === 4 ? 'castle' : 'move';
}
// Listens to a board: every time it is given a position one move away from the last one, that move is heard.
export function listen(ground) {
  const set = ground.set; let was = null;
  ground.set = c => { set(c); if (!c.fen) return; if (was && was !== c.fen && document.body.dataset.view !== 'home') { const k = kindOf(was, c.fen); if (k) sound(k); } was = c.fen; };
  return ground;
}
// The right answer, heard and seen.
export function win(board) {
  sound('win'); if (!board) return;
  board.classList.remove('won'); void board.offsetWidth; board.classList.add('won'); setTimeout(() => board.classList.remove('won'), 1300);
}

export function setup({ $, prefs: p }) {
  prefs = p; const on = $('sound-on'), b = $('sound');
  // In the phone layout, the web app's included, this button is the gear that opens Settings. On a wide page it is the sound switch itself.
  const gear = () => document.documentElement.classList.contains('app');
  const paint = () => { on.checked = loud(); if (!gear()) { b.setAttribute('aria-pressed', String(loud())); b.lastElementChild.textContent = loud() ? 'Sound on' : 'Sound off'; } };
  const set = v => { prefs.set({ ...prefs.get(), sounds: v }); paint(); sound('move'); };
  on.onchange = () => set(on.checked); b.onclick = () => { if (!gear()) set(!loud()); else if (!$('settings').open) $('settings').showModal(); }; paint();
  $('set-done').onclick = () => $('settings').close(); $('settings').onclick = e => { if (e.target === $('settings')) $('settings').close(); };
  addEventListener('pointerdown', unlock, { passive: true });
}
