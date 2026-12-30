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
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .1, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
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
  // The right answer: a quick climb up a major chord that ends in a held, sparkling top note. Nothing else climbs.
  win: () => { [523, 659, 784, 1047].forEach((hz, i) => chime(.14 + i * .085, hz, .2, .3)); for (const hz of [784, 1047, 1319]) chime(.5, hz, .13, .95); [2093, 2637, 3136].forEach((hz, i) => chime(.56 + i * .07, hz, .05, .5)); },
};
export function sound(kind) {
  if (prefs.get().buzz !== false) app?.tick?.();
  if (!loud()) return; unlock(); if (!ctx) return; self.chessyPlayed?.(kind); try { SOUNDS[kind](); } catch { /* no sound here */ } }
const grid = fen => fen.split(' ')[0].replace(/\d/g, n => '.'.repeat(n)).replace(/\//g, '');
export function kindOf(a, b) {
  const x = grid(a), y = grid(b), n = s => s.replace(/\./g, '').length; let diff = 0; for (let i = 0; i < 64; i++) diff += x[i] !== y[i];
  if (!diff || diff > 4) return null;  // the same position, or a jump to somewhere else in the game
  const c = new Chess(b); return c.isCheckmate() ? 'mate' : c.inCheck() ? 'check' : n(x) !== n(y) ? 'capture' : diff === 4 ? 'castle' : 'move';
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
