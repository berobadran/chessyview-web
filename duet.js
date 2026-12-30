// One fight on two phones. Each phone sends only its buttons and runs the whole fight itself. It doesn't wait for the other's: it assumes they are still
// holding what they held, and when that turns out wrong it goes back to that frame and plays the frames since again, before the next picture.
import { step, G, LEN, REV } from './brawl.js';
const WINDOW = 26, BUTTONS = 1023;
export class Sync {
  constructor(me, state, delay) { Object.assign(this, { me, s: Int32Array.from(state), base: state[G.F], delay, mine: Array(delay).fill(0), theirs: [], used: [], old: new Map(), acked: 0, bad: Infinity, far: 0, lead: 0, skip: 0, redone: 0 }); }
  get n() { return this.s[G.F] - this.base; }
  run(n, say) {
    const x = this.used[n] = this.theirs[n] ?? this.theirs.at(-1) ?? 0; this.old.set(n, Int32Array.from(this.s));
    const m = this.mine[n]; step(this.s, this.me ? x : m, this.me ? m : x, say);
  }
  mend(say) {
    const n = this.n; if (this.bad < n) { this.s = this.old.get(this.bad); this.redone += n - this.bad; for (let i = this.bad; i < n; i++) this.run(i, say); } this.bad = Infinity;
    const keep = Math.min(this.theirs.length, this.n) - 1; for (const k of this.old.keys()) if (k < keep) this.old.delete(k); else break;
  }
  // The latest state that can't change any more, because both sides' buttons are known up to it.
  sure() { this.mend(); return this.theirs.length >= this.n ? this.s : this.old.get(this.theirs.length); }
  // Moves on by one frame, or says false when the other phone has fallen too far behind.
  tick(held, say) {
    this.mend(say); const n = this.n; if (n - this.theirs.length >= WINDOW) return false;
    // The phone that is ahead waits a frame now and then, so neither has to go back further than the other.
    if ((n - this.far - this.lead) / 2 > 1.2 && ++this.skip > 6) { this.skip = 0; return true; }
    if (this.mine.length <= n + this.delay) this.mine.push(held & BUTTONS); this.run(n, say); return true;
  }
  pack() { return { n: this.acked, i: this.mine.slice(this.acked, this.acked + 120), a: this.theirs.length, at: this.n, v: this.n - this.far }; }
  hear(p) {
    if (![p.n, p.a, p.at, p.v].every(Number.isInteger) || !Array.isArray(p.i) || p.n < 0) return;
    if (p.a > this.acked && p.a <= this.mine.length) this.acked = p.a; if (p.at >= this.far) { this.far = p.at; this.lead = p.v; }
    for (let k = this.theirs.length - p.n; k >= 0 && k < p.i.length && this.theirs.length < 40000; k++) { const x = p.i[k] & BUTTONS, n = this.theirs.push(x) - 1; if (n < this.n && this.used[n] !== x && n < this.bad) this.bad = n; }
  }
}

// Brings both phones to the same start, and back together when one of them was closed in the middle.
const nonce = () => Math.floor(Math.random() * 1e9) + 1;
export function duet({ me, key, state, delay, send, now = () => Date.now() }) {
  const mine = nonce(); let peer = 0, sees = false, ready = false, theirs = false, sync = null, heard = 0, said = 0, handing = null, old = false;
  const name = () => (me ? [peer, mine] : [mine, peer]).join('.'), out = m => send({ f: key, ...m }), hi = () => { said = now(); out({ t: 'hi', me: mine, you: peer, r: ready, w: REV }); };
  const go = () => { if (!sync && ready && theirs && sees) sync = new Sync(me, state, delay()); };
  return {
    hear(m) {
      if (m?.f !== key) return; heard = now();
      if (m.t === 'hi') {
        if (m.w !== REV) { old = m.w < REV ? 'them' : 'you'; return; }
        if (m.me !== peer) { peer = m.me; if (sync) { const s = Int32Array.from(sync.sure()); s[G.STOP] = 75; handing = Array.from(s); sync = new Sync(me, s, delay()); } }
        sees = m.you === mine; theirs = !!m.r; go(); if (handing) out({ t: 'at', s: name(), st: handing }); else if ((!sees || sync) && now() - said > 90) hi();
      } else if (m.s !== name()) { if (peer && now() - said > 300) hi(); }
      else if (m.t === 'at') { if (!sync && Array.isArray(m.st) && m.st.length === LEN && m.st.every(Number.isInteger)) { ready = theirs = sees = true; sync = new Sync(me, m.st, delay()); } }
      else if (m.t === 'in') { handing = null; if (!sync && ready) { theirs = sees = true; go(); } sync?.hear(m); }
    },
    ready() { ready = true; go(); hi(); },
    beat() { if (!sync || handing) hi(); },
    send() { if (sync) out({ t: 'in', s: name(), ...sync.pack() }); },
    get sync() { return sync; }, get met() { return peer > 0; }, get isReady() { return ready; }, get theirsReady() { return theirs; }, get old() { return old; },
    get quiet() { return heard ? now() - heard : Infinity; },
  };
}

