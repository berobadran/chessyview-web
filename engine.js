// A small pool of Stockfish workers. Each analyse() call runs one position on the next free worker.
let source;
function load() {
  return source ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'vendor/stockfish.js';
    s.onload = () => {
      const { js, wasm } = self.STOCKFISH;
      // The engine asks for its .wasm by fetch; hand it the bytes that shipped with the page instead.
      const pre = `const W=Uint8Array.from(atob("${wasm}"),c=>c.charCodeAt(0));self.fetch=async()=>new Response(W,{headers:{"Content-Type":"application/wasm"}});\n`;
      ok(URL.createObjectURL(new Blob([pre, js], { type: 'text/javascript' })));
      delete self.STOCKFISH;
    };
    s.onerror = () => { source = null; s.remove(); no(new Error('The engine file didn’t load. Check your connection and try again.')); };
    document.head.append(s);
  });
}

export class Engine {
  constructor() { this.queue = []; this.workers = []; }
  async start() {
    if (this.ready) return this.ready;
    return this.ready = (async () => {
      const url = await load(), n = Math.max(1, Math.min(matchMedia('(pointer:coarse)').matches ? 4 : 10, (navigator.hardwareConcurrency || 2) - 1));
      await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => {
        const w = { proc: new Worker(url), job: null };
        const slow = setTimeout(() => no(new Error('The engine took too long to start in this browser.')), 60000);
        w.proc.onerror = e => { clearTimeout(slow); no(new Error('The engine couldn’t start in this browser. ' + (e.message || ''))); if (w.job) this.done(w, w.job.fail, new Error('The engine stopped unexpectedly.')); };
        w.proc.onmessage = ({ data }) => {
          if (typeof data !== 'string') return;
          if (data === 'uciok') { w.proc.postMessage('setoption name Hash value 32'); w.proc.postMessage('isready'); }
          else if (data === 'readyok') { clearTimeout(slow); this.workers.push(w); ok(); this.next(); }
          else if (w.job) this.read(w, data);
        };
        w.proc.postMessage('uci');
      })));
    })().catch(e => { this.ready = null; this.workers.forEach(w => w.proc.terminate()); this.workers = []; throw e; });
  }
  analyse(fen, { depth = 16, ms = 4000, lines = 2, urgent = false, signal, onInfo } = {}) {
    return new Promise((ok, fail) => {
      const job = { fen, depth, ms, lines, ok, fail, signal, onInfo, out: [], reached: 0 };
      signal?.addEventListener('abort', () => {
        const i = this.queue.indexOf(job);
        if (i >= 0) { this.queue.splice(i, 1); fail(new DOMException('Stopped', 'AbortError')); }
        else this.workers.find(w => w.job === job)?.proc.postMessage('stop');
      }, { once: true });
      urgent ? this.queue.unshift(job) : this.queue.push(job);
      this.next();
    });
  }
  next() {
    for (const w of this.workers) {
      if (w.job || !this.queue.length) continue;
      const j = w.job = this.queue.shift();
      j.began = performance.now();
      w.proc.postMessage('setoption name MultiPV value ' + j.lines);
      w.proc.postMessage('position fen ' + j.fen);
      w.proc.postMessage(`go depth ${j.depth} movetime ${j.ms}`);
    }
  }
  read(w, s) {
    const j = w.job;
    if (s.startsWith('bestmove')) {
      const lines = j.out.filter(Boolean);
      if (j.signal?.aborted) return this.done(w, j.fail, new DOMException('Stopped', 'AbortError'));
      return lines.length ? this.done(w, j.ok, { depth: j.reached, lines, took: performance.now() - j.began }) : this.done(w, j.fail, new Error('The engine returned no line.'));
    }
    if (!s.startsWith('info ') || !s.includes(' pv ') || /(upper|lower)bound/.test(s)) return;
    const n = +(/ multipv (\d+)/.exec(s)?.[1] || 1), sc = / score (cp|mate) (-?\d+)/.exec(s);
    if (!sc) return;
    const v = +sc[2] * (j.fen.split(' ')[1] === 'w' ? 1 : -1);  // always from White’s side
    j.out[n - 1] = { [sc[1]]: v, pv: s.split(' pv ')[1].trim().split(' ').slice(0, 10) };
    if (n === 1) { j.reached = +/ depth (\d+)/.exec(s)[1]; j.onInfo?.({ depth: j.reached, lines: j.out.filter(Boolean) }); }
  }
  done(w, f, v) { w.job = null; f(v); this.next(); }
}
