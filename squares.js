// Tints the squares that the coach names in its text, so they can be found on the board at a glance.
const WORDS = '.lesson, .verdict, .ask, #coach-a', SQUARE = /(?<![\p{L}\p{N}])[a-h][1-8](?![\p{L}\p{N}])/gu;
// A move such as Nc6 isn't a square, and neither are the buttons that step through a line.
export function named(root) {
  const found = new Set(), walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, n => n.parentElement.closest(WORDS) && !n.parentElement.closest('chess-move, button') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP);
  while (walk.nextNode()) for (const [s] of walk.currentNode.data.matchAll(SQUARE)) found.add(s);
  return found;
}
export function tint(ground, root) {
  const now = named(root), was = ground.state.highlight.custom;
  if ((was?.size || 0) === now.size && [...now].every(s => was.has(s))) return;
  ground.set({ highlight: { custom: new Map([...now].map(s => [s, 'coach-sq'])) } });
}
// Follows the text beside a board for as long as the app is open, answers that are still being written included.
export function follow(ground, panel) {
  new MutationObserver(() => tint(ground, panel)).observe(panel, { childList: true, subtree: true, characterData: true });
  tint(ground, panel); return ground;
}
