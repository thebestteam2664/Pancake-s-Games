import QRCode from 'qrcode';
import { registerSW } from 'virtual:pwa-register';
import {
  subscribeToAuthState,
  signUpWithUsername,
  signInWithUsername,
  signOutAccount,
  loadUserAccountData,
  ensureUserProfile,
  ensureOwnerLock,
  isOwnerAccount,
  syncFavoritesToCloud,
  syncSingleGameToCloud,
  deleteRemoteSingleGameSave,
  deleteAllRemoteSaves,
  getDisplayUsername,
  mapAuthErrorMessage,
  adminFetchAllAccounts,
  adminInspectUserAccount,
  adminDeleteUserAccount,
  submitGameSuggestion,
  adminFetchGameSuggestions,
  adminDeleteGameSuggestion,
} from './firebaseAccount.js';

const STORAGE_FAVORITES_KEY = 'pancakes_games_favorites_v1';
const STORAGE_SAVES_KEY = 'pancakes_games_saves_v1';
const STORAGE_ONBOARDED_KEY = 'pancakes_games_onboarded_v1';
const STORAGE_WALKTHROUGH_DONE_KEY = 'pancakes_games_walkthrough_done_v1';
const SESSION_WHATS_NEW_KEY = 'pancakes_games_whats_new_session_v1';
const STORAGE_WHATS_NEW_SEEN_AT_KEY = 'pancakes_games_whats_new_seen_at_v1';
const WHATS_NEW_COOLDOWN_MS = 10 * 60 * 1000;
const WHATS_NEW_ITEMS = [
  {
    title: 'Updated What’s New & Mobile Layout',
    description:
      'Every new feature, game, and fix now includes its date underneath, and the whole site fits better on phones, tablets, and PCs.',
    date: 'December 8, 2026',
  },
  {
    title: 'Restored the Hamster Website Logo',
    description:
      'Brought back your hamster photo for the browser tab icon, phone Home Screen icon, and app shortcuts.',
    date: 'December 8, 2026',
  },
  {
    title: 'Fixed Some Bugs in 1v1.lol & Game Loading',
    description:
      'Fixed a caching issue so 1v1.lol and other games open properly inside the player instead of loading the homepage.',
    date: 'December 8, 2026',
  },
  {
    title: 'Added Phone & PC Shortcuts',
    description:
      'Use Get App & PC Shortcut to add Pancake’s Games to your phone Home Screen or download a Windows or Mac desktop shortcut.',
    date: 'December 8, 2026',
  },
  {
    title: 'Rebuilt 1v1.lol Without GitHub Links',
    description:
      'Removed blocked GitHub-hosted games and rebuilt 1v1.lol so it loads reliably everywhere with saved progress.',
    date: 'December 8, 2026',
  },
  {
    title: 'Added New-User Walkthrough',
    description:
      'New visitors and guests get an optional interactive tour showing how to search, save favorites, use the browser, and report bugs.',
    date: 'December 8, 2026',
  },
];
const FEATURED_GAME_IDS = ['1v1-lol', 'football-bros', 'ragdoll-hit', 'fnaf-1', 'slope'];
const FEATURED_AUTO_MS = 5000;
const CLOUD_AUTOSYNC_INTERVAL_MS = 25000;
const CATALOG_BATCH_SIZE = 48;

const state = {
  games: [],
  gameById: new Map(),
  filteredGames: [],
  renderedCatalogCount: 0,
  featuredGames: [],
  featuredIndex: 0,
  featuredTimer: null,
  featuredWrapTimeout: null,
  featuredPaused: false,
  heroInView: true,
  searchDebounceTimer: null,
  catalogObserver: null,
  wallpaper: {
    paused: false,
  },
  activeCategory: 'All',
  searchQuery: '',
  activeGameId: null,
  inGameSuggestions: [],
  sessionStartMs: null,
  autoSaveTimer: null,
  clearedActiveSave: false,
  pendingDeleteAction: null,
  favorites: new Set(),
  saves: {}, // { [gameId]: { savedAt: number, playSeconds: number, note: string } }
  account: {
    ready: false,
    user: null,
    username: '',
    isOwner: false,
    mode: 'signup',
    busy: false,
    suppressNextAuthSync: false,
    onboardPromptChecked: false,
    lastCloudSyncAt: {},
    noteSyncTimer: null,
  },
  suggest: {
    mode: 'game',
    busy: false,
    pendingOpen: null,
    draftPrefill: '',
  },
  admin: {
    activeTab: 'accounts',
    suggestionsFilter: 'all',
    accounts: [],
    suggestions: [],
    selectedUid: null,
    selectedDetails: null,
    searchQuery: '',
    loading: false,
    suggestionsLoading: false,
    inspectLoading: false,
  },
  loading: true,
  error: null,
  walkthrough: {
    active: false,
    stepIndex: 0,
    startPending: false,
    pendingAfterSignup: false,
    openedDemoGame: false,
    interacted: false,
    actionCleanup: null,
    rafId: null,
    settleUntil: 0,
    toastTimer: null,
    advanceTimer: null,
  },
  pwa: {
    deferredPrompt: null,
    isInstalled: false,
    isIOS: false,
    isAndroid: false,
  },
  whatsNew: {
    pendingWelcome: false,
  },
};

const els = {
  brandHomeLink: document.getElementById('brand-home-link'),
  navFilterBtns: document.querySelectorAll('[data-nav-filter]'),
  randomGameBtn: document.getElementById('random-game-btn'),
  heroSection: document.getElementById('hero-section'),
  playerSection: document.getElementById('player-section'),
  playerBackBtn: document.getElementById('player-back-btn'),
  playerSaveStatus: document.getElementById('player-save-status'),
  playerTitle: document.getElementById('player-title'),
  playerMeta: document.getElementById('player-meta'),
  playerDeleteSaveBtn: document.getElementById('player-delete-save-btn'),
  playerReportBugBtn: document.getElementById('player-report-bug-btn'),
  playerFavoriteBtn: document.getElementById('player-favorite-btn'),
  playerReloadBtn: document.getElementById('player-reload-btn'),
  playerDirectLink: document.getElementById('player-direct-link'),
  playerFullscreenBtn: document.getElementById('player-fullscreen-btn'),
  playerMuteStopBtn: document.getElementById('player-mute-stop-btn'),
  playerSaveNote: document.getElementById('player-save-note'),
  playerCopyNoteBtn: document.getElementById('player-copy-note-btn'),
  playerPlaytime: document.getElementById('player-playtime'),
  iframeStage: document.getElementById('iframe-stage'),
  playerControlsText: document.getElementById('player-controls-text'),
  inGameSuggestedSection: document.getElementById('in-game-suggested-section'),
  inGameSuggestedGrid: document.getElementById('in-game-suggested-grid'),
  inGameBrowseAllBtn: document.getElementById('in-game-browse-all-btn'),
  heroPlayFeaturedBtn: document.getElementById('hero-play-featured-btn'),
  heroFullscreenFeaturedBtn: document.getElementById('hero-fullscreen-featured-btn'),
  featuredCarousel: document.getElementById('featured-carousel'),
  featuredTrack: document.getElementById('featured-track'),
  featuredDots: document.getElementById('featured-dots'),
  featuredCounter: document.getElementById('featured-counter'),
  featuredSweep: document.getElementById('featured-sweep'),
  featuredProgressBar: document.getElementById('featured-progress-bar'),
  wallpaperVideo: document.getElementById('wallpaper-video'),
  statTotalGames: document.getElementById('stat-total-games'),
  statSavedCount: document.getElementById('stat-saved-count'),
  statFavoritesCount: document.getElementById('stat-favorites-count'),
  savedSection: document.getElementById('saved-section'),
  savedGrid: document.getElementById('saved-grid'),
  clearSavedBtn: document.getElementById('clear-saved-btn'),
  catalogSection: document.getElementById('catalog-section'),
  catalogDeleteAllBtn: document.getElementById('catalog-delete-all-btn'),
  catalogHeading: document.getElementById('catalog-heading'),
  searchInput: document.getElementById('search-input'),
  categoryTabs: document.querySelectorAll('.cat-tab'),
  resultsCount: document.getElementById('results-count'),
  catalogStatus: document.getElementById('catalog-status'),
  gamesGrid: document.getElementById('games-grid'),
  catalogLoadMoreWrap: document.getElementById('catalog-load-more-wrap'),
  catalogLoadMoreBtn: document.getElementById('catalog-load-more-btn'),
  catalogShowingCount: document.getElementById('catalog-showing-count'),
  catalogScrollSentinel: document.getElementById('catalog-scroll-sentinel'),
  footerTopBtn: document.getElementById('footer-top-btn'),
  deleteConfirmModal: document.getElementById('delete-confirm-modal'),
  deleteConfirmTitle: document.getElementById('delete-confirm-title'),
  deleteConfirmMessage: document.getElementById('delete-confirm-message'),
  deleteConfirmYesBtn: document.getElementById('delete-confirm-yes-btn'),
  deleteConfirmCancelBtn: document.getElementById('delete-confirm-cancel-btn'),
  headerGuestActions: document.getElementById('header-guest-actions'),
  openSigninBtn: document.getElementById('open-signin-btn'),
  openSignupBtn: document.getElementById('open-signup-btn'),
  headerUserActions: document.getElementById('header-user-actions'),
  headerUsernameBadge: document.getElementById('header-username-badge'),
  signoutBtn: document.getElementById('signout-btn'),
  accountModal: document.getElementById('account-modal'),
  accountModalTitle: document.getElementById('account-modal-title'),
  accountModalSubtitle: document.getElementById('account-modal-subtitle'),
  accountTabSignup: document.getElementById('account-tab-signup'),
  accountTabSignin: document.getElementById('account-tab-signin'),
  accountForm: document.getElementById('account-form'),
  accountUsernameInput: document.getElementById('account-username-input'),
  accountPasswordInput: document.getElementById('account-password-input'),
  accountErrorBox: document.getElementById('account-error-box'),
  accountCancelBtn: document.getElementById('account-cancel-btn'),
  accountSubmitBtn: document.getElementById('account-submit-btn'),
  openAdminPanelBtn: document.getElementById('open-admin-panel-btn'),
  adminPanelModal: document.getElementById('admin-panel-modal'),
  adminAccountCount: document.getElementById('admin-account-count'),
  adminRefreshBtn: document.getElementById('admin-refresh-btn'),
  adminCloseBtn: document.getElementById('admin-close-btn'),
  adminTabAccounts: document.getElementById('admin-tab-accounts'),
  adminTabSuggestions: document.getElementById('admin-tab-suggestions'),
  adminSearchInput: document.getElementById('admin-search-input'),
  adminStatusBox: document.getElementById('admin-status-box'),
  adminAccountsView: document.getElementById('admin-accounts-view'),
  adminAccountsList: document.getElementById('admin-accounts-list'),
  adminAccountInspector: document.getElementById('admin-account-inspector'),
  adminSuggestionsView: document.getElementById('admin-suggestions-view'),
  heroSuggestGameBtn: document.getElementById('hero-suggest-game-btn'),
  catalogSuggestGameBtn: document.getElementById('catalog-suggest-game-btn'),
  footerSuggestGameBtn: document.getElementById('footer-suggest-game-btn'),
  suggestGameModal: document.getElementById('suggest-game-modal'),
  suggestGameTitle: document.getElementById('suggest-game-title'),
  suggestGameSubtitle: document.getElementById('suggest-game-subtitle'),
  suggestAuthGate: document.getElementById('suggest-auth-gate'),
  suggestAuthSignupBtn: document.getElementById('suggest-auth-signup-btn'),
  suggestAuthSigninBtn: document.getElementById('suggest-auth-signin-btn'),
  suggestAuthCancelBtn: document.getElementById('suggest-auth-cancel-btn'),
  suggestTabsWrap: document.getElementById('suggest-tabs-wrap'),
  suggestTabGame: document.getElementById('suggest-tab-game'),
  suggestTabFeature: document.getElementById('suggest-tab-feature'),
  suggestTabBug: document.getElementById('suggest-tab-bug'),
  suggestTitleLabel: document.getElementById('suggest-title-label'),
  suggestUrlField: document.getElementById('suggest-url-field'),
  suggestNotesLabel: document.getElementById('suggest-notes-label'),
  suggestGameForm: document.getElementById('suggest-game-form'),
  suggestTitleInput: document.getElementById('suggest-title-input'),
  suggestUrlInput: document.getElementById('suggest-url-input'),
  suggestNotesInput: document.getElementById('suggest-notes-input'),
  suggestFeedbackBox: document.getElementById('suggest-feedback-box'),
  suggestCancelBtn: document.getElementById('suggest-cancel-btn'),
  suggestSubmitBtn: document.getElementById('suggest-submit-btn'),
  welcomeAccountModal: document.getElementById('welcome-account-modal'),
  welcomeSignupBtn: document.getElementById('welcome-signup-btn'),
  welcomeSigninBtn: document.getElementById('welcome-signin-btn'),
  welcomeGuestBtn: document.getElementById('welcome-guest-btn'),
  walkthroughPromptModal: document.getElementById('walkthrough-prompt-modal'),
  walkthroughPromptYesBtn: document.getElementById('walkthrough-prompt-yes-btn'),
  walkthroughPromptNoBtn: document.getElementById('walkthrough-prompt-no-btn'),
  footerTourBtn: document.getElementById('footer-tour-btn'),
  walkthroughOverlay: document.getElementById('walkthrough-overlay'),
  wtScrimTop: document.getElementById('wt-scrim-top'),
  wtScrimLeft: document.getElementById('wt-scrim-left'),
  wtScrimRight: document.getElementById('wt-scrim-right'),
  wtScrimBottom: document.getElementById('wt-scrim-bottom'),
  wtRing: document.getElementById('wt-ring'),
  wtArrow: document.getElementById('wt-arrow'),
  wtPopover: document.getElementById('wt-popover'),
  wtProgressFill: document.getElementById('wt-progress-fill'),
  wtStepLabel: document.getElementById('wt-step-label'),
  wtSkipBtn: document.getElementById('wt-skip-btn'),
  wtTitle: document.getElementById('wt-title'),
  wtBody: document.getElementById('wt-body'),
  wtActionCue: document.getElementById('wt-action-cue'),
  wtActionCueText: document.getElementById('wt-action-cue-text'),
  wtBackBtn: document.getElementById('wt-back-btn'),
  wtNextBtn: document.getElementById('wt-next-btn'),
  walkthroughToast: document.getElementById('walkthrough-toast'),
  walkthroughToastBody: document.getElementById('walkthrough-toast-body'),
  walkthroughToastClose: document.getElementById('walkthrough-toast-close'),
  heroInstallAppBtn: document.getElementById('hero-install-app-btn'),
  heroInstallAppLabel: document.getElementById('hero-install-app-label'),
  footerInstallAppBtn: document.getElementById('footer-install-app-btn'),
  installAppModal: document.getElementById('install-app-modal'),
  installModalCloseBtn: document.getElementById('install-modal-close-btn'),
  installNowBtn: document.getElementById('install-now-btn'),
  installIframeNotice: document.getElementById('install-iframe-notice'),
  installOpenTabLink: document.getElementById('install-open-tab-link'),
  installQrCanvas: document.getElementById('install-qr-canvas'),
  installCopyLinkBtn: document.getElementById('install-copy-link-btn'),
  installIosProfileBtn: document.getElementById('install-ios-profile-btn'),
  installIosProfileNote: document.getElementById('install-ios-profile-note'),
  installPcPwaBtn: document.getElementById('install-pc-pwa-btn'),
  installPcWinBtn: document.getElementById('install-pc-win-btn'),
  installPcMacBtn: document.getElementById('install-pc-mac-btn'),
  installPcShortcutNote: document.getElementById('install-pc-shortcut-note'),
  installModeStatus: document.getElementById('install-mode-status'),
  installDoneBtn: document.getElementById('install-done-btn'),
  whatsNewModal: document.getElementById('whats-new-modal'),
  whatsNewList: document.getElementById('whats-new-list'),
  whatsNewCloseBtn: document.getElementById('whats-new-close-btn'),
  whatsNewGotItBtn: document.getElementById('whats-new-got-it-btn'),
  footerWhatsNewBtn: document.getElementById('footer-whats-new-btn'),
  offlineBanner: document.getElementById('offline-banner'),
};

function loadLocalStorageState() {
  try {
    const favRaw = localStorage.getItem(STORAGE_FAVORITES_KEY);
    if (favRaw) {
      const parsed = JSON.parse(favRaw);
      if (Array.isArray(parsed)) {
        state.favorites = new Set(parsed.filter((id) => typeof id === 'string'));
      }
    }
  } catch {
    state.favorites = new Set();
  }

  try {
    const savesRaw = localStorage.getItem(STORAGE_SAVES_KEY);
    if (savesRaw) {
      const parsed = JSON.parse(savesRaw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        state.saves = parsed;
      }
    }
  } catch {
    state.saves = {};
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify([...state.favorites]));
  } catch {
    // Ignore storage errors
  }
}

