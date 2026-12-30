// Keeps a copy of the app on the device, so it opens at once and without internet. A new version replaces the whole copy.
const NAME = 'chessyview-758ad991a0c5', FILES = ["./","app.js","bots.js","cipher.js","coach.js","course.js","emblems.js","engine.js","eta.js","faces.js","fonts/inter.woff2","fonts/lexend.woff2","friend.js","guide.js","icons/180.png","icons/192.png","icons/512.png","lichess.js","look.css","manifest.webmanifest","match.js","mobile.css","mobile.js","native.js","openings.js","players.js","practice.js","quips.js","review.js","shared.js","sound.js","store.js","strips.js","style.css","vendor/board.css","vendor/chess.js","vendor/chessground.js","vendor/guides.json","vendor/openings.json","vendor/puzzles.json","vendor/stockfish.js","web.css","web.js","wire.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('chessyview-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
