// What makes the page an app: it keeps working without internet, and says how to put it on an iPhone's Home Screen.
if ('serviceWorker' in navigator && !self.ChessyApp) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline use is unavailable', e));
const phone = /iPhone|iPod|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, installed = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
let hidden = false; try { hidden = localStorage.getItem('chessyview-install') === 'no'; } catch {}
if (phone && !installed && !hidden) {
  const box = document.createElement('section'); box.id = 'install'; box.className = 'card';
  box.innerHTML = '<p><b>Keep Chessyview on your iPhone.</b> In Safari, tap Share, then “Add to Home Screen”. It opens full screen and works offline.</p><button type="button" id="install-no">Got it</button>';
  box.querySelector('button').onclick = () => { box.remove(); try { localStorage.setItem('chessyview-install', 'no'); } catch {} };
  document.getElementById('home').append(box);
}
