const ATTACHED_ATTR = 'data-pg-slider-init';
const instances = new Set();

let globalEventsBound = false;

function scheduleRefreshAll() {
  window.requestAnimationFrame(() => {
    refreshOverflowSliders();
  });
}

function bindGlobalSliderObservers() {
  if (globalEventsBound || typeof window === 'undefined') return;
  globalEventsBound = true;
  window.addEventListener('resize', scheduleRefreshAll, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleRefreshAll).catch(() => {});
  }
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

  const sync = () => {
    if (!el.isConnected) {
      bar.remove();
      instances.delete(api);
      return;
    }

    const clientW = el.clientWidth;
    const scrollW = el.scrollWidth;
    const maxScroll = Math.max(0, Math.round(scrollW - clientW));

    if (clientW === 0 || maxScroll <= 3) {
      bar.hidden = true;
      el.classList.remove('pg-has-overflow');
      if (customHost) {
        customHost.hidden = true;
      }
      return;
    }

    bar.hidden = false;
    el.classList.add('pg-has-overflow');
    if (customHost) {
      customHost.hidden = false;
    }

    const clamped = Math.min(maxScroll, Math.max(0, Math.round(el.scrollLeft)));
    range.max = String(maxScroll);
    if (!isDraggingSlider) {
      range.value = String(clamped);
    }

    const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (clamped / maxScroll) * 100)) : 0;
    range.style.setProperty('--pg-slider-pct', `${pct.toFixed(1)}%`);

    prevBtn.disabled = clamped <= 1;
    nextBtn.disabled = clamped >= maxScroll - 1;
  };

  range.addEventListener('pointerdown', () => {
    isDraggingSlider = true;
  });
  window.addEventListener(
    'pointerup',
    () => {
      if (isDraggingSlider) {
        isDraggingSlider = false;
        sync();
      }
    },
    { passive: true },
  );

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
    const step = Math.max(140, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: -step, behavior: 'smooth' });
  });

  nextBtn.addEventListener('click', () => {
    const step = Math.max(140, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: step, behavior: 'smooth' });
  });

  el.addEventListener('scroll', sync, { passive: true });

  el.addEventListener(
    'wheel',
    (e) => {
      const maxScroll = Math.max(0, Math.round(el.scrollWidth - el.clientWidth));
      if (maxScroll <= 3) return;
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
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
  }

  if (typeof MutationObserver === 'function') {
    const mo = new MutationObserver(scheduleRefreshAll);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  }

  const api = { el, bar, sync };
  instances.add(api);
  bindGlobalSliderObservers();
  sync();
  window.requestAnimationFrame(sync);
  return api;
}

export function initOverflowSliders(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-auto-slider]').forEach((el) => {
    attachOverflowSlider(el);
  });
  bindGlobalSliderObservers();
}

export function refreshOverflowSliders(root = document) {
  initOverflowSliders(root);
  instances.forEach((inst) => inst.sync());
}
