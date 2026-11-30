const TARGET_BROWSER_URL = 'https://z.gmsgroup.app/b';

const frameEl = document.getElementById('pb-embed-frame');
const reloadBtn = document.getElementById('pb-embed-reload');
const fullscreenBtn = document.getElementById('pb-embed-fullscreen');
const mainEl = document.getElementById('pb-embed-main');

if (reloadBtn && frameEl) {
  reloadBtn.addEventListener('click', () => {
    frameEl.src = TARGET_BROWSER_URL;
  });
}

if (fullscreenBtn) {
  fullscreenBtn.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (mainEl && mainEl.requestFullscreen) {
        await mainEl.requestFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen rejections
    }
  });

  document.addEventListener('fullscreenchange', () => {
    fullscreenBtn.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
  });
}
