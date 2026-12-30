// The big line on the home screen. It knows the hour, some chess, and, once there are reviewed games, how this person plays and goes wrong.
const NIGHT = ['Still up? So is your opponent’s queen.', 'One more game, said everyone at this hour.', 'Sleep is just a very long pause.', 'Good moves are rare after midnight. Prove me wrong.', 'The pieces are asleep. Wake them gently.', 'It’s late. Blunders are half price.', 'Even the king has gone to bed. Have you?', 'Insomnia Gambit, accepted.'];
const HOURS = [
  [5, NIGHT],
  [12, ['Good morning. Develop your knights, then your coffee.', 'Coffee first, then e4.', 'Rise and castle.', 'Early bird gets the free pawn.', 'Good morning. Your rooks are still in bed.', 'New day, same bishop pair.', 'Breakfast: eggs, toast and a small advantage.', 'The board is fresh. Be gentle with it.']],
  [17, ['Good afternoon. Your move.', 'Lunch break or blitz break?', 'A good hour for a bad gambit.', 'Halfway through the day. Call it a middlegame.', 'Busy day? The pawns can wait. The king can’t.', 'Afternoon slump? Try a discovered attack.', 'You could be productive. Or you could fork something.', 'Tea, biscuits and quiet positional pressure.']],
  [22, ['Good evening. The knights are out.', 'Dinner’s over. Time to serve a fork.', 'Evening plan: win a pawn, tell everyone.', 'The sun is down. Is your king safe?', 'Tonight’s special: a slow, painful endgame.', 'Good evening. Your bishops have been waiting.', 'Unwind with some light tactical violence.', 'Prime time for a comeback.']],
  [24, ['Last game of the night? Sure it is.', 'Never end the day on a loss. That’s how it gets to 3 am.', 'Late night, sharp lines.', 'One quick review, then bed. Promise?', 'The day is an endgame now. Convert it.', 'Quiet night. Suspiciously quiet, like a pinned knight.']],
];
const DAYS = { 0: ['Sunday: a day of rest, except for your rooks.'], 1: ['Monday. At least you get the first move.'], 5: ['Friday night? Bring the queen out. Not too early.'], 6: ['Saturday. No work, all fork.'] };
const CHESS = ['Every pawn thinks it’s a future queen.', 'The knight moves in L’s. Try not to take one.', 'Nobody ever won by resigning.', 'Castle first, be brilliant later.', 'It’s not a blunder if you call it a gambit.', 'Your queen would like to come home alive.', 'Bishops never argue. They never even meet.', 'The king: one step at a time, zero responsibility.', 'If in doubt, blame the mouse slip.', 'Behind every great attack is a rook nobody moved.', 'En passant is real. Look it up before you argue.', 'Trust your gut. Then check for forks.', 'You miss all the mates you don’t look for.', 'The threat is stronger than the execution. Rent is stronger than both.', 'A knight on the rim is dim. So are most of us before coffee.', 'Touch move applies to snacks too.'];
const FRESH = ['Paste a game. I’ll try to be nice about it.', 'Show me a game and I’ll learn how to tease you properly.', 'I don’t know your style yet. I have theories.', 'Bring me a game. Bad ones are funnier.'];

