const BOOKMARKS_STORAGE_KEY = 'pancakes_browser_bookmarks_v1';
const HISTORY_STORAGE_KEY = 'pancakes_browser_history_v1';
const MAX_CLOSED_TABS = 15;
const MAX_HISTORY_ITEMS = 40;

const NEW_TAB_URL = 'pg://newtab';

const SHORTCUTS = [
  {
    title: 'DuckDuckGo',
    url: 'https://lite.duckduckgo.com/lite/',
    accent: '#fb923c',
    glyph: 'DDG',
    sub: 'Private Search',
  },
  {
    title: 'Wikipedia',
    url: 'https://en.wikipedia.org',
    accent: '#3b82f6',
    glyph: 'W',
    sub: 'Encyclopedia',
  },
  {
    title: 'Search Games',
    url: 'pg://search?q=popular',
    accent: '#f59e0b',
    glyph: 'PG',
    sub: '1,345+ Titles',
  },
  {
    title: 'Internet Archive',
    url: 'https://archive.org',
    accent: '#a1a1aa',
    glyph: 'IA',
    sub: 'Digital Library',
  },
  {
    title: 'NASA Science',
    url: 'https://science.nasa.gov',
    accent: '#60a5fa',
    glyph: 'NASA',
    sub: 'Space & Earth',
  },
  {
    title: 'MDN Web Docs',
    url: 'https://developer.mozilla.org',
    accent: '#38bdf8',
    glyph: 'MDN',
    sub: 'Web Reference',
  },
];

const state = {
  tabs: [],
  activeTabId: null,
  closedTabs: [],
  bookmarks: [],
  history: [],
  games: [],
  gamesLoaded: false,
  dockCollapsed: false,
  suggestions: [],
  remoteSuggestions: [],
  remoteSuggestQuery: '',
  suggestionIndex: -1,
  menuOpen: false,
  bookmarksOpen: false,
  contextTabId: null,
  tabCounter: 0,
};

const els = {
  shell: document.getElementById('pb-shell'),
  tabsScroll: document.getElementById('pb-tabs-scroll'),
  tablist: document.getElementById('pb-tablist'),
  newTabBtn: document.getElementById('pb-new-tab-btn'),
  viewport: document.getElementById('pb-viewport'),
  progress: document.getElementById('pb-progress'),
  framesLayer: document.getElementById('pb-frames-layer'),
  newtabView: document.getElementById('pb-newtab-view'),
  newtabSearchForm: document.getElementById('pb-newtab-search-form'),
  newtabSearchInput: document.getElementById('pb-newtab-search-input'),
  shortcutsGrid: document.getElementById('pb-shortcuts-grid'),
  nativeView: document.getElementById('pb-native-view'),
  banner: document.getElementById('pb-banner'),
  bannerText: document.getElementById('pb-banner-text'),
  bannerOpenLink: document.getElementById('pb-banner-open-link'),
  bannerReloadBtn: document.getElementById('pb-banner-reload-btn'),
  bannerDismissBtn: document.getElementById('pb-banner-dismiss-btn'),
  reopenDockBtn: document.getElementById('pb-reopen-dock-btn'),
  dockClip: document.getElementById('pb-dock-clip'),
  homeBtn: document.getElementById('pb-home-btn'),
  omniboxWrap: document.getElementById('pb-omnibox-wrap'),
  omniboxForm: document.getElementById('pb-omnibox-form'),
  omniboxIcon: document.getElementById('pb-omnibox-icon'),
  omniboxInput: document.getElementById('pb-omnibox-input'),
  suggestionsList: document.getElementById('pb-suggestions'),
  backBtn: document.getElementById('pb-back-btn'),
  forwardBtn: document.getElementById('pb-forward-btn'),
  reloadBtn: document.getElementById('pb-reload-btn'),
  bookmarkBtn: document.getElementById('pb-bookmark-btn'),
  moreBtn: document.getElementById('pb-more-btn'),
  moreMenu: document.getElementById('pb-more-menu'),
  menuPinLabel: document.getElementById('pb-menu-pin-label'),
  menuFsLabel: document.getElementById('pb-menu-fs-label'),
  collapseDockBtn: document.getElementById('pb-collapse-dock-btn'),
  bookmarksDrawer: document.getElementById('pb-bookmarks-drawer'),
  bookmarksCloseBtn: document.getElementById('pb-bookmarks-close-btn'),
  bookmarksList: document.getElementById('pb-bookmarks-list'),
  tabContextMenu: document.getElementById('pb-tab-context-menu'),
  toasts: document.getElementById('pb-toasts'),
};

function isPrivateOrDisallowedHost(hostname) {
  const host = (hostname || '').toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '[::1]' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    return true;
  }
  return false;
}

function validateExternalHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (isPrivateOrDisallowedHost(parsed.hostname)) {
      return null;
    }
    if (parsed.origin === window.location.origin) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function validateGameIframeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('./')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, window.location.href);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function parseGameIframeSrc(iframeHtml) {
  if (typeof iframeHtml !== 'string') return null;
  const match = iframeHtml.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const raw = match ? match[1] || match[2] || match[3] || '' : '';
  return validateGameIframeUrl(raw);
}

function stripHtmlTags(rawHtml) {
  if (typeof rawHtml !== 'string' || !rawHtml) return '';
  try {
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    return (doc.body && doc.body.textContent ? doc.body.textContent : '').trim();
  } catch {
    return rawHtml.replace(/<[^>]*>/g, '').trim();
  }
}

function showToast(message) {
  if (!els.toasts || !message) return;
  const toast = document.createElement('div');
  toast.className = 'pb-toast';
  toast.textContent = message;
  els.toasts.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 2200);
}

function loadStoredBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    state.bookmarks = parsed.filter(
      (b) =>
        b &&
        typeof b.title === 'string' &&
        typeof b.url === 'string' &&
        (b.url.startsWith('pg://') || validateExternalHttpUrl(b.url) !== null)
    );
  } catch {
    state.bookmarks = [];
  }
}

function saveBookmarks() {
  try {
    localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(state.bookmarks.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    state.history = parsed.filter(
      (h) =>
        h &&
        typeof h.title === 'string' &&
        typeof h.url === 'string' &&
        (h.url.startsWith('pg://') || validateExternalHttpUrl(h.url) !== null)
    );
  } catch {
    state.history = [];
  }
}

function pushGlobalHistory(url, title) {
  if (!url || url === NEW_TAB_URL) return;
  const cleanTitle = (title || url).trim().slice(0, 100);
  state.history = [{ url, title: cleanTitle }, ...state.history.filter((h) => h.url !== url)].slice(
    0,
    MAX_HISTORY_ITEMS
  );
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(state.history));
  } catch {
    // Ignore storage quota errors
  }
}

async function loadGamesCatalog() {
  if (state.gamesLoaded) return state.games;
  try {
    const res = await fetch('./games.json', { cache: 'default' });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : data && Array.isArray(data.games) ? data.games : [];
    state.games = list.filter((g) => g && typeof g.id === 'string' && typeof g.title === 'string');
    state.gamesLoaded = true;
  } catch {
    state.games = [];
  }
  return state.games;
}

function getActiveTab() {
  return state.tabs.find((t) => t.id === state.activeTabId) || null;
}

function formatDisplayUrl(url) {
  if (!url || url === NEW_TAB_URL) return '';
  if (url.startsWith('pg://search?q=')) {
    try {
      const q = decodeURIComponent(url.slice('pg://search?q='.length));
      return q;
    } catch {
      return url;
    }
  }
  if (url.startsWith('pg://wiki?title=')) {
    try {
      const title = decodeURIComponent(url.slice('pg://wiki?title='.length));
      return `wiki://${title}`;
    } catch {
      return url;
    }
  }
  if (url.startsWith('pg://game?id=')) {
    const id = url.slice('pg://game?id='.length);
    const game = state.games.find((g) => g.id === id);
    return game ? `game://${game.title}` : `game://${id}`;
  }
  return url;
}

