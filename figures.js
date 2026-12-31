// Moves in the text, with a small piece in place of its letter: a knight for Nc6, a pawn for c4.
// The letter stays in the page, hidden, so reading aloud and copying still give Nc6.
const HINT = '\u2060';  // an invisible sign before a pawn move, because c4 alone could also be the name of a square
export const mv = san => /^[a-h]/.test(san || '') ? HINT + san : san ?? '';
export const plain = t => typeof t === 'string' ? t.replaceAll(HINT, '') : t;
const MOVE = /(?<![\p{L}\p{N}–-])(?:([KQRBN])([a-h]?[1-8]?x?[a-h][1-8])(?![\p{L}\p{N}])|(\u2060?)([a-h]x[a-h][1-8]|[a-h][1-8])(?:=([QRBN]))?(?![\p{L}\p{N}]))/gu;
// Words that come before a pawn move, where a square would make no sense.
const PLAYS = /(?:\d(?:\.|…|\.\.\.) ?|\b(?:play|plays|played|playing|push|pushes|pushing|with|instead of|then|prepares|prepare|preparing|consider|before|a later|so|because|invites|English) )$/i, REPLY = /(?:^|\. )Against $/;
const man = k => { const e = document.createElement('chess-man'); e.className = k; if (k !== 'P') e.textContent = k; return e; };
export function figures(text) {
  if (typeof text !== 'string' || !/[a-h][1-8]/.test(text)) return text;
  const out = []; let at = 0, end = null, found = false;
  for (const m of text.matchAll(MOVE)) {
    const [all, piece, rest, hint, pawn, queen] = m, before = text.slice(0, m.index);
    // A bare c4 counts as a move when it's marked, stands alone, takes, promotes, or follows a move or a word such as "play".
    if (!piece && !hint && !pawn.includes('x') && !queen && !(all === text.trim().replace(/[+#?!]+$/, '')) && !PLAYS.test(before) && !REPLY.test(before) && !(end != null && /^(?:[+#]? |, )$/.test(text.slice(end, m.index)))) continue;
    const e = document.createElement('chess-move'); e.append(man(piece || 'P'), piece ? rest : pawn); if (queen) e.append('=', man(queen));
    out.push(plain(text.slice(at, m.index)), e); at = end = m.index + all.length; found = true;
  }
  if (!found) return plain(text);
  const box = document.createElement('chess-text'); box.append(...out, plain(text.slice(at))); return box;
}