// What tends to go wrong for them, by the same causes the reviews use.
const SLIPS = {
  hanging: ['Leaving pieces out again? This isn’t a buffet.', 'Your pieces called. They’d like some protection.', 'Free pieces! Oh wait, those are yours.', 'Today’s goal: end with the pieces you meant to keep.', 'You give so generously. Mostly knights and bishops.', 'Undefended piece spotted. Statistically, it’s yours.'],
  tactic: ['Your opponents love forks. You keep setting the table.', 'Plot twist: they had a move too.', 'Great plan. Did you tell your opponent about it?', 'Look left, look right, look for the fork.', 'You see your ideas perfectly. Now see theirs.'],
  mate: ['Check the back rank. You know why.', 'Your king has seen things. Mostly checkmates.', 'Someone is always walking toward your king.', 'Leave your king a window. He’s been through a lot.'],
  missmate: ['Mate was right there. It waved at you.', 'You had them. Then you let them live. How noble.', 'You collect winning positions. Try finishing one.', 'Today, when their king is exposed, look for mate.'],
  missed: ['The tactic was there. It misses you too.', 'Opponents drop pieces near you with total confidence.', 'Free stuff on the board. You rarely ask for it.', 'Somewhere in your last game, a fork is still waiting.'],
  king: ['Your king went for a walk again, didn’t he?', 'Castling is free. Just mentioning it.', 'Your king lives dangerously. He didn’t choose this.', 'Those pawns were your king’s front door.'],
  opening: ['Your knights would love to join the game someday.', 'Ten moves in and the rooks are still in the box.', 'Develop your pieces. They have dreams too.', 'You start fast. Your bishops haven’t started.'],
  plan: ['No tactics, no plan, just vibes. We’ll fix that.', 'Your worst piece knows who it is.', 'Quiet moves, loud consequences.', 'That rook had potential. Let’s talk about it.'],
};
// Openings they come back to.
const LINES = [
  [/sicilian/i, ['Another Sicilian? You do enjoy chaos.', 'Sicilian player. Trusts nobody, castles late.']], [/french/i, ['The French again. How is that light bishop holding up?', 'French Defense: free your bishop, free your mind.']],
  [/caro/i, ['Caro-Kann: solid, sensible, slightly smug.', 'You and the Caro-Kann should get a joint account.']], [/london/i, ['Let me guess. Bishop to f4.', 'The London again. Some people eat plain toast too.']],
  [/italian|giuoco|two knights/i, ['The Italian again. Extra cheese on f7?', 'Your bishop knows the way to c4 by heart.']], [/ruy|spanish/i, ['Ruy Lopez: a 500-year-old habit. Yours is newer.', 'Another Spanish game. Torture, but classy.']],
  [/queen.s gambit/i, ['Queen’s Gambit. You’ve seen the show, haven’t you?', 'Offering the c-pawn again. So generous. So fake.']], [/king.s indian/i, ['King’s Indian: ignore the center, attack the king, pray.', 'You let them have the center. Bold.']],
  [/scandinavian/i, ['Queen out on move two. She likes the fresh air.', 'Scandinavian again. Your queen’s step count is amazing.']], [/philidor/i, ['The Philidor: cramped, but it’s home.']], [/scotch/i, ['A Scotch, neat. Good choice.']], [/vienna/i, ['The Vienna: coffeehouse manners, street-fight plans.']],
  [/king.s gambit/i, ['King’s Gambit. Your f-pawn never stood a chance.']], [/english/i, ['The English: polite until about move twelve.']], [/pirc|modern/i, ['Fianchetto first, questions later.']], [/dutch/i, ['The Dutch. Your king felt a draft.']], [/petrov|russian/i, ['The Petrov: copying homework since move two.']], [/slav/i, ['The Slav. Solid as grandma’s furniture.']],
];
const some = l => l[Math.floor(Math.random() * l.length)], mean = l => l.reduce((a, b) => a + b, 0) / l.length;