function persistSavesToStorage() {
  try {
    if (Object.keys(state.saves).length === 0) {
      localStorage.removeItem(STORAGE_SAVES_KEY);
    } else {
      localStorage.setItem(STORAGE_SAVES_KEY, JSON.stringify(state.saves));
    }
  } catch {
    // Ignore storage errors
  }
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  if (s < 60) return `${s}s played`;
  const mins = Math.floor(s / 60);
  if (mins < 60) return `${mins}m played`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m played`;
}

function formatRelativeTime(timestamp) {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function collectPgGameStorageEntries(filterGameId = null) {
  const entries = [];
  const pattern = /^__pg_game_([a-zA-Z0-9_-]+)__:(.+)$/;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      const match = pattern.exec(key);
      if (!match) continue;
      const gameId = match[1];
      if (filterGameId && gameId !== filterGameId) continue;
      const value = localStorage.getItem(key);
      if (typeof value === 'string') {
        entries.push({ gameId, storageKey: key, storageValue: value });
      }
    }
  } catch {
    // Ignore storage restrictions
  }
  return entries;
}

function clearAllPgGameLocalStorage() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('__pg_game_')) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage restrictions
  }
}

function syncGameToAccountCloud(gameId, saveInfo) {
  const user = state.account.user;
  if (!user || !gameId || !saveInfo) return Promise.resolve();
  state.account.lastCloudSyncAt[gameId] = Date.now();
  const entries = collectPgGameStorageEntries(gameId);
  return syncSingleGameToCloud(user.uid, gameId, saveInfo, entries).catch((err) => {
    console.warn('Cloud game save sync skipped:', err);
  });
}

function commitActiveGameSave(explicit = false, forceCloud = false) {
  if (!state.activeGameId) return;
  if (!explicit && state.clearedActiveSave) return;

  state.clearedActiveSave = false;
  const now = Date.now();
  const prev = state.saves[state.activeGameId] || { savedAt: now, playSeconds: 0, note: '' };
  const elapsedSec = state.sessionStartMs ? Math.max(0, Math.floor((now - state.sessionStartMs) / 1000)) : 0;
  state.sessionStartMs = now;

  const noteVal = els.playerSaveNote ? els.playerSaveNote.value.trim() : prev.note || '';
  state.saves[state.activeGameId] = {
    savedAt: now,
    playSeconds: (prev.playSeconds || 0) + elapsedSec,
    note: noteVal,
  };
  persistSavesToStorage();

  if (els.playerPlaytime) {
    els.playerPlaytime.textContent = formatDuration(state.saves[state.activeGameId].playSeconds);
  }
  if (els.playerCopyNoteBtn) {
    els.playerCopyNoteBtn.classList.toggle('hidden', !noteVal);
  }

  if (state.account.user) {
    const lastSync = state.account.lastCloudSyncAt[state.activeGameId] || 0;
    if (forceCloud || explicit || now - lastSync >= CLOUD_AUTOSYNC_INTERVAL_MS) {
      syncGameToAccountCloud(state.activeGameId, state.saves[state.activeGameId]);
    }
  }
}

function startAutoSaveLoop() {
  stopAutoSaveLoop();
  state.autoSaveTimer = setInterval(() => {
    commitActiveGameSave(false);
  }, 10000);
}

function stopAutoSaveLoop() {
  if (state.autoSaveTimer) {
    clearInterval(state.autoSaveTimer);
    state.autoSaveTimer = null;
  }
}

function resolveAssetUrl(rawPath) {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `.${trimmed}`;
  }
  return trimmed;
}

function validateSafeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const candidate = rawUrl.trim();
  if (!candidate) return null;

  if ((candidate.startsWith('/') && !candidate.startsWith('//')) || candidate.startsWith('./')) {
    return candidate;
  }

  try {
    const url = new URL(candidate, window.location.href);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      return url.href;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Safely parse an <iframe> tag stored in games.json and validate its src URL.
 */
function parseIframeConfig(iframeHtml, fallbackTitle) {
  if (typeof iframeHtml !== 'string' || !iframeHtml.trim()) {
    return null;
  }

  const trimmed = iframeHtml.trim();
  let rawSrc = '';
  let title = fallbackTitle || 'Playable Game';
  let allow = 'fullscreen; autoplay; gamepad';

  if (trimmed.toLowerCase().startsWith('<iframe')) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'text/html');
    const parsedIframe = doc.querySelector('iframe');
    if (!parsedIframe) return null;
    rawSrc = parsedIframe.getAttribute('src') || '';
    title = parsedIframe.getAttribute('title') || title;
    allow = parsedIframe.getAttribute('allow') || allow;
  } else {
    rawSrc = trimmed;
  }

  const safeSrc = validateSafeUrl(rawSrc);
  if (!safeSrc) return null;

  return { src: safeSrc, title, allow };
}

/**
 * Unmount any active iframe and immediately silence audio/WebGL loops by navigating to about:blank first.
 */
function teardownActiveIframe({ skipSave = false } = {}) {
  if (!skipSave) {
    commitActiveGameSave(false, true);
  }
  stopAutoSaveLoop();

  const existing = els.iframeStage.querySelectorAll('iframe');
  existing.forEach((frame) => {
    try {
      frame.src = 'about:blank';
    } catch {
      // Ignore cross-origin edge errors
    }
    frame.remove();
  });
  els.iframeStage.replaceChildren();
  state.sessionStartMs = null;
}

function closePlayerAndReturnHome() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  teardownActiveIframe();
  state.activeGameId = null;
  state.inGameSuggestions = [];
  els.playerSection.classList.add('hidden');
  if (els.inGameSuggestedSection) {
    els.inGameSuggestedSection.classList.add('hidden');
  }
  els.heroSection.classList.remove('hidden');
  setWallpaperPaused(false);
  startFeaturedAutoScroll();
  renderCatalog();
}

function getGameById(gameId) {
  if (!gameId) return null;
  return state.gameById.get(gameId) || state.games.find((g) => g.id === gameId) || null;
}

function buildThumbnailContainer(game) {
  const wrapper = document.createElement('div');
  wrapper.className =
    'relative aspect-[5/4] w-full overflow-hidden bg-slate-950/95 border-b border-slate-800/80 flex items-center justify-center';

  if (game.thumbnail) {
    const img = document.createElement('img');
    img.src = resolveAssetUrl(game.thumbnail);
    img.alt = `${game.title} official logo`;
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.className = 'game-card-thumb h-full w-full object-contain p-1.5';
    img.addEventListener('error', () => {
      img.remove();
      const fallback = document.createElement('span');
      fallback.className = 'font-display text-lg font-bold text-slate-400 px-4 text-center';
      fallback.textContent = game.title;
      wrapper.appendChild(fallback);
    });
    wrapper.appendChild(img);
    return wrapper;
  }

  const fallback = document.createElement('span');
  fallback.className = 'font-display text-lg font-bold text-slate-400 px-4 text-center';
  fallback.textContent = game.title;
  wrapper.appendChild(fallback);
  return wrapper;
}

function getFilteredGames() {
  const query = state.searchQuery.trim().toLowerCase();

  return state.games.filter((game) => {
    if (state.activeCategory === 'Favorites' && !state.favorites.has(game.id)) {
      return false;
    }
    if (state.activeCategory === 'Saved' && !state.saves[game.id]) {
      return false;
    }
    if (
      state.activeCategory !== 'All' &&
      state.activeCategory !== 'Favorites' &&
      state.activeCategory !== 'Saved' &&
      game.category !== state.activeCategory
    ) {
      return false;
    }

    if (!query) return true;
    return game._searchText.includes(query);
  });
}

function getActiveFeaturedGame() {
  return state.featuredGames[state.featuredIndex] || state.games.find((g) => g.featured) || state.games[0] || null;
}

function syncHeroFeaturedCta(animateSwap = false) {
  const featured = getActiveFeaturedGame();
  if (featured && els.heroPlayFeaturedBtn) {
    const nextLabel = `Play ${featured.title}`;
    if (animateSwap && els.heroPlayFeaturedBtn.textContent !== nextLabel) {
      els.heroPlayFeaturedBtn.classList.remove('btn-swap-pop');
      void els.heroPlayFeaturedBtn.offsetWidth;
      els.heroPlayFeaturedBtn.classList.add('btn-swap-pop');
    }
    els.heroPlayFeaturedBtn.textContent = nextLabel;
  }
  if (els.featuredCounter && state.featuredGames.length > 0) {
    els.featuredCounter.textContent = `${state.featuredIndex + 1} / ${state.featuredGames.length}`;
  }
}

function getFeaturedGames() {
  const picked = [];
  const usedIds = new Set();

  FEATURED_GAME_IDS.forEach((id) => {
    const match = state.games.find((g) => g.id === id);
    if (match && !usedIds.has(match.id)) {
      picked.push(match);
      usedIds.add(match.id);
    }
  });

  for (const game of state.games) {
    if (picked.length >= 5) break;
    if (!usedIds.has(game.id)) {
      picked.push(game);
      usedIds.add(game.id);
    }
  }

  return picked.slice(0, 5);
}

function restartFeaturedProgressBar() {
  const bar = els.featuredProgressBar;
  if (!bar) return;
  bar.classList.remove('is-running', 'is-paused');
  void bar.offsetWidth;
  if (!state.activeGameId && state.featuredGames.length > 1) {
    bar.classList.add('is-running');
    if (state.featuredPaused) {
      bar.classList.add('is-paused');
    }
  }
}

function triggerFeaturedSweep() {
  const sweep = els.featuredSweep;
  if (!sweep) return;
  sweep.classList.remove('is-sweeping');
  void sweep.offsetWidth;
  sweep.classList.add('is-sweeping');
}

function clearFeaturedWrapTimeout() {
  if (state.featuredWrapTimeout) {
    clearTimeout(state.featuredWrapTimeout);
    state.featuredWrapTimeout = null;
  }
}

function stopFeaturedAutoScroll() {
  if (state.featuredTimer) {
    clearInterval(state.featuredTimer);
    state.featuredTimer = null;
  }
  if (els.featuredProgressBar && state.featuredPaused) {
    els.featuredProgressBar.classList.add('is-paused');
  }
}

function updateFeaturedDotsUI() {
  if (!els.featuredDots) return;
  const dots = els.featuredDots.querySelectorAll('[role="tab"]');
  dots.forEach((dot, idx) => {
    const isCurrent = idx === state.featuredIndex;
    dot.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
    const pill = dot.firstElementChild;
    if (pill) {
      pill.className = isCurrent
        ? 'block h-2 w-6 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.65)] transition-all duration-500 ease-out'
        : 'block h-2 w-2 rounded-full bg-slate-600 group-hover:bg-slate-400 group-hover:scale-125 transition-all duration-300 ease-out';
    }
  });
}

function setFeaturedSlide(targetIndex, animateChange = true, wrapForward = false) {
  const count = state.featuredGames.length;
  if (count === 0) return;

  clearFeaturedWrapTimeout();
  const track = els.featuredTrack;
  const isSeamlessWrap = Boolean(wrapForward && targetIndex >= count && track && track.children.length > count);

  // Wrap modulo count so advancing past the 5th game loops seamlessly back to the 1st game
  state.featuredIndex = ((targetIndex % count) + count) % count;

  if (track) {
    track.classList.remove('no-transition');
    const trackIndex = isSeamlessWrap ? count : state.featuredIndex;
    track.style.transform = `translateX(-${trackIndex * 100}%)`;

    const slides = track.querySelectorAll('.featured-slide');
    slides.forEach((slide, idx) => {
      slide.classList.remove('is-active');
      if (idx === trackIndex) {
        if (animateChange) {
          void slide.offsetWidth;
        }
        slide.classList.add('is-active');
      }
    });

    if (isSeamlessWrap) {
      state.featuredWrapTimeout = setTimeout(() => {
        track.classList.add('no-transition');
        track.style.transform = 'translateX(0%)';
        slides.forEach((slide, idx) => {
          if (idx === 0) {
            slide.style.animation = 'none';
            slide.classList.add('is-active');
          } else {
            slide.classList.remove('is-active');
          }
        });
        void track.offsetWidth;
        track.classList.remove('no-transition');
        if (slides[0]) {
          slides[0].style.animation = '';
        }
        state.featuredWrapTimeout = null;
      }, 840);
    }
  }

  if (animateChange) {
    triggerFeaturedSweep();
  }
  restartFeaturedProgressBar();
  updateFeaturedDotsUI();
  syncHeroFeaturedCta(animateChange);
}

function startFeaturedAutoScroll() {
  stopFeaturedAutoScroll();
  if (state.activeGameId || state.featuredPaused || !state.heroInView || document.hidden || state.featuredGames.length <= 1) {
    return;
  }

  restartFeaturedProgressBar();
  state.featuredTimer = setInterval(() => {
    if (!state.activeGameId && !state.featuredPaused && state.heroInView && !document.hidden && state.featuredGames.length > 1) {
      setFeaturedSlide(state.featuredIndex + 1, true, true);
    }
  }, FEATURED_AUTO_MS);
}

function createFeaturedSlideElement(game) {
  const slide = document.createElement('div');
  slide.className = 'featured-slide relative w-full h-full shrink-0 flex items-center justify-center group';

  if (game.thumbnail) {
    const img = document.createElement('img');
    img.src = resolveAssetUrl(game.thumbnail);
    img.alt = `${game.title} featured game logo`;
    img.referrerPolicy = 'no-referrer';
    img.className = 'featured-slide-img h-full w-full max-h-[260px] object-contain p-5 pb-16 bg-slate-900/70';
    img.addEventListener('error', () => {
      img.remove();
      const fallback = document.createElement('span');
      fallback.className = 'font-display text-2xl font-bold text-slate-400 px-6 text-center pb-14';
      fallback.textContent = game.title;
      slide.prepend(fallback);
    });
    slide.appendChild(img);
  } else {
    const fallback = document.createElement('span');
    fallback.className = 'font-display text-2xl font-bold text-slate-400 px-6 text-center pb-14';
    fallback.textContent = game.title;
    slide.appendChild(fallback);
  }

  const overlay = document.createElement('div');
  overlay.className =
    'pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent';

  const infoBar = document.createElement('div');
  infoBar.className = 'absolute inset-x-0 bottom-0 p-5 flex flex-wrap items-end justify-between gap-4';

  const textWrap = document.createElement('div');
  const kicker = document.createElement('p');
  kicker.className = 'featured-slide-kicker text-xs font-medium text-amber-400';
  kicker.textContent = `Featured Pick · ${game.category}`;

  const title = document.createElement('p');
  title.className = 'featured-slide-title mt-1 font-display text-2xl font-bold text-slate-50';
  title.textContent = game.title;

  textWrap.appendChild(kicker);
  textWrap.appendChild(title);

  const actions = document.createElement('div');
  actions.className = 'featured-slide-actions flex items-center gap-2 shrink-0';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className =
    'btn-tactile px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap shrink-0 cursor-pointer';
  playBtn.textContent = 'Play Now';
  playBtn.addEventListener('click', () => launchGame(game.id));

  const fsBtn = document.createElement('button');
  fsBtn.type = 'button';
  fsBtn.className =
    'btn-tactile px-4 py-2 text-xs font-semibold text-slate-100 bg-slate-900/90 border border-slate-700 hover:border-amber-400 rounded-lg whitespace-nowrap shrink-0 cursor-pointer';
  fsBtn.textContent = 'Fullscreen';
  fsBtn.addEventListener('click', () => launchGame(game.id, { fullscreen: true }));

  actions.appendChild(playBtn);
  actions.appendChild(fsBtn);

  infoBar.appendChild(textWrap);
  infoBar.appendChild(actions);

  slide.appendChild(overlay);
  slide.appendChild(infoBar);
  return slide;
}

function renderFeaturedCarousel() {
  if (!els.featuredTrack || !els.featuredDots) return;

  state.featuredGames = getFeaturedGames();
  if (state.featuredGames.length === 0) return;
  if (state.featuredIndex >= state.featuredGames.length) {
    state.featuredIndex = 0;
  }

  clearFeaturedWrapTimeout();
  els.featuredTrack.replaceChildren();
  els.featuredDots.replaceChildren();

  state.featuredGames.forEach((game, idx) => {
    els.featuredTrack.appendChild(createFeaturedSlideElement(game));

    const dotBtn = document.createElement('button');
    dotBtn.type = 'button';
    dotBtn.setAttribute('role', 'tab');
    dotBtn.setAttribute('aria-label', `Show featured game ${idx + 1}: ${game.title}`);
    dotBtn.setAttribute('title', game.title);
    dotBtn.className = 'p-1.5 cursor-pointer group focus:outline-none';

    const dotVisual = document.createElement('span');
    dotVisual.className = 'block h-2 w-2 rounded-full bg-slate-600 transition-all duration-300';
    dotBtn.appendChild(dotVisual);

    dotBtn.addEventListener('click', () => {
      setFeaturedSlide(idx, true, false);
      startFeaturedAutoScroll();
    });

    els.featuredDots.appendChild(dotBtn);
  });

  // Append a clone of the 1st slide at the end so sliding past game #5 glides seamlessly to game #1
  if (state.featuredGames.length > 1) {
    const cloneSlide = createFeaturedSlideElement(state.featuredGames[0]);
    cloneSlide.setAttribute('aria-hidden', 'true');
    els.featuredTrack.appendChild(cloneSlide);
  }

  setFeaturedSlide(state.featuredIndex, false, false);
  startFeaturedAutoScroll();
}

function pulseStatEl(el, nextValue) {
  if (!el) return;
  const text = String(nextValue);
  if (el.textContent !== text) {
    el.textContent = text;
    el.classList.remove('stat-pop');
    void el.offsetWidth;
    el.classList.add('stat-pop');
  }
}

function updateStats() {
  pulseStatEl(els.statTotalGames, state.games.length);
  pulseStatEl(els.statFavoritesCount, state.favorites.size);
  pulseStatEl(els.statSavedCount, Object.keys(state.saves).length);
  syncHeroFeaturedCta(false);
}

function updateTabsUI() {
  if (els.catalogHeading) {
    if (state.activeCategory === 'All') els.catalogHeading.textContent = 'All Games';
    else if (state.activeCategory === 'Saved') els.catalogHeading.textContent = 'Saved Games';
    else els.catalogHeading.textContent = `${state.activeCategory} Games`;
  }

  els.categoryTabs.forEach((tab) => {
    const category = tab.dataset.category;
    const isActive = category === state.activeCategory;
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    if (isActive) {
      tab.className =
        'cat-tab btn-tactile px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer bg-amber-400 text-slate-950 shadow-[0_0_16px_-4px_rgba(251,191,36,0.55)]';
    } else {
      tab.className =
        'cat-tab btn-tactile px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer text-slate-300 hover:text-slate-50';
    }
  });

  els.navFilterBtns.forEach((btn) => {
    const navCat = btn.dataset.navFilter;
    const isActive = navCat === state.activeCategory;
    btn.classList.toggle('text-amber-400', isActive);
  });
}

function deleteIdbDatabase(dbName) {
  return new Promise((resolve) => {
    if (!window.indexedDB || !dbName) {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timer = setTimeout(done, 800);
    try {
      const req = window.indexedDB.deleteDatabase(dbName);
      req.onsuccess = () => {
        clearTimeout(timer);
        done();
      };
      req.onerror = () => {
        clearTimeout(timer);
        done();
      };
      req.onblocked = () => {
        clearTimeout(timer);
        done();
      };
    } catch {
      clearTimeout(timer);
      done();
    }
  });
}

async function wipeSingleGameOriginStorage(gameId) {
  const prefix = `__pg_game_${gameId}__:`;
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage restrictions
  }

  const dbNames = new Set([`/idbfs__${gameId}`, `idbfs__${gameId}`]);
  try {
    if (window.indexedDB && typeof window.indexedDB.databases === 'function') {
      const list = await window.indexedDB.databases();
      list.forEach((entry) => {
        if (entry && entry.name && entry.name.endsWith(`__${gameId}`)) {
          dbNames.add(entry.name);
        }
      });
    }
  } catch {
    // Ignore databases() errors
  }

  await Promise.all([...dbNames].map((name) => deleteIdbDatabase(name)));
}

async function wipeAllGamesOriginStorage() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k !== STORAGE_FAVORITES_KEY && k !== STORAGE_ONBOARDED_KEY) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage restrictions
  }

  try {
    sessionStorage.clear();
  } catch {
    // Ignore storage restrictions
  }

  const dbNames = new Set([
    '/idbfs',
    'idbfs',
    'UnityCache',
    '/idbfs__ragdoll-hit',
    'idbfs__ragdoll-hit',
    '/idbfs__ragdoll-archers',
    'idbfs__ragdoll-archers',
    '/idbfs__10-minutes-till-dawn',
    'idbfs__10-minutes-till-dawn',
  ]);
  try {
    if (window.indexedDB && typeof window.indexedDB.databases === 'function') {
      const list = await window.indexedDB.databases();
      list.forEach((entry) => {
        if (entry && entry.name) dbNames.add(entry.name);
      });
    }
  } catch {
    // Ignore databases() errors
  }

  await Promise.all([...dbNames].map((name) => deleteIdbDatabase(name)));

  try {
    if (window.caches && typeof window.caches.keys === 'function') {
      const cacheKeys = await window.caches.keys();
      await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore CacheStorage restrictions
  }
}

function mountFreshActiveGameIframe(game) {
  const iframeConfig = parseIframeConfig(game.iframe, game.title);
  if (!iframeConfig) return;

  const iframeEl = document.createElement('iframe');
  iframeEl.src = iframeConfig.src;
  iframeEl.title = iframeConfig.title;
  iframeEl.setAttribute('allow', iframeConfig.allow);
  iframeEl.setAttribute('allowfullscreen', '');
  iframeEl.setAttribute('referrerpolicy', 'no-referrer');
  els.iframeStage.replaceChildren(iframeEl);

  iframeEl.addEventListener('load', () => {
    try {
      iframeEl.focus();
    } catch {
      // Ignore cross-origin focus errors
    }
  });
}

function resetActivePlayerSaveUI(statusMessage) {
  state.clearedActiveSave = true;
  state.sessionStartMs = null;
  stopAutoSaveLoop();
  if (els.playerSaveNote) els.playerSaveNote.value = '';
  if (els.playerCopyNoteBtn) els.playerCopyNoteBtn.classList.add('hidden');
  if (els.playerPlaytime) els.playerPlaytime.textContent = '0s played';
  if (els.playerSaveStatus && statusMessage) {
    els.playerSaveStatus.textContent = statusMessage;
  }
}

async function clearSingleSave(gameId, { restartIfActive = false } = {}) {
  const isActive = state.activeGameId === gameId;
  if (!state.saves[gameId] && !isActive) return;

  if (isActive) {
    state.clearedActiveSave = true;
    teardownActiveIframe({ skipSave: true });
  }

  delete state.saves[gameId];
  delete state.account.lastCloudSyncAt[gameId];
  persistSavesToStorage();

  await wipeSingleGameOriginStorage(gameId);

  if (state.account.user) {
    try {
      await deleteRemoteSingleGameSave(state.account.user.uid, gameId);
    } catch (err) {
      console.warn('Cloud delete save failed:', err);
    }
  }

  if (isActive) {
    resetActivePlayerSaveUI('Save deleted and game data wiped. Relaunch or play again anytime to start fresh.');
    if (restartIfActive) {
      const game = state.games.find((g) => g.id === gameId);
      if (game) mountFreshActiveGameIframe(game);
    }
  }

  renderCatalog();
}

async function clearAllSaves() {
  const hadActive = Boolean(state.activeGameId);
  const activeGame = hadActive ? state.games.find((g) => g.id === state.activeGameId) : null;

  if (hadActive) {
    state.clearedActiveSave = true;
    teardownActiveIframe({ skipSave: true });
  }

  state.saves = {};
  state.account.lastCloudSyncAt = {};
  persistSavesToStorage();

  await wipeAllGamesOriginStorage();

  if (state.account.user) {
    try {
      await deleteAllRemoteSaves(state.account.user.uid);
    } catch (err) {
      console.warn('Cloud delete all saves failed:', err);
    }
  }

  if (hadActive) {
    resetActivePlayerSaveUI('All saves and local game data deleted.');
    if (activeGame) {
      mountFreshActiveGameIframe(activeGame);
    }
  }

  renderCatalog();
}

function closeDeleteConfirmModal() {
  state.pendingDeleteAction = null;
  if (els.deleteConfirmModal) {
    els.deleteConfirmModal.classList.add('hidden');
  }
}

function openDeleteConfirmModal({ title, message, onConfirm }) {
  if (!els.deleteConfirmModal) {
    onConfirm();
    return;
  }
  state.pendingDeleteAction = onConfirm;
  if (els.deleteConfirmTitle) els.deleteConfirmTitle.textContent = title;
  if (els.deleteConfirmMessage) els.deleteConfirmMessage.textContent = message;
  els.deleteConfirmModal.classList.remove('hidden');
  if (els.deleteConfirmCancelBtn) {
    els.deleteConfirmCancelBtn.focus();
  }
}

function confirmDeleteSingleSave(gameId) {
  const game = state.games.find((g) => g.id === gameId);
  const title = game ? game.title : 'this game';
  openDeleteConfirmModal({
    title: `Delete ${title} Save?`,
    message: `Warning: This will permanently delete your saved session, playtime, checkpoint notes, and local game progress for ${title}.`,
    onConfirm: () => clearSingleSave(gameId, { restartIfActive: true }),
  });
}

function confirmDeleteAllSaves() {
  const count = Object.keys(state.saves).length;
  openDeleteConfirmModal({
    title: 'Delete All Saved Progress?',
    message: `Warning: This will permanently delete ${count === 1 ? 'your 1 saved game' : `all ${count} saved games`} and wipe all locally stored progress. Your Favorites will stay saved.`,
    onConfirm: () => clearAllSaves(),
  });
}

function renderSavedGames() {
  if (state.activeGameId) {
    els.savedGrid.replaceChildren();
    els.savedSection.classList.add('hidden');
    return;
  }

  const entries = Object.entries(state.saves)
    .map(([id, info]) => {
      const game = getGameById(id);
      return game ? { game, info } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (b.info.savedAt || 0) - (a.info.savedAt || 0));

  if (entries.length === 0) {
    els.savedGrid.replaceChildren();
    els.savedSection.classList.add('hidden');
    return;
  }

  els.savedSection.classList.remove('hidden');
  els.savedGrid.replaceChildren();
  const fragment = document.createDocumentFragment();

  entries.forEach(({ game, info }, idx) => {
    const card = document.createElement('div');
    card.style.setProperty('--stagger', String(Math.min(idx, 8)));
    card.className =
      'game-card game-card-enter flex flex-col justify-between gap-3 p-4 rounded-xl border border-slate-800/90 bg-slate-900/95 hover:border-amber-400/60';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-3 min-w-0';

    if (game.thumbnail) {
      const icon = document.createElement('img');
      icon.src = resolveAssetUrl(game.thumbnail);
      icon.alt = game.title;
      icon.referrerPolicy = 'no-referrer';
      icon.loading = 'lazy';
      icon.decoding = 'async';
      icon.className = 'h-12 w-12 rounded-lg object-contain bg-slate-950/90 border border-slate-800 p-1 shrink-0';
      left.appendChild(icon);
    }

    const textWrap = document.createElement('div');
    textWrap.className = 'min-w-0 flex-1';

    const title = document.createElement('p');
    title.className = 'text-sm font-semibold text-slate-100 truncate';
    title.textContent = game.title;

    const meta = document.createElement('p');
    meta.className = 'text-xs text-slate-400 truncate';
    const notePreview = info.note ? ` · ${info.note.slice(0, 24)}` : '';
    meta.textContent = `${formatRelativeTime(info.savedAt)} · ${formatDuration(info.playSeconds)}${notePreview}`;

    textWrap.appendChild(title);
    textWrap.appendChild(meta);
    left.appendChild(textWrap);

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/70';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md whitespace-nowrap cursor-pointer';
    resumeBtn.textContent = 'Resume';
    resumeBtn.addEventListener('click', () => launchGame(game.id));

    const fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className =
      'btn-tactile px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md whitespace-nowrap cursor-pointer';
    fsBtn.textContent = 'Fullscreen';
    fsBtn.addEventListener('click', () => launchGame(game.id, { fullscreen: true }));

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className =
      'btn-tactile ml-auto px-2.5 py-1.5 text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:border-red-400 hover:bg-red-500/20 rounded-md whitespace-nowrap cursor-pointer';
    clearBtn.textContent = 'Delete Save';
    clearBtn.setAttribute('aria-label', `Delete saved progress for ${game.title}`);
    clearBtn.setAttribute('title', `Delete saved progress for ${game.title}`);
    clearBtn.addEventListener('click', () => confirmDeleteSingleSave(game.id));

    actions.appendChild(resumeBtn);
    actions.appendChild(fsBtn);
    actions.appendChild(clearBtn);

    card.appendChild(left);
    card.appendChild(actions);
    fragment.appendChild(card);
  });

  els.savedGrid.appendChild(fragment);
}

function pickInGameSuggestedGames(activeGame) {
  const activeId = activeGame ? activeGame.id : state.activeGameId;
  const pool = state.games.filter((g) => g.id !== activeId);
  const picked = [];
  const used = new Set();

  const addCandidate = (game) => {
    if (!game || used.has(game.id) || picked.length >= 5) return;
    picked.push(game);
    used.add(game.id);
  };

  if (activeGame && activeGame.category) {
    const sameCategory = pool.filter((g) => g.category === activeGame.category);
    const sameFeatured = sameCategory.filter((g) => g.featured || FEATURED_GAME_IDS.includes(g.id));
    sameFeatured.forEach(addCandidate);

    if (sameCategory.length > 0 && picked.length < 3) {
      const step = Math.max(1, Math.floor(sameCategory.length / 4));
      for (let i = 0; i < sameCategory.length && picked.length < 3; i += step) {
        addCandidate(sameCategory[i]);
      }
      sameCategory.forEach(addCandidate);
    }
  }

  FEATURED_GAME_IDS.forEach((id) => {
    const match = pool.find((g) => g.id === id);
    addCandidate(match);
  });

  pool.forEach(addCandidate);
  return picked.slice(0, 5);
}

function renderInGameSuggestedGames() {
  if (!els.inGameSuggestedSection || !els.inGameSuggestedGrid) return;

  if (!state.activeGameId) {
    els.inGameSuggestedSection.classList.add('hidden');
    els.inGameSuggestedGrid.replaceChildren();
    return;
  }

  const activeGame = state.games.find((g) => g.id === state.activeGameId) || null;
  if (!Array.isArray(state.inGameSuggestions) || state.inGameSuggestions.length === 0) {
    state.inGameSuggestions = pickInGameSuggestedGames(activeGame);
  }

  const suggestions = state.inGameSuggestions.filter((g) => g && g.id !== state.activeGameId).slice(0, 5);
  els.inGameSuggestedGrid.replaceChildren();

  if (suggestions.length === 0) {
    els.inGameSuggestedSection.classList.add('hidden');
    return;
  }

  els.inGameSuggestedSection.classList.remove('hidden');

  const suggestedFrag = document.createDocumentFragment();
  suggestions.forEach((game, idx) => {
    const card = document.createElement('article');
    card.style.setProperty('--stagger', String(idx));
    card.className =
      'game-card game-card-enter group flex flex-col rounded-xl border border-slate-800/90 hover:border-amber-400/60 bg-slate-900/95 overflow-hidden';

    const thumbBtn = document.createElement('button');
    thumbBtn.type = 'button';
    thumbBtn.className =
      'relative block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
    thumbBtn.setAttribute('aria-label', `Play ${game.title}`);
    thumbBtn.appendChild(buildThumbnailContainer(game));
    thumbBtn.addEventListener('click', () => launchGame(game.id));

    const body = document.createElement('div');
    body.className = 'flex flex-1 flex-col justify-between p-3.5';

    const top = document.createElement('div');
    const meta = document.createElement('p');
    meta.className = 'text-[11px] text-slate-400 truncate';
    meta.textContent = game.category || 'Game';

    const title = document.createElement('h3');
    title.className =
      'mt-1 font-display text-sm font-bold text-slate-50 leading-snug truncate group-hover:text-amber-200 transition-colors';
    title.textContent = game.title;

    top.appendChild(meta);
    top.appendChild(title);

    const footer = document.createElement('div');
    footer.className = 'mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-1.5';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className =
      'btn-tactile flex-1 px-2.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md whitespace-nowrap cursor-pointer';
    playBtn.textContent = state.saves[game.id] ? 'Resume' : 'Play';
    playBtn.addEventListener('click', () => launchGame(game.id));

    const fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className =
      'btn-tactile px-2.5 py-1.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md whitespace-nowrap cursor-pointer';
    fsBtn.textContent = 'Full';
    fsBtn.setAttribute('aria-label', `Play ${game.title} in fullscreen`);
    fsBtn.addEventListener('click', () => launchGame(game.id, { fullscreen: true }));

    footer.appendChild(playBtn);
    footer.appendChild(fsBtn);

    body.appendChild(top);
    body.appendChild(footer);

    card.appendChild(thumbBtn);
    card.appendChild(body);
    suggestedFrag.appendChild(card);
  });
  els.inGameSuggestedGrid.appendChild(suggestedFrag);
}

function buildCatalogCardMetaText(game, savedInfo, isFav) {
  const metaParts = [game.category];
  if (savedInfo) metaParts.push(`Saved ${formatRelativeTime(savedInfo.savedAt)}`);
  if (isFav) metaParts.push('Favorite');
  return metaParts.join(' · ');
}

function createCatalogCardElement(game, idxInBatch) {
  const isPlaying = state.activeGameId === game.id;
  const isFav = state.favorites.has(game.id);
  const savedInfo = state.saves[game.id];

  const card = document.createElement('article');
  card.dataset.gameId = game.id;
  const useEnterAnim = idxInBatch < 16;
  if (useEnterAnim) {
    card.style.setProperty('--stagger', String(Math.min(idxInBatch, 8)));
  }
  card.className = `game-card${useEnterAnim ? ' game-card-enter' : ''} group flex flex-col rounded-2xl border ${
    isPlaying
      ? 'border-amber-400'
      : 'border-slate-800/90 hover:border-amber-400/65'
  } bg-slate-900/95 overflow-hidden`;

  const thumbBtn = document.createElement('button');
  thumbBtn.type = 'button';
  thumbBtn.className =
    'relative block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
  thumbBtn.setAttribute('aria-label', `Play ${game.title}`);
  thumbBtn.appendChild(buildThumbnailContainer(game));
  thumbBtn.addEventListener('click', () => launchGame(game.id));

  const body = document.createElement('div');
  body.className = 'flex flex-1 flex-col justify-between p-3 sm:p-5';

  const top = document.createElement('div');

  const meta = document.createElement('p');
  meta.className = 'card-meta-line text-[11px] sm:text-xs text-slate-400 truncate';
  meta.textContent = buildCatalogCardMetaText(game, savedInfo, isFav);

  const title = document.createElement('h3');
  title.className =
    'mt-1 sm:mt-1.5 font-display text-sm sm:text-lg font-bold text-slate-50 leading-snug line-clamp-2 sm:line-clamp-none group-hover:text-amber-200 transition-colors';
  title.textContent = game.title;

  const desc = document.createElement('p');
  desc.className = 'mt-1.5 sm:mt-2 text-[11px] sm:text-xs leading-relaxed text-slate-400 line-clamp-2';
  desc.textContent = game.description || '';

  top.appendChild(meta);
  top.appendChild(title);
  top.appendChild(desc);

  const footer = document.createElement('div');
  footer.className = 'mt-3.5 sm:mt-5 pt-3 sm:pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 sm:gap-2';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = `card-play-btn btn-tactile min-h-[36px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
    isPlaying
      ? 'bg-emerald-500 text-slate-950'
      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
  }`;
  playBtn.textContent = isPlaying ? 'Playing' : savedInfo ? 'Resume' : 'Play';
  playBtn.addEventListener('click', () => launchGame(game.id));

  const fsBtn = document.createElement('button');
  fsBtn.type = 'button';
  fsBtn.className =
    'btn-tactile min-h-[36px] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer';
  fsBtn.textContent = 'Fullscreen';
  fsBtn.setAttribute('aria-label', `Play ${game.title} in fullscreen`);
  fsBtn.addEventListener('click', () => launchGame(game.id, { fullscreen: true }));

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = `card-fav-btn btn-tactile sm:ml-auto min-h-[36px] px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
    isFav
      ? 'border-amber-400/60 text-amber-300 bg-amber-400/10'
      : 'border-slate-700 text-slate-300 hover:border-slate-500'
  }`;
  favBtn.textContent = isFav ? 'Favorited' : 'Favorite';
  favBtn.addEventListener('click', () => toggleFavorite(game.id));

  footer.appendChild(playBtn);
  footer.appendChild(fsBtn);
  footer.appendChild(favBtn);

  if (savedInfo) {
    const deleteSaveBtn = document.createElement('button');
    deleteSaveBtn.type = 'button';
    deleteSaveBtn.className =
      'btn-tactile min-h-[36px] px-2.5 py-1.5 sm:py-2 text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:border-red-400 hover:bg-red-500/20 rounded-lg whitespace-nowrap shrink-0 cursor-pointer';
    deleteSaveBtn.textContent = 'Delete Save';
    deleteSaveBtn.setAttribute('aria-label', `Delete saved progress for ${game.title}`);
    deleteSaveBtn.addEventListener('click', () => confirmDeleteSingleSave(game.id));
    footer.appendChild(deleteSaveBtn);
  }

  body.appendChild(top);
  body.appendChild(footer);

  card.appendChild(thumbBtn);
  card.appendChild(body);
  return card;
}

function updateCatalogLoadMoreUI() {
  if (!els.catalogLoadMoreWrap) return;
  const total = state.filteredGames.length;
  const shown = state.renderedCatalogCount;
  const remaining = Math.max(0, total - shown);

  if (state.activeGameId || state.loading || state.error || remaining === 0) {
    els.catalogLoadMoreWrap.classList.add('hidden');
    return;
  }

  els.catalogLoadMoreWrap.classList.remove('hidden');
  if (els.catalogLoadMoreBtn) {
    const nextBatch = Math.min(CATALOG_BATCH_SIZE, remaining);
    els.catalogLoadMoreBtn.textContent = `Load ${nextBatch} More Games (${remaining} left)`;
  }
  if (els.catalogShowingCount) {
    els.catalogShowingCount.textContent = `Showing ${shown} of ${total}`;
  }
}

function appendNextCatalogBatch() {
  if (state.activeGameId || state.loading || state.error) return;
  const total = state.filteredGames.length;
  if (state.renderedCatalogCount >= total) {
    updateCatalogLoadMoreUI();
    return;
  }

  const start = state.renderedCatalogCount;
  const end = Math.min(total, start + CATALOG_BATCH_SIZE);
  const fragment = document.createDocumentFragment();

  for (let i = start; i < end; i += 1) {
    fragment.appendChild(createCatalogCardElement(state.filteredGames[i], i - start));
  }

  els.gamesGrid.appendChild(fragment);
  state.renderedCatalogCount = end;
  updateCatalogLoadMoreUI();
}

function initCatalogScrollObserver() {
  if (state.catalogObserver || !els.catalogScrollSentinel || typeof IntersectionObserver !== 'function') {
    return;
  }
  state.catalogObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        appendNextCatalogBatch();
      }
    },
    { rootMargin: '450px 0px' }
  );
  state.catalogObserver.observe(els.catalogScrollSentinel);
}

function initHeroVisibilityObserver() {
  if (!els.heroSection || typeof IntersectionObserver !== 'function') return;
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      state.heroInView = visible;
      if (state.activeGameId) return;
      if (visible && !document.hidden) {
        setWallpaperPaused(false);
        startFeaturedAutoScroll();
      } else {
        setWallpaperPaused(true);
        stopFeaturedAutoScroll();
      }
    },
    { threshold: 0 }
  );
  observer.observe(els.heroSection);
}

function renderCatalog() {
  updateTabsUI();
  updateStats();
  renderSavedGames();
  renderInGameSuggestedGames();

  const inGame = Boolean(state.activeGameId);
  if (els.catalogSection) {
    els.catalogSection.classList.toggle('hidden', inGame);
  }
  if (inGame) {
    return;
  }

  if (els.catalogDeleteAllBtn) {
    const showCatalogDeleteAll = state.activeCategory === 'Saved' && Object.keys(state.saves).length > 0;
    els.catalogDeleteAllBtn.classList.toggle('hidden', !showCatalogDeleteAll);
  }

  if (state.loading) {
    state.filteredGames = [];
    state.renderedCatalogCount = 0;
    els.gamesGrid.replaceChildren();
    updateCatalogLoadMoreUI();
    els.catalogStatus.classList.remove('hidden');
    els.catalogStatus.textContent = 'Loading games...';
    els.resultsCount.textContent = '';
    return;
  }

  if (state.error) {
    state.filteredGames = [];
    state.renderedCatalogCount = 0;
    els.gamesGrid.replaceChildren();
    updateCatalogLoadMoreUI();
    els.catalogStatus.classList.remove('hidden');
    els.catalogStatus.replaceChildren();

    const errText = document.createElement('p');
    errText.className = 'text-sm text-red-400';
    errText.textContent = state.error;

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className =
      'mt-4 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', fetchGamesCatalog);

    els.catalogStatus.appendChild(errText);
    els.catalogStatus.appendChild(retryBtn);
    els.resultsCount.textContent = '0 games';
    return;
  }

  const filtered = getFilteredGames();
  state.filteredGames = filtered;
  state.renderedCatalogCount = 0;
  els.resultsCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'game' : 'games'}`;

  if (filtered.length === 0) {
    els.gamesGrid.replaceChildren();
    updateCatalogLoadMoreUI();
    els.catalogStatus.classList.remove('hidden');
    els.catalogStatus.replaceChildren();

    const emptyMsg = document.createElement('p');
    emptyMsg.className = 'text-sm text-slate-300';
    if (state.activeCategory === 'Favorites') {
      emptyMsg.textContent = 'No favorite games saved yet. Click Save on any game to add it here.';
    } else if (state.activeCategory === 'Saved') {
      emptyMsg.textContent = 'No saved game sessions yet. Play any game and your progress will appear here.';
    } else {
      emptyMsg.textContent = 'No games match your current search or category filter.';
    }

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className =
      'mt-4 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer';
    resetBtn.textContent = 'Show All Games';
    resetBtn.addEventListener('click', () => {
      state.activeCategory = 'All';
      state.searchQuery = '';
      els.searchInput.value = '';
      renderCatalog();
    });

    els.catalogStatus.appendChild(emptyMsg);
    els.catalogStatus.appendChild(resetBtn);
    return;
  }

  els.catalogStatus.classList.add('hidden');
  els.gamesGrid.replaceChildren();
  appendNextCatalogBatch();
}