// The way between the phones: straight from one to the other when their networks allow it, and through the relays until then or otherwise.
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
export function line({ host, relay, got, change = () => {} }) {
  let pc = null, dc = null, id = 0, shut = false, tries = 0, timer = 0, answer = null;
  const RTC = self.RTCPeerConnection, direct = () => dc?.readyState === 'open';
  const drop = () => { const p = pc; pc = dc = null; try { p?.close(); } catch { /* gone */ } };
  const gathered = p => new Promise(done => { if (p.iceGatheringState === 'complete') return done(); const t = setTimeout(done, 1800); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); });
  const make = () => { const p = pc = new RTC(ICE); p.onconnectionstatechange = () => { if (p === pc && ['failed', 'closed'].includes(p.connectionState)) { drop(); change(); again(1000); } }; return p; };
  const use = c => { dc = c; c.onopen = () => { tries = 0; change(); }; c.onclose = () => { if (dc === c) { drop(); change(); again(1000); } }; c.onmessage = e => { try { got(JSON.parse(e.data)); } catch { /* not ours */ } }; };
  async function offer() {
    if (shut || direct() || !RTC || tries++ > 6) return; drop(); const p = make(), mine = id = Date.now(); use(p.createDataChannel('f', { ordered: false, maxRetransmits: 0 }));
    try { await p.setLocalDescription(await p.createOffer()); await gathered(p); if (p === pc && mine === id) relay({ rtc: 'offer', id, sdp: p.localDescription.sdp }); } catch { /* the relays carry it */ }
    again(5000);
  }
  const again = ms => { clearTimeout(timer); if (!shut) timer = setTimeout(() => { if (!direct()) poke(); }, ms); };
  const poke = () => { if (shut || direct() || !RTC) return; if (host) offer(); else if (tries++ < 7) { relay({ rtc: 'want' }); again(6000); } };
  async function signal(m) {
    if (shut || !RTC) return;
    try {
      if (m.rtc === 'want' && host) { if (!direct() && Date.now() - id > 2500) offer(); }
      else if (m.rtc === 'offer' && !host) {
        if (m.id === id) { if (answer) relay(answer); return; } if (m.id < id) return; id = m.id; answer = null; drop(); const p = make(); p.ondatachannel = e => { if (p === pc) use(e.channel); };
        await p.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await p.setLocalDescription(await p.createAnswer()); await gathered(p); if (p === pc) relay(answer = { rtc: 'answer', id: m.id, sdp: p.localDescription.sdp });
      } else if (m.rtc === 'answer' && host && m.id === id && pc?.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    } catch { /* the relays carry it */ }
  }
  return {
    poke, hear: m => (m.rtc ? signal(m) : got(m)), get direct() { return direct(); },
    send(m) { if (direct()) { try { if (dc.bufferedAmount < 60000) dc.send(JSON.stringify(m)); return; } catch { /* through the relays then */ } } relay(m); },
    close() { shut = true; clearTimeout(timer); drop(); },
  };
}
