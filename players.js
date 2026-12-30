// Public games by username. Chess.com and Lichess let any page read them; a page on claude.ai can't reach other sites, so this is for the standalone file.
import * as Lichess from './lichess.js';
export const offered = Lichess.offered;
export const SITES = {
  chesscom: { label: 'Chess.com', page: u => `https://www.chess.com/games/archive/${encodeURIComponent(u)}` },
  lichess: { label: 'Lichess', page: u => `https://lichess.org/@/${encodeURIComponent(u)}/all` },
};
const problem = (t, status) => Object.assign(new Error(t), { shown: true, status });
async function ask(url, signal, accept = 'application/json') {
  let res;
  try { res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]), credentials: 'omit', referrerPolicy: 'no-referrer', headers: accept === 'application/json' ? {} : { Accept: accept } }); }
  catch (e) { if (signal.aborted) throw e; throw problem('That site couldn’t be reached. Check your connection and try again.'); }
  if (res.status === 429) throw problem('That site is asking for a pause. Try again in a minute.', 429);
  if (!res.ok) throw problem(res.status === 404 || res.status === 410 ? 'missing' : 'That site couldn’t answer just now. Try again in a moment.', res.status);
  return res;
}
const day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const speed = s => s ? s[0].toUpperCase() + s.slice(1) : '';

// Calls give one page of games at a time, newest first: { games, more }. more is a function for the next page, or null.
export function search(site, user, signal) {
  return (site === 'lichess' ? lichess(user, signal) : chesscom(user, signal)).catch(e => { throw e.message === 'missing' ? problem(`No ${SITES[site].label} player is called “${user}”. Check the spelling.`) : e; });
}
async function chesscom(user, signal) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/`;
  const months = (await (await ask(base + 'archives', signal)).json()).archives.map(a => /(\d{4}\/\d{2})$/.exec(a)?.[1]).filter(Boolean).reverse();
  const page = async signal => {
    const games = [];
    // One month after another: Chess.com asks for requests in series.
    while (months.length && games.length < 20) {
      const list = (await (await ask(base + months[0], signal)).json()).games; months.shift();
      for (const g of list.reverse()) if (g.rules === 'chess' && g.pgn && /\n1\. /.test(g.pgn)) {
        const win = g.white.result === 'win' ? 'w' : g.black.result === 'win' ? 'b' : '';
        games.push({ id: g.url, white: g.white.username, black: g.black.username, welo: g.white.rating, belo: g.black.rating, win, when: day(g.end_time * 1000), kind: speed(g.time_class), pgn: g.pgn });
      }
    }
    return { games, more: months.length ? page : null };
  };
  return page(signal);
}
async function lichess(user, signal, until) {
  const N = 30, res = await ask(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${N}&pgnInJson=true&clocks=true&evals=false&opening=true${until ? '&until=' + until : ''}`, signal, 'application/x-ndjson');
  const all = (await res.text()).split('\n').filter(l => l.trim()).map(l => JSON.parse(l)), name = p => p.user?.name || p.name || (p.aiLevel ? 'Stockfish level ' + p.aiLevel : 'Anonymous');
  const games = all.filter(g => /^(standard|fromPosition)$/.test(g.variant) && g.moves && g.status !== 'started').map(g => ({ id: g.id, white: name(g.players.white), black: name(g.players.black), welo: g.players.white.rating, belo: g.players.black.rating,
    win: g.winner?.[0] || '', when: day(g.createdAt), kind: speed(g.speed), pgn: g.pgn }));
  return { games, more: all.length === N ? s => lichess(user, s, all.at(-1).createdAt - 1) : null };
}
export async function suggest(term, signal) { return term.length < 3 ? [] : (await ask('https://lichess.org/api/player/autocomplete?names=true&term=' + encodeURIComponent(term), signal)).json(); }
