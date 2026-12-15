const CLOAK_STORAGE_KEY = 'pancakes_games_tab_cloak_v1';

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const TAB_CLOAK_PRESETS = {
  default: {
    id: 'default',
    label: "Default (Pancake's Games)",
    title: null,
    iconHref: './favicon.ico',
  },
  classroom: {
    id: 'classroom',
    label: 'Google Classroom',
    title: 'Home - Classroom',
    iconHref: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#1e8e3e"/><rect x="10" y="14" width="44" height="36" rx="4" fill="#0f9d58" stroke="#fbbc04" stroke-width="4"/><circle cx="32" cy="28" r="5" fill="#fff"/><path d="M22 41c0-5 4.5-8 10-8s10 3 10 8" fill="#fff"/></svg>'
    ),
  },
  docs: {
    id: 'docs',
    label: 'Google Docs',
    title: 'Untitled document - Google Docs',
    iconHref: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M14 8h24l12 12v36a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" fill="#4285f4"/><path d="M38 8l12 12H38z" fill="#a1c2fa"/><rect x="18" y="28" width="28" height="4" rx="1.5" fill="#fff"/><rect x="18" y="36" width="28" height="4" rx="1.5" fill="#fff"/><rect x="18" y="44" width="18" height="4" rx="1.5" fill="#fff"/></svg>'
    ),
  },
  khan: {
    id: 'khan',
    label: 'Khan Academy',
    title: 'Dashboard | Khan Academy',
    iconHref: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1865f2"/><path d="M32 14c-8 4-14 11-14 20 0 8 6 14 14 16 8-2 14-8 14-16 0-9-6-16-14-20z" fill="#14bf96"/><circle cx="32" cy="26" r="5" fill="#fff"/></svg>'
    ),
  },
  canvas: {
    id: 'canvas',
    label: 'Canvas LMS',
    title: 'Dashboard',
    iconHref: svgToDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#e13f2b"/><circle cx="32" cy="15" r="4" fill="#fff"/><circle cx="32" cy="49" r="4" fill="#fff"/><circle cx="15" cy="32" r="4" fill="#fff"/><circle cx="49" cy="32" r="4" fill="#fff"/><circle cx="20" cy="20" r="3.5" fill="#fff"/><circle cx="44" cy="20" r="3.5" fill="#fff"/><circle cx="20" cy="44" r="3.5" fill="#fff"/><circle cx="44" cy="44" r="3.5" fill="#fff"/></svg>'
    ),
  },
};

let initialTitle = null;

export function getSavedCloakPresetId() {
  try {
    const raw = localStorage.getItem(CLOAK_STORAGE_KEY);
    if (raw && TAB_CLOAK_PRESETS[raw]) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'default';
}

export function applyTabCloak(presetId = getSavedCloakPresetId(), { persist = false } = {}) {
  if (typeof document === 'undefined') return 'default';
  if (initialTitle === null) {
    initialTitle = document.title;
  }

  const key = TAB_CLOAK_PRESETS[presetId] ? presetId : 'default';
  const preset = TAB_CLOAK_PRESETS[key];

  if (persist) {
    try {
      if (key === 'default') {
        localStorage.removeItem(CLOAK_STORAGE_KEY);
      } else {
        localStorage.setItem(CLOAK_STORAGE_KEY, key);
      }
    } catch {
      // Ignore storage errors
    }
  }

  document.title = preset.title || initialTitle || "Pancake's Games";

  const iconLinks = document.querySelectorAll('link[rel~="icon"]');
  if (iconLinks.length > 0) {
    iconLinks.forEach((linkEl) => {
      if (!linkEl.dataset.defaultHref) {
        linkEl.dataset.defaultHref = linkEl.getAttribute('href') || './favicon.ico';
      }
      linkEl.setAttribute(
        'href',
        key === 'default' ? linkEl.dataset.defaultHref : preset.iconHref
      );
    });
  } else if (key !== 'default' && document.head) {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.href = preset.iconHref;
    document.head.appendChild(icon);
  }

  return key;
}