function deriveTabTitle(url) {
  if (!url || url === NEW_TAB_URL) return 'New Tab';
  if (url.startsWith('pg://search?q=')) {
    try {
      const q = decodeURIComponent(url.slice('pg://search?q='.length)).trim();
      return q ? `${q} — Search` : 'Search';
    } catch {
      return 'Search';
    }
  }
  if (url.startsWith('pg://wiki?title=')) {
    try {
      return `${decodeURIComponent(url.slice('pg://wiki?title='.length))} — Wikipedia`;
    } catch {
      return 'Article';
    }
  }
  if (url.startsWith('pg://game?id=')) {
    const id = url.slice('pg://game?id='.length);
    const game = state.games.find((g) => g.id === id);
    return game ? game.title : 'Game';
  }
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '') || url;
  } catch {
    return url;
  }
}

function parseOmniboxInput(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { ok: false, error: null };

  if (trimmed.startsWith('pg://')) {
    if (
      trimmed === NEW_TAB_URL ||
      trimmed.startsWith('pg://search?q=') ||
      trimmed.startsWith('pg://wiki?title=') ||
      trimmed.startsWith('pg://game?id=')
    ) {
      return { ok: true, url: trimmed };
    }
    return { ok: true, url: `pg://search?q=${encodeURIComponent(trimmed)}` };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('blob:')
  ) {
    return { ok: false, error: 'Only http:// and https:// web addresses are allowed.' };
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    const valid = validateExternalHttpUrl(trimmed);
    if (!valid) {
      return { ok: false, error: 'That address cannot be opened in the browser.' };
    }
    return { ok: true, url: valid };
  }

  // Domain heuristic: no spaces, contains a dot and TLD >= 2 chars
  if (!/\s/.test(trimmed) && /^[a-z0-9-]+(\.[a-z0-9-]+)+(:[0-9]{1,5})?(\/.*)?$/i.test(trimmed)) {
    const valid = validateExternalHttpUrl(`https://${trimmed}`);
    if (!valid) {
      return { ok: false, error: 'That address cannot be opened in the browser.' };
    }
    return { ok: true, url: valid };
  }

  return { ok: true, url: `pg://search?q=${encodeURIComponent(trimmed)}` };
}

function createSvgIcon(symbolId, className = 'pb-icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', symbolId);
  svg.appendChild(use);
  return svg;
}

function updateOmniboxIcon(url) {
  if (!els.omniboxIcon) return;
  const isWeb = url && (url.startsWith('https://') || url.startsWith('http://'));
  els.omniboxIcon.replaceChildren(createSvgIcon(isWeb ? '#i-globe' : '#i-search'));
}

function setProgressLoading(isLoading) {
  if (!els.progress) return;
  if (isLoading) {
    els.progress.classList.remove('is-done');
    void els.progress.offsetWidth;
    els.progress.classList.add('is-running');
  } else if (els.progress.classList.contains('is-running')) {
    els.progress.classList.remove('is-running');
    els.progress.classList.add('is-done');
    setTimeout(() => {
      els.progress.classList.remove('is-done');
    }, 380);
  }
}

function updateBanner(tab) {
  if (!els.banner || !els.bannerText || !els.bannerOpenLink) return;
  if (!tab || !tab.banner) {
    els.banner.hidden = true;
    return;
  }
  els.bannerText.textContent = tab.banner.text;
  const safeExt = tab.banner.externalUrl ? validateExternalHttpUrl(tab.banner.externalUrl) : null;
  if (safeExt) {
    els.bannerOpenLink.href = safeExt;
    els.bannerOpenLink.hidden = false;
  } else {
    els.bannerOpenLink.href = '#';
    els.bannerOpenLink.hidden = true;
  }
  els.banner.hidden = false;
}

function renderTabs() {
  if (!els.tablist) return;
  els.tablist.replaceChildren();

  state.tabs.forEach((tab) => {
    const isActive = tab.id === state.activeTabId;
    const tabEl = document.createElement('div');
    tabEl.className = 'pb-tab';
    if (tab.pinned) tabEl.classList.add('is-pinned');
    if (tab.loading) tabEl.classList.add('is-loading');
    if (tab.justCreated) {
      tabEl.classList.add('is-entering');
      delete tab.justCreated;
    }
    tabEl.setAttribute('role', 'tab');
    tabEl.setAttribute('aria-selected', isActive ? 'true' : 'false');
    tabEl.setAttribute('tabindex', isActive ? '0' : '-1');
    tabEl.title = tab.title;

    const iconWrap = document.createElement('span');
    iconWrap.className = 'pb-tab-favicon-wrap';

    const spinner = document.createElement('span');
    spinner.className = 'pb-tab-spinner';
    spinner.setAttribute('aria-hidden', 'true');

    const glyph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    glyph.setAttribute('class', 'pb-icon pb-tab-glyph');
    glyph.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    const glyphId =
      tab.url === NEW_TAB_URL || tab.url.startsWith('pg://search')
        ? '#i-search'
        : '#i-globe';
    use.setAttribute('href', glyphId);
    glyph.appendChild(use);

    iconWrap.appendChild(spinner);
    iconWrap.appendChild(glyph);

    const titleEl = document.createElement('span');
    titleEl.className = 'pb-tab-title';
    titleEl.textContent = tab.title || 'New Tab';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pb-tab-close';
    closeBtn.setAttribute('aria-label', `Close ${tab.title || 'tab'}`);
    const closeSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    closeSvg.setAttribute('class', 'pb-icon');
    closeSvg.setAttribute('aria-hidden', 'true');
    const closeUse = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    closeUse.setAttribute('href', '#i-x');
    closeSvg.appendChild(closeUse);
    closeBtn.appendChild(closeSvg);

    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTab(tab.id);
    });

    tabEl.addEventListener('click', () => {
      if (state.activeTabId !== tab.id) {
        activateTab(tab.id);
      }
    });

    tabEl.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        closeTab(tab.id);
      }
    });

    tabEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openTabContextMenu(tab.id, e.clientX, e.clientY);
    });

    tabEl.appendChild(iconWrap);
    tabEl.appendChild(titleEl);
    tabEl.appendChild(closeBtn);
    els.tablist.appendChild(tabEl);
  });
}

function updateDockControls() {
  const tab = getActiveTab();
  if (!tab) return;

  if (els.backBtn) {
    els.backBtn.disabled = tab.historyIndex <= 0;
  }
  if (els.forwardBtn) {
    els.forwardBtn.disabled = tab.historyIndex >= tab.history.length - 1;
  }
  if (els.reloadBtn) {
    els.reloadBtn.classList.toggle('pb-is-reloading', Boolean(tab.loading));
    els.reloadBtn.setAttribute('aria-label', tab.loading ? 'Stop loading' : 'Reload');
    els.reloadBtn.title = tab.loading ? 'Stop' : 'Reload';
  }

  const isBookmarked = state.bookmarks.some((b) => b.url === tab.url);
  if (els.bookmarkBtn) {
    els.bookmarkBtn.classList.toggle('is-bookmarked', isBookmarked);
    els.bookmarkBtn.title = isBookmarked ? 'Remove bookmark' : 'Bookmark this page';
    els.bookmarkBtn.disabled = tab.url === NEW_TAB_URL;
  }

  if (els.menuPinLabel) {
    els.menuPinLabel.textContent = tab.pinned ? 'Unpin tab' : 'Pin tab';
  }

  const fwdMenuBtn = els.moreMenu ? els.moreMenu.querySelector('[data-action="forward"]') : null;
  if (fwdMenuBtn) {
    fwdMenuBtn.disabled = tab.historyIndex >= tab.history.length - 1;
  }
  const restoreBtn = els.moreMenu ? els.moreMenu.querySelector('[data-action="restore-tab"]') : null;
  if (restoreBtn) {
    restoreBtn.disabled = state.closedTabs.length === 0;
  }

  if (els.omniboxInput && document.activeElement !== els.omniboxInput) {
    els.omniboxInput.value = formatDisplayUrl(tab.url);
  }
  updateOmniboxIcon(tab.url);
  setProgressLoading(tab.loading);
  updateBanner(tab);
  document.title = `${tab.title || 'New Tab'} — Pancake Browser`;
}