function updatePlayerFavoriteButton() {
  if (!state.activeGameId) return;
  const isFav = state.favorites.has(state.activeGameId);
  els.playerFavoriteBtn.textContent = isFav ? 'Saved Favorite' : 'Save Favorite';
  els.playerFavoriteBtn.className = isFav
    ? 'px-3.5 py-2 text-xs font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
    : 'px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';
}

function requestStageFullscreen() {
  const stage = els.iframeStage;
  const fn =
    stage.requestFullscreen ||
    stage.webkitRequestFullscreen ||
    stage.mozRequestFullScreen ||
    stage.msRequestFullscreen;
  if (typeof fn === 'function') {
    Promise.resolve(fn.call(stage)).catch(() => {});
  }
}

function launchGame(gameId, options = {}) {
  const game = state.games.find((g) => g.id === gameId);
  if (!game) return;

  const iframeConfig = parseIframeConfig(game.iframe, game.title);
  if (!iframeConfig) {
    state.error = `Unable to load "${game.title}".`;
    renderCatalog();
    return;
  }

  teardownActiveIframe();

  state.activeGameId = game.id;
  state.inGameSuggestions = pickInGameSuggestedGames(game);
  state.sessionStartMs = Date.now();
  state.clearedActiveSave = false;

  const existingSave = state.saves[game.id] || {
    savedAt: Date.now(),
    playSeconds: 0,
    note: '',
  };
  existingSave.savedAt = Date.now();
  state.saves[game.id] = existingSave;
  persistSavesToStorage();
  if (state.account.user) {
    syncGameToAccountCloud(game.id, existingSave);
  }

  els.playerTitle.textContent = game.title;
  els.playerMeta.textContent = `${game.category} · ${game.description || ''}`;
  els.playerControlsText.textContent = `Controls: ${game.controls || 'Keyboard / Mouse'}`;
  els.playerDirectLink.href = iframeConfig.src;
  els.playerSaveNote.value = existingSave.note || '';
  els.playerCopyNoteBtn.classList.toggle('hidden', !(existingSave.note || '').trim());
  els.playerPlaytime.textContent = formatDuration(existingSave.playSeconds);
  els.playerSaveStatus.textContent =
    'Progress auto-saves for this browser session. Use Fullscreen to keep your mouse locked inside the game.';
  updatePlayerFavoriteButton();

  const iframeEl = document.createElement('iframe');
  iframeEl.src = iframeConfig.src;
  iframeEl.title = iframeConfig.title;
  iframeEl.setAttribute('allow', iframeConfig.allow);
  iframeEl.setAttribute('allowfullscreen', '');
  iframeEl.setAttribute('referrerpolicy', 'no-referrer');

  els.iframeStage.appendChild(iframeEl);

  stopFeaturedAutoScroll();
  setWallpaperPaused(true);
  els.heroSection.classList.add('hidden');
  els.playerSection.classList.remove('hidden', 'theater-enter');
  void els.playerSection.offsetWidth;
  els.playerSection.classList.add('theater-enter');
  startAutoSaveLoop();

  if (options.fullscreen) {
    requestStageFullscreen();
  }

  renderCatalog();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  iframeEl.addEventListener('load', async () => {
    try {
      const doc = iframeEl.contentDocument;
      if (doc && doc.getElementById('hero-section') && !iframeEl.dataset.swRecovered) {
        iframeEl.dataset.swRecovered = '1';
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((reg) => reg.unregister()));
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((k) => k.includes('workbox') || k.includes('local-games'))
              .map((k) => caches.delete(k))
          );
        }
        const bustUrl = new URL(iframeConfig.src, window.location.href);
        bustUrl.searchParams.set('_swfix', String(Date.now()));
        iframeEl.src = bustUrl.toString();
        return;
      }
    } catch {
      // Cross-origin iframes throw on contentDocument access
    }
    try {
      iframeEl.focus();
    } catch {
      // Ignore cross-origin focus errors
    }
  });
}

