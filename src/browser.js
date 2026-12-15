import { applyTabCloak } from './tabCloak.js';
import { initOverflowSliders, refreshOverflowSliders } from './overflowSliders.js';

applyTabCloak();
initOverflowSliders();

const DEFAULT_BROWSER_URL = 'https://z.gmsgroup.app/b';

const frameEl = document.getElementById('pb-embed-frame');
const reloadBtn = document.getElementById('pb-embed-reload');
const fullscreenBtn = document.getElementById('pb-embed-fullscreen');
const openTabLink = document.getElementById('pb-embed-open-tab');
const modeButtons = document.querySelectorAll('.pb-mode-btn');
const mainEl = document.getElementById('pb-embed-main');

let activeUrl = DEFAULT_BROWSER_URL;

function setBrowserMode(targetUrl, label, activeBtn = null) {
  if (!targetUrl || !frameEl) return;
  activeUrl = targetUrl;
  frameEl.src = targetUrl;
  if (label) {
    frameEl.title = label;
  }
  if (openTabLink) {
    openTabLink.href = targetUrl;
  }
  modeButtons.forEach((btn) => {
    const isSelected = activeBtn ? btn === activeBtn : btn.dataset.url === targetUrl;
    btn.classList.toggle('is-active', isSelected);
    btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
  });
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const url = btn.dataset.url || DEFAULT_BROWSER_URL;
    const label = btn.dataset.label || 'Web Browser';
    setBrowserMode(url, label, btn);
  });
});

if (reloadBtn && frameEl) {
  reloadBtn.addEventListener('click', () => {
    const current = activeUrl || DEFAULT_BROWSER_URL;
    frameEl.src = 'about:blank';
    requestAnimationFrame(() => {
      frameEl.src = current;
    });
  });
}

if (fullscreenBtn) {
  fullscreenBtn.addEventListener('click', async () => {
    fullscreenBtn.blur();
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (frameEl && frameEl.requestFullscreen) {
        await frameEl.requestFullscreen();
      } else if (mainEl && mainEl.requestFullscreen) {
        await mainEl.requestFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      if (frameEl) {
        setTimeout(() => frameEl.focus(), 50);
      }
    } catch {
      // Ignore fullscreen rejections
    }
  });

  const syncFs = () => {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    fullscreenBtn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    refreshOverflowSliders();
    if (isFs && frameEl) {
      setTimeout(() => frameEl.focus(), 50);
    }
  };
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
}