function renderShortcuts() {
  if (!els.shortcutsGrid) return;
  els.shortcutsGrid.replaceChildren();

  SHORTCUTS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pb-shortcut-tile';

    const preview = document.createElement('div');
    preview.className = 'pb-shortcut-preview';

    const inner = document.createElement('div');
    inner.className = 'flex flex-col items-center justify-center gap-1 px-2 text-center';

    const badge = document.createElement('span');
    badge.className = 'font-display text-sm font-bold tracking-tight';
    badge.style.color = item.accent;
    badge.textContent = item.glyph;

    const sub = document.createElement('span');
    sub.className = 'text-[10px] text-zinc-400';
    sub.textContent = item.sub;

    inner.appendChild(badge);
    inner.appendChild(sub);
    preview.appendChild(inner);

    const label = document.createElement('span');
    label.className = 'truncate max-w-full';
    label.textContent = item.title;

    btn.appendChild(preview);
    btn.appendChild(label);

    btn.addEventListener('click', () => {
      navigateActiveTab(item.url);
    });

    els.shortcutsGrid.appendChild(btn);
  });
}

function destroyTabIframe(tab) {
  if (tab.loadTimeout) {
    clearTimeout(tab.loadTimeout);
    tab.loadTimeout = null;
  }
  if (tab.iframeEl && tab.iframeEl.parentNode) {
    tab.iframeEl.remove();
  }
  tab.iframeEl = null;
}

function syncViewportForActiveTab() {
  const activeTab = getActiveTab();
  if (!activeTab) return;

  state.tabs.forEach((tab) => {
    if (tab.iframeEl) {
      const showFrame =
        tab.id === activeTab.id &&
        tab.url !== NEW_TAB_URL &&
        !tab.url.startsWith('pg://search') &&
        !tab.url.startsWith('pg://wiki');
      tab.iframeEl.classList.toggle('is-active', showFrame);
    }
  });

  if (activeTab.url === NEW_TAB_URL) {
    if (els.newtabView) els.newtabView.hidden = false;
    if (els.nativeView) els.nativeView.hidden = true;
    return;
  }

  if (els.newtabView) els.newtabView.hidden = true;

  if (activeTab.url.startsWith('pg://search') || activeTab.url.startsWith('pg://wiki')) {
    if (els.nativeView) {
      els.nativeView.hidden = false;
      renderNativeViewForTab(activeTab);
    }
    return;
  }

  if (els.nativeView) els.nativeView.hidden = true;
}

function renderNativeSearchSkeleton(query) {
  const container = document.createElement('div');
  container.className = 'pb-native-container';

  const header = document.createElement('div');
  header.className = 'pb-4 border-b border-zinc-800';
  const title = document.createElement('h1');
  title.className = 'font-display text-xl font-bold text-zinc-100';
  title.textContent = `Searching DuckDuckGo for "${query}"...`;
  const sub = document.createElement('p');
  sub.className = 'mt-1 text-xs text-zinc-400';
  sub.textContent = "Fetching DuckDuckGo web results and Pancake's Games matches";
  header.appendChild(title);
  header.appendChild(sub);
  container.appendChild(header);

  const skelWrap = document.createElement('div');
  skelWrap.className = 'mt-5 space-y-3';
  for (let i = 0; i < 4; i += 1) {
    const box = document.createElement('div');
    box.className = 'rounded-lg border border-zinc-800 bg-zinc-950 p-4 animate-pulse';
    const line1 = document.createElement('div');
    line1.className = 'h-4 w-48 rounded bg-zinc-800';
    const line2 = document.createElement('div');
    line2.className = 'mt-2.5 h-3 w-full rounded bg-zinc-900';
    box.appendChild(line1);
    box.appendChild(line2);
    skelWrap.appendChild(box);
  }
  container.appendChild(skelWrap);
  return container;
}