function reloadActiveGame() {
  const iframeEl = els.iframeStage.querySelector('iframe');
  if (!iframeEl) return;
  const currentSrc = iframeEl.src;
  iframeEl.src = 'about:blank';
  requestAnimationFrame(() => {
    iframeEl.src = currentSrc;
    try {
      iframeEl.focus();
    } catch {
      // Ignore focus errors
    }
  });
}

function toggleFullscreen() {
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    requestStageFullscreen();
  } else if (document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

function toggleFavorite(gameId) {
  if (state.favorites.has(gameId)) {
    state.favorites.delete(gameId);
  } else {
    state.favorites.add(gameId);
  }
  saveFavorites();
  if (state.account.user) {
    syncFavoritesToCloud(state.account.user.uid, state.favorites).catch((err) => {
      console.warn('Cloud favorite sync failed:', err);
    });
  }
  updatePlayerFavoriteButton();

  if (state.activeCategory === 'Favorites' || state.activeGameId) {
    renderCatalog();
    return;
  }

  updateStats();
  const game = getGameById(gameId);
  const isFav = state.favorites.has(gameId);
  const cards = els.gamesGrid ? els.gamesGrid.querySelectorAll('article[data-game-id]') : [];
  cards.forEach((card) => {
    if (card.dataset.gameId !== gameId) return;
    const favBtn = card.querySelector('.card-fav-btn');
    if (favBtn) {
      favBtn.textContent = isFav ? 'Favorited' : 'Favorite';
      favBtn.className = `card-fav-btn btn-tactile ml-auto px-3 py-2 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
        isFav
          ? 'border-amber-400/60 text-amber-300 bg-amber-400/10'
          : 'border-slate-700 text-slate-300 hover:border-slate-500'
      }`;
    }
    const metaEl = card.querySelector('.card-meta-line');
    if (metaEl && game) {
      metaEl.textContent = buildCatalogCardMetaText(game, state.saves[gameId], isFav);
    }
  });
}

function launchRandomGame() {
  if (state.games.length === 0) return;
  const pool = state.games.filter((g) => g.id !== state.activeGameId);
  const list = pool.length > 0 ? pool : state.games;
  const picked = list[Math.floor(Math.random() * list.length)];
  launchGame(picked.id);
}

async function fetchGamesCatalog() {
  state.loading = true;
  state.error = null;
  renderCatalog();

  try {
    const response = await fetch('./games.json', { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Failed to load game catalog (HTTP ${response.status})`);
    }
    const data = await response.json();
    const list = Array.isArray(data) ? data : data.games;
    if (!Array.isArray(list)) {
      throw new Error('Invalid game catalog format.');
    }

    const validGames = [];
    const byId = new Map();
    for (let i = 0; i < list.length; i += 1) {
      const item = list[i];
      if (!item || typeof item.id !== 'string' || typeof item.iframe !== 'string') continue;
      item._searchText = `${item.title || ''} ${item.category || ''} ${item.description || ''} ${item.controls || ''}`.toLowerCase();
      validGames.push(item);
      byId.set(item.id, item);
    }

    state.games = validGames;
    state.gameById = byId;
    state.loading = false;
    state.error = null;
    renderFeaturedCarousel();
    renderCatalog();
    if (state.walkthrough.startPending && state.games.length > 0) {
      state.walkthrough.startPending = false;
      startWalkthrough();
    }
  } catch (err) {
    state.loading = false;
    state.error = err instanceof Error ? err.message : 'Unable to load games right now.';
    renderCatalog();
  }
}

function wireEvents() {
  els.brandHomeLink.addEventListener('click', (e) => {
    e.preventDefault();
    state.activeCategory = 'All';
    state.searchQuery = '';
    els.searchInput.value = '';
    closePlayerAndReturnHome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.navFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.navFilter || 'All';
      closePlayerAndReturnHome();
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  els.categoryTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.activeCategory = tab.dataset.category || 'All';
      closePlayerAndReturnHome();
    });
  });

  els.searchInput.addEventListener('input', (e) => {
    const nextQuery = e.target.value;
    clearTimeout(state.searchDebounceTimer);
    state.searchDebounceTimer = setTimeout(() => {
      state.searchQuery = nextQuery;
      renderCatalog();
    }, 120);
  });

  if (els.catalogLoadMoreBtn) {
    els.catalogLoadMoreBtn.addEventListener('click', appendNextCatalogBatch);
  }

  els.randomGameBtn.addEventListener('click', launchRandomGame);

  const launchFeatured = (fullscreen = false) => {
    const featured = getActiveFeaturedGame();
    if (featured) launchGame(featured.id, { fullscreen });
  };
  els.heroPlayFeaturedBtn.addEventListener('click', () => launchFeatured(false));
  els.heroFullscreenFeaturedBtn.addEventListener('click', () => launchFeatured(true));

  if (els.featuredCarousel) {
    els.featuredCarousel.addEventListener('mouseenter', () => {
      state.featuredPaused = true;
      stopFeaturedAutoScroll();
    });
    els.featuredCarousel.addEventListener('mouseleave', () => {
      state.featuredPaused = false;
      startFeaturedAutoScroll();
    });
    els.featuredCarousel.addEventListener('focusin', () => {
      state.featuredPaused = true;
      stopFeaturedAutoScroll();
    });
    els.featuredCarousel.addEventListener('focusout', (e) => {
      if (!els.featuredCarousel.contains(e.relatedTarget)) {
        state.featuredPaused = false;
        startFeaturedAutoScroll();
      }
    });
  }

  els.playerBackBtn.addEventListener('click', closePlayerAndReturnHome);
  els.playerMuteStopBtn.addEventListener('click', closePlayerAndReturnHome);
  if (els.inGameBrowseAllBtn) {
    els.inGameBrowseAllBtn.addEventListener('click', () => {
      closePlayerAndReturnHome();
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
  if (els.playerReportBugBtn) {
    els.playerReportBugBtn.addEventListener('click', () => {
      const activeGame = state.games.find((g) => g.id === state.activeGameId);
      const prefill = activeGame ? `${activeGame.title} — ` : '';
      openSuggestModal('bug', prefill);
    });
  }
  if (els.playerDeleteSaveBtn) {
    els.playerDeleteSaveBtn.addEventListener('click', () => {
      if (state.activeGameId) {
        confirmDeleteSingleSave(state.activeGameId);
      }
    });
  }
  els.playerSaveNote.addEventListener('input', () => {
    state.clearedActiveSave = false;
    state.sessionStartMs = state.sessionStartMs || Date.now();
    commitActiveGameSave(false, false);
    if (!state.autoSaveTimer) startAutoSaveLoop();
    if (state.account.user && state.activeGameId) {
      clearTimeout(state.account.noteSyncTimer);
      const targetId = state.activeGameId;
      state.account.noteSyncTimer = setTimeout(() => {
        if (state.account.user && state.saves[targetId]) {
          syncGameToAccountCloud(targetId, state.saves[targetId]);
        }
      }, 650);
    }
  });
  els.playerCopyNoteBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(els.playerSaveNote.value);
      els.playerCopyNoteBtn.textContent = 'Copied!';
      setTimeout(() => {
        els.playerCopyNoteBtn.textContent = 'Copy Code';
      }, 1500);
    } catch {
      els.playerCopyNoteBtn.textContent = 'Copy failed';
    }
  });

  els.playerFavoriteBtn.addEventListener('click', () => {
    if (state.activeGameId) toggleFavorite(state.activeGameId);
  });
  els.playerReloadBtn.addEventListener('click', reloadActiveGame);
  els.playerFullscreenBtn.addEventListener('click', toggleFullscreen);

  document.addEventListener('fullscreenchange', () => {
    const isFs = Boolean(document.fullscreenElement);
    els.playerFullscreenBtn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    if (isFs) {
      const iframeEl = els.iframeStage.querySelector('iframe');
      if (iframeEl) {
        try {
          iframeEl.focus();
        } catch {
          // Ignore focus restrictions
        }
      }
    }
  });

  els.clearSavedBtn.addEventListener('click', confirmDeleteAllSaves);
  if (els.catalogDeleteAllBtn) {
    els.catalogDeleteAllBtn.addEventListener('click', confirmDeleteAllSaves);
  }

  if (els.deleteConfirmYesBtn) {
    els.deleteConfirmYesBtn.addEventListener('click', async () => {
      const action = state.pendingDeleteAction;
      closeDeleteConfirmModal();
      if (typeof action === 'function') {
        await action();
      }
    });
  }
  if (els.deleteConfirmCancelBtn) {
    els.deleteConfirmCancelBtn.addEventListener('click', closeDeleteConfirmModal);
  }
  if (els.deleteConfirmModal) {
    els.deleteConfirmModal.addEventListener('click', (e) => {
      if (e.target === els.deleteConfirmModal) {
        closeDeleteConfirmModal();
      }
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.walkthrough.active) {
        stopWalkthrough({ skipped: true });
      } else if (isWhatsNewModalOpen()) {
        closeWhatsNewModal();
      } else if (els.walkthroughPromptModal && !els.walkthroughPromptModal.classList.contains('hidden')) {
        closeWalkthroughPromptModal();
        markWalkthroughDone();
      } else if (els.deleteConfirmModal && !els.deleteConfirmModal.classList.contains('hidden')) {
        closeDeleteConfirmModal();
      } else if (els.suggestGameModal && !els.suggestGameModal.classList.contains('hidden') && !state.suggest.busy) {
        closeSuggestModal();
      } else if (els.accountModal && !els.accountModal.classList.contains('hidden') && !state.account.busy) {
        closeAccountModal();
      } else if (els.welcomeAccountModal && !els.welcomeAccountModal.classList.contains('hidden')) {
        markOnboarded();
        closeWelcomeModal();
        if (!state.account.user && !hasCompletedWalkthrough()) {
          openWalkthroughPromptModal();
        }
      } else if (els.installAppModal && !els.installAppModal.classList.contains('hidden')) {
        closeInstallModal();
      } else if (els.adminPanelModal && !els.adminPanelModal.classList.contains('hidden')) {
        closeAdminPanel();
      }
    }
  });

  if (els.openSigninBtn) {
    els.openSigninBtn.addEventListener('click', () => openAccountModal('signin'));
  }
  if (els.openSignupBtn) {
    els.openSignupBtn.addEventListener('click', () => openAccountModal('signup'));
  }
  if (els.signoutBtn) {
    els.signoutBtn.addEventListener('click', handleSignOut);
  }
  if (els.accountTabSignup) {
    els.accountTabSignup.addEventListener('click', () => setAccountModalMode('signup'));
  }
  if (els.accountTabSignin) {
    els.accountTabSignin.addEventListener('click', () => setAccountModalMode('signin'));
  }
  if (els.accountCancelBtn) {
    els.accountCancelBtn.addEventListener('click', () => {
      if (!state.account.busy) closeAccountModal();
    });
  }
  if (els.accountModal) {
    els.accountModal.addEventListener('click', (e) => {
      if (e.target === els.accountModal && !state.account.busy) {
        closeAccountModal();
      }
    });
  }
  if (els.accountForm) {
    els.accountForm.addEventListener('submit', handleAccountFormSubmit);
  }

  [els.heroSuggestGameBtn, els.catalogSuggestGameBtn, els.footerSuggestGameBtn].forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', () => openSuggestModal('game'));
    }
  });
  if (els.suggestAuthSignupBtn) {
    els.suggestAuthSignupBtn.addEventListener('click', () => {
      state.suggest.pendingOpen = {
        mode: state.suggest.mode,
        prefillTitle: state.suggest.draftPrefill || '',
      };
      closeSuggestModal();
      openAccountModal('signup');
    });
  }
  if (els.suggestAuthSigninBtn) {
    els.suggestAuthSigninBtn.addEventListener('click', () => {
      state.suggest.pendingOpen = {
        mode: state.suggest.mode,
        prefillTitle: state.suggest.draftPrefill || '',
      };
      closeSuggestModal();
      openAccountModal('signin');
    });
  }
  if (els.suggestAuthCancelBtn) {
    els.suggestAuthCancelBtn.addEventListener('click', closeSuggestModal);
  }
  if (els.suggestTabGame) {
    els.suggestTabGame.addEventListener('click', () => {
      if (!state.suggest.busy) setSuggestModalMode('game');
    });
  }
  if (els.suggestTabFeature) {
    els.suggestTabFeature.addEventListener('click', () => {
      if (!state.suggest.busy) setSuggestModalMode('feature');
    });
  }
  if (els.suggestTabBug) {
    els.suggestTabBug.addEventListener('click', () => {
      if (!state.suggest.busy) setSuggestModalMode('bug');
    });
  }
  if (els.suggestCancelBtn) {
    els.suggestCancelBtn.addEventListener('click', () => {
      if (!state.suggest.busy) closeSuggestModal();
    });
  }
  if (els.suggestGameModal) {
    els.suggestGameModal.addEventListener('click', (e) => {
      if (e.target === els.suggestGameModal && !state.suggest.busy) {
        closeSuggestModal();
      }
    });
  }
  if (els.suggestGameForm) {
    els.suggestGameForm.addEventListener('submit', handleSuggestFormSubmit);
  }

  if (els.welcomeSignupBtn) {
    els.welcomeSignupBtn.addEventListener('click', () => {
      state.walkthrough.pendingAfterSignup = true;
      closeWelcomeModal();
      openAccountModal('signup');
    });
  }
  if (els.welcomeSigninBtn) {
    els.welcomeSigninBtn.addEventListener('click', () => {
      state.walkthrough.pendingAfterSignup = false;
      markOnboarded();
      markWalkthroughDone();
      closeWelcomeModal();
      openAccountModal('signin');
    });
  }
  if (els.welcomeGuestBtn) {
    els.welcomeGuestBtn.addEventListener('click', () => {
      state.walkthrough.pendingAfterSignup = false;
      markOnboarded();
      closeWelcomeModal();
      if (!hasCompletedWalkthrough()) {
        openWalkthroughPromptModal();
      }
    });
  }
  if (els.welcomeAccountModal) {
    els.welcomeAccountModal.addEventListener('click', (e) => {
      if (e.target === els.welcomeAccountModal) {
        state.walkthrough.pendingAfterSignup = false;
        markOnboarded();
        closeWelcomeModal();
        if (!state.account.user && !hasCompletedWalkthrough()) {
          openWalkthroughPromptModal();
        }
      }
    });
  }
  if (els.walkthroughPromptYesBtn) {
    els.walkthroughPromptYesBtn.addEventListener('click', () => {
      closeWalkthroughPromptModal();
      startWalkthrough();
    });
  }
  if (els.walkthroughPromptNoBtn) {
    els.walkthroughPromptNoBtn.addEventListener('click', () => {
      closeWalkthroughPromptModal();
      markWalkthroughDone();
    });
  }
  if (els.walkthroughPromptModal) {
    els.walkthroughPromptModal.addEventListener('click', (e) => {
      if (e.target === els.walkthroughPromptModal) {
        closeWalkthroughPromptModal();
        markWalkthroughDone();
      }
    });
  }
  if (els.footerWhatsNewBtn) {
    els.footerWhatsNewBtn.addEventListener('click', () => openWhatsNewModal({ force: true }));
  }
  if (els.whatsNewCloseBtn) {
    els.whatsNewCloseBtn.addEventListener('click', closeWhatsNewModal);
  }
  if (els.whatsNewGotItBtn) {
    els.whatsNewGotItBtn.addEventListener('click', closeWhatsNewModal);
  }
  if (els.whatsNewModal) {
    els.whatsNewModal.addEventListener('click', (e) => {
      if (e.target === els.whatsNewModal) {
        closeWhatsNewModal();
      }
    });
  }
  if (els.footerTourBtn) {
    els.footerTourBtn.addEventListener('click', () => {
      closeWhatsNewModal();
      closeWalkthroughPromptModal();
      startWalkthrough({ force: true });
    });
  }
  if (els.wtSkipBtn) {
    els.wtSkipBtn.addEventListener('click', () => stopWalkthrough({ skipped: true }));
  }
  if (els.wtBackBtn) {
    els.wtBackBtn.addEventListener('click', prevWalkthroughStep);
  }
  if (els.wtNextBtn) {
    els.wtNextBtn.addEventListener('click', nextWalkthroughStep);
  }
  if (els.walkthroughToastClose) {
    els.walkthroughToastClose.addEventListener('click', hideWalkthroughToast);
  }

  if (els.openAdminPanelBtn) {
    els.openAdminPanelBtn.addEventListener('click', openAdminPanel);
  }
  if (els.adminCloseBtn) {
    els.adminCloseBtn.addEventListener('click', closeAdminPanel);
  }
  if (els.adminRefreshBtn) {
    els.adminRefreshBtn.addEventListener('click', refreshAdminAll);
  }
  if (els.adminTabAccounts) {
    els.adminTabAccounts.addEventListener('click', () => setAdminPanelTab('accounts'));
  }
  if (els.adminTabSuggestions) {
    els.adminTabSuggestions.addEventListener('click', () => setAdminPanelTab('suggestions'));
  }
  if (els.adminSearchInput) {
    els.adminSearchInput.addEventListener('input', (e) => {
      state.admin.searchQuery = e.target.value;
      renderAdminAccountsList();
    });
  }
  if (els.adminPanelModal) {
    els.adminPanelModal.addEventListener('click', (e) => {
      if (e.target === els.adminPanelModal) {
        closeAdminPanel();
      }
    });
  }

  els.footerTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('pagehide', () => {
    teardownActiveIframe();
    clearFeaturedWrapTimeout();
    setWallpaperPaused(true);
  });
}

function setWallpaperPaused(paused) {
  state.wallpaper.paused = paused;
  const video = els.wallpaperVideo;
  if (!video) return;

  if (paused) {
    video.pause();
    return;
  }

  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.play().catch(() => {});
}

function initWallpaperLooper() {
  const video = els.wallpaperVideo;
  if (!video) return;

  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;

  const ensurePlaying = () => {
    if (state.wallpaper.paused || state.activeGameId || !state.heroInView || document.hidden) return;
    video.muted = true;
    video.loop = true;
    if (video.paused) {
      video.play().catch(() => {});
    }
  };

  video.addEventListener('loadeddata', ensurePlaying);
  video.addEventListener('canplay', ensurePlaying);
  video.addEventListener('ended', () => {
    if (state.wallpaper.paused) return;
    video.currentTime = 0;
    video.play().catch(() => {});
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setWallpaperPaused(true);
      stopFeaturedAutoScroll();
    } else if (!state.activeGameId && state.heroInView) {
      setWallpaperPaused(false);
      startFeaturedAutoScroll();
    }
  });

  window.addEventListener('pointerdown', ensurePlaying, { once: true });
  window.addEventListener('keydown', ensurePlaying, { once: true });

  ensurePlaying();
}

function updateAccountHeaderUI() {
  const isSignedIn = Boolean(state.account.user);
  const showOwnerPanel = Boolean(isSignedIn && state.account.isOwner);
  if (els.headerGuestActions) {
    els.headerGuestActions.classList.toggle('hidden', isSignedIn);
  }
  if (els.headerUserActions) {
    els.headerUserActions.classList.toggle('hidden', !isSignedIn);
  }
  if (els.openAdminPanelBtn) {
    els.openAdminPanelBtn.classList.toggle('hidden', !showOwnerPanel);
  }
  if (els.headerUsernameBadge) {
    els.headerUsernameBadge.textContent = isSignedIn ? state.account.username || 'Player' : '';
  }
}

function setAccountError(message) {
  if (!els.accountErrorBox) return;
  if (!message) {
    els.accountErrorBox.textContent = '';
    els.accountErrorBox.classList.add('hidden');
  } else {
    els.accountErrorBox.textContent = message;
    els.accountErrorBox.classList.remove('hidden');
  }
}

function setAccountBusy(busy) {
  state.account.busy = busy;
  if (els.accountSubmitBtn) {
    els.accountSubmitBtn.disabled = busy;
    if (busy) {
      els.accountSubmitBtn.textContent = state.account.mode === 'signup' ? 'Creating account...' : 'Signing in...';
    } else {
      els.accountSubmitBtn.textContent = state.account.mode === 'signup' ? 'Sign up' : 'Sign in';
    }
  }
  if (els.accountCancelBtn) els.accountCancelBtn.disabled = busy;
  if (els.accountTabSignup) els.accountTabSignup.disabled = busy;
  if (els.accountTabSignin) els.accountTabSignin.disabled = busy;
  if (els.accountUsernameInput) els.accountUsernameInput.disabled = busy;
  if (els.accountPasswordInput) els.accountPasswordInput.disabled = busy;
}

function setAccountModalMode(mode) {
  const normalized = mode === 'signin' ? 'signin' : 'signup';
  state.account.mode = normalized;
  setAccountError('');

  const isSignup = normalized === 'signup';
  if (els.accountModalTitle) {
    els.accountModalTitle.textContent = isSignup ? 'Create Your Account' : 'Sign In to Your Account';
  }
  if (els.accountModalSubtitle) {
    els.accountModalSubtitle.textContent = isSignup
      ? 'Pick a username and password to keep all your game saves and favorites synced.'
      : 'Enter your username and password to restore your saved games and favorites.';
  }

  const activeTabCls =
    'btn-tactile w-full py-3 px-4 text-sm font-bold rounded-xl cursor-pointer bg-amber-400 text-slate-950 shadow-[0_0_16px_-4px_rgba(251,191,36,0.5)]';
  const inactiveTabCls =
    'btn-tactile w-full py-3 px-4 text-sm font-bold rounded-xl cursor-pointer bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700';

  if (els.accountTabSignup) {
    els.accountTabSignup.className = isSignup ? activeTabCls : inactiveTabCls;
    els.accountTabSignup.setAttribute('aria-selected', isSignup ? 'true' : 'false');
  }
  if (els.accountTabSignin) {
    els.accountTabSignin.className = !isSignup ? activeTabCls : inactiveTabCls;
    els.accountTabSignin.setAttribute('aria-selected', !isSignup ? 'true' : 'false');
  }
  if (els.accountPasswordInput) {
    els.accountPasswordInput.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    els.accountPasswordInput.placeholder = isSignup ? 'At least 6 characters' : 'Enter your password';
  }
  if (els.accountSubmitBtn && !state.account.busy) {
    els.accountSubmitBtn.textContent = isSignup ? 'Sign up' : 'Sign in';
  }
}

function openAccountModal(mode = 'signup') {
  if (!els.accountModal) return;
  setAccountModalMode(mode);
  if (els.accountPasswordInput) {
    els.accountPasswordInput.value = '';
  }
  els.accountModal.classList.remove('hidden');
  if (els.accountUsernameInput) {
    els.accountUsernameInput.focus();
  }
}

function closeAccountModal({ keepPendingSuggest = false, keepPendingWalkthrough = false } = {}) {
  if (!els.accountModal) return;
  els.accountModal.classList.add('hidden');
  setAccountError('');
  if (els.accountPasswordInput) {
    els.accountPasswordInput.value = '';
  }
  if (!keepPendingSuggest) {
    state.suggest.pendingOpen = null;
  }
  if (!keepPendingWalkthrough) {
    state.walkthrough.pendingAfterSignup = false;
  }
}

function applyAccountDataToWebsite(accountData, user) {
  clearAllPgGameLocalStorage();
  if (accountData && Array.isArray(accountData.storageEntries)) {
    accountData.storageEntries.forEach((entry) => {
      if (entry && typeof entry.storageKey === 'string' && typeof entry.storageValue === 'string') {
        try {
          localStorage.setItem(entry.storageKey, entry.storageValue);
        } catch {
          // Ignore storage quota issues
        }
      }
    });
  }

  state.favorites = new Set(
    (accountData && Array.isArray(accountData.favorites) ? accountData.favorites : []).filter(
      (id) => typeof id === 'string'
    )
  );
  saveFavorites();

  state.saves =
    accountData && accountData.saves && typeof accountData.saves === 'object' ? { ...accountData.saves } : {};
  state.account.lastCloudSyncAt = {};
  persistSavesToStorage();

  state.account.user = user;
  state.account.username = getDisplayUsername(user, accountData ? accountData.profile : null);
  state.account.isOwner = isOwnerAccount(accountData ? accountData.profile : null, user);
  updateAccountHeaderUI();
  updateSuggestAuthUI();

  if (state.activeGameId) {
    const activeSave = state.saves[state.activeGameId] || { savedAt: Date.now(), playSeconds: 0, note: '' };
    if (els.playerSaveNote) els.playerSaveNote.value = activeSave.note || '';
    if (els.playerCopyNoteBtn) els.playerCopyNoteBtn.classList.toggle('hidden', !(activeSave.note || '').trim());
    if (els.playerPlaytime) els.playerPlaytime.textContent = formatDuration(activeSave.playSeconds);
    updatePlayerFavoriteButton();
    reloadActiveGame();
  }

  renderCatalog();
}

async function handleAccountFormSubmit(event) {
  event.preventDefault();
  if (state.account.busy) return;

  const username = els.accountUsernameInput ? els.accountUsernameInput.value : '';
  const password = els.accountPasswordInput ? els.accountPasswordInput.value : '';

  setAccountError('');
  setAccountBusy(true);
  state.account.suppressNextAuthSync = true;

  try {
    if (state.account.mode === 'signup') {
      commitActiveGameSave(false, false);
      const guestSnapshot = {
        favorites: [...state.favorites],
        saves: { ...state.saves },
        storageEntries: collectPgGameStorageEntries(),
      };
      const result = await signUpWithUsername(username, password, guestSnapshot);
      state.account.user = result.user;
      state.account.username = getDisplayUsername(result.user, result.profile);
      state.account.isOwner = isOwnerAccount(result.profile, result.user);
      const shouldStartTour =
        (state.walkthrough.pendingAfterSignup || !hasCompletedWalkthrough()) && !state.suggest.pendingOpen;
      state.walkthrough.pendingAfterSignup = false;
      markOnboarded();
      closeWelcomeModal();
      updateAccountHeaderUI();
      updateSuggestAuthUI();
      const pending = state.suggest.pendingOpen;
      state.suggest.pendingOpen = null;
      closeAccountModal({ keepPendingSuggest: true });
      if (pending) {
        openSuggestModal(pending.mode, pending.prefillTitle);
      } else if (shouldStartTour) {
        openWalkthroughPromptModal();
      }
    } else {
      const result = await signInWithUsername(username, password);
      state.walkthrough.pendingAfterSignup = false;
      markWalkthroughDone();
      applyAccountDataToWebsite(result, result.user);
      markOnboarded();
      closeWelcomeModal();
      const pending = state.suggest.pendingOpen;
      state.suggest.pendingOpen = null;
      closeAccountModal({ keepPendingSuggest: true });
      if (pending) {
        openSuggestModal(pending.mode, pending.prefillTitle);
      }
    }
  } catch (error) {
    setAccountError(mapAuthErrorMessage(error));
  } finally {
    state.account.suppressNextAuthSync = false;
    setAccountBusy(false);
  }
}

async function handleSignOut() {
  if (state.account.busy) return;
  clearTimeout(state.account.noteSyncTimer);

  if (state.activeGameId && !state.clearedActiveSave) {
    commitActiveGameSave(true, true);
  }

  state.account.suppressNextAuthSync = true;
  try {
    await signOutAccount();
  } catch (err) {
    console.warn('Sign out warning:', err);
  } finally {
    state.account.suppressNextAuthSync = false;
  }

  state.account.user = null;
  state.account.username = '';
  state.account.isOwner = false;
  state.account.lastCloudSyncAt = {};
  closeAdminPanel();
  state.admin.accounts = [];
  state.admin.suggestions = [];
  state.admin.selectedUid = null;
  state.admin.selectedDetails = null;
  setAdminPanelTab('accounts');
  state.favorites = new Set();
  state.saves = {};
  saveFavorites();
  persistSavesToStorage();
  clearAllPgGameLocalStorage();

  if (state.activeGameId) {
    state.clearedActiveSave = true;
    teardownActiveIframe({ skipSave: true });
    state.activeGameId = null;
    els.playerSection.classList.add('hidden');
    els.heroSection.classList.remove('hidden');
    setWallpaperPaused(false);
    startFeaturedAutoScroll();
  }

  updateAccountHeaderUI();
  updateSuggestAuthUI();
  renderCatalog();
}

function setAdminStatus(message, isError = true) {
  if (!els.adminStatusBox) return;
  if (!message) {
    els.adminStatusBox.textContent = '';
    els.adminStatusBox.classList.add('hidden');
    return;
  }
  els.adminStatusBox.textContent = message;
  els.adminStatusBox.className = isError ? 'text-xs text-red-300' : 'text-xs text-emerald-300';
}

function formatAdminDate(ms) {
  if (!ms) return 'Unknown';
  try {
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'Unknown';
  }
}

function renderAdminInspector() {
  const container = els.adminAccountInspector;
  if (!container) return;
  container.replaceChildren();

  const selected = state.admin.accounts.find((a) => a.uid === state.admin.selectedUid);
  if (!selected) {
    const empty = document.createElement('p');
    empty.className = 'text-xs text-slate-400';
    empty.textContent =
      'Select an account on the left to view their saved games, playtime, checkpoint notes, and favorites.';
    container.appendChild(empty);
    return;
  }

  const header = document.createElement('div');
  header.className = 'flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800';

  const titleWrap = document.createElement('div');
  const titleRow = document.createElement('div');
  titleRow.className = 'flex items-center gap-2';

  const nameEl = document.createElement('h3');
  nameEl.className = 'font-display text-lg font-bold text-slate-50';
  nameEl.textContent = selected.username;
  titleRow.appendChild(nameEl);

  if (selected.isOwner) {
    const badge = document.createElement('span');
    badge.className =
      'px-2 py-0.5 text-[10px] font-semibold text-amber-300 bg-amber-400/15 border border-amber-400/40 rounded-md';
    badge.textContent = 'Owner';
    titleRow.appendChild(badge);
  }

  const metaEl = document.createElement('p');
  metaEl.className = 'mt-1 text-xs text-slate-400 font-mono';
  metaEl.textContent = `Joined ${formatAdminDate(selected.createdAtMs)} · ${selected.favorites.length} favorites`;

  titleWrap.appendChild(titleRow);
  titleWrap.appendChild(metaEl);
  header.appendChild(titleWrap);

  if (!selected.isOwner && selected.uid !== state.account.user?.uid) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className =
      'btn-tactile px-3.5 py-2 text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/40 hover:bg-red-500/20 rounded-lg whitespace-nowrap cursor-pointer';
    delBtn.textContent = 'Delete Account';
    delBtn.addEventListener('click', () => confirmAdminDeleteAccount(selected));
    header.appendChild(delBtn);
  }

  container.appendChild(header);

  if (state.admin.inspectLoading) {
    const loadingEl = document.createElement('p');
    loadingEl.className = 'mt-4 text-xs text-slate-400';
    loadingEl.textContent = 'Loading account data...';
    container.appendChild(loadingEl);
    return;
  }

  const details = state.admin.selectedDetails || { saves: [], storageEntries: [] };

  const statsRow = document.createElement('div');
  statsRow.className = 'mt-4 grid grid-cols-3 gap-3';
  [
    { label: 'Saved Games', value: String(details.saves.length) },
    { label: 'Favorites', value: String(selected.favorites.length) },
    { label: 'Local Save Keys', value: String(details.storageEntries.length) },
  ].forEach((stat) => {
    const card = document.createElement('div');
    card.className = 'rounded-xl border border-slate-800 bg-slate-900/80 p-3';
    const lbl = document.createElement('p');
    lbl.className = 'text-[11px] text-slate-400';
    lbl.textContent = stat.label;
    const val = document.createElement('p');
    val.className = 'mt-1 font-mono text-base font-bold text-slate-100';
    val.textContent = stat.value;
    card.appendChild(lbl);
    card.appendChild(val);
    statsRow.appendChild(card);
  });
  container.appendChild(statsRow);

  const savesHeading = document.createElement('h4');
  savesHeading.className = 'mt-5 text-xs font-semibold uppercase tracking-wider text-slate-400';
  savesHeading.textContent = 'Saved Games';
  container.appendChild(savesHeading);

  if (details.saves.length === 0) {
    const noSaves = document.createElement('p');
    noSaves.className = 'mt-2 text-xs text-slate-500';
    noSaves.textContent = 'No saved game progress recorded on this account yet.';
    container.appendChild(noSaves);
  } else {
    const savesList = document.createElement('div');
    savesList.className = 'mt-2 space-y-2';
    details.saves.forEach((save) => {
      const gameObj = state.games.find((g) => g.id === save.gameId);
      const row = document.createElement('div');
      row.className = 'rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2';

      const topLine = document.createElement('div');
      topLine.className = 'flex items-center justify-between gap-2';
      const gameName = document.createElement('span');
      gameName.className = 'text-xs font-semibold text-slate-100 truncate';
      gameName.textContent = gameObj ? gameObj.title : save.gameId;

      const timeEl = document.createElement('span');
      timeEl.className = 'text-[11px] font-mono text-slate-400 shrink-0';
      timeEl.textContent = `${formatDuration(save.playSeconds)} · ${formatRelativeTime(save.savedAt)}`;

      topLine.appendChild(gameName);
      topLine.appendChild(timeEl);
      row.appendChild(topLine);

      if (save.note) {
        const noteEl = document.createElement('p');
        noteEl.className = 'mt-1 text-[11px] text-amber-300/90 break-all';
        noteEl.textContent = `Note: ${save.note}`;
        row.appendChild(noteEl);
      }

      savesList.appendChild(row);
    });
    container.appendChild(savesList);
  }

  if (selected.favorites.length > 0) {
    const favHeading = document.createElement('h4');
    favHeading.className = 'mt-5 text-xs font-semibold uppercase tracking-wider text-slate-400';
    favHeading.textContent = 'Favorites';
    container.appendChild(favHeading);

    const favWrap = document.createElement('div');
    favWrap.className = 'mt-2 flex flex-wrap gap-1.5';
    selected.favorites.forEach((favId) => {
      const gameObj = state.games.find((g) => g.id === favId);
      const chip = document.createElement('span');
      chip.className = 'px-2.5 py-1 text-[11px] text-slate-200 bg-slate-900 border border-slate-800 rounded-md';
      chip.textContent = gameObj ? gameObj.title : favId;
      favWrap.appendChild(chip);
    });
    container.appendChild(favWrap);
  }
}

function renderAdminAccountsList() {
  const listEl = els.adminAccountsList;
  if (!listEl) return;
  listEl.replaceChildren();

  const totalCount = state.admin.accounts.length;
  if (els.adminAccountCount) {
    els.adminAccountCount.textContent = `${totalCount} ${totalCount === 1 ? 'account' : 'accounts'}`;
  }

  if (state.admin.loading) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading accounts...';
    listEl.appendChild(p);
    return;
  }

  const q = state.admin.searchQuery.trim().toLowerCase();
  const filtered = q
    ? state.admin.accounts.filter((a) => a.username.toLowerCase().includes(q))
    : state.admin.accounts;

  if (filtered.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = q ? 'No accounts match that username.' : 'No accounts created yet.';
    listEl.appendChild(p);
    return;
  }

  filtered.forEach((account) => {
    const isSelected = account.uid === state.admin.selectedUid;
    const row = document.createElement('div');
    row.className = `rounded-xl border p-3 transition-colors ${
      isSelected
        ? 'border-amber-400/70 bg-amber-400/10'
        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
    }`;

    const topRow = document.createElement('div');
    topRow.className = 'flex items-center justify-between gap-2';

    const info = document.createElement('div');
    info.className = 'min-w-0';

    const nameLine = document.createElement('div');
    nameLine.className = 'flex items-center gap-1.5';
    const nameEl = document.createElement('p');
    nameEl.className = 'text-sm font-semibold text-slate-100 truncate';
    nameEl.textContent = account.username;
    nameLine.appendChild(nameEl);

    if (account.isOwner) {
      const badge = document.createElement('span');
      badge.className =
        'px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 bg-amber-400/15 border border-amber-400/35 rounded';
      badge.textContent = 'Owner';
      nameLine.appendChild(badge);
    }

    const sub = document.createElement('p');
    sub.className = 'text-[11px] text-slate-400 mt-0.5';
    sub.textContent = `Joined ${formatAdminDate(account.createdAtMs)} · ${account.favorites.length} favs`;

    info.appendChild(nameLine);
    info.appendChild(sub);
    topRow.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'mt-2.5 flex items-center gap-2';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className =
      'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer';
    viewBtn.textContent = isSelected ? 'Viewing' : 'View Data';
    viewBtn.addEventListener('click', () => selectAdminAccount(account.uid));
    actions.appendChild(viewBtn);

    if (!account.isOwner && account.uid !== state.account.user?.uid) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className =
        'btn-tactile ml-auto px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md cursor-pointer';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => confirmAdminDeleteAccount(account));
      actions.appendChild(delBtn);
    }

    row.appendChild(topRow);
    row.appendChild(actions);
    listEl.appendChild(row);
  });
}

async function selectAdminAccount(uid) {
  if (!state.account.isOwner) return;
  state.admin.selectedUid = uid;
  state.admin.selectedDetails = null;
  state.admin.inspectLoading = true;
  renderAdminAccountsList();
  renderAdminInspector();

  try {
    const details = await adminInspectUserAccount(uid);
    if (state.admin.selectedUid === uid) {
      state.admin.selectedDetails = details;
    }
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load account details.', true);
  } finally {
    state.admin.inspectLoading = false;
    renderAdminInspector();
  }
}

function confirmAdminDeleteAccount(account) {
  if (!state.account.isOwner || !account || account.isOwner) return;
  openDeleteConfirmModal({
    title: `Delete Account "${account.username}"?`,
    message: `Warning: This will permanently delete ${account.username}'s account profile, saved games, and stored progress.`,
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await adminDeleteUserAccount(account.uid, account.username);
        state.admin.accounts = state.admin.accounts.filter((a) => a.uid !== account.uid);
        if (state.admin.selectedUid === account.uid) {
          state.admin.selectedUid = null;
          state.admin.selectedDetails = null;
        }
        renderAdminAccountsList();
        renderAdminInspector();
        setAdminStatus(`Deleted account "${account.username}".`, false);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Failed to delete account.', true);
      }
    },
  });
}

function validateHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const candidate = rawUrl.trim();
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function updateAdminTabCounts() {
  if (els.adminTabSuggestions) {
    els.adminTabSuggestions.textContent = `Suggestions (${state.admin.suggestions.length})`;
  }
}

function setAdminPanelTab(tabName) {
  const normalized = tabName === 'suggestions' ? 'suggestions' : 'accounts';
  state.admin.activeTab = normalized;

  const activeCls =
    'btn-tactile px-3.5 py-1.5 text-xs font-bold rounded-lg bg-amber-400 text-slate-950 cursor-pointer';
  const inactiveCls =
    'btn-tactile px-3.5 py-1.5 text-xs font-bold rounded-lg bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer';

  if (els.adminTabAccounts) {
    els.adminTabAccounts.className = normalized === 'accounts' ? activeCls : inactiveCls;
  }
  if (els.adminTabSuggestions) {
    els.adminTabSuggestions.className = normalized === 'suggestions' ? activeCls : inactiveCls;
  }
  if (els.adminSearchInput) {
    els.adminSearchInput.classList.toggle('hidden', normalized !== 'accounts');
  }
  if (els.adminAccountsView) {
    els.adminAccountsView.classList.toggle('hidden', normalized !== 'accounts');
  }
  if (els.adminSuggestionsView) {
    els.adminSuggestionsView.classList.toggle('hidden', normalized !== 'suggestions');
  }
}

