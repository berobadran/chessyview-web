// Opens a game from its Lichess link, for the standalone file (a page on claude.ai can't reach other sites). Only the moves are read.
export const offered = () => self.STANDALONE === true;
export const linkId = t => /^(?:https?:\/\/)?(?:www\.)?lichess\.org\/(?:embed\/(?:game\/)?)?(\w{8})(?:\w{4})?(?:\/(?:white|black))?(?:[?#]\S*)?$/.exec(t.trim())?.[1] ?? null;
async function ask(url, opt, signal) {
  const res = await fetch(url, { ...opt, signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { Accept: 'application/json', ...opt?.headers } });
  if (!res.ok) throw Object.assign(new Error(res.status === 429 ? 'Lichess is asking for a pause. Try again in a minute.' : res.status === 404 ? 'Lichess doesn’t have that game.' : 'Lichess couldn’t open this game.'), { status: res.status });
  return res.json();
}
export async function open(id) {
  const g = await ask(`https://lichess.org/game/export/${id}?evals=false&clocks=true&pgnInJson=true`);
  if (!g.pgn) throw new Error('Lichess doesn’t have that game.'); return g;
}