function renderNativeSearchView(tab, data) {
  const container = document.createElement('div');
  container.className = 'pb-native-container';

  // Top search bar inside page
  const topForm = document.createElement('form');
  topForm.className = 'flex items-center gap-2 pb-4 border-b border-zinc-800';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = data.query;
  input.placeholder = 'Search DuckDuckGo or enter a website address...';
  input.className =
    'flex-1 min-w-0 h-10 px-4 rounded-full border border-zinc-800 bg-zinc-900 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600';
  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className =
    'h-10 px-5 rounded-full bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors';
  submitBtn.textContent = 'Search';
  topForm.appendChild(input);
  topForm.appendChild(submitBtn);
  topForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = parseOmniboxInput(input.value);
    if (res.ok) navigateTab(tab, res.url);
  });
  container.appendChild(topForm);

  // Filter tabs + DuckDuckGo direct mode button
  const filterRow = document.createElement('div');
  filterRow.className = 'mt-4 flex flex-wrap items-center justify-between gap-3';

  const filterGroup = document.createElement('div');
  filterGroup.className = 'inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-zinc-800';
  const activeFilter = data.filter || 'all';
  [
    { id: 'all', label: `All (${data.webResults.length + data.gameResults.length})` },
    { id: 'web', label: `${data.engine || 'DuckDuckGo'} (${data.webResults.length})` },
    { id: 'games', label: `Games (${data.gameResults.length})` },
  ].forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className =
      activeFilter === f.id
        ? 'px-3 py-1 text-xs font-semibold rounded-md bg-zinc-800 text-zinc-100 cursor-pointer'
        : 'px-3 py-1 text-xs font-medium rounded-md text-zinc-400 hover:text-zinc-200 cursor-pointer';
    b.textContent = f.label;
    b.addEventListener('click', () => {
      data.filter = f.id;
      if (state.activeTabId === tab.id) {
        renderNativeViewForTab(tab);
      }
    });
    filterGroup.appendChild(b);
  });

  const extActions = document.createElement('div');
  extActions.className = 'flex flex-wrap items-center gap-2';

  const openDdgPageBtn = document.createElement('button');
  openDdgPageBtn.type = 'button';
  openDdgPageBtn.className = 'pb-chip-btn';
  openDdgPageBtn.textContent = 'Open DuckDuckGo Site';
  openDdgPageBtn.addEventListener('click', () => {
    navigateTab(tab, `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(data.query)}`);
  });

  const ddgExtLink = document.createElement('a');
  ddgExtLink.href = `https://duckduckgo.com/?q=${encodeURIComponent(data.query)}`;
  ddgExtLink.target = '_blank';
  ddgExtLink.rel = 'noopener noreferrer';
  ddgExtLink.className = 'pb-chip-btn';
  ddgExtLink.textContent = 'External Tab';

  extActions.appendChild(openDdgPageBtn);
  extActions.appendChild(ddgExtLink);

  filterRow.appendChild(filterGroup);
  filterRow.appendChild(extActions);
  container.appendChild(filterRow);

  // Instant Answer card (DuckDuckGo)
  if (activeFilter !== 'games' && data.instantAnswer && data.instantAnswer.text) {
    const iaCard = document.createElement('div');
    iaCard.className = 'mt-5 rounded-lg border border-blue-500/30 bg-zinc-900/90 p-4';

    const iaHead = document.createElement('div');
    iaHead.className = 'flex items-center justify-between gap-2';
    const iaTitle = document.createElement('h2');
    iaTitle.className = 'text-sm font-semibold text-zinc-100';
    iaTitle.textContent = data.instantAnswer.heading || data.query;
    iaHead.appendChild(iaTitle);

    if (data.instantAnswer.sourceUrl) {
      const safeSrc = validateExternalHttpUrl(data.instantAnswer.sourceUrl);
      if (safeSrc) {
        const srcBtn = document.createElement('button');
        srcBtn.type = 'button';
        srcBtn.className = 'pb-chip-btn';
        srcBtn.textContent = data.instantAnswer.sourceName || 'Open Source';
        srcBtn.addEventListener('click', () => navigateTab(tab, safeSrc));
        iaHead.appendChild(srcBtn);
      }
    }

    const iaBody = document.createElement('p');
    iaBody.className = 'mt-2 text-xs leading-relaxed text-zinc-300';
    iaBody.textContent = data.instantAnswer.text;

    iaCard.appendChild(iaHead);
    iaCard.appendChild(iaBody);
    container.appendChild(iaCard);
  }

  // Matching Games from Pancake's Games
  if ((activeFilter === 'all' || activeFilter === 'games') && data.gameResults.length > 0) {
    const sec = document.createElement('div');
    sec.className = 'mt-6';
    const h = document.createElement('h2');
    h.className = 'text-xs font-semibold uppercase tracking-wider text-zinc-400';
    h.textContent = "Pancake's Games Matches";
    sec.appendChild(h);

    const grid = document.createElement('div');
    grid.className = 'mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5';
    data.gameResults.slice(0, activeFilter === 'games' ? 24 : 4).forEach((game) => {
      const card = document.createElement('div');
      card.className = 'pb-result-card flex items-center justify-between gap-3';

      const info = document.createElement('div');
      info.className = 'min-w-0';
      const title = document.createElement('p');
      title.className = 'text-sm font-semibold text-zinc-100 truncate';
      title.textContent = game.title;
      const meta = document.createElement('p');
      meta.className = 'mt-0.5 text-xs text-zinc-400 truncate';
      meta.textContent = `${game.category || 'Game'} · Play right inside this browser tab`;
      info.appendChild(title);
      info.appendChild(meta);

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className =
        'px-3 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer';
      playBtn.textContent = 'Play';
      playBtn.addEventListener('click', () => {
        navigateTab(tab, `pg://game?id=${encodeURIComponent(game.id)}`);
      });

      card.appendChild(info);
      card.appendChild(playBtn);
      grid.appendChild(card);
    });
    sec.appendChild(grid);
    container.appendChild(sec);
  }

  // DuckDuckGo Web Search Results
  if (activeFilter === 'all' || activeFilter === 'web') {
    const sec = document.createElement('div');
    sec.className = 'mt-6';
    const h = document.createElement('h2');
    h.className = 'text-xs font-semibold uppercase tracking-wider text-zinc-400';
    h.textContent = `${data.engine || 'DuckDuckGo'} Web Results`;
    sec.appendChild(h);

    if (data.error && data.webResults.length === 0) {
      const errBox = document.createElement('div');
      errBox.className = 'mt-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-xs text-zinc-300';
      errBox.textContent = data.error;
      sec.appendChild(errBox);
    } else if (data.webResults.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'mt-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-xs text-zinc-400';
      emptyBox.textContent = `No web results matched "${data.query}". Try clicking "Open DuckDuckGo Site" above or entering a website URL directly.`;
      sec.appendChild(emptyBox);
    } else {
      const list = document.createElement('div');
      list.className = 'mt-2.5 space-y-2.5';
      data.webResults.forEach((item) => {
        const safeUrl = validateExternalHttpUrl(item.url);
        if (!safeUrl) return;

        const card = document.createElement('div');
        card.className = 'pb-result-card';

        const top = document.createElement('div');
        top.className = 'flex flex-wrap items-center justify-between gap-2';

        const titleBtn = document.createElement('button');
        titleBtn.type = 'button';
        titleBtn.className =
          'text-left text-sm font-semibold text-blue-400 hover:text-blue-300 hover:underline cursor-pointer';
        titleBtn.textContent = item.title;
        titleBtn.addEventListener('click', () => {
          navigateTab(tab, safeUrl);
        });

        const openBtnGroup = document.createElement('div');
        openBtnGroup.className = 'flex items-center gap-1.5';

        const openPageBtn = document.createElement('button');
        openPageBtn.type = 'button';
        openPageBtn.className = 'pb-chip-btn';
        openPageBtn.textContent = 'Open';
        openPageBtn.addEventListener('click', () => {
          navigateTab(tab, safeUrl);
        });

        const extLink = document.createElement('a');
        extLink.href = safeUrl;
        extLink.target = '_blank';
        extLink.rel = 'noopener noreferrer';
        extLink.className = 'pb-chip-btn';
        extLink.title = 'Open outside browser';
        extLink.textContent = 'New Tab';

        openBtnGroup.appendChild(openPageBtn);
        openBtnGroup.appendChild(extLink);

        top.appendChild(titleBtn);
        top.appendChild(openBtnGroup);

        const urlLabel = document.createElement('p');
        urlLabel.className = 'mt-0.5 text-[11px] font-mono text-emerald-400/80 truncate';
        urlLabel.textContent = item.displayUrl || safeUrl;

        const snippet = document.createElement('p');
        snippet.className = 'mt-1.5 text-xs leading-relaxed text-zinc-300';
        snippet.textContent = item.snippet || 'Click to open this website inside Pancake Browser.';

        card.appendChild(top);
        card.appendChild(urlLabel);
        card.appendChild(snippet);
        list.appendChild(card);
      });
      sec.appendChild(list);
    }

    container.appendChild(sec);
  }

  return container;
}

function renderNativeWikiView(tab, data) {
  const container = document.createElement('div');
  container.className = 'pb-native-container';

  const toolbar = document.createElement('div');
  toolbar.className = 'flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800';

  const backSearchBtn = document.createElement('button');
  backSearchBtn.type = 'button';
  backSearchBtn.className = 'pb-chip-btn';
  backSearchBtn.textContent = 'Back';
  backSearchBtn.disabled = tab.historyIndex <= 0;
  backSearchBtn.addEventListener('click', goBack);

  const rightBtns = document.createElement('div');
  rightBtns.className = 'flex items-center gap-2';

  const frameBtn = document.createElement('button');
  frameBtn.type = 'button';
  frameBtn.className = 'pb-chip-btn';
  frameBtn.textContent = 'View Full Wikipedia Site';
  frameBtn.addEventListener('click', () => {
    const safe = validateExternalHttpUrl(data.pageUrl);
    if (safe) navigateTab(tab, safe);
  });

  const extLink = document.createElement('a');
  extLink.href = validateExternalHttpUrl(data.pageUrl) || 'https://en.wikipedia.org';
  extLink.target = '_blank';
  extLink.rel = 'noopener noreferrer';
  extLink.className = 'pb-chip-btn';
  extLink.textContent = 'Open External Tab';

  rightBtns.appendChild(frameBtn);
  rightBtns.appendChild(extLink);

  toolbar.appendChild(backSearchBtn);
  toolbar.appendChild(rightBtns);
  container.appendChild(toolbar);

  const titleEl = document.createElement('h1');
  titleEl.className = 'mt-6 font-display text-2xl font-bold text-zinc-50';
  titleEl.textContent = data.title;
  container.appendChild(titleEl);

  if (data.loading) {
    const loadingP = document.createElement('p');
    loadingP.className = 'mt-4 text-xs text-zinc-400';
    loadingP.textContent = 'Loading article...';
    container.appendChild(loadingP);
    return container;
  }

  if (data.error) {
    const errP = document.createElement('p');
    errP.className = 'mt-4 text-xs text-amber-300';
    errP.textContent = data.error;
    container.appendChild(errP);
    return container;
  }

  const articleBody = document.createElement('div');
  articleBody.className = 'mt-4 space-y-3 text-sm leading-relaxed text-zinc-300';
  const paragraphs = (data.extract || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 40);

  if (paragraphs.length === 0) {
    const emptyP = document.createElement('p');
    emptyP.className = 'text-zinc-400';
    emptyP.textContent = 'No plain-text extract is available for this page. Use "View Full Wikipedia Site" above.';
    articleBody.appendChild(emptyP);
  } else {
    paragraphs.forEach((para) => {
      const p = document.createElement('p');
      p.textContent = para;
      articleBody.appendChild(p);
    });
  }

  container.appendChild(articleBody);
  return container;
}