function renderAdminSuggestionsList() {
  const container = els.adminSuggestionsView;
  if (!container) return;
  container.replaceChildren();
  updateAdminTabCounts();

  if (state.admin.suggestionsLoading) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading suggestions...';
    container.appendChild(p);
    return;
  }

  const allSuggestions = state.admin.suggestions;
  const gameCount = allSuggestions.filter(
    (s) => s.suggestionType !== 'feature' && s.suggestionType !== 'bug'
  ).length;
  const featureCount = allSuggestions.filter((s) => s.suggestionType === 'feature').length;
  const bugCount = allSuggestions.filter((s) => s.suggestionType === 'bug').length;

  const filterBar = document.createElement('div');
  filterBar.className = 'flex flex-wrap items-center gap-2 pb-1';
  [
    { id: 'all', label: `All (${allSuggestions.length})` },
    { id: 'game', label: `Games (${gameCount})` },
    { id: 'feature', label: `Features (${featureCount})` },
    { id: 'bug', label: `Bugs (${bugCount})` },
  ].forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.admin.suggestionsFilter === opt.id;
    btn.className = isActive
      ? 'btn-tactile px-3 py-1 text-[11px] font-bold rounded-md bg-amber-400 text-slate-950 cursor-pointer'
      : 'btn-tactile px-3 py-1 text-[11px] font-semibold rounded-md bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer';
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      state.admin.suggestionsFilter = opt.id;
      renderAdminSuggestionsList();
    });
    filterBar.appendChild(btn);
  });
  container.appendChild(filterBar);

  const visibleSuggestions = allSuggestions.filter((sug) => {
    if (state.admin.suggestionsFilter === 'bug') return sug.suggestionType === 'bug';
    if (state.admin.suggestionsFilter === 'feature') return sug.suggestionType === 'feature';
    if (state.admin.suggestionsFilter === 'game') {
      return sug.suggestionType !== 'feature' && sug.suggestionType !== 'bug';
    }
    return true;
  });

  if (visibleSuggestions.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'text-xs text-slate-400';
    empty.textContent =
      allSuggestions.length === 0
        ? 'No game suggestions, feature ideas, or bug reports submitted yet.'
        : 'No submissions in this category yet.';
    container.appendChild(empty);
    return;
  }

  visibleSuggestions.forEach((sug) => {
    const typeKey =
      sug.suggestionType === 'bug'
        ? 'bug'
        : sug.suggestionType === 'feature'
          ? 'feature'
          : 'game';
    const card = document.createElement('div');
    card.className = 'rounded-xl border border-slate-800 bg-slate-900/80 p-4';

    const topRow = document.createElement('div');
    topRow.className = 'flex items-start justify-between gap-3';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'min-w-0 flex-1';

    const titleLine = document.createElement('div');
    titleLine.className = 'flex flex-wrap items-center gap-2';

    const typeBadge = document.createElement('span');
    if (typeKey === 'bug') {
      typeBadge.className =
        'px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-300 bg-red-500/15 border border-red-500/35 rounded-md shrink-0';
      typeBadge.textContent = 'Bug';
    } else if (typeKey === 'feature') {
      typeBadge.className =
        'px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 rounded-md shrink-0';
      typeBadge.textContent = 'Feature';
    } else {
      typeBadge.className =
        'px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300 bg-amber-400/15 border border-amber-400/35 rounded-md shrink-0';
      typeBadge.textContent = 'Game';
    }

    const titleEl = document.createElement('h3');
    titleEl.className = 'text-sm font-semibold text-slate-50 break-words';
    titleEl.textContent = sug.title;

    titleLine.appendChild(typeBadge);
    titleLine.appendChild(titleEl);

    const metaEl = document.createElement('p');
    metaEl.className = 'mt-1 text-[11px] text-slate-400';
    const timeLabel = sug.createdAtMs ? formatRelativeTime(sug.createdAtMs) : 'Recently';
    metaEl.textContent = `Submitted by ${sug.submittedByUsername} · ${timeLabel}`;

    titleWrap.appendChild(titleLine);
    titleWrap.appendChild(metaEl);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className =
      'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md whitespace-nowrap shrink-0 cursor-pointer';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => confirmAdminDeleteSuggestion(sug));

    topRow.appendChild(titleWrap);
    topRow.appendChild(delBtn);
    card.appendChild(topRow);

    const safeUrl = validateHttpUrl(sug.siteUrl);
    if (safeUrl) {
      const linkRow = document.createElement('div');
      linkRow.className = 'mt-2.5 flex flex-wrap items-center gap-2';

      const anchor = document.createElement('a');
      anchor.href = safeUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.className = 'text-xs text-amber-300 hover:text-amber-200 underline break-all';
      anchor.textContent = safeUrl;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className =
        'btn-tactile px-2 py-0.5 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded cursor-pointer';
      copyBtn.textContent = 'Copy Link';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(safeUrl);
          copyBtn.textContent = 'Copied';
          setTimeout(() => {
            copyBtn.textContent = 'Copy Link';
          }, 1500);
        } catch {
          // Ignore clipboard permissions
        }
      });

      linkRow.appendChild(anchor);
      linkRow.appendChild(copyBtn);
      card.appendChild(linkRow);
    }

    if (sug.notes) {
      const notesEl = document.createElement('p');
      notesEl.className =
        'mt-2.5 rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 whitespace-pre-wrap break-words';
      notesEl.textContent = sug.notes;
      card.appendChild(notesEl);
    }

    container.appendChild(card);
  });
}

function confirmAdminDeleteSuggestion(sug) {
  if (!state.account.isOwner || !sug) return;
  openDeleteConfirmModal({
    title: `Remove Suggestion "${sug.title}"?`,
    message: 'This will remove the suggestion from the owner suggestions list.',
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await adminDeleteGameSuggestion(sug.suggestionId);
        state.admin.suggestions = state.admin.suggestions.filter(
          (item) => item.suggestionId !== sug.suggestionId
        );
        renderAdminSuggestionsList();
        setAdminStatus(`Removed suggestion "${sug.title}".`, false);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Failed to remove suggestion.', true);
      }
    },
  });
}

async function refreshAdminAccounts() {
  if (!state.account.isOwner || !state.account.user) return;
  state.admin.loading = true;
  setAdminStatus('');
  renderAdminAccountsList();

  try {
    await ensureOwnerLock(state.account.user, { usernameLower: 'thegghampter' });
    state.admin.accounts = await adminFetchAllAccounts();
    if (state.admin.selectedUid && !state.admin.accounts.some((a) => a.uid === state.admin.selectedUid)) {
      state.admin.selectedUid = null;
      state.admin.selectedDetails = null;
    }
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load accounts.', true);
  } finally {
    state.admin.loading = false;
    renderAdminAccountsList();
    renderAdminInspector();
  }
}

async function refreshAdminSuggestions() {
  if (!state.account.isOwner || !state.account.user) return;
  state.admin.suggestionsLoading = true;
  renderAdminSuggestionsList();

  try {
    await ensureOwnerLock(state.account.user, { usernameLower: 'thegghampter' });
    state.admin.suggestions = await adminFetchGameSuggestions();
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load suggestions.', true);
  } finally {
    state.admin.suggestionsLoading = false;
    renderAdminSuggestionsList();
  }
}

async function refreshAdminAll() {
  await Promise.all([refreshAdminAccounts(), refreshAdminSuggestions()]);
}

function openAdminPanel() {
  if (!state.account.user || !state.account.isOwner || !els.adminPanelModal) return;
  els.adminPanelModal.classList.remove('hidden');
  setAdminPanelTab(state.admin.activeTab || 'accounts');
  refreshAdminAll();
  if (state.admin.activeTab === 'accounts' && els.adminSearchInput) {
    els.adminSearchInput.focus();
  }
}

function closeAdminPanel() {
  if (!els.adminPanelModal) return;
  els.adminPanelModal.classList.add('hidden');
  setAdminStatus('');
}

function setSuggestFeedback(message, isError = true) {
  if (!els.suggestFeedbackBox) return;
  if (!message) {
    els.suggestFeedbackBox.textContent = '';
    els.suggestFeedbackBox.className = 'hidden rounded-lg px-3.5 py-2.5 text-xs leading-relaxed';
    return;
  }
  els.suggestFeedbackBox.textContent = message;
  els.suggestFeedbackBox.className = isError
    ? 'rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-red-300'
    : 'rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-300';
}

function getSuggestSubmitLabel() {
  if (state.suggest.mode === 'bug') return 'Send Bug Report';
  if (state.suggest.mode === 'feature') return 'Send Feature Suggestion';
  return 'Send Game Suggestion';
}

function setSuggestBusy(busy) {
  state.suggest.busy = busy;
  if (els.suggestSubmitBtn) {
    els.suggestSubmitBtn.disabled = busy;
    els.suggestSubmitBtn.textContent = busy ? 'Sending...' : getSuggestSubmitLabel();
  }
  if (els.suggestTabGame) els.suggestTabGame.disabled = busy;
  if (els.suggestTabFeature) els.suggestTabFeature.disabled = busy;
  if (els.suggestTabBug) els.suggestTabBug.disabled = busy;
  if (els.suggestCancelBtn) els.suggestCancelBtn.disabled = busy;
  if (els.suggestTitleInput) els.suggestTitleInput.disabled = busy;
  if (els.suggestUrlInput) els.suggestUrlInput.disabled = busy;
  if (els.suggestNotesInput) els.suggestNotesInput.disabled = busy;
}

function updateSuggestAuthUI() {
  const isSignedIn = Boolean(state.account.user);
  if (els.suggestAuthGate) {
    els.suggestAuthGate.classList.toggle('hidden', isSignedIn);
  }
  if (els.suggestTabsWrap) {
    els.suggestTabsWrap.classList.toggle('hidden', !isSignedIn);
  }
  if (els.suggestGameForm) {
    els.suggestGameForm.classList.toggle('hidden', !isSignedIn);
  }
  if (els.suggestGameSubtitle) {
    if (!isSignedIn) {
      if (state.suggest.mode === 'bug') {
        els.suggestGameSubtitle.textContent =
          'Sign in or create an account to send a bug report to the site owner.';
      } else if (state.suggest.mode === 'feature') {
        els.suggestGameSubtitle.textContent =
          'Sign in or create an account to send a feature suggestion to the site owner.';
      } else {
        els.suggestGameSubtitle.textContent =
          'Sign in or create an account to suggest a game or feature, or report a bug.';
      }
    } else if (state.suggest.mode === 'bug') {
      els.suggestGameSubtitle.textContent =
        'Report a broken game, black screen, or bug so the site owner can fix it.';
    } else if (state.suggest.mode === 'feature') {
      els.suggestGameSubtitle.textContent =
        'Tell the site owner about a new feature or improvement you want added.';
    } else {
      els.suggestGameSubtitle.textContent =
        'Suggest a game or website to add, or switch tabs to report a bug.';
    }
  }
}

function setSuggestModalMode(mode) {
  const normalized = mode === 'bug' ? 'bug' : mode === 'feature' ? 'feature' : 'game';
  state.suggest.mode = normalized;
  setSuggestFeedback('');

  const isGame = normalized === 'game';
  const isFeature = normalized === 'feature';
  const isBug = normalized === 'bug';

  updateSuggestAuthUI();

  const activeTabCls =
    'btn-tactile w-full py-2.5 px-2 text-xs font-bold rounded-xl cursor-pointer bg-amber-400 text-slate-950 shadow-[0_0_16px_-4px_rgba(251,191,36,0.5)]';
  const activeBugTabCls =
    'btn-tactile w-full py-2.5 px-2 text-xs font-bold rounded-xl cursor-pointer bg-red-500 text-white shadow-[0_0_16px_-4px_rgba(239,68,68,0.5)]';
  const inactiveTabCls =
    'btn-tactile w-full py-2.5 px-2 text-xs font-bold rounded-xl cursor-pointer bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700';

  if (els.suggestTabGame) {
    els.suggestTabGame.className = isGame ? activeTabCls : inactiveTabCls;
    els.suggestTabGame.setAttribute('aria-selected', isGame ? 'true' : 'false');
  }
  if (els.suggestTabFeature) {
    els.suggestTabFeature.className = isFeature ? activeTabCls : inactiveTabCls;
    els.suggestTabFeature.setAttribute('aria-selected', isFeature ? 'true' : 'false');
  }
  if (els.suggestTabBug) {
    els.suggestTabBug.className = isBug ? activeBugTabCls : inactiveTabCls;
    els.suggestTabBug.setAttribute('aria-selected', isBug ? 'true' : 'false');
  }

  if (els.suggestTitleLabel) {
    els.suggestTitleLabel.textContent = isBug
      ? 'Bug Summary / Broken Game'
      : isFeature
        ? 'Feature Name'
        : 'Game or Website Name';
  }
  if (els.suggestTitleInput) {
    els.suggestTitleInput.placeholder = isBug
      ? 'e.g. Game black screen, Controls stuck'
      : isFeature
        ? 'e.g. Game leaderboard, Dark mode toggle, Multiplayer chat'
        : 'e.g. Minecraft Classic, PolyTrack, coolmathgames.com';
  }

  if (els.suggestUrlField) {
    els.suggestUrlField.classList.toggle('hidden', !isGame);
  }

  if (els.suggestNotesLabel) {
    const labelBase = isBug ? 'What Happened? ' : isFeature ? 'Feature Details ' : 'Notes ';
    els.suggestNotesLabel.replaceChildren(
      document.createTextNode(labelBase),
      (() => {
        const span = document.createElement('span');
        span.className = 'text-slate-400 font-normal';
        span.textContent = '(optional)';
        return span;
      })()
    );
  }
  if (els.suggestNotesInput) {
    els.suggestNotesInput.placeholder = isBug
      ? 'Describe what went wrong and what happened on screen...'
      : isFeature
        ? 'Describe how this feature should work...'
        : 'Any details or version you want...';
  }

  if (els.suggestSubmitBtn && !state.suggest.busy) {
    els.suggestSubmitBtn.textContent = getSuggestSubmitLabel();
  }
}

function openSuggestModal(mode = 'game', prefillTitle = '') {
  if (!els.suggestGameModal) return;
  const cleanPrefill = typeof prefillTitle === 'string' ? prefillTitle : '';
  state.suggest.draftPrefill = cleanPrefill;
  setSuggestModalMode(typeof mode === 'string' ? mode : 'game');
  if (els.suggestTitleInput) {
    els.suggestTitleInput.value = cleanPrefill;
  }
  if (els.suggestUrlInput) els.suggestUrlInput.value = '';
  if (els.suggestNotesInput) els.suggestNotesInput.value = '';
  els.suggestGameModal.classList.remove('hidden');
  if (state.account.user && els.suggestTitleInput) {
    els.suggestTitleInput.focus();
    const len = els.suggestTitleInput.value.length;
    if (len > 0 && typeof els.suggestTitleInput.setSelectionRange === 'function') {
      els.suggestTitleInput.setSelectionRange(len, len);
    }
  } else if (els.suggestAuthSignupBtn) {
    els.suggestAuthSignupBtn.focus();
  }
}

function closeSuggestModal() {
  if (!els.suggestGameModal) return;
  els.suggestGameModal.classList.add('hidden');
  setSuggestFeedback('');
}