// Every line that is true for this person right now, grouped by how personal it is.
export function lines(games, prefs, now = new Date()) {
  const own = games.filter(g => g.side === 'w' || g.side === 'b'), last = own.slice(0, 20), out = [];
  const time = [...HOURS.find(([h]) => now.getHours() < h)[1], ...(DAYS[now.getDay()] || [])];
  if (last.length) {
    const sum = {}; for (const g of last) for (const [k, n] of Object.entries(g.themes || {})) if (SLIPS[k]) sum[k] = (sum[k] || 0) + n;
    const top = Object.entries(sum).sort((a, b) => b[1] - a[1]); if (top[0]) out.push(SLIPS[top[0][0]], SLIPS[top[0][0]]); if (top[1] && last.length > 1) out.push(SLIPS[top[1][0]]);
    const op = {}; for (const g of last) for (const [re, l] of LINES) if (re.test(g.opening || '')) { const x = op[l[0]] ||= [0, l]; x[0]++; break; }
    const fav = Object.values(op).sort((a, b) => b[0] - a[0])[0]; if (fav && fav[0] > 1) out.push(fav[1]);
    const won = g => (g.result === '1/2-1/2' ? .5 : g.result === '1-0' ? +(g.side === 'w') : g.result === '0-1' ? +(g.side === 'b') : null), res = last.map(won).filter(x => x != null);
    const run = v => { let n = 0; while (res[n] === v) n++; return n; };
    if (run(1) > 2) out.push([`${run(1)} wins in a row. Who are you and where’s the old you?`, `${run(1)} straight wins. Don’t look down.`]);
    if (run(0) > 2) out.push([`${run(0)} losses in a row. The comeback writes itself.`, 'Losing builds character. You must have loads by now.']);
    if (res.length > 4 && res.filter(x => x === .5).length > res.length * .4) out.push(['Another draw? Pick a side.', 'You and the draw: a love story.']);
    const by = s => last.filter(g => g.side === s && won(g) != null).map(won), w = by('w'), b = by('b');
    if (w.length > 2 && b.length > 2 && Math.abs(mean(w) - mean(b)) > .3) out.push(mean(w) > mean(b) ? ['With White, a menace. With Black, a mystery.', 'You play Black like you’re returning a favor.'] : ['Better with Black. You like it when they start it.', 'White moves first. You prefer the last word.']);
    const acc = last.map(g => g.acc?.[g.side]).filter(Number.isFinite), recent = acc[0], avg = acc.length ? mean(acc) : 0;
    if (recent >= 90) out.push([`${Math.round(recent)}% last time. The engine is getting nervous.`, 'Last game was so clean I had nothing to say. Rude.']);
    else if (recent < 60) out.push([`${Math.round(recent)}% last time. The only way is up.`, 'Last game was brave. Let’s call it brave.']);
    if (acc.length > 3 && recent > avg + 8) out.push(['You’re improving. Try to act surprised.']);
    const ph = {}; for (const g of last) for (const [k, v] of Object.entries(g.phases || {})) if (Array.isArray(v) && v[1]) { const t = ph[k] ||= [0, 0]; t[0] += v[0]; t[1] += v[1]; }
    const weak = Object.entries(ph).filter(([, v]) => v[1] > 14).map(([k, v]) => [k, v[0] / v[1]]).sort((a, b) => a[1] - b[1]);
    if (weak.length > 1 && weak.at(-1)[1] - weak[0][1] > 5) out.push({ Opening: ['You get interesting around move fifteen. Not before.', 'Your openings are mostly improv.'], Middlegame: ['Great opening. Then the middlegame happened.', 'Strong start, strong finish, wild in between.'], Endgame: ['You play endgames like you’re late for a bus.', 'Won the battle, lost the king and pawn ending.'] }[weak[0][0]] || []);
    const n = last.map(g => ((g.pgn || '').replace(/\{[^}]*\}|\[[^\]]*\]/g, '').match(/\d+\.(?!\.)/g) || []).length).filter(Boolean);
    if (n.length > 2 && mean(n) < 26) out.push(['Your games are short. So is your king’s patience.']); if (n.length > 2 && mean(n) > 48) out.push(['Your games have chapters.', 'Another marathon? Bring water.']);
    const gone = (now - (own[0].created || now)) / 864e5; if (gone > 6) out.push([`${Math.floor(gone)} days without a review. The blunders missed you.`, 'Look who’s back. Your rooks kept your seat warm.']);
  }
  const m = prefs.practice || {}, bots = m.bots || []; if (m.game) out.push(['You left a bot mid-game. It’s still thinking about you.']);
  if (bots[0]?.won === 0) out.push(['A bot beat you. It won’t stop bringing it up.', 'Your last bot game? We don’t talk about it.']); if (bots[0]?.won === 1) out.push(['You beat a bot. It’s asking for a rematch, politely.']);
  if (m.played > 40) out.push([`${m.played} puzzles solved or suffered through.`]);
  const f = (prefs.friendGames || [])[0]; if (f?.friend && f.won === 1) out.push([`${f.friend} wants a rematch. Probably.`]); if (f?.friend && f.won === 0) out.push([`${f.friend} is still telling people about that win.`]);
  return { own: out.filter(l => l.length), time, chess: last.length ? CHESS : [...CHESS, ...FRESH, ...FRESH] };
}
// Personal lines come up most, and none returns until a good number of others have been shown.
export function quip(games, prefs, now) {
  const p = prefs.get(), seen = p.quips || [], l = lines(games, p, now), r = Math.random(), groups = l.own.length && r < .6 ? [some(l.own), l.own.flat(), l.time, l.chess] : r < .82 ? [l.time, l.chess] : [l.chess, l.time];
  let text; for (const g of groups) { const left = g.filter(t => !seen.includes(t)); if (left.length) { text = some(left); break; } } text ||= some(l.time);
  prefs.set({ ...prefs.get(), quips: [text, ...seen].slice(0, 24) }); return text;
}