function renderNativeViewForTab(tab) {
  if (!els.nativeView || !tab) return;
  els.nativeView.replaceChildren();

  if (tab.url.startsWith('pg://search?q=')) {
    const data = tab.nativeData;
    if (!data || data.loading) {
      let q = '';
      try {
        q = decodeURIComponent(tab.url.slice('pg://search?q='.length));
      } catch {
        q = '';
      }
      els.nativeView.appendChild(renderNativeSearchSkeleton(q));
    } else {
      els.nativeView.appendChild(renderNativeSearchView(tab, data));
    }
    return;
  }

  if (tab.url.startsWith('pg://wiki?title=')) {
    const data = tab.nativeData || {
      title: deriveTabTitle(tab.url).replace(' — Wikipedia', ''),
      pageUrl: 'https://en.wikipedia.org',
      loading: true,
    };
    els.nativeView.appendChild(renderNativeWikiView(tab, data));
  }
}

async function runLiveSearchForTab(tab, rawUrl) {
  let query = '';
  try {
    query = decodeURIComponent(rawUrl.slice('pg://search?q='.length)).trim();
  } catch {
    query = '';
  }

  if (!query) {
    navigateTab(tab, NEW_TAB_URL, { replaceHistory: true });
    return;
  }

  const requestId = (tab.requestCounter = (tab.requestCounter || 0) + 1);
  tab.loading = true;
  tab.banner = null;
  tab.title = `${query} — DuckDuckGo Search`;
  tab.nativeData = {
    query,
    engine: 'DuckDuckGo',
    loading: true,
    filter: 'all',
    webResults: [],
    gameResults: [],
    instantAnswer: null,
    error: null,
  };
  renderTabs();
  updateDockControls();
  syncViewportForActiveTab();

  await loadGamesCatalog();

  const lowerQ = query.toLowerCase();
  const gameMatches = state.games.filter(
    (g) =>
      g.title.toLowerCase().includes(lowerQ) ||
      (g.category && g.category.toLowerCase().includes(lowerQ)) ||
      (lowerQ === 'popular' && g.id)
  );

  let engine = 'DuckDuckGo';
  let webResults = [];
  let instantAnswer = null;
  let searchError = null;

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error('DuckDuckGo search server returned an error.');
    const json = await res.json();
    engine = typeof json.engine === 'string' ? json.engine : 'DuckDuckGo';
    instantAnswer = json.instantAnswer || null;
    webResults = Array.isArray(json.results) ? json.results : [];
  } catch {
    searchError = 'Live web search could not be reached right now.';
  }

  if (tab.requestCounter !== requestId || tab.url !== rawUrl) return;

  tab.loading = false;
  tab.nativeData = {
    query,
    engine,
    loading: false,
    filter: 'all',
    webResults,
    gameResults: gameMatches,
    instantAnswer,
    error: searchError,
  };
  pushGlobalHistory(rawUrl, tab.title);
  renderTabs();
  if (state.activeTabId === tab.id) {
    updateDockControls();
    syncViewportForActiveTab();
  }
}