async function handleSuggestFormSubmit(event) {
  event.preventDefault();
  if (state.suggest.busy) return;
  if (!state.account.user) {
    updateSuggestAuthUI();
    return;
  }

  const suggestionType =
    state.suggest.mode === 'bug' ? 'bug' : state.suggest.mode === 'feature' ? 'feature' : 'game';
  const title = els.suggestTitleInput ? els.suggestTitleInput.value : '';
  const siteUrl = suggestionType === 'game' && els.suggestUrlInput ? els.suggestUrlInput.value : '';
  const notes = els.suggestNotesInput ? els.suggestNotesInput.value : '';

  setSuggestFeedback('');
  setSuggestBusy(true);

  try {
    const created = await submitGameSuggestion(
      { suggestionType, title, siteUrl, notes },
      state.account.username
    );
    if (els.suggestTitleInput) els.suggestTitleInput.value = '';
    if (els.suggestUrlInput) els.suggestUrlInput.value = '';
    if (els.suggestNotesInput) els.suggestNotesInput.value = '';
    const feedbackMsg =
      created.suggestionType === 'bug'
        ? `Bug report sent for "${created.title}"! The site owner can see it now.`
        : `${created.suggestionType === 'feature' ? 'Feature' : 'Game'} suggestion sent for "${created.title}"! The site owner can see it now.`;
    setSuggestFeedback(feedbackMsg, false);
    if (state.account.isOwner && els.adminPanelModal && !els.adminPanelModal.classList.contains('hidden')) {
      refreshAdminSuggestions();
    }
  } catch (err) {
    setSuggestFeedback(mapAuthErrorMessage(err), true);
  } finally {
    setSuggestBusy(false);
  }
}

