// Talking to the friend you're playing. Messages travel in the same sealed note as the game, so they also reach a phone that was away.
// m.talk is the conversation as this phone knows it: { s: seat, i: number, t: text }. Numbers are the sender's own clock, always rising.
import { sound } from './sound.js';
const KEEP = 80, LONG = 200, QUICK = ['Good luck!', 'Nice move', 'Oops', 'Good game', 'One more?'];
// Plain text only, without line breaks or marks that turn the writing direction around.
export const plainText = t => typeof t === 'string' ? [...t.slice(0, LONG * 4).replace(/[\p{Cc}\u2028-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, LONG).join('') : '';
export const unread = m => (m.talk || []).filter(x => x.s !== m.seat && x.i > (m.talkSeen || 0));
// What goes out: my messages the friend hasn't confirmed, and how far I've read theirs.
export const outgoing = m => ({ l: (m.talk || []).filter(x => x.s === m.seat && x.i > (m.talkGot || 0)).slice(-40).map(x => [x.i, x.t]), a: m.talkIn || 0 });
// What came in. Returns the new messages; the same ones may arrive any number of times.
export function incoming(m, c, seat) {
  m.mute = !c || !Array.isArray(c.l); if (m.mute) return [];
  if (Number.isFinite(c.a) && c.a > (m.talkGot || 0)) m.talkGot = c.a;
  const fresh = c.l.slice(-40).filter(x => Array.isArray(x) && Number.isFinite(x[0]) && x[0] > (m.talkIn || 0) && x[0] < 1e14 && plainText(x[1])).map(([i, t]) => ({ s: seat, i, t: plainText(t) })).sort((a, b) => a.i - b.i);
  if (fresh.length) { m.talkIn = fresh.at(-1).i; m.talk = [...(m.talk || []), ...fresh].slice(-KEEP); } return fresh;
}

// The sheet with the conversation. send() passes the note on, seen() keeps what has been read.
export function chatRoom({ $, h }) {
  let on = null; const box = $('chat'), list = $('chat-list'), field = $('chat-text'), open = () => box.open && !!on, down = () => { box.scrollTop = box.scrollHeight; };
  const say = t => { const x = plainText(t); if (!x || !on) return; const { m } = on; m.talk = [...(m.talk || []), { s: m.seat, i: Math.max(Date.now(), (m.talk?.findLast(y => y.s === m.seat)?.i || 0) + 1), t: x }].slice(-KEEP); on.send(); draw(); };
  $('chat-quick').replaceChildren(...QUICK.map((t, i) => h('button', { type: 'button', id: 'chat-q' + i, onclick: () => say(t) }, t)));
  $('chat-form').addEventListener('submit', e => { e.preventDefault(); const t = field.value; field.value = ''; say(t); });
  $('chat-shut').onclick = () => box.close();
  // The sheet stays above the keyboard, also where the page doesn't shrink for it.
  const fit = () => { if (!box.open) return; const v = self.visualViewport, gone = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0; box.style.setProperty('--keys', gone + 'px'); down(); };
  self.visualViewport?.addEventListener('resize', fit); self.visualViewport?.addEventListener('scroll', fit);
  box.addEventListener('close', () => { const o = on; on = null; o?.closed(); });
  function draw() {
    if (!open()) return; const { m, who } = on, l = m.talk || []; $('chat-title').textContent = `Chat with ${who()}`;
    const mine = l.filter(x => x.s === m.seat).at(-1);
    list.replaceChildren(...(l.length ? l.map(x => h('p', { class: 'bubble ' + (x.s === m.seat ? 'mine' : 'theirs') }, h('span', { class: 'says-who' }, x.s === m.seat ? 'You: ' : `${who()}: `), x.t)) : [h('p', { class: 'hush' }, 'No messages yet. Say hello.')]),
      ...(m.mute ? [h('p', { class: 'hush' }, `${who()} has an older version of the app and will see your messages once it’s updated.`)] : mine ? [h('p', { class: 'hush sent' }, mine.i <= (m.talkGot || 0) ? 'Delivered' : 'Sent. It arrives when they open the game.')] : []));
    const last = l.findLast(x => x.s !== m.seat)?.i || 0; if (last > (m.talkSeen || 0)) { m.talkSeen = last; on.seen(); } down();
  }
  return { open(o) { on = o; if (!box.open) box.showModal(); draw(); fit(); }, draw, close() { if (box.open) box.close(); }, shows: m => open() && on.m === m, ping: () => sound('note') };
}