async function runWikiReaderForTab(tab, rawUrl) {
  let title = '';
  try {
    title = decodeURIComponent(rawUrl.slice('pg://wiki?title='.length)).trim();
  } catch {
    title = '';
  }

  const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const requestId = (tab.requestCounter = (tab.requestCounter || 0) + 1);
  tab.loading = true;
  tab.banner = null;
  tab.title = `${title} — Wikipedia`;
  tab.nativeData = {
    title,
    pageUrl,
    loading: true,
    extract: '',
    error: null,
  };
  renderTabs();
  updateDockControls();
  syncViewportForActiveTab();

  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|info&inprop=url&explaintext=1&exsectionformat=plain&titles=${encodeURIComponent(
        title
      )}&format=json&origin=*`
    );
    if (!res.ok) throw new Error('Unable to load Wikipedia article.');
    const json = await res.json();
    if (tab.requestCounter !== requestId || tab.url !== rawUrl) return;

    const pages = json && json.query && json.query.pages ? Object.values(json.query.pages) : [];
    const page = pages[0];
    tab.loading = false;
    tab.nativeData = {
      title: page && typeof page.title === 'string' ? page.title : title,
      pageUrl: page && typeof page.fullurl === 'string' ? page.fullurl : pageUrl,
      loading: false,
      extract: page && typeof page.extract === 'string' ? page.extract : '',
      error: null,
    };
    tab.title = `${tab.nativeData.title} — Wikipedia`;
    pushGlobalHistory(rawUrl, tab.title);
  } catch (err) {
    if (tab.requestCounter !== requestId || tab.url !== rawUrl) return;
    tab.loading = false;
    tab.nativeData = {
      title,
      pageUrl,
      loading: false,
      extract: '',
      error: err instanceof Error ? err.message : 'Unable to load article right now.',
    };
  }

  renderTabs();
  if (state.activeTabId === tab.id) {
    updateDockControls();
    syncViewportForActiveTab();
  }
}

async function loadIframeForTab(tab, url) {
  destroyTabIframe(tab);
  tab.banner = null;

  let srcToLoad = null;
  let externalTargetUrl = null;
  let isGame = false;

  if (url.startsWith('pg://game?id=')) {
    isGame = true;
    await loadGamesCatalog();
    const id = url.slice('pg://game?id='.length);
    const game = state.games.find((g) => g.id === id);
    if (!game) {
      tab.loading = false;
      tab.banner = { text: 'Game not found in catalog.', externalUrl: null };
      renderTabs();
      updateDockControls();
      return;
    }
    tab.title = game.title;
    srcToLoad = parseGameIframeSrc(game.iframe);
  } else {
    externalTargetUrl = validateExternalHttpUrl(url);
    srcToLoad = externalTargetUrl ? `/api/proxy?url=${encodeURIComponent(externalTargetUrl)}` : null;
  }

  if (!srcToLoad) {
    tab.loading = false;
    tab.banner = { text: 'This address is blocked or invalid.', externalUrl: null };
    renderTabs();
    updateDockControls();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.title = tab.title || 'Web page';
  iframe.src = srcToLoad;
  iframe.setAttribute('referrerpolicy', 'no-referrer');
  iframe.setAttribute('allow', 'fullscreen; autoplay; gamepad');
  iframe.setAttribute('allowfullscreen', '');
  if (!isGame) {
    // Omit allow-same-origin so proxied external websites stay isolated in an opaque origin
    iframe.setAttribute(
      'sandbox',
      'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation'
    );
  }

  tab.loading = true;
  tab.iframeEl = iframe;
  if (els.framesLayer) {
    els.framesLayer.appendChild(iframe);
  }

  if (!isGame) {
    tab.loadTimeout = setTimeout(() => {
      if (tab.loading) {
        tab.loading = false;
        tab.banner = {
          text: 'This website is taking longer than expected to respond.',
          externalUrl: externalTargetUrl,
        };
        renderTabs();
        if (state.activeTabId === tab.id) updateDockControls();
      }
    }, 15000);
  }

  iframe.addEventListener('load', () => {
    if (tab.loadTimeout) {
      clearTimeout(tab.loadTimeout);
      tab.loadTimeout = null;
    }
    tab.loading = false;
    pushGlobalHistory(tab.url || url, tab.title);
    renderTabs();
    if (state.activeTabId === tab.id) updateDockControls();
  });

  iframe.addEventListener('error', () => {
    if (tab.loadTimeout) {
      clearTimeout(tab.loadTimeout);
      tab.loadTimeout = null;
    }
    tab.loading = false;
    tab.banner = {
      text: 'This page could not be loaded inside the browser tab.',
      externalUrl: isGame ? null : externalTargetUrl,
    };
    renderTabs();
    if (state.activeTabId === tab.id) updateDockControls();
  });

  renderTabs();
  syncViewportForActiveTab();
  updateDockControls();
}

function navigateTab(tab, rawTargetUrl, { pushHistory = true, replaceHistory = false } = {}) {
  if (!tab) return;
  hideSuggestions();
  closeMoreMenu();

  const url = rawTargetUrl || NEW_TAB_URL;
  tab.url = url;
  tab.title = deriveTabTitle(url);
  tab.banner = null;

  if (replaceHistory && tab.historyIndex >= 0) {
    tab.history[tab.historyIndex] = { url, title: tab.title };
  } else if (pushHistory) {
    const truncated = tab.history.slice(0, tab.historyIndex + 1);
    truncated.push({ url, title: tab.title });
    tab.history = truncated;
    tab.historyIndex = truncated.length - 1;
  }

  if (url === NEW_TAB_URL) {
    destroyTabIframe(tab);
    tab.loading = false;
    tab.nativeData = null;
    renderTabs();
    syncViewportForActiveTab();
    updateDockControls();
    return;
  }

  if (url.startsWith('pg://search?q=')) {
    destroyTabIframe(tab);
    runLiveSearchForTab(tab, url);
    return;
  }

  if (url.startsWith('pg://wiki?title=')) {
    destroyTabIframe(tab);
    runWikiReaderForTab(tab, url);
    return;
  }

  loadIframeForTab(tab, url);
}

function navigateActiveTab(url, opts) {
  const tab = getActiveTab();
  if (tab) {
    navigateTab(tab, url, opts);
  }
}

function createTab({ url = NEW_TAB_URL, activate = true, pinned = false } = {}) {
  state.tabCounter += 1;
  const tab = {
    id: `tab_${state.tabCounter}`,
    title: deriveTabTitle(url),
    url,
    history: [{ url, title: deriveTabTitle(url) }],
    historyIndex: 0,
    pinned,
    loading: false,
    justCreated: true,
    iframeEl: null,
    nativeData: null,
    banner: null,
    loadTimeout: null,
    requestCounter: 0,
  };

  if (pinned) {
    const lastPinnedIdx = state.tabs.reduce((acc, t, idx) => (t.pinned ? idx : acc), -1);
    state.tabs.splice(lastPinnedIdx + 1, 0, tab);
  } else {
    state.tabs.push(tab);
  }

  if (activate) {
    state.activeTabId = tab.id;
  }

  renderTabs();
  if (activate) {
    navigateTab(tab, url, { pushHistory: false });
    if (url === NEW_TAB_URL && els.omniboxInput) {
      els.omniboxInput.focus();
    }
  }
  return tab;
}

function activateTab(tabId) {
  const target = state.tabs.find((t) => t.id === tabId);
  if (!target) return;
  state.activeTabId = target.id;
  hideSuggestions();
  closeMoreMenu();
  renderTabs();
  syncViewportForActiveTab();
  updateDockControls();
}

function closeTab(tabId) {
  const idx = state.tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const [removed] = state.tabs.splice(idx, 1);
  destroyTabIframe(removed);

  if (removed.url !== NEW_TAB_URL) {
    state.closedTabs.push({ url: removed.url, title: removed.title, pinned: removed.pinned });
    if (state.closedTabs.length > MAX_CLOSED_TABS) {
      state.closedTabs.shift();
    }
  }

  if (state.tabs.length === 0) {
    createTab({ url: NEW_TAB_URL, activate: true });
    return;
  }

  if (state.activeTabId === removed.id) {
    const nextIdx = Math.min(idx, state.tabs.length - 1);
    state.activeTabId = state.tabs[nextIdx].id;
  }

  renderTabs();
  syncViewportForActiveTab();
  updateDockControls();
}

function reopenClosedTab() {
  const prev = state.closedTabs.pop();
  if (!prev) return;
  createTab({ url: prev.url, activate: true, pinned: Boolean(prev.pinned) });
  showToast('Reopened closed tab');
}

function togglePinTab(tabId) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return;
  tab.pinned = !tab.pinned;
  state.tabs.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  renderTabs();
  updateDockControls();
}

function goBack() {
  const tab = getActiveTab();
  if (!tab || tab.historyIndex <= 0) return;
  tab.historyIndex -= 1;
  const entry = tab.history[tab.historyIndex];
  navigateTab(tab, entry.url, { pushHistory: false });
}

function goForward() {
  const tab = getActiveTab();
  if (!tab || tab.historyIndex >= tab.history.length - 1) return;
  tab.historyIndex += 1;
  const entry = tab.history[tab.historyIndex];
  navigateTab(tab, entry.url, { pushHistory: false });
}

function reloadOrStopActiveTab() {
  const tab = getActiveTab();
  if (!tab) return;
  if (tab.loading) {
    tab.loading = false;
    if (tab.loadTimeout) {
      clearTimeout(tab.loadTimeout);
      tab.loadTimeout = null;
    }
    if (tab.iframeEl) {
      try {
        tab.iframeEl.src = 'about:blank';
      } catch {
        // Ignore
      }
    }
    renderTabs();
    updateDockControls();
    return;
  }
  navigateTab(tab, tab.url, { pushHistory: false });
}

function toggleBookmarkForActiveTab() {
  const tab = getActiveTab();
  if (!tab || tab.url === NEW_TAB_URL) return;

  const existingIdx = state.bookmarks.findIndex((b) => b.url === tab.url);
  if (existingIdx >= 0) {
    state.bookmarks.splice(existingIdx, 1);
    saveBookmarks();
    showToast('Removed bookmark');
  } else {
    state.bookmarks.unshift({
      title: tab.title || deriveTabTitle(tab.url),
      url: tab.url,
    });
    saveBookmarks();
    showToast('Page bookmarked');
  }
  updateDockControls();
  if (state.bookmarksOpen) renderBookmarksList();
}

function renderBookmarksList() {
  if (!els.bookmarksList) return;
  els.bookmarksList.replaceChildren();

  if (state.bookmarks.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'text-xs text-zinc-400 text-center py-6 px-3';
    empty.textContent = 'No bookmarks yet. Click the star icon in the toolbar to save a page.';
    els.bookmarksList.appendChild(empty);
    return;
  }

  state.bookmarks.forEach((bm, index) => {
    const row = document.createElement('div');
    row.className = 'pb-bookmark-row';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'pb-bookmark-open';

    const titleEl = document.createElement('strong');
    titleEl.className = 'text-xs font-semibold';
    titleEl.textContent = bm.title;

    const urlEl = document.createElement('small');
    urlEl.textContent = formatDisplayUrl(bm.url) || bm.url;

    openBtn.appendChild(titleEl);
    openBtn.appendChild(urlEl);
    openBtn.addEventListener('click', () => {
      closeBookmarksDrawer();
      navigateActiveTab(bm.url);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'pb-icon-btn pb-icon-btn-sm';
    delBtn.setAttribute('aria-label', `Delete bookmark ${bm.title}`);
    delBtn.appendChild(createSvgIcon('#i-x'));
    delBtn.addEventListener('click', () => {
      state.bookmarks.splice(index, 1);
      saveBookmarks();
      renderBookmarksList();
      updateDockControls();
    });

    row.appendChild(openBtn);
    row.appendChild(delBtn);
    els.bookmarksList.appendChild(row);
  });
}

function openBookmarksDrawer() {
  if (!els.bookmarksDrawer) return;
  state.bookmarksOpen = true;
  renderBookmarksList();
  els.bookmarksDrawer.hidden = false;
}

function closeBookmarksDrawer() {
  if (!els.bookmarksDrawer) return;
  state.bookmarksOpen = false;
  els.bookmarksDrawer.hidden = true;
}

function syncPopupClipState() {
  if (!els.dockClip) return;
  const anyOpen = state.menuOpen || state.suggestions.length > 0;
  els.dockClip.classList.toggle('is-popup-open', anyOpen);
}

function openMoreMenu() {
  if (!els.moreMenu || !els.moreBtn) return;
  hideSuggestions();
  state.menuOpen = true;
  els.moreMenu.hidden = false;
  els.moreBtn.setAttribute('aria-expanded', 'true');
  syncPopupClipState();
}

function closeMoreMenu() {
  if (!els.moreMenu || !els.moreBtn) return;
  state.menuOpen = false;
  els.moreMenu.hidden = true;
  els.moreBtn.setAttribute('aria-expanded', 'false');
  syncPopupClipState();
}

function openTabContextMenu(tabId, x, y) {
  const menu = els.tabContextMenu;
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!menu || !tab) return;

  menu.replaceChildren();
  const actions = [
    { label: 'New tab', onClick: () => createTab({ url: NEW_TAB_URL }) },
    { label: 'Duplicate tab', onClick: () => createTab({ url: tab.url }) },
    { label: tab.pinned ? 'Unpin tab' : 'Pin tab', onClick: () => togglePinTab(tab.id) },
    { label: 'Close tab', onClick: () => closeTab(tab.id) },
    {
      label: 'Close other tabs',
      disabled: state.tabs.length <= 1,
      onClick: () => {
        state.tabs
          .filter((t) => t.id !== tab.id && !t.pinned)
          .forEach((t) => closeTab(t.id));
      },
    },
  ];

  actions.forEach((act) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = act.label;
    if (act.disabled) btn.disabled = true;
    btn.addEventListener('click', () => {
      closeTabContextMenu();
      act.onClick();
    });
    menu.appendChild(btn);
  });

  menu.hidden = false;
  const maxX = window.innerWidth - 190;
  const maxY = window.innerHeight - 200;
  menu.style.left = `${Math.max(8, Math.min(x, maxX))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, maxY))}px`;
}

function closeTabContextMenu() {
  if (els.tabContextMenu) {
    els.tabContextMenu.hidden = true;
  }
}

function buildSuggestions(rawQuery) {
  const q = (rawQuery || '').trim();
  const list = [];

  if (!q) {
    state.bookmarks.slice(0, 4).forEach((b) => {
      list.push({
        icon: '#i-star',
        main: b.title,
        sub: formatDisplayUrl(b.url),
        url: b.url,
      });
    });
    state.history.slice(0, 4).forEach((h) => {
      if (!list.some((x) => x.url === h.url)) {
        list.push({
          icon: '#i-history',
          main: h.title,
          sub: formatDisplayUrl(h.url),
          url: h.url,
        });
      }
    });
    return list.slice(0, 6);
  }

  const lower = q.toLowerCase();
  const parsed = parseOmniboxInput(q);
  if (parsed.ok && !parsed.url.startsWith('pg://search?q=')) {
    list.push({
      icon: '#i-globe',
      main: parsed.url,
      sub: 'Open website',
      url: parsed.url,
    });
  }

  list.push({
    icon: '#i-search',
    main: q,
    sub: 'Search DuckDuckGo',
    url: `pg://search?q=${encodeURIComponent(q)}`,
  });

  if (state.remoteSuggestQuery.toLowerCase() === lower && state.remoteSuggestions.length > 0) {
    state.remoteSuggestions.forEach((term) => {
      if (term.toLowerCase() !== lower && !list.some((x) => x.main.toLowerCase() === term.toLowerCase())) {
        list.push({
          icon: '#i-search',
          main: term,
          sub: 'DuckDuckGo suggestion',
          url: `pg://search?q=${encodeURIComponent(term)}`,
        });
      }
    });
  }

  state.bookmarks
    .filter((b) => b.title.toLowerCase().includes(lower) || b.url.toLowerCase().includes(lower))
    .slice(0, 2)
    .forEach((b) => {
      list.push({
        icon: '#i-star',
        main: b.title,
        sub: 'Bookmark',
        url: b.url,
      });
    });

  state.games
    .filter((g) => g.title.toLowerCase().includes(lower))
    .slice(0, 3)
    .forEach((g) => {
      list.push({
        icon: '#i-globe',
        main: g.title,
        sub: `Play game · ${g.category || 'Arcade'}`,
        url: `pg://game?id=${encodeURIComponent(g.id)}`,
      });
    });

  return list.slice(0, 8);
}