function hasCompletedWalkthrough() {
  try {
    return localStorage.getItem(STORAGE_WALKTHROUGH_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function markWalkthroughDone() {
  try {
    localStorage.setItem(STORAGE_WALKTHROUGH_DONE_KEY, '1');
  } catch {
    // Ignore storage quota issues
  }
}

function hideWalkthroughToast() {
  clearTimeout(state.walkthrough.toastTimer);
  if (els.walkthroughToast) {
    els.walkthroughToast.classList.add('hidden');
    els.walkthroughToast.classList.remove('wt-toast-enter');
  }
}

function showWalkthroughToast() {
  if (!els.walkthroughToast) return;
  if (els.walkthroughToastBody) {
    els.walkthroughToastBody.textContent = state.account.user
      ? "You're all set! Pick any game and your progress will auto-save."
      : "You're all set! Pick any game, or click Sign up in the top right anytime to sync your saves.";
  }
  els.walkthroughToast.classList.remove('hidden', 'wt-toast-enter');
  void els.walkthroughToast.offsetWidth;
  els.walkthroughToast.classList.add('wt-toast-enter');
  clearTimeout(state.walkthrough.toastTimer);
  state.walkthrough.toastTimer = setTimeout(hideWalkthroughToast, 6500);
}

function isWalkthroughTargetVisible(el) {
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

const WALKTHROUGH_STEPS = [
  {
    id: 'featured',
    target: '#featured-carousel',
    arrowTarget: '#featured-carousel',
    title: 'Featured Hits Spotlight',
    body: 'Top games rotate automatically right here. Hover anytime to pause, click the dots below to switch games, or jump right in.',
    nextLabel: 'Start Tour',
    pad: 8,
  },
  {
    id: 'browser',
    target: '#hero-browser-link',
    arrowTarget: '#hero-browser-link',
    title: 'Built-in Web Browser',
    body: 'Need to open websites without leaving Pancake\'s Games? Click Open Web Browser here or in the top bar anytime.',
    nextLabel: 'Next',
    pad: 8,
  },
  {
    id: 'suggest',
    target: '#hero-suggest-game-btn',
    arrowTarget: '#hero-suggest-game-btn',
    title: 'Suggest Games or Report Bugs',
    body: 'Want a new game or feature added, or spotted a broken game? Use Suggest or Report a Bug to message the site owner.',
    nextLabel: 'Next',
    pad: 8,
  },
  {
    id: 'random',
    target: '#random-game-btn',
    arrowTarget: '#random-game-btn',
    title: 'Random Game Picker',
    body: 'Can\'t decide what to play? Click Random Game in the top bar anytime to launch a surprise pick.',
    nextLabel: 'Next',
    pad: 8,
    optional: true,
  },
  {
    id: 'categories',
    target: '#category-tabs',
    arrowTarget: '#category-tabs [data-category="Action"]',
    title: 'Filter by Category',
    body: 'Browse Action, Horror, Arcade, Racing, Sports, Idle, Saved Games, and Favorites. Click the Action tab now to filter!',
    requireClick: true,
    cueText: 'Click the Action tab (or any category tab) to continue',
    pad: 8,
    bindAction(onTriggered) {
      const tabs = document.querySelectorAll('#category-tabs .cat-tab');
      const handler = () => onTriggered(180);
      tabs.forEach((tab) => tab.addEventListener('click', handler, { once: true }));
      return () => tabs.forEach((tab) => tab.removeEventListener('click', handler));
    },
  },
  {
    id: 'search',
    target: '#search-input',
    arrowTarget: '#search-input',
    title: 'Search 1,300+ Games',
    body: 'Find any game instantly by name, genre, or controls. Click inside the search box now (try typing a game!), then click Next.',
    requireClick: true,
    unlockNextOnInteract: true,
    nextLabel: 'Next',
    cueText: 'Click inside the search box first to unlock Next',
    pad: 8,
    bindAction(onInteracted) {
      const input = els.searchInput;
      if (!input) return () => {};
      const handler = () => {
        onInteracted(0, true);
      };
      input.addEventListener('focus', handler);
      input.addEventListener('click', handler);
      return () => {
        input.removeEventListener('focus', handler);
        input.removeEventListener('click', handler);
      };
    },
  },
  {
    id: 'favorite',
    target: '#games-grid article:first-child .card-fav-btn',
    arrowTarget: '#games-grid article:first-child .card-fav-btn',
    title: 'Save Your Favorites',
    body: 'Click Favorite on any game card to bookmark it into your Favorites tab. Click Favorite right here to try it!',
    requireClick: true,
    cueText: 'Click the highlighted Favorite button to continue',
    pad: 10,
    beforeEnter() {
      if (state.activeGameId) {
        closePlayerAndReturnHome();
      }
      if (state.activeCategory !== 'All' || state.searchQuery !== '') {
        state.activeCategory = 'All';
        state.searchQuery = '';
        if (els.searchInput) els.searchInput.value = '';
        renderCatalog();
      }
    },
    bindAction(onTriggered) {
      const btn = document.querySelector('#games-grid article:first-child .card-fav-btn');
      if (!btn) return () => {};
      const handler = () => onTriggered(220);
      btn.addEventListener('click', handler, { once: true });
      return () => btn.removeEventListener('click', handler);
    },
  },
  {
    id: 'launch',
    target: '#games-grid article:first-child .card-play-btn',
    arrowTarget: '#games-grid article:first-child .card-play-btn',
    title: 'Launch Any Game',
    body: 'Let\'s check out the game player! Click the highlighted Play button to open a game and tour the in-game tools.',
    requireClick: true,
    cueText: 'Click the highlighted Play button to continue',
    pad: 10,
    beforeEnter() {
      if (state.activeGameId) {
        closePlayerAndReturnHome();
      }
    },
    bindAction(onTriggered) {
      const btn = document.querySelector('#games-grid article:first-child .card-play-btn');
      if (!btn) return () => {};
      const handler = () => {
        state.walkthrough.openedDemoGame = true;
        onTriggered(420);
      };
      btn.addEventListener('click', handler, { once: true });
      return () => btn.removeEventListener('click', handler);
    },
  },
  {
    id: 'player-controls',
    target: '#player-controls-bar',
    arrowTarget: '#player-fullscreen-btn',
    title: 'Auto-Save, Fullscreen & Bug Reports',
    body: 'Playtime auto-saves here, and you can paste checkpoint notes or export codes. Use Fullscreen to lock your mouse inside games, Delete Save to reset, or Report Bug if a game breaks.',
    nextLabel: 'Next',
    pad: 8,
  },
  {
    id: 'in-game-suggested',
    target: '#in-game-suggested-section',
    arrowTarget: '#in-game-suggested-grid',
    title: 'In-Game Suggested Games',
    body: 'Five matching games stay right at the bottom while you play so you can jump straight into your next pick.',
    nextLabel: 'Next',
    pad: 8,
  },
  {
    id: 'back-home',
    target: '#player-back-btn',
    arrowTarget: '#player-back-btn',
    title: 'Return Home Anytime',
    body: 'Click Back to Games to stop and mute the game cleanly and return to the full catalog!',
    requireClick: true,
    cueText: 'Click Back to Games to finish the tour',
    pad: 8,
    bindAction(onTriggered) {
      const btn = els.playerBackBtn;
      if (!btn) return () => {};
      const handler = () => onTriggered(180);
      btn.addEventListener('click', handler, { once: true });
      return () => btn.removeEventListener('click', handler);
    },
  },
];

function clearWalkthroughActionBinding() {
  clearTimeout(state.walkthrough.advanceTimer);
  if (typeof state.walkthrough.actionCleanup === 'function') {
    state.walkthrough.actionCleanup();
    state.walkthrough.actionCleanup = null;
  }
}

function stopWalkthroughPositionLoop() {
  if (state.walkthrough.rafId) {
    cancelAnimationFrame(state.walkthrough.rafId);
    state.walkthrough.rafId = null;
  }
}

function updateWalkthroughSpotlightPosition() {
  if (!state.walkthrough.active || !els.walkthroughOverlay) return;
  const step = WALKTHROUGH_STEPS[state.walkthrough.stepIndex];
  if (!step) return;

  const targetEl = document.querySelector(step.target);
  if (!isWalkthroughTargetVisible(targetEl)) return;

  const arrowElTarget = step.arrowTarget ? document.querySelector(step.arrowTarget) : targetEl;
  const rect = targetEl.getBoundingClientRect();
  const arrowRect = isWalkthroughTargetVisible(arrowElTarget) ? arrowElTarget.getBoundingClientRect() : rect;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = step.pad ?? 8;

  const top = Math.max(0, Math.min(vh, rect.top - pad));
  const left = Math.max(0, Math.min(vw, rect.left - pad));
  const right = Math.max(left, Math.min(vw, rect.right + pad));
  const bottom = Math.max(top, Math.min(vh, rect.bottom + pad));
  const boxW = Math.max(0, right - left);
  const boxH = Math.max(0, bottom - top);

  if (els.wtScrimTop) {
    els.wtScrimTop.style.top = '0px';
    els.wtScrimTop.style.left = '0px';
    els.wtScrimTop.style.right = '0px';
    els.wtScrimTop.style.height = `${top}px`;
  }
  if (els.wtScrimBottom) {
    els.wtScrimBottom.style.top = `${bottom}px`;
    els.wtScrimBottom.style.left = '0px';
    els.wtScrimBottom.style.right = '0px';
    els.wtScrimBottom.style.bottom = '0px';
  }
  if (els.wtScrimLeft) {
    els.wtScrimLeft.style.top = `${top}px`;
    els.wtScrimLeft.style.left = '0px';
    els.wtScrimLeft.style.width = `${left}px`;
    els.wtScrimLeft.style.height = `${boxH}px`;
  }
  if (els.wtScrimRight) {
    els.wtScrimRight.style.top = `${top}px`;
    els.wtScrimRight.style.left = `${right}px`;
    els.wtScrimRight.style.right = '0px';
    els.wtScrimRight.style.height = `${boxH}px`;
  }

  if (els.wtRing) {
    els.wtRing.style.top = `${top}px`;
    els.wtRing.style.left = `${left}px`;
    els.wtRing.style.width = `${boxW}px`;
    els.wtRing.style.height = `${boxH}px`;
  }

  let popPlacement = 'below';
  let popTop = bottom + 18;
  let popLeft = left;

  if (els.wtPopover) {
    const popW = els.wtPopover.offsetWidth || Math.min(360, vw - 24);
    const popH = els.wtPopover.offsetHeight || 220;
    const spaceBelow = vh - bottom;
    const spaceAbove = top;
    const spaceRight = vw - right;
    const spaceLeft = left;

    if (spaceBelow >= popH + 26) {
      popPlacement = 'below';
      popTop = bottom + 18;
      popLeft = left + boxW / 2 - popW / 2;
    } else if (spaceAbove >= popH + 26) {
      popPlacement = 'above';
      popTop = top - popH - 18;
      popLeft = left + boxW / 2 - popW / 2;
    } else if (spaceRight >= popW + 26) {
      popPlacement = 'right';
      popLeft = right + 18;
      popTop = top + boxH / 2 - popH / 2;
    } else if (spaceLeft >= popW + 26) {
      popPlacement = 'left';
      popLeft = left - popW - 18;
      popTop = top + boxH / 2 - popH / 2;
    } else {
      popPlacement = spaceBelow >= spaceAbove ? 'below' : 'above';
      popTop = spaceBelow >= spaceAbove ? Math.min(vh - popH - 12, bottom + 12) : 12;
      popLeft = vw / 2 - popW / 2;
    }

    popLeft = Math.max(12, Math.min(vw - popW - 12, popLeft));
    popTop = Math.max(12, Math.min(vh - popH - 12, popTop));

    els.wtPopover.style.top = `${popTop}px`;
    els.wtPopover.style.left = `${popLeft}px`;
  }

  if (els.wtArrow) {
    const arrowSize = 44;
    const aCenterX = arrowRect.left + arrowRect.width / 2;
    const aCenterY = arrowRect.top + arrowRect.height / 2;
    let dir = 'down';
    let arrowTop = arrowRect.top - arrowSize - 4;
    let arrowLeft = aCenterX - arrowSize / 2;

    if (popPlacement === 'above') {
      if (arrowRect.top >= arrowSize + 10) {
        dir = 'down';
        arrowTop = arrowRect.top - arrowSize - 4;
        arrowLeft = aCenterX - arrowSize / 2;
      } else {
        dir = 'up';
        arrowTop = arrowRect.bottom + 4;
        arrowLeft = aCenterX - arrowSize / 2;
      }
    } else if (popPlacement === 'below') {
      if (vh - arrowRect.bottom >= arrowSize + 10) {
        dir = 'up';
        arrowTop = arrowRect.bottom + 4;
        arrowLeft = aCenterX - arrowSize / 2;
      } else {
        dir = 'down';
        arrowTop = arrowRect.top - arrowSize - 4;
        arrowLeft = aCenterX - arrowSize / 2;
      }
    } else if (popPlacement === 'right') {
      dir = 'left';
      arrowLeft = arrowRect.right + 4;
      arrowTop = aCenterY - arrowSize / 2;
    } else if (popPlacement === 'left') {
      dir = 'right';
      arrowLeft = arrowRect.left - arrowSize - 4;
      arrowTop = aCenterY - arrowSize / 2;
    }

    arrowLeft = Math.max(8, Math.min(vw - arrowSize - 8, arrowLeft));
    arrowTop = Math.max(8, Math.min(vh - arrowSize - 8, arrowTop));

    els.wtArrow.dataset.dir = dir;
    els.wtArrow.style.top = `${arrowTop}px`;
    els.wtArrow.style.left = `${arrowLeft}px`;
    els.wtArrow.classList.remove('hidden');
  }
}

function scheduleWalkthroughReposition(settleMs = 0) {
  if (!state.walkthrough.active) return;
  if (settleMs > 0) {
    state.walkthrough.settleUntil = Math.max(state.walkthrough.settleUntil, performance.now() + settleMs);
  }
  if (state.walkthrough.rafId) return;

  const tick = (now) => {
    state.walkthrough.rafId = null;
    if (!state.walkthrough.active) return;
    updateWalkthroughSpotlightPosition();
    if (now < state.walkthrough.settleUntil) {
      state.walkthrough.rafId = requestAnimationFrame(tick);
    }
  };
  state.walkthrough.rafId = requestAnimationFrame(tick);
}

function onWalkthroughViewportChange() {
  scheduleWalkthroughReposition(0);
}

function renderWalkthroughStep() {
  if (!state.walkthrough.active || !els.walkthroughOverlay) return;

  clearWalkthroughActionBinding();
  state.walkthrough.interacted = false;

  const total = WALKTHROUGH_STEPS.length;
  if (state.walkthrough.stepIndex >= total) {
    stopWalkthrough({ skipped: false });
    return;
  }

  const step = WALKTHROUGH_STEPS[state.walkthrough.stepIndex];
  if (typeof step.beforeEnter === 'function') {
    step.beforeEnter();
  }

  const targetEl = document.querySelector(step.target);
  if (!isWalkthroughTargetVisible(targetEl)) {
    if (step.optional && state.walkthrough.stepIndex + 1 < total) {
      state.walkthrough.stepIndex += 1;
      renderWalkthroughStep();
      return;
    }
  }

  if (targetEl) {
    try {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    } catch {
      targetEl.scrollIntoView();
    }
  }

  if (els.wtStepLabel) {
    els.wtStepLabel.textContent = `Step ${state.walkthrough.stepIndex + 1} / ${total}`;
  }
  if (els.wtProgressFill) {
    const ratio = (state.walkthrough.stepIndex + 1) / total;
    els.wtProgressFill.style.transform = `scaleX(${ratio})`;
  }
  if (els.wtTitle) {
    els.wtTitle.textContent = step.title;
  }
  if (els.wtBody) {
    els.wtBody.textContent = step.body;
  }

  if (els.wtBackBtn) {
    els.wtBackBtn.classList.toggle('hidden', state.walkthrough.stepIndex === 0);
  }

  const isStrictClick = Boolean(step.requireClick && !step.unlockNextOnInteract);
  const isUnlockAfterInteract = Boolean(step.requireClick && step.unlockNextOnInteract);

  if (els.wtActionCue) {
    els.wtActionCue.classList.toggle('hidden', !step.requireClick);
    if (step.requireClick && els.wtActionCueText) {
      els.wtActionCueText.textContent = step.cueText || 'Click the highlighted button to continue';
    }
  }

  if (els.wtNextBtn) {
    els.wtNextBtn.textContent = step.nextLabel || 'Next';
    if (isStrictClick) {
      els.wtNextBtn.classList.add('hidden');
    } else if (isUnlockAfterInteract) {
      els.wtNextBtn.classList.remove('hidden');
      els.wtNextBtn.disabled = true;
      els.wtNextBtn.classList.add('opacity-45', 'cursor-not-allowed');
    } else {
      els.wtNextBtn.classList.remove('hidden', 'opacity-45', 'cursor-not-allowed');
      els.wtNextBtn.disabled = false;
    }
  }

  if (els.wtPopover) {
    els.wtPopover.classList.remove('wt-card-anim');
    void els.wtPopover.offsetWidth;
    els.wtPopover.classList.add('wt-card-anim');
  }

  if (typeof step.bindAction === 'function') {
    state.walkthrough.actionCleanup = step.bindAction((delayMs = 200, unlockOnly = false) => {
      if (!state.walkthrough.active) return;
      if (unlockOnly) {
        if (!state.walkthrough.interacted) {
          state.walkthrough.interacted = true;
          if (els.wtNextBtn) {
            els.wtNextBtn.disabled = false;
            els.wtNextBtn.classList.remove('opacity-45', 'cursor-not-allowed');
          }
          if (els.wtActionCueText) {
            els.wtActionCueText.textContent = 'Great! Type a game name or click Next to continue';
          }
        }
        return;
      }
      clearWalkthroughActionBinding();
      state.walkthrough.advanceTimer = setTimeout(() => {
        if (!state.walkthrough.active) return;
        nextWalkthroughStep();
      }, delayMs);
    });
  }

  scheduleWalkthroughReposition(520);
}

function nextWalkthroughStep() {
  if (!state.walkthrough.active) return;
  if (state.walkthrough.stepIndex + 1 >= WALKTHROUGH_STEPS.length) {
    stopWalkthrough({ skipped: false });
    return;
  }
  state.walkthrough.stepIndex += 1;
  renderWalkthroughStep();
}

function prevWalkthroughStep() {
  if (!state.walkthrough.active || state.walkthrough.stepIndex <= 0) return;
  let targetIdx = state.walkthrough.stepIndex - 1;
  while (targetIdx > 0 && WALKTHROUGH_STEPS[targetIdx].optional) {
    const el = document.querySelector(WALKTHROUGH_STEPS[targetIdx].target);
    if (isWalkthroughTargetVisible(el)) break;
    targetIdx -= 1;
  }
  state.walkthrough.stepIndex = targetIdx;
  renderWalkthroughStep();
}

function startWalkthrough({ force = false } = {}) {
  if (!els.walkthroughOverlay) return;
  if (!force && hasCompletedWalkthrough()) return;

  if (state.loading || state.games.length === 0) {
    state.walkthrough.startPending = true;
    return;
  }

  hideWalkthroughToast();
  if (state.activeGameId) {
    closePlayerAndReturnHome();
  }
  if (state.activeCategory !== 'All' || state.searchQuery !== '') {
    state.activeCategory = 'All';
    state.searchQuery = '';
    if (els.searchInput) els.searchInput.value = '';
    renderCatalog();
  }

  state.walkthrough.active = true;
  state.walkthrough.stepIndex = 0;
  state.walkthrough.openedDemoGame = false;
  state.walkthrough.pendingAfterSignup = false;

  els.walkthroughOverlay.classList.remove('hidden');
  window.addEventListener('resize', onWalkthroughViewportChange);
  window.addEventListener('scroll', onWalkthroughViewportChange, { passive: true });
  renderWalkthroughStep();
}

function stopWalkthrough({ skipped = false } = {}) {
  if (!state.walkthrough.active) return;
  state.walkthrough.active = false;
  state.walkthrough.startPending = false;
  clearWalkthroughActionBinding();
  stopWalkthroughPositionLoop();

  window.removeEventListener('resize', onWalkthroughViewportChange);
  window.removeEventListener('scroll', onWalkthroughViewportChange);

  if (els.walkthroughOverlay) {
    els.walkthroughOverlay.classList.add('hidden');
  }
  if (els.wtArrow) {
    els.wtArrow.classList.add('hidden');
  }

  markWalkthroughDone();

  if (skipped && state.walkthrough.openedDemoGame && state.activeGameId) {
    closePlayerAndReturnHome();
  }
  state.walkthrough.openedDemoGame = false;

  if (!skipped) {
    showWalkthroughToast();
  }
}

function hasOnboarded() {
  try {
    return localStorage.getItem(STORAGE_ONBOARDED_KEY) === '1';
  } catch {
    return false;
  }
}

function markOnboarded() {
  try {
    localStorage.setItem(STORAGE_ONBOARDED_KEY, '1');
  } catch {
    // Ignore storage quota issues
  }
}

function openWelcomeModal() {
  if (!els.welcomeAccountModal) return;
  els.welcomeAccountModal.classList.remove('hidden');
  if (els.welcomeSignupBtn) {
    els.welcomeSignupBtn.focus();
  }
}

function closeWelcomeModal() {
  if (!els.welcomeAccountModal) return;
  els.welcomeAccountModal.classList.add('hidden');
}

function openWalkthroughPromptModal() {
  if (!els.walkthroughPromptModal) return;
  if (hasCompletedWalkthrough() || state.walkthrough.active) return;
  els.walkthroughPromptModal.classList.remove('hidden');
  if (els.walkthroughPromptYesBtn) {
    els.walkthroughPromptYesBtn.focus();
  }
}

function closeWalkthroughPromptModal() {
  if (!els.walkthroughPromptModal) return;
  els.walkthroughPromptModal.classList.add('hidden');
}

function hasSeenWhatsNewRecently() {
  try {
    if (sessionStorage.getItem(SESSION_WHATS_NEW_KEY) === '1') {
      return true;
    }
  } catch {
    // Ignore restricted sessionStorage
  }
  try {
    const lastSeenAt = Number(localStorage.getItem(STORAGE_WHATS_NEW_SEEN_AT_KEY) || 0);
    if (lastSeenAt > 0 && Date.now() - lastSeenAt < WHATS_NEW_COOLDOWN_MS) {
      return true;
    }
  } catch {
    // Ignore restricted localStorage
  }
  return false;
}

function markWhatsNewSeen() {
  try {
    sessionStorage.setItem(SESSION_WHATS_NEW_KEY, '1');
  } catch {
    // Ignore restricted sessionStorage
  }
  try {
    localStorage.setItem(STORAGE_WHATS_NEW_SEEN_AT_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota issues
  }
}

function renderWhatsNewList() {
  if (!els.whatsNewList) return;
  const frag = document.createDocumentFragment();
  WHATS_NEW_ITEMS.forEach((item, index) => {
    const li = document.createElement('li');
    li.className =
      index === 0
        ? 'py-3 first:pt-0'
        : index === WHATS_NEW_ITEMS.length - 1
          ? 'py-3 last:pb-0'
          : 'py-3';

    const titleEl = document.createElement('p');
    titleEl.className = 'font-semibold text-slate-100';
    titleEl.textContent = item.title;

    const descEl = document.createElement('p');
    descEl.className = 'mt-0.5 text-xs leading-relaxed text-slate-300';
    descEl.textContent = item.description;

    const dateEl = document.createElement('p');
    dateEl.className = 'mt-1 text-[11px] font-mono text-amber-300/90';
    dateEl.textContent = item.date;

    li.appendChild(titleEl);
    li.appendChild(descEl);
    li.appendChild(dateEl);
    frag.appendChild(li);
  });
  els.whatsNewList.replaceChildren(frag);
}

function isWhatsNewModalOpen() {
  return Boolean(els.whatsNewModal && !els.whatsNewModal.classList.contains('hidden'));
}

function openWhatsNewModal({ force = false } = {}) {
  if (!els.whatsNewModal) return;
  if (!force && hasSeenWhatsNewRecently()) return;
  markWhatsNewSeen();
  renderWhatsNewList();
  els.whatsNewModal.classList.remove('hidden');
  if (els.whatsNewGotItBtn) {
    els.whatsNewGotItBtn.focus();
  }
}

function closeWhatsNewModal() {
  if (!els.whatsNewModal) return;
  markWhatsNewSeen();
  els.whatsNewModal.classList.add('hidden');
  if (state.whatsNew.pendingWelcome) {
    state.whatsNew.pendingWelcome = false;
    if (!state.account.user && !hasOnboarded()) {
      openWelcomeModal();
    }
  }
}

function initAccountAuthSync() {
  updateAccountHeaderUI();
  subscribeToAuthState(async (user) => {
    state.account.ready = true;
    if (state.account.suppressNextAuthSync) return;

    if (!user) {
      state.account.user = null;
      state.account.username = '';
      state.account.isOwner = false;
      closeAdminPanel();
      updateAccountHeaderUI();
      updateSuggestAuthUI();
      if (!state.account.onboardPromptChecked) {
        state.account.onboardPromptChecked = true;
        if (!hasOnboarded()) {
          if (isWhatsNewModalOpen()) {
            state.whatsNew.pendingWelcome = true;
          } else {
            openWelcomeModal();
          }
        }
      }
      return;
    }

    state.account.onboardPromptChecked = true;
    state.whatsNew.pendingWelcome = false;
    state.walkthrough.pendingAfterSignup = false;
    markOnboarded();
    markWalkthroughDone();
    closeWelcomeModal();

    state.account.user = user;
    state.account.username = getDisplayUsername(user);
    state.account.isOwner = isOwnerAccount(null, user);
    updateAccountHeaderUI();
    updateSuggestAuthUI();

    try {
      const profile = await ensureUserProfile(user);
      state.account.isOwner = isOwnerAccount(profile, user);
      const accountData = await loadUserAccountData(user.uid);
      applyAccountDataToWebsite(accountData, user);
    } catch (err) {
      console.warn('Unable to hydrate account data:', err);
    }
  });
}

function getAppShareUrl() {
  if (typeof window === 'undefined') return 'https://pancakesgames.app/';
  const cleanUrl = new URL(window.location.href);
  cleanUrl.hash = '';
  return cleanUrl.toString();
}

function renderInstallQRCode() {
  if (!els.installQrCanvas) return;
  const targetUrl = getAppShareUrl();
  QRCode.toCanvas(
    els.installQrCanvas,
    targetUrl,
    {
      width: 112,
      margin: 1,
      color: {
        dark: '#020617',
        light: '#ffffff',
      },
    },
    (err) => {
      if (err) console.warn('QR render warning:', err);
    }
  );
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function downloadIOSMobileConfig() {
  if (els.installIosProfileBtn) {
    els.installIosProfileBtn.disabled = true;
    els.installIosProfileBtn.textContent = 'Preparing Profile...';
  }
  try {
    let iconBase64 = '';
    try {
      const res = await fetch('./apple-touch-icon.png');
      if (res.ok) {
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        }
        iconBase64 = btoa(binary);
      }
    } catch {
      // Optional icon embed fallback
    }

    const appUrl = getAppShareUrl();
    const profileXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
      '<plist version="1.0">',
      '<dict>',
      '  <key>PayloadContent</key>',
      '  <array>',
      '    <dict>',
      '      <key>FullScreen</key>',
      '      <true/>',
      '      <key>IsRemovable</key>',
      '      <true/>',
      '      <key>Label</key>',
      "      <string>Pancake's Games</string>",
      ...(iconBase64
        ? [
            '      <key>Icon</key>',
            `      <data>${iconBase64}</data>`,
          ]
        : []),
      '      <key>PayloadDescription</key>',
      "      <string>Adds Pancake's Games as a full-screen Home Screen app.</string>",
      '      <key>PayloadDisplayName</key>',
      "      <string>Pancake's Games Web Clip</string>",
      '      <key>PayloadIdentifier</key>',
      '      <string>com.pancakesgames.app.webclip</string>',
      '      <key>PayloadType</key>',
      '      <string>com.apple.webClip.managed</string>',
      '      <key>PayloadUUID</key>',
      '      <string>855ED1A0-ED3C-474E-A0BC-B9047BA8E394</string>',
      '      <key>PayloadVersion</key>',
      '      <integer>1</integer>',
      '      <key>Precomposed</key>',
      '      <true/>',
      '      <key>URL</key>',
      `      <string>${escapeXml(appUrl)}</string>`,
      '    </dict>',
      '  </array>',
      '  <key>PayloadDescription</key>',
      "  <string>Installs Pancake's Games on your iPhone or iPad Home Screen.</string>",
      '  <key>PayloadDisplayName</key>',
      "  <string>Pancake's Games</string>",
      '  <key>PayloadIdentifier</key>',
      '  <string>com.pancakesgames.app.profile</string>',
      '  <key>PayloadOrganization</key>',
      "  <string>Pancake's Games</string>",
      '  <key>PayloadRemovalDisallowed</key>',
      '  <false/>',
      '  <key>PayloadType</key>',
      '  <string>Configuration</string>',
      '  <key>PayloadUUID</key>',
      '  <string>A1B2C3D4-E5F6-474E-A0BC-B9047BA8E394</string>',
      '  <key>PayloadVersion</key>',
      '  <integer>1</integer>',
      '</dict>',
      '</plist>',
    ].join('\n');

    const blob = new Blob([profileXml], { type: 'application/x-apple-aspen-config' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = 'PancakesGames.mobileconfig';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);

    if (els.installIosProfileNote) {
      els.installIosProfileNote.textContent =
        'Profile downloaded! On iPhone/iPad, open Settings -> Profile Downloaded -> Install to place the app icon on your Home Screen.';
      els.installIosProfileNote.classList.remove('hidden');
    }
  } catch (err) {
    if (els.installIosProfileNote) {
      els.installIosProfileNote.textContent = 'Could not generate profile — use Safari Share -> Add to Home Screen instead.';
      els.installIosProfileNote.classList.remove('hidden');
    }
  } finally {
    if (els.installIosProfileBtn) {
      els.installIosProfileBtn.disabled = false;
      els.installIosProfileBtn.textContent = 'Download iOS Home Profile';
    }
  }
}

function isInEmbeddedFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function downloadDesktopShortcutFile(type) {
  const appUrl = getAppShareUrl();
  const isMac = type === 'mac';
  const filename = isMac ? 'PancakesGames.webloc' : 'PancakesGames.url';
  const content = isMac
    ? [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
        '<plist version="1.0">',
        '<dict>',
        '  <key>URL</key>',
        `  <string>${escapeXml(appUrl)}</string>`,
        '</dict>',
        '</plist>',
      ].join('\n')
    : `[InternetShortcut]\r\nURL=${appUrl}\r\n`;
  const mimeType = isMac ? 'application/x-apple-aspen-config' : 'application/internet-shortcut';

  try {
    const blob = new Blob([content], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);

    if (els.installPcShortcutNote) {
      els.installPcShortcutNote.textContent = `Downloaded ${filename}! Drag it from your Downloads folder onto your Desktop to open Pancake's Games in one click.`;
      els.installPcShortcutNote.classList.remove('hidden');
    }
  } catch {
    if (els.installPcShortcutNote) {
      els.installPcShortcutNote.textContent = 'Could not download the shortcut file — use Chrome or Edge ⋮ -> Create shortcut instead.';
      els.installPcShortcutNote.classList.remove('hidden');
    }
  }
}

function updatePWAInstallUI() {
  const { isInstalled, isIOS, deferredPrompt } = state.pwa;
  const inIframe = isInEmbeddedFrame();
  const appUrl = getAppShareUrl();

  if (els.heroInstallAppBtn) {
    els.heroInstallAppBtn.classList.toggle('hidden', isInstalled);
  }
  if (els.heroInstallAppLabel) {
    els.heroInstallAppLabel.textContent = deferredPrompt
      ? 'Install App'
      : isIOS
        ? 'Install on iPhone / iPad'
        : 'Get App & PC Shortcut';
  }
  if (els.installNowBtn) {
    els.installNowBtn.classList.toggle('hidden', isInstalled);
  }
  if (els.installPcPwaBtn) {
    els.installPcPwaBtn.classList.toggle('hidden', isInstalled || !deferredPrompt);
  }
  if (els.installIframeNotice) {
    els.installIframeNotice.classList.toggle('hidden', !inIframe || isInstalled);
  }
  if (els.installOpenTabLink) {
    els.installOpenTabLink.href = appUrl;
  }
  if (els.installModeStatus) {
    if (isInstalled) {
      els.installModeStatus.textContent =
        'Already running as an installed app. Scan the QR code or copy the link to share it with friends.';
    } else if (deferredPrompt) {
      els.installModeStatus.textContent =
        'Tap Install on Phone Now above for 1-tap installation, or scan this QR code on any iPhone or Android phone.';
    } else if (isIOS) {
      els.installModeStatus.textContent =
        'On iPhone and iPad, tap Install on Phone Now above or use Safari Share -> Add to Home Screen.';
    } else {
      els.installModeStatus.textContent =
        'Point your phone camera at this QR code or use the PC shortcut buttons below to add it for $0.';
    }
  }
}

function openInstallModal() {
  if (!els.installAppModal) return;
  if (els.installIosProfileNote) {
    els.installIosProfileNote.classList.add('hidden');
  }
  if (els.installPcShortcutNote) {
    els.installPcShortcutNote.classList.add('hidden');
  }
  updatePWAInstallUI();
  renderInstallQRCode();
  els.installAppModal.classList.remove('hidden');
  if (els.installNowBtn && !els.installNowBtn.classList.contains('hidden')) {
    els.installNowBtn.focus();
  } else if (els.installModalCloseBtn) {
    els.installModalCloseBtn.focus();
  }
}

function closeInstallModal() {
  if (!els.installAppModal) return;
  els.installAppModal.classList.add('hidden');
}

async function triggerNativePWAInstall() {
  const promptEvent = state.pwa.deferredPrompt;
  if (!promptEvent) {
    openInstallModal();
    return false;
  }
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      state.pwa.isInstalled = true;
      state.pwa.deferredPrompt = null;
      closeInstallModal();
      updatePWAInstallUI();
      return true;
    }
  } catch (err) {
    console.warn('Install prompt failed:', err);
  }
  return false;
}

async function handleInstallOnPhoneNowClick() {
  if (state.pwa.deferredPrompt) {
    await triggerNativePWAInstall();
    return;
  }
  if (isInEmbeddedFrame() && els.installOpenTabLink) {
    els.installOpenTabLink.click();
    return;
  }
  if (state.pwa.isIOS) {
    downloadIOSMobileConfig();
    return;
  }
  if (els.installCopyLinkBtn) {
    try {
      await navigator.clipboard.writeText(getAppShareUrl());
      if (els.installNowBtn) {
        els.installNowBtn.textContent = 'Link Copied — Open or Scan QR on Phone';
        setTimeout(() => {
          if (els.installNowBtn) els.installNowBtn.textContent = 'Install on Phone Now';
        }, 2200);
      }
    } catch {
      els.installQrCanvas?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}

function updateOfflineBanner() {
  if (!els.offlineBanner) return;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  els.offlineBanner.classList.toggle('hidden', !offline);
}

function initPWAAndMobileInstall() {
  try {
    registerSW({
      immediate: false,
      onRegisteredSW(_swUrl, registration) {
        registration?.update?.().catch(() => {});
      },
      onRegisterError(error) {
        console.warn('Service worker registration skipped:', error);
      },
    });
  } catch (err) {
    console.warn('PWA service worker setup skipped:', err);
  }

  const ua = (typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : '').toLowerCase();
  const isIPadOS =
    typeof navigator !== 'undefined' &&
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  state.pwa.isIOS = /iphone|ipad|ipod/.test(ua) || isIPadOS;
  state.pwa.isAndroid = /android/.test(ua);
  state.pwa.isInstalled =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator?.standalone === true;

  updatePWAInstallUI();
  updateOfflineBanner();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.pwa.deferredPrompt = e;
    updatePWAInstallUI();
  });

  window.addEventListener('appinstalled', () => {
    state.pwa.isInstalled = true;
    state.pwa.deferredPrompt = null;
    closeInstallModal();
    updatePWAInstallUI();
  });

  window.addEventListener('online', updateOfflineBanner);
  window.addEventListener('offline', updateOfflineBanner);

  if (els.heroInstallAppBtn) {
    els.heroInstallAppBtn.addEventListener('click', () => {
      if (state.pwa.deferredPrompt) {
        triggerNativePWAInstall();
      } else {
        openInstallModal();
      }
    });
  }
  if (els.footerInstallAppBtn) {
    els.footerInstallAppBtn.addEventListener('click', () => openInstallModal());
  }
  if (els.installNowBtn) {
    els.installNowBtn.addEventListener('click', handleInstallOnPhoneNowClick);
  }
  if (els.installModalCloseBtn) {
    els.installModalCloseBtn.addEventListener('click', closeInstallModal);
  }
  if (els.installDoneBtn) {
    els.installDoneBtn.addEventListener('click', closeInstallModal);
  }
  if (els.installAppModal) {
    els.installAppModal.addEventListener('click', (e) => {
      if (e.target === els.installAppModal) {
        closeInstallModal();
      }
    });
  }
  if (els.installCopyLinkBtn) {
    els.installCopyLinkBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(getAppShareUrl());
        els.installCopyLinkBtn.textContent = 'Link Copied!';
        setTimeout(() => {
          if (els.installCopyLinkBtn) els.installCopyLinkBtn.textContent = 'Copy App Link';
        }, 1500);
      } catch {
        els.installCopyLinkBtn.textContent = 'Copy failed';
      }
    });
  }
  if (els.installIosProfileBtn) {
    els.installIosProfileBtn.addEventListener('click', downloadIOSMobileConfig);
  }
  if (els.installPcPwaBtn) {
    els.installPcPwaBtn.addEventListener('click', triggerNativePWAInstall);
  }
  if (els.installPcWinBtn) {
    els.installPcWinBtn.addEventListener('click', () => downloadDesktopShortcutFile('win'));
  }
  if (els.installPcMacBtn) {
    els.installPcMacBtn.addEventListener('click', () => downloadDesktopShortcutFile('mac'));
  }
}

loadLocalStorageState();
initWallpaperLooper();
initCatalogScrollObserver();
initHeroVisibilityObserver();
wireEvents();
initPWAAndMobileInstall();
initAccountAuthSync();
openWhatsNewModal();
fetchGamesCatalog();
