const ATTACHED_ATTR = 'data-pg-slider-init';
const instances = new Set();

let globalEventsBound = false;
let pendingRafId = 0;

function syncAllInstances() {
  pendingRafId = 0;
  instances.forEach((inst) => inst.sync());
}

function scheduleSyncAll() {
  if (pendingRafId || typeof window === 'undefined') return;
  pendingRafId = window.requestAnimationFrame(syncAllInstances);
}

function bindGlobalSliderObservers() {
  if (globalEventsBound || typeof window === 'undefined') return;
  globalEventsBound = true;
  window.addEventListener('resize', scheduleSyncAll, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleSyncAll).catch(() => {});
  }
}

function hasButtonsOutOfView(el) {
  const clientW = el.clientWidth;
  if (clientW <= 0) return false;

  const scrollW = el.scrollWidth;
  const maxScroll = Math.max(0, Math.round(scrollW - clientW));
  if (maxScroll <= 4) return false;

  const elRect = el.getBoundingClientRect();
  if (elRect.width <= 0 || elRect.height <= 0) return false;

  const viewportW = window.innerWidth || elRect.right;
  const viewLeft = Math.max(0, elRect.left);
  const viewRight = Math.min(viewportW, elRect.right);

  const children = el.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (!(child instanceof HTMLElement)) continue;
    if (child.hidden || child.classList.contains('hidden')) continue;
    const rect = child.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) continue;
    if (rect.right > viewRight + 3 || rect.left < viewLeft - 3) {
      return true;
    }
  }

  return false;
}

