// A private line between two phones. Small encrypted notes go through free public relays (MQTT over secure WebSockets);
// three are used side by side, so one being down doesn't matter. The relays see only scrambled bytes: the key comes from the invite code.
export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', enc = new TextEncoder(), dec = new TextDecoder();
export const newCode = () => { let s = ''; while (s.length < 8) { const [n] = crypto.getRandomValues(new Uint8Array(1)); if (n < 248) s += ABC[n % 31]; } return s; };
export const tidy = t => { const s = (/join=([\w-]+)/i.exec(t)?.[1] || t).toUpperCase().replace(/[^0-9A-Z]/g, ''); return s.length === 8 && [...s].every(c => ABC.includes(c)) ? s : null; };
export const pretty = c => c.slice(0, 4) + '-' + c.slice(4);

async function secrets(code) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('chessyview friend game'), iterations: 200000 }, raw, 384));
  return { room: [...b.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', b.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(type, body) { const len = []; let n = body.length; do { len.push((n % 128) | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); return Uint8Array.from([type, ...len, ...body]); }

// One relay: connects, listens to the room, and keeps trying when the connection drops.
class Relay {
  constructor(url, room, hear, change) { Object.assign(this, { url, room, hear, change, up: false, tries: 0, buf: new Uint8Array(0) }); this.open(); }
  open() {
    if (this.shut) return; clearTimeout(this.retry); clearInterval(this.beat); this.buf = new Uint8Array(0);
    let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.lost(ws); }
    ws.binaryType = 'arraybuffer'; const slow = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('cv' + [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(36)).join('').slice(0, 14))]));
    ws.onmessage = e => { if (ws !== this.ws) return; clearTimeout(slow); this.seen = Date.now(); this.read(new Uint8Array(e.data)); };
    ws.onclose = () => { clearTimeout(slow); this.lost(ws); };
  }
  lost(ws) { if (ws && ws !== this.ws) return; this.ws = null; const was = this.up; this.up = false; clearInterval(this.beat); if (this.shut) return; if (was) this.change(); this.retry = setTimeout(() => this.open(), Math.min(20000, 800 * 2 ** this.tries++)); }
  read(d) {
    const b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length); let at = 0;
    while (b.length - at >= 2) {
      let n = 0, k = 1, x; do { x = b[at + k]; if (x === undefined) { this.buf = b.slice(at); return; } n += (x & 127) << 7 * (k - 1); k++; } while (x & 128 && k < 5);
      if (n > 200000) return this.ws.close(); if (b.length - at < k + n) break;
      this.take(b[at], b.subarray(at + k, at + k + n)); at += k + n;
    }
    this.buf = b.slice(at);
  }
  take(head, body) {
    const kind = head >> 4;
    if (kind === 2) { if (body[1] !== 0) return this.ws.close(); this.ws.send(packet(0x82, [0, 1, ...str(this.room + '/+'), 0])); this.beat = setInterval(() => { if (Date.now() - this.seen > 50000) this.ws?.close(); else this.send(packet(0xC0, [])); }, 20000); }
    else if (kind === 9) { this.up = true; this.tries = 0; this.change(this); }
    else if (kind === 3) { const n = body[0] << 8 | body[1], q = head >> 1 & 3; this.hear(dec.decode(body.subarray(2, 2 + n)).split('/').pop(), body.slice(2 + n + (q ? 2 : 0))); }
  }
  send(p) { try { if (this.ws?.readyState === 1) this.ws.send(p); } catch { /* the close event follows */ } }
  // Phones freeze pages in the background, often without telling the connection.
  wake() { if (this.shut) return; if (!this.ws || Date.now() - (this.seen || 0) > 25000) { const old = this.ws; this.ws = null; this.up = false; try { old?.close(); } catch { /* gone */ } this.tries = 0; this.open(); } }
  close() { this.shut = true; clearTimeout(this.retry); clearInterval(this.beat); try { this.ws?.close(); } catch { /* gone */ } }
}

// seat: this side's own mailbox in the room, 'h' or 'g'. hear(seat, note) gets what the other side wrote; change(up) reports the connection.
export async function connect(code, seat, { hear, change }) {
  const { room, key } = await secrets(code), top = 'chessyview/' + room; let kept = null, shut = false;
  const seal = async note => { const iv = crypto.getRandomValues(new Uint8Array(12)), x = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(note)))); return [...iv, ...x]; };
  const got = async (box, d) => { if (!d.length || shut) return; try { const n = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12)))); if (!shut) hear(box[0], n); } catch { /* not written by someone with this code */ } };
  const put = (r, box, body, keep) => r.send(packet(keep ? 0x31 : 0x30, [...str(top + '/' + box), ...body]));
  const relays = RELAYS.map(u => new Relay(u, top, got, fresh => { if (fresh && kept) put(fresh, wire.seat, kept, true); change(relays.some(r => r.up)); }));
  const wire = {
    seat,
    // The relays hold on to the latest note, so the other phone gets it even if it was closed when this was sent.
    async keep(note) { const b = kept = await seal(note); if (kept === b) relays.forEach(r => put(r, wire.seat, b, true)); },
    async ping(note) { const b = await seal(note); relays.forEach(r => put(r, wire.seat + '-now', b, false)); },
    wipe() { kept = null; relays.forEach(r => put(r, wire.seat, [], true)); },
    wake() { relays.forEach(r => r.wake()); },
    close() { shut = true; relays.forEach(r => r.close()); },
    get up() { return relays.some(r => r.up); },
  };
  return wire;
}