function renderSuggestions(items) {
  if (!els.suggestionsList || !els.omniboxInput) return;
  state.suggestions = items;
  state.suggestionIndex = -1;
  els.suggestionsList.replaceChildren();

  if (items.length === 0) {
    els.suggestionsList.hidden = true;
    els.omniboxInput.setAttribute('aria-expanded', 'false');
    syncPopupClipState();
    return;
  }

  items.forEach((item, idx) => {
    const li = document.createElement('li');
    li.className = 'pb-suggestion-item';
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', idx === state.suggestionIndex ? 'true' : 'false');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'pb-icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', item.icon);
    svg.appendChild(use);

    const mainSpan = document.createElement('span');
    mainSpan.className = 'pb-suggestion-main';
    mainSpan.textContent = item.main;

    const subSpan = document.createElement('span');
    subSpan.className = 'pb-suggestion-sub';
    subSpan.textContent = item.sub;

    li.appendChild(svg);
    li.appendChild(mainSpan);
    li.appendChild(subSpan);

    li.addEventListener('mousedown', (e) => {
      e.preventDefault();
      navigateActiveTab(item.url);
    });

    els.suggestionsList.appendChild(li);
  });

  els.suggestionsList.hidden = false;
  els.omniboxInput.setAttribute('aria-expanded', 'true');
  syncPopupClipState();
}

function hideSuggestions() {
  if (!els.suggestionsList || !els.omniboxInput) return;
  state.suggestions = [];
  state.suggestionIndex = -1;
  els.suggestionsList.hidden = true;
  els.omniboxInput.setAttribute('aria-expanded', 'false');
  syncPopupClipState();
}

function highlightSuggestion(nextIndex) {
  const items = els.suggestionsList ? [...els.suggestionsList.children] : [];
  if (items.length === 0) return;
  const clamped = ((nextIndex % items.length) + items.length) % items.length;
  state.suggestionIndex = clamped;
  items.forEach((el, idx) => {
    el.setAttribute('aria-selected', idx === clamped ? 'true' : 'false');
  });
}

function setDockCollapsed(collapsed) {
  state.dockCollapsed = collapsed;
  if (els.shell) {
    els.shell.classList.toggle('is-dock-collapsed', collapsed);
  }
  if (collapsed) {
    closeMoreMenu();
    hideSuggestions();
  }
}

async function togglePageFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Ignore fullscreen rejections
  }
}

let suggestTimer = null;

function scheduleRemoteSuggestions(rawValue) {
  const q = (rawValue || '').trim();
  if (suggestTimer) {
    clearTimeout(suggestTimer);
    suggestTimer = null;
  }
  if (!q || q.length < 2 || q.startsWith('pg://')) {
    state.remoteSuggestions = [];
    state.remoteSuggestQuery = '';
    return;
  }
  suggestTimer = setTimeout(async () => {
    try {
      const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const json = await res.json();
      if (!els.omniboxInput || els.omniboxInput.value.trim() !== q) return;
      state.remoteSuggestQuery = q;
      state.remoteSuggestions = Array.isArray(json.suggestions) ? json.suggestions.slice(0, 4) : [];
      if (document.activeElement === els.omniboxInput) {
        renderSuggestions(buildSuggestions(els.omniboxInput.value));
      }
    } catch {
      // Ignore autocomplete network errors
    }
  }, 180);
}