export function attachOverflowSlider(el) {
  if (!el || !(el instanceof HTMLElement)) return null;
  if (el.getAttribute(ATTACHED_ATTR) === '1') {
    const existing = [...instances].find((inst) => inst.el === el);
    if (existing) existing.sync();
    return existing || null;
  }

  el.setAttribute(ATTACHED_ATTR, '1');
  el.classList.add('pg-auto-slider');

  const bar = document.createElement('div');
  bar.className = 'pg-slider-bar';
  bar.hidden = true;
  bar.style.display = 'none';
  bar.setAttribute('aria-label', el.dataset.sliderLabel || 'Scroll slider');

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'pg-slider-step';
  prevBtn.setAttribute('aria-label', 'Scroll left');
  prevBtn.textContent = '‹';

  const range = document.createElement('input');
  range.type = 'range';
  range.className = 'pg-range-slider';
  range.min = '0';
  range.max = '0';
  range.value = '0';
  range.step = '1';
  range.setAttribute('aria-label', el.dataset.sliderLabel || 'Scroll through items');

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'pg-slider-step';
  nextBtn.setAttribute('aria-label', 'Scroll right');
  nextBtn.textContent = '›';

  bar.appendChild(prevBtn);
  bar.appendChild(range);
  bar.appendChild(nextBtn);

  const customHostId = el.dataset.sliderHost;
  const customHost = customHostId ? document.getElementById(customHostId) : null;
  const wrapHost = el.closest('.pg-slider-wrap');

  if (customHost) {
    customHost.appendChild(bar);
  } else if (wrapHost && wrapHost !== el) {
    wrapHost.appendChild(bar);
  } else {
    el.insertAdjacentElement('afterend', bar);
  }

  let isDraggingSlider = false;
  let lastWidth = -1;

  const sync = () => {
    if (!el.isConnected) {
      bar.remove();
      instances.delete(api);
      return;
    }

    const showBar = hasButtonsOutOfView(el);
    if (!showBar) {
      if (!bar.hidden) {
        bar.hidden = true;
        bar.style.display = 'none';
      }
      if (customHost) {
        customHost.hidden = true;
      }
      return;
    }

    const maxScroll = Math.max(1, Math.round(el.scrollWidth - el.clientWidth));
    if (bar.hidden) {
      bar.hidden = false;
      bar.style.display = 'flex';
    }
    if (customHost) {
      customHost.hidden = false;
    }

    const clamped = Math.min(maxScroll, Math.max(0, Math.round(el.scrollLeft)));
    range.max = String(maxScroll);
    if (!isDraggingSlider) {
      range.value = String(clamped);
    }

    const pct = Math.min(100, Math.max(0, (clamped / maxScroll) * 100));
    range.style.setProperty('--pg-slider-pct', `${pct.toFixed(1)}%`);

    prevBtn.disabled = clamped <= 1;
    nextBtn.disabled = clamped >= maxScroll - 1;
  };

  range.addEventListener('pointerdown', () => {
    isDraggingSlider = true;
  });

  const endDrag = () => {
    if (isDraggingSlider) {
      isDraggingSlider = false;
      sync();
    }
  };
  window.addEventListener('pointerup', endDrag, { passive: true });
  window.addEventListener('pointercancel', endDrag, { passive: true });

  range.addEventListener('input', () => {
    const val = Number(range.value) || 0;
    const prevBehavior = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    el.scrollLeft = val;
    el.style.scrollBehavior = prevBehavior;
    const maxScroll = Math.max(1, Number(range.max) || 1);
    const pct = Math.min(100, Math.max(0, (val / maxScroll) * 100));
    range.style.setProperty('--pg-slider-pct', `${pct.toFixed(1)}%`);
    prevBtn.disabled = val <= 1;
    nextBtn.disabled = val >= maxScroll - 1;
  });

  prevBtn.addEventListener('click', () => {
    const step = Math.max(160, Math.round(el.clientWidth * 0.7));
    el.scrollBy({ left: -step, behavior: 'smooth' });
  });

  nextBtn.addEventListener('click', () => {
    const step = Math.max(160, Math.round(el.clientWidth * 0.7));
    el.scrollBy({ left: step, behavior: 'smooth' });
  });

  el.addEventListener(
    'scroll',
    () => {
      if (bar.hidden) return;
      const maxScroll = Math.max(1, Math.round(el.scrollWidth - el.clientWidth));
      const clamped = Math.min(maxScroll, Math.max(0, Math.round(el.scrollLeft)));
      if (!isDraggingSlider) {
        range.value = String(clamped);
      }
      const pct = Math.min(100, Math.max(0, (clamped / maxScroll) * 100));
      range.style.setProperty('--pg-slider-pct', `${pct.toFixed(1)}%`);
      prevBtn.disabled = clamped <= 1;
      nextBtn.disabled = clamped >= maxScroll - 1;
    },
    { passive: true },
  );

  el.addEventListener(
    'wheel',
    (e) => {
      if (bar.hidden) return;
      const maxScroll = Math.max(0, Math.round(el.scrollWidth - el.clientWidth));
      if (maxScroll <= 4) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.dataset.wheelX !== 'off') {
        const atStart = el.scrollLeft <= 0;
        const atEnd = el.scrollLeft >= maxScroll - 1;
        if ((e.deltaY < 0 && !atStart) || (e.deltaY > 0 && !atEnd)) {
          e.preventDefault();
          el.scrollLeft += e.deltaY;
        }
      }
    },
    { passive: false },
  );

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver((entries) => {
      for (let i = 0; i < entries.length; i += 1) {
        const w = Math.round(entries[i].contentRect.width);
        if (w !== lastWidth) {
          lastWidth = w;
          scheduleSyncAll();
          break;
        }
      }
    });
    ro.observe(el);
  }

  const api = { el, bar, sync };
  instances.add(api);
  bindGlobalSliderObservers();
  scheduleSyncAll();
  return api;
}

export function initOverflowSliders(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-auto-slider]').forEach((el) => {
    attachOverflowSlider(el);
  });
  bindGlobalSliderObservers();
  scheduleSyncAll();
}

export function refreshOverflowSliders(root = document) {
  if (root && typeof root.querySelectorAll === 'function') {
    root.querySelectorAll('[data-auto-slider]').forEach((el) => {
      if (el.getAttribute(ATTACHED_ATTR) !== '1') {
        attachOverflowSlider(el);
      }
    });
  }
  scheduleSyncAll();
}
