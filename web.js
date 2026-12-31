// What makes the page an app: it keeps working without internet, and says how to put it on an iPhone's Home Screen.
if ('serviceWorker' in navigator && !self.ChessyApp) {
  const sw = navigator.serviceWorker, body = document.body; let had = !!sw.controller, due = false, asked = Date.now();
  // A new version shows itself as soon as nothing would be lost: on the first screen, with nothing typed or open.
  const quiet = () => body.dataset.view === 'home' && !document.getElementById('pgn').value.trim() && !document.querySelector('dialog[open],#arena,#clash') && !document.activeElement?.matches('input,textarea,select') && !/join=/i.test(location.hash);
  const swap = () => { if (due && quiet()) { due = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { if (had) { due = true; swap(); } had = true; });
  new MutationObserver(swap).observe(body, { attributes: true, attributeFilter: ['data-view'] }); addEventListener('focusout', () => setTimeout(swap));
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => {
    // An app left open in the background looks for a new version when it's picked up again.
    if (document.visibilityState !== 'visible') return; swap(); if (Date.now() - asked > 60000) { asked = Date.now(); r.update().catch(() => {}); }
  })).catch(e => console.warn('Offline use is unavailable', e));
}
const phone = /iPhone|iPod|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, installed = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
let hidden = false; try { hidden = localStorage.getItem('chessyview-install') === 'no'; } catch {}
if (phone && !installed && !hidden) {
  const box = document.createElement('section'); box.id = 'install'; box.className = 'card';
  box.innerHTML = '<p><b>Keep Chessyview on your iPhone.</b> In Safari, tap Share, then “Add to Home Screen”. It opens full screen and works offline.</p><button type="button" id="install-no">Got it</button>';
  box.querySelector('button').onclick = () => { box.remove(); try { localStorage.setItem('chessyview-install', 'no'); } catch {} };
  document.getElementById('home').append(box);
}