function wireEvents() {
  if (els.newTabBtn) {
    els.newTabBtn.addEventListener('click', () => createTab({ url: NEW_TAB_URL }));
  }
  if (els.newtabSearchForm && els.newtabSearchInput) {
    els.newtabSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const parsed = parseOmniboxInput(els.newtabSearchInput.value);
      if (!parsed.ok) {
        if (parsed.error) showToast(parsed.error);
        return;
      }
      els.newtabSearchInput.value = '';
      navigateActiveTab(parsed.url);
    });
  }
  if (els.homeBtn) {
    els.homeBtn.addEventListener('click', () => navigateActiveTab(NEW_TAB_URL));
  }
  if (els.backBtn) {
    els.backBtn.addEventListener('click', goBack);
  }
  if (els.forwardBtn) {
    els.forwardBtn.addEventListener('click', goForward);
  }
  if (els.reloadBtn) {
    els.reloadBtn.addEventListener('click', reloadOrStopActiveTab);
  }
  if (els.bookmarkBtn) {
    els.bookmarkBtn.addEventListener('click', toggleBookmarkForActiveTab);
  }
  if (els.collapseDockBtn) {
    els.collapseDockBtn.addEventListener('click', () => setDockCollapsed(true));
  }
  if (els.reopenDockBtn) {
    els.reopenDockBtn.addEventListener('click', () => setDockCollapsed(false));
  }
  if (els.bannerReloadBtn) {
    els.bannerReloadBtn.addEventListener('click', reloadOrStopActiveTab);
  }
  if (els.bannerDismissBtn) {
    els.bannerDismissBtn.addEventListener('click', () => {
      const tab = getActiveTab();
      if (tab) {
        tab.banner = null;
        updateBanner(tab);
      }
    });
  }

  if (els.omniboxForm && els.omniboxInput) {
    els.omniboxForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (state.suggestionIndex >= 0 && state.suggestions[state.suggestionIndex]) {
        navigateActiveTab(state.suggestions[state.suggestionIndex].url);
        return;
      }
      const parsed = parseOmniboxInput(els.omniboxInput.value);
      if (!parsed.ok) {
        if (parsed.error) showToast(parsed.error);
        return;
      }
      navigateActiveTab(parsed.url);
    });

    els.omniboxInput.addEventListener('focus', () => {
      els.omniboxInput.select();
      renderSuggestions(buildSuggestions(els.omniboxInput.value));
    });

    els.omniboxInput.addEventListener('input', () => {
      renderSuggestions(buildSuggestions(els.omniboxInput.value));
      scheduleRemoteSuggestions(els.omniboxInput.value);
    });

    els.omniboxInput.addEventListener('blur', () => {
      setTimeout(() => hideSuggestions(), 120);
    });

    els.omniboxInput.addEventListener('keydown', (e) => {
      if (state.suggestions.length === 0) return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlightSuggestion(state.suggestionIndex + 1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlightSuggestion(state.suggestionIndex <= 0 ? state.suggestions.length - 1 : state.suggestionIndex - 1);
      } else if (e.key === 'Escape') {
        hideSuggestions();
      }
    });
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    const sourceTab = state.tabs.find((t) => t.iframeEl && t.iframeEl.contentWindow === event.source);
    if (!sourceTab) return;

    const safeUrl = typeof data.url === 'string' ? validateExternalHttpUrl(data.url) : null;

    if (data.type === 'pb-proxy-open' && safeUrl) {
      createTab({ url: safeUrl, activate: true });
      return;
    }

    if (data.type === 'pb-proxy-navigating' && safeUrl) {
      sourceTab.loading = true;
      if (sourceTab.url !== safeUrl) {
        sourceTab.url = safeUrl;
        sourceTab.title = deriveTabTitle(safeUrl);
        const truncated = sourceTab.history.slice(0, sourceTab.historyIndex + 1);
        truncated.push({ url: safeUrl, title: sourceTab.title });
        sourceTab.history = truncated;
        sourceTab.historyIndex = truncated.length - 1;
      }
      renderTabs();
      if (state.activeTabId === sourceTab.id) updateDockControls();
      return;
    }

    if (data.type === 'pb-proxy-state') {
      if (sourceTab.loadTimeout) {
        clearTimeout(sourceTab.loadTimeout);
        sourceTab.loadTimeout = null;
      }
      sourceTab.loading = false;
      sourceTab.banner = null;
      if (safeUrl && sourceTab.url !== safeUrl) {
        sourceTab.url = safeUrl;
        const truncated = sourceTab.history.slice(0, sourceTab.historyIndex + 1);
        truncated.push({ url: safeUrl, title: sourceTab.title });
        sourceTab.history = truncated;
        sourceTab.historyIndex = truncated.length - 1;
      }
      if (typeof data.title === 'string' && data.title.trim()) {
        sourceTab.title = data.title.trim().slice(0, 80);
        if (sourceTab.history[sourceTab.historyIndex]) {
          sourceTab.history[sourceTab.historyIndex].title = sourceTab.title;
        }
      }
      pushGlobalHistory(sourceTab.url, sourceTab.title);
      renderTabs();
      if (state.activeTabId === sourceTab.id) updateDockControls();
    }
  });

  if (els.moreBtn && els.moreMenu) {
    els.moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.menuOpen) {
        closeMoreMenu();
      } else {
        openMoreMenu();
      }
    });

    els.moreMenu.addEventListener('click', async (e) => {
      const target = e.target instanceof Element ? e.target.closest('[data-action]') : null;
      if (!target) return;
      const action = target.getAttribute('data-action');
      const tab = getActiveTab();
      closeMoreMenu();

      if (action === 'new-tab') {
        createTab({ url: NEW_TAB_URL });
      } else if (action === 'restore-tab') {
        reopenClosedTab();
      } else if (action === 'forward') {
        goForward();
      } else if (action === 'copy-link' && tab) {
        try {
          const toCopy = tab.url === NEW_TAB_URL ? window.location.href : formatDisplayUrl(tab.url) || tab.url;
          await navigator.clipboard.writeText(toCopy);
          showToast('Link copied');
        } catch {
          showToast('Unable to copy link');
        }
      } else if (action === 'bookmarks') {
        if (state.bookmarksOpen) {
          closeBookmarksDrawer();
        } else {
          openBookmarksDrawer();
        }
      } else if (action === 'pin' && tab) {
        togglePinTab(tab.id);
      } else if (action === 'fullscreen') {
        togglePageFullscreen();
      }
    });
  }

  if (els.bookmarksCloseBtn) {
    els.bookmarksCloseBtn.addEventListener('click', closeBookmarksDrawer);
  }

  document.addEventListener('click', (e) => {
    const target = e.target;
    if (
      state.menuOpen &&
      els.moreMenu &&
      els.moreBtn &&
      target instanceof Node &&
      !els.moreMenu.contains(target) &&
      !els.moreBtn.contains(target)
    ) {
      closeMoreMenu();
    }
    if (
      els.tabContextMenu &&
      !els.tabContextMenu.hidden &&
      target instanceof Node &&
      !els.tabContextMenu.contains(target)
    ) {
      closeTabContextMenu();
    }
    if (
      state.bookmarksOpen &&
      els.bookmarksDrawer &&
      target instanceof Node &&
      !els.bookmarksDrawer.contains(target) &&
      !(els.moreMenu && els.moreMenu.contains(target))
    ) {
      closeBookmarksDrawer();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    if (els.menuFsLabel) {
      els.menuFsLabel.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen page';
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.shiftKey && e.key.toLowerCase() === 't') {
      e.preventDefault();
      createTab({ url: NEW_TAB_URL });
    } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 't') {
      e.preventDefault();
      reopenClosedTab();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (state.dockCollapsed) setDockCollapsed(false);
      if (els.omniboxInput) {
        els.omniboxInput.focus();
        els.omniboxInput.select();
      }
    } else if (e.key === 'Escape') {
      closeMoreMenu();
      closeBookmarksDrawer();
      closeTabContextMenu();
      hideSuggestions();
    }
  });
}

function init() {
  loadStoredBookmarks();
  loadStoredHistory();
  loadGamesCatalog();
  renderShortcuts();
  wireEvents();

  const params = new URLSearchParams(window.location.search);
  const initialQuery = params.get('q');
  if (initialQuery && initialQuery.trim()) {
    const parsed = parseOmniboxInput(initialQuery.trim());
    createTab({ url: parsed.ok ? parsed.url : NEW_TAB_URL, activate: true });
  } else {
    createTab({ url: NEW_TAB_URL, activate: true });
  }
}

init();
