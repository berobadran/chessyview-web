// What the Android app adds to the page: its clipboard, and a screen that stays on during an analysis.
const app = self.ChessyApp;
if (app) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => app.copy(t) }, configurable: true });
  if (app.share) Object.defineProperty(navigator, 'share', { value: async ({ text, url }) => app.share(`${text}\n${url}`), configurable: true });
  new MutationObserver(() => app.awake?.(document.body.dataset.view === 'busy')).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
}
// Earlier versions could keep an 80 MB engine in the browser. It isn't used any more, so give the space back.
try { indexedDB.deleteDatabase('chess-review-engine'); } catch {}
