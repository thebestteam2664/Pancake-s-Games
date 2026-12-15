import QRCode from 'qrcode';
import { registerSW } from 'virtual:pwa-register';
import {
  subscribeToAuthState,
  signUpWithUsername,
  signInWithUsername,
  signOutAccount,
  loadUserAccountData,
  ensureUserProfile,
  ensureStaffLock,
  isOwnerAccount,
  isStaffAdminAccount,
  getAccountRole,
  syncFavoritesToCloud,
  syncSingleGameToCloud,
  deleteRemoteSingleGameSave,
  deleteAllRemoteSaves,
  getDisplayUsername,
  mapAuthErrorMessage,
  validateFirstName,
  updateUserFirstName,
  updateUserProfilePhoto,
  adminFetchAllAccounts,
  adminInspectUserAccount,
  adminDeleteUserAccount,
  ownerWipeUserSaves,
  ownerDeleteSingleGameSave,
  submitGameSuggestion,
  adminFetchGameSuggestions,
  updateSuggestionStatus,
  adminDeleteGameSuggestion,
  validatePinFormat,
  fetchPanelPinState,
  verifyPanelPin,
  setPanelPin,
  removePanelPin,
  fetchAdminMatthewPinStatus,
  submitDeletionRequest,
  fetchDeletionRequests,
  resolveDeletionRequest,
  withdrawDeletionRequest,
  clearResolvedDeletionRequests,
  fetchModeratedUsers,
  moderateUserAccount,
  clearUserModeration,
  fetchDeletedAccountsHistory,
  fetchSiteAnnouncement,
  subscribeToSiteAnnouncement,
  saveSiteAnnouncement,
  fetchSiteSettings,
  saveSiteSettings,
  logStaffAction,
  fetchStaffLogs,
  clearStaffLogs,
  fetchStaffMessages,
  sendStaffMessage,
  deleteStaffMessage,
  clearAllStaffMessages,
  subscribeToStaffRealtimeFeed,
} from './firebaseAccount.js';
import { applyTabCloak, getSavedCloakPresetId } from './tabCloak.js';
import { initOverflowSliders, refreshOverflowSliders } from './overflowSliders.js';

applyTabCloak();

const STORAGE_FAVORITES_KEY = 'pancakes_games_favorites_v1';
const STORAGE_SAVES_KEY = 'pancakes_games_saves_v1';
const STORAGE_ONBOARDED_KEY = 'pancakes_games_onboarded_v1';
const STORAGE_WALKTHROUGH_DONE_KEY = 'pancakes_games_walkthrough_done_v1';
const SESSION_WHATS_NEW_KEY = 'pancakes_games_whats_new_session_v1';
const STORAGE_WHATS_NEW_SEEN_AT_KEY = 'pancakes_games_whats_new_seen_at_v1';
const STORAGE_USER_PREFS_KEY = 'pancakes_games_prefs_v1';
const WHATS_NEW_COOLDOWN_MS = 10 * 60 * 1000;
const AVATAR_MAX_FILE_BYTES = 5 * 1024 * 1024;
const AVATAR_ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const AVATAR_ACCEPTED_EXT_REGEX = /\.(png|jpe?g|webp)$/i;
const WHATS_NEW_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const WHATS_NEW_MIN_KEEP = 3;
// MANDATORY UPDATE RULE: Every prompt that adds a feature, game, or fix must automatically
// prepend a dated entry to WHATS_NEW_ITEMS (never wait for a reminder).
const WHATS_NEW_ITEMS = [
  {
    title: 'Responsive Auto-Sliders Everywhere, Unblocked Game Fixes & Streamlined Player',
    description:
      'Added automatic horizontal sliders across the header, hero actions, category tabs, player toolbar, quick-switch bar, saved pages, control panel tabs, Browser & Apps, GBA Library, and Emulator Hub whenever your screen width puts controls off-screen. Fixed broken/framebusting games and thumbnails (Retro Bowl, Endless Tunnel, Subway Surfers World Tour, Plants vs. Zombies, Super Mario Bros, Hacker Typer, Soundboard, Desmos, and 2048 variants), added Pokemon Flora Sky to GBA Library and an Adventure category tab, and removed Lights Off & Fill Window in favor of native Fullscreen.',
    date: 'December 15, 2026',
  },
  {
    title: 'Unblocked HTML Upgrades, 20 New Games & Apps, Tab Cloak & Quick Hide',
    description:
      'Replaced blocked external links (Cool Math Games, Hacker Typer, Soundboard, Desmos, Infinite Craft, Deadshot.io, Kour.io, Football Bros, Sandspiel -> Sandboxels, Buckshot Roulette) with verified unblocked HTMLs hosted under our active mirrors, cleaned broken embeds, and added 20 new titles including EmulatorJS Web Console, Roblox (55GMS Cloud), Polytrack 0.4.1, Slowroads, A Dance Of Fire & Ice, Soccer Bros, Bowmasters, Skribbl.io, Tanuki Sunset, Run 3, Time Shooter 1, State IO, and Snake (2 Player). Also added Tab Cloak presets (Google Classroom, Google Docs, Khan Academy, Canvas) across every page, Quick Hide (` / ~) study screen, 1-click Resume Last Game, Newest Added sorting, Clear Filters, a Keyboard Shortcuts guide (?), and a live player clock.',
    date: 'December 15, 2026',
  },
  {
    title: 'Soundboard Restored, 70+ New Online Games & Apps & Player Upgrades',
    description:
      'Brought back a live Soundboard (in Apps & Browser & Apps) alongside 70+ verified online games and apps including FlixHQ Streaming, Cool Math Games, Sandspiel, Hacker Typer, Desmos, Daily Dadish, Geometry Dash Lite, Adventure Capitalist, OvO 2 & Dimensions, Blumgi Racers, Monster Tracks, Hobo 1–7, Riddle School 2–5, and FNF vs. Garcello. Also added Lights Off cinema dimming (L), Quick-Switch recent games in the player, Share Link deep-linking, a Surprise Me button, plus ★ Favorites pinning, play history, Random GBA/Emulator launch, and custom non-GitHub URL saving in the GBA & Emulator Hubs.',
    date: 'December 15, 2026',
  },
  {
    title: 'True Game-Only Fullscreen & Anti-Highlight Controls',
    description:
      'Fullscreen in the Emulator Hub, GBA Library, Browser & Apps, and game player now expands only the game screen itself without keeping the Fullscreen button bar on top, blurs control buttons, and locks keyboard focus straight into games like Super Mario 64.',
    date: 'December 15, 2026',
  },
  {
    title: 'Preloaded Emulator & GBA Libraries, Downloads & Unblocked Mirrors',
    description:
      'Removed all GitHub HTML and gba.cluster.ws links and migrated supported games to working online mirrors. Rebuilt GBA Game Library and Emulator & ROM Hub with preloaded games (Pokemon Emerald, Fire Red, Ruby, Sapphire, Unbound, Crystal, Super Mario 64, Super Mario World, Famidash, Tomodachi Collection, Street Fighter & Mortal Kombat), custom ROM loading, and a Download Center for .gba/.gbc ROMs, bonus game packs, and standalone offline HTML emulators—plus Flash Player, Movies & TV Hub, 55GMS Live Chat, and Pokemon Showdown in Apps.',
    date: 'December 15, 2026',
  },
  {
    title: 'Online Apps Tab, Browser Switcher, Sorting & Theater Mode',
    description:
      'Added a dedicated Apps category (Online Apps Hub, Web Browser, GBA Game Library, EmulatorJS, WebRetro, Soundboard, Hacker Typer & Fake Virus) plus 11 verified online games including Dadish 1–3, Escape Road 1–2, Speed Stars, Google Baseball, Basketbros, and Bloons TD 4. Also added a multi-app mode switcher inside Browser & Apps, catalog sorting, Theater Mode, Next Game & Focus Game controls, arcade playtime stats, portable save backup export/import, and keyboard shortcuts (/, Shift+R, T, F).',
    date: 'December 14, 2026',
  },
  {
    title: '75+ New Online Games Added & Broken Links Fixed',
    description:
      'Restored Baldi’s Basics with a working link, removed unavailable games, and added 75 real online games including Superhot, Drift Hunters, Smash Carts, Krunker, Papa’s Pizzaria, Madalin Stunt Cars 2 & 3, JustFall.lol, Helix Jump, Wolfenstein 3D, Townscaper, and Minecraft Classic.',
    date: 'December 14, 2026',
  },
  {
    title: 'Saved Games Page Controls',
    description:
      'Added page buttons (Previous, numbered pages, and Next) to both Continue Playing and the Saved Games tab whenever you have lots of saved games.',
    date: 'December 14, 2026',
  },
  {
    title: 'Profile Picture Next to Your Top-Right Name',
    description:
      'Your circular profile picture now sits prominently right to the left of your name badge in the top-right corner so it is always easy to spot.',
    date: 'December 12, 2026',
  },
  {
    title: 'Real First Name Check on Login, Auto-Clean What’s New & Cleaner Spotlight Picker',
    description:
      'Accounts signed in without a real first name are now required to add one before continuing, the First Name box stays front and center during sign-up, What’s New automatically removes updates older than 3 days, and the extra Never button next to Clear was removed.',
    date: 'December 12, 2026',
  },
  {
    title: 'Cloud Connection & Automatic Update Reliability Fix',
    description:
      'Switched cloud sync to adaptive streaming and enabled automatic service worker updates so accounts, saved games, and configuration always stay online and up to date.',
    date: 'December 12, 2026',
  },
  {
    title: 'Fixed Account & Cloud Save Connection Bug',
    description:
      'Fixed a database configuration issue that caused cloud sync and account checks to report offline errors.',
    date: 'December 12, 2026',
  },
  {
    title: 'Post-What’s New Announcements, Quick Clear Buttons, Profile Photos & More',
    description:
      'Replaced the top banner with announcement popups that appear every time you close What’s New, added Clear buttons to both the Announcement and Featured Spotlight forms, plus a Profile Menu with Settings, a crop/scale/review profile picture uploader, real first-name sign-up checks, and stackable featured spotlights with auto-remove timers.',
    date: 'December 12, 2026',
  },
  {
    title: 'Owner ↔ Admin Chat, Live Panel Notifications & Announcement Type',
    description:
      'Fixed live site-wide announcements with a dedicated Announcement type, added direct Owner ↔ Admin messaging inside the panel, and added an unread notification dot on the panel button.',
    date: 'December 11, 2026',
  },
  {
    title: 'Featured Game Spotlight, Game Maintenance Badges & Staff Controls',
    description:
      'Added a rotating Featured Game Spotlight pick, clear Under Maintenance badges for games undergoing repairs, plus staff audit logs, report replies, and faster management tools.',
    date: 'December 11, 2026',
  },
  {
    title: 'Site-Wide Announcements, Scrollable Panel & Auto-Locking PINs',
    description:
      'Added site-wide announcement popups after What’s New for everyone, smooth scrolling across the Control Panel menu, and automatic Panel PIN locking whenever you close your panel.',
    date: 'December 11, 2026',
  },
  {
    title: 'Admin Panel, Moderation & Custom Panel PINs',
    description:
      'Added tiered staff admin tools, account deletion requests with owner review, player moderation & save management, and custom Panel Access PINs.',
    date: 'December 11, 2026',
  },
  {
    title: 'Fixed Game Pictures, HTML Games & Auto-Closing Reports',
    description:
      'Fixed missing game thumbnails with auto-retry and cover art fallbacks, switched Stickman Hook, Cluster Rush, and FNAF 4 to cleaner builds, and made the Suggest/Report box close automatically after sending.',
    date: 'December 11, 2026',
  },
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
const SAVED_STRIP_PAGE_SIZE = 6;
const SAVED_CATALOG_PAGE_SIZE = 12;

const state = {
  games: [],
  gameById: new Map(),
  filteredGames: [],
  renderedCatalogCount: 0,
  savedStripPage: 1,
  savedCatalogPage: 1,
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
    firstName: '',
    photoDataUrl: '',
    isOwner: false,
    isAdmin: false,
    role: 'player',
    mode: 'signup',
    busy: false,
    profileLoaded: false,
    requiredFirstnameBusy: false,
    suppressNextAuthSync: false,
    onboardPromptChecked: false,
    lastCloudSyncAt: {},
    noteSyncTimer: null,
  },
  prefs: {
    animatedWallpaper: true,
    compactGrid: false,
    pauseCarousel: false,
    showSavedStrip: true,
    catalogSort: 'default',
    theaterMode: false,
  },
  avatarEditor: {
    activeStep: 'crop',
    img: null,
    objectUrl: '',
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    croppedDataUrl: '',
    busy: false,
  },
  panelPin: {
    hasPin: false,
    unlocked: false,
    checking: false,
    busy: false,
  },
  announcement: {
    data: null,
    unsub: null,
  },
  siteSettings: {
    featuredGameId: '',
    featuredTagline: '',
    spotlights: [],
    disabledGameIds: [],
    disabledSet: new Set(),
    maintenanceMode: false,
    maintenanceMessage: '',
    updatedByUsername: '',
    updatedAtMs: 0,
  },
  spotlightExpiryTimer: null,
  suggest: {
    mode: 'game',
    busy: false,
    pendingOpen: null,
    draftPrefill: '',
  },
  admin: {
    activeTab: 'accounts',
    accountsFilter: 'all',
    accountsSort: 'default',
    requestsFilter: 'pending',
    suggestionsFilter: 'all',
    suggestionsStatusFilter: 'all',
    suggestionsSearchQuery: '',
    spotlightSearch: '',
    gameToggleSearch: '',
    accounts: [],
    deletionRequests: [],
    moderatedMap: new Map(),
    deletedAccounts: [],
    suggestions: [],
    staffLogs: [],
    messages: [],
    matthewPinStatus: null,
    selectedUid: null,
    selectedDetails: null,
    inspectorActionMode: null,
    searchQuery: '',
    loading: false,
    requestsLoading: false,
    suggestionsLoading: false,
    messagesLoading: false,
    messagesBusy: false,
    toolsLoading: false,
    inspectLoading: false,
    staffFeedUnsub: null,
    staffFeedUid: '',
    unreadCounts: {
      total: 0,
      messages: 0,
      suggestions: 0,
      requests: 0,
      logs: 0,
    },
    seenTimestamps: {
      messagesMs: 0,
      suggestionsMs: 0,
      requestsMs: 0,
      logsMs: 0,
    },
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
  openToolsModalBtn: document.getElementById('open-tools-modal-btn'),
  randomGameBtn: document.getElementById('random-game-btn'),
  heroSection: document.getElementById('hero-section'),
  playerSection: document.getElementById('player-section'),
  playerContainer: document.getElementById('player-container'),
  playerBackBtn: document.getElementById('player-back-btn'),
  playerSaveStatus: document.getElementById('player-save-status'),
  playerTitle: document.getElementById('player-title'),
  playerMeta: document.getElementById('player-meta'),
  playerDeleteSaveBtn: document.getElementById('player-delete-save-btn'),
  playerReportBugBtn: document.getElementById('player-report-bug-btn'),
  playerFavoriteBtn: document.getElementById('player-favorite-btn'),
  playerReloadBtn: document.getElementById('player-reload-btn'),
  playerDirectLink: document.getElementById('player-direct-link'),
  playerShareBtn: document.getElementById('player-share-btn'),
  playerNextRandomBtn: document.getElementById('player-next-random-btn'),
  playerTheaterBtn: document.getElementById('player-theater-btn'),
  playerPanicBtn: document.getElementById('player-panic-btn'),
  playerFullscreenBtn: document.getElementById('player-fullscreen-btn'),
  playerRecentBar: document.getElementById('player-recent-bar'),
  playerRecentList: document.getElementById('player-recent-list'),
  playerClockLabel: document.getElementById('player-clock-label'),
  playerFocusBtn: document.getElementById('player-focus-btn'),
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
  heroResumeLastBtn: document.getElementById('hero-resume-last-btn'),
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
  savedPagination: document.getElementById('saved-pagination'),
  clearSavedBtn: document.getElementById('clear-saved-btn'),
  catalogSection: document.getElementById('catalog-section'),
  catalogRandomBtn: document.getElementById('catalog-random-btn'),
  catalogDeleteAllBtn: document.getElementById('catalog-delete-all-btn'),
  catalogHeading: document.getElementById('catalog-heading'),
  searchInput: document.getElementById('search-input'),
  categoryTabs: document.querySelectorAll('.cat-tab'),
  catalogSortSelect: document.getElementById('catalog-sort-select'),
  catalogClearFiltersBtn: document.getElementById('catalog-clear-filters-btn'),
  resultsCount: document.getElementById('results-count'),
  catalogStatus: document.getElementById('catalog-status'),
  gamesGrid: document.getElementById('games-grid'),
  catalogSavedPagination: document.getElementById('catalog-saved-pagination'),
  catalogLoadMoreWrap: document.getElementById('catalog-load-more-wrap'),
  catalogLoadMoreBtn: document.getElementById('catalog-load-more-btn'),
  catalogShowingCount: document.getElementById('catalog-showing-count'),
  catalogScrollSentinel: document.getElementById('catalog-scroll-sentinel'),
  footerToolsBtn: document.getElementById('footer-tools-btn'),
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
  headerProfileWrap: document.getElementById('header-profile-wrap'),
  headerProfileBtn: document.getElementById('header-profile-btn'),
  headerProfileAvatar: document.getElementById('header-profile-avatar'),
  headerUsernameBadge: document.getElementById('header-username-badge'),
  profileDropdownMenu: document.getElementById('profile-dropdown-menu'),
  profileMenuAvatar: document.getElementById('profile-menu-avatar'),
  profileMenuName: document.getElementById('profile-menu-name'),
  profileMenuSub: document.getElementById('profile-menu-sub'),
  profileMenuSettingsBtn: document.getElementById('profile-menu-settings-btn'),
  signoutBtn: document.getElementById('signout-btn'),
  accountModal: document.getElementById('account-modal'),
  accountModalTitle: document.getElementById('account-modal-title'),
  accountModalSubtitle: document.getElementById('account-modal-subtitle'),
  accountTabSignup: document.getElementById('account-tab-signup'),
  accountTabSignin: document.getElementById('account-tab-signin'),
  accountForm: document.getElementById('account-form'),
  accountFirstnameField: document.getElementById('account-firstname-field'),
  accountFirstnameInput: document.getElementById('account-firstname-input'),
  accountUsernameInput: document.getElementById('account-username-input'),
  accountPasswordInput: document.getElementById('account-password-input'),
  accountErrorBox: document.getElementById('account-error-box'),
  accountCancelBtn: document.getElementById('account-cancel-btn'),
  accountSubmitBtn: document.getElementById('account-submit-btn'),
  requiredFirstnameModal: document.getElementById('required-firstname-modal'),
  requiredFirstnameAccountLabel: document.getElementById('required-firstname-account-label'),
  requiredFirstnameForm: document.getElementById('required-firstname-form'),
  requiredFirstnameInput: document.getElementById('required-firstname-input'),
  requiredFirstnameError: document.getElementById('required-firstname-error'),
  requiredFirstnameSignoutBtn: document.getElementById('required-firstname-signout-btn'),
  requiredFirstnameSubmitBtn: document.getElementById('required-firstname-submit-btn'),
  openAdminPanelBtn: document.getElementById('open-admin-panel-btn'),
  openAdminPanelLabel: document.getElementById('open-admin-panel-label'),
  adminPanelNotifBadge: document.getElementById('admin-panel-notif-badge'),
  panelPinModal: document.getElementById('panel-pin-modal'),
  panelPinModalTitle: document.getElementById('panel-pin-modal-title'),
  panelPinModalSubtitle: document.getElementById('panel-pin-modal-subtitle'),
  panelPinUnlockForm: document.getElementById('panel-pin-unlock-form'),
  panelPinUnlockInput: document.getElementById('panel-pin-unlock-input'),
  panelPinUnlockError: document.getElementById('panel-pin-unlock-error'),
  panelPinUnlockCancelBtn: document.getElementById('panel-pin-unlock-cancel-btn'),
  panelPinUnlockSubmitBtn: document.getElementById('panel-pin-unlock-submit-btn'),
  adminPanelModal: document.getElementById('admin-panel-modal'),
  adminPanelTitle: document.getElementById('admin-panel-title'),
  adminRoleBadge: document.getElementById('admin-role-badge'),
  adminPanelSubtitle: document.getElementById('admin-panel-subtitle'),
  adminAccountCount: document.getElementById('admin-account-count'),
  adminMarkReadBtn: document.getElementById('admin-mark-read-btn'),
  adminRefreshBtn: document.getElementById('admin-refresh-btn'),
  adminCloseBtn: document.getElementById('admin-close-btn'),
  adminPinSetupNudge: document.getElementById('admin-pin-setup-nudge'),
  adminPinNudgeBtn: document.getElementById('admin-pin-nudge-btn'),
  adminStatAccounts: document.getElementById('admin-stat-accounts'),
  adminStatRequests: document.getElementById('admin-stat-requests'),
  adminStatReports: document.getElementById('admin-stat-reports'),
  adminStatModerated: document.getElementById('admin-stat-moderated'),
  adminTabAccounts: document.getElementById('admin-tab-accounts'),
  adminTabRequests: document.getElementById('admin-tab-requests'),
  adminTabSuggestions: document.getElementById('admin-tab-suggestions'),
  adminTabMessages: document.getElementById('admin-tab-messages'),
  adminTabTools: document.getElementById('admin-tab-tools'),
  adminTabPin: document.getElementById('admin-tab-pin'),
  adminSearchInput: document.getElementById('admin-search-input'),
  adminStatusBox: document.getElementById('admin-status-box'),
  adminAccountsView: document.getElementById('admin-accounts-view'),
  adminAccountsList: document.getElementById('admin-accounts-list'),
  adminAccountInspector: document.getElementById('admin-account-inspector'),
  adminRequestsView: document.getElementById('admin-requests-view'),
  adminSuggestionsView: document.getElementById('admin-suggestions-view'),
  adminMessagesView: document.getElementById('admin-messages-view'),
  adminChatPartnerLabel: document.getElementById('admin-chat-partner-label'),
  adminChatClearBtn: document.getElementById('admin-chat-clear-btn'),
  adminMessagesList: document.getElementById('admin-messages-list'),
  adminMessageForm: document.getElementById('admin-message-form'),
  adminMessageInput: document.getElementById('admin-message-input'),
  adminMessageSendBtn: document.getElementById('admin-message-send-btn'),
  adminToolsView: document.getElementById('admin-tools-view'),
  adminPinView: document.getElementById('admin-pin-view'),
  adminAnnounceStatusBadge: document.getElementById('admin-announce-status-badge'),
  adminAnnounceEnabled: document.getElementById('admin-announce-enabled'),
  adminAnnounceTitle: document.getElementById('admin-announce-title'),
  adminAnnounceTone: document.getElementById('admin-announce-tone'),
  adminAnnounceMessage: document.getElementById('admin-announce-message'),
  adminAnnounceFeedback: document.getElementById('admin-announce-feedback'),
  adminAnnouncePreviewBtn: document.getElementById('admin-announce-preview-btn'),
  adminAnnounceClearInputsBtn: document.getElementById('admin-announce-clear-inputs-btn'),
  adminAnnounceClearBtn: document.getElementById('admin-announce-clear-btn'),
  adminAnnounceSaveBtn: document.getElementById('admin-announce-save-btn'),
  adminSpotlightSearch: document.getElementById('admin-spotlight-search'),
  adminSpotlightSelect: document.getElementById('admin-spotlight-select'),
  adminSpotlightTagline: document.getElementById('admin-spotlight-tagline'),
  adminSpotlightExpiresInput: document.getElementById('admin-spotlight-expires-input'),
  adminSpotlightClearInputsBtn: document.getElementById('admin-spotlight-clear-inputs-btn'),
  adminSpotlightClearBtn: document.getElementById('admin-spotlight-clear-btn'),
  adminSpotlightSaveBtn: document.getElementById('admin-spotlight-save-btn'),
  adminSpotlightsList: document.getElementById('admin-spotlights-list'),
  adminSpotlightFeedback: document.getElementById('admin-spotlight-feedback'),
  adminDisabledGamesCount: document.getElementById('admin-disabled-games-count'),
  adminDisabledGamesChips: document.getElementById('admin-disabled-games-chips'),
  adminGameToggleSearch: document.getElementById('admin-game-toggle-search'),
  adminGameToggleResults: document.getElementById('admin-game-toggle-results'),
  adminGameToggleFeedback: document.getElementById('admin-game-toggle-feedback'),
  adminMaintenanceCard: document.getElementById('admin-maintenance-card'),
  adminMaintenanceEnabled: document.getElementById('admin-maintenance-enabled'),
  adminMaintenanceMessage: document.getElementById('admin-maintenance-message'),
  adminMaintenanceSaveBtn: document.getElementById('admin-maintenance-save-btn'),
  adminMaintenanceFeedback: document.getElementById('admin-maintenance-feedback'),
  adminOwnerStaffCard: document.getElementById('admin-owner-staff-card'),
  adminMatthewPinStatus: document.getElementById('admin-matthew-pin-status'),
  adminResetMatthewPinBtn: document.getElementById('admin-reset-matthew-pin-btn'),
  adminExportAccountsBtn: document.getElementById('admin-export-accounts-btn'),
  adminExportReportsBtn: document.getElementById('admin-export-reports-btn'),
  adminClearLogsBtn: document.getElementById('admin-clear-logs-btn'),
  adminStaffLogList: document.getElementById('admin-staff-log-list'),
  adminDeletedLogList: document.getElementById('admin-deleted-log-list'),
  panelPinStatusText: document.getElementById('panel-pin-status-text'),
  panelPinStatusBadge: document.getElementById('panel-pin-status-badge'),
  panelPinSettingsForm: document.getElementById('panel-pin-settings-form'),
  panelPinNewInput: document.getElementById('panel-pin-new-input'),
  panelPinConfirmInput: document.getElementById('panel-pin-confirm-input'),
  panelPinSettingsFeedback: document.getElementById('panel-pin-settings-feedback'),
  panelPinRemoveBtn: document.getElementById('panel-pin-remove-btn'),
  panelPinSaveBtn: document.getElementById('panel-pin-save-btn'),
  siteAnnouncementModal: document.getElementById('site-announcement-modal'),
  siteAnnouncementModalCard: document.getElementById('site-announcement-modal-card'),
  siteAnnouncementModalBadge: document.getElementById('site-announcement-modal-badge'),
  siteAnnouncementModalTitle: document.getElementById('site-announcement-modal-title'),
  siteAnnouncementModalBody: document.getElementById('site-announcement-modal-body'),
  siteAnnouncementModalMeta: document.getElementById('site-announcement-modal-meta'),
  siteAnnouncementModalCloseBtn: document.getElementById('site-announcement-modal-close-btn'),
  siteAnnouncementModalOkBtn: document.getElementById('site-announcement-modal-ok-btn'),
  siteMaintenanceBanner: document.getElementById('site-maintenance-banner'),
  siteMaintenanceMessage: document.getElementById('site-maintenance-message'),
  userSettingsModal: document.getElementById('user-settings-modal'),
  userSettingsCloseBtn: document.getElementById('user-settings-close-btn'),
  settingsCurrentAvatar: document.getElementById('settings-current-avatar'),
  settingsProfileUsername: document.getElementById('settings-profile-username'),
  settingsProfileRole: document.getElementById('settings-profile-role'),
  settingsProfileFirstname: document.getElementById('settings-profile-firstname'),
  avatarPickerStage: document.getElementById('avatar-picker-stage'),
  avatarFileInput: document.getElementById('avatar-file-input'),
  avatarChooseBtn: document.getElementById('avatar-choose-btn'),
  avatarRemoveBtn: document.getElementById('avatar-remove-btn'),
  avatarErrorBox: document.getElementById('avatar-error-box'),
  avatarEditorShell: document.getElementById('avatar-editor-shell'),
  avatarStepTabCrop: document.getElementById('avatar-step-tab-crop'),
  avatarStepTabReview: document.getElementById('avatar-step-tab-review'),
  avatarCropStage: document.getElementById('avatar-crop-stage'),
  avatarCropCanvas: document.getElementById('avatar-crop-canvas'),
  avatarScaleInput: document.getElementById('avatar-scale-input'),
  avatarScaleValue: document.getElementById('avatar-scale-value'),
  avatarCropResetBtn: document.getElementById('avatar-crop-reset-btn'),
  avatarCropCancelBtn: document.getElementById('avatar-crop-cancel-btn'),
  avatarCropNextBtn: document.getElementById('avatar-crop-next-btn'),
  avatarReviewStage: document.getElementById('avatar-review-stage'),
  avatarReviewImgLg: document.getElementById('avatar-review-img-lg'),
  avatarReviewImgSm: document.getElementById('avatar-review-img-sm'),
  avatarReviewNamePreview: document.getElementById('avatar-review-name-preview'),
  avatarReviewFeedback: document.getElementById('avatar-review-feedback'),
  avatarReviewBackBtn: document.getElementById('avatar-review-back-btn'),
  avatarReviewCancelBtn: document.getElementById('avatar-review-cancel-btn'),
  avatarConfirmSaveBtn: document.getElementById('avatar-confirm-save-btn'),
  settingsFirstnameForm: document.getElementById('settings-firstname-form'),
  settingsFirstnameInput: document.getElementById('settings-firstname-input'),
  settingsFirstnameSaveBtn: document.getElementById('settings-firstname-save-btn'),
  settingsFirstnameFeedback: document.getElementById('settings-firstname-feedback'),
  settingBgVideoToggle: document.getElementById('setting-bg-video-toggle'),
  settingCompactGridToggle: document.getElementById('setting-compact-grid-toggle'),
  settingPauseCarouselToggle: document.getElementById('setting-pause-carousel-toggle'),
  settingShowSavedStripToggle: document.getElementById('setting-show-saved-strip-toggle'),
  settingsStatPlaytime: document.getElementById('settings-stat-playtime'),
  settingsStatPlayed: document.getElementById('settings-stat-played'),
  settingsStatFavs: document.getElementById('settings-stat-favs'),
  settingsStatTopGame: document.getElementById('settings-stat-top-game'),
  settingsExportBackupBtn: document.getElementById('settings-export-backup-btn'),
  settingsImportBackupBtn: document.getElementById('settings-import-backup-btn'),
  settingsImportBackupInput: document.getElementById('settings-import-backup-input'),
  settingsBackupFeedback: document.getElementById('settings-backup-feedback'),
  settingsWhatsnewBtn: document.getElementById('settings-whatsnew-btn'),
  settingsTourBtn: document.getElementById('settings-tour-btn'),
  settingsSignoutBtn: document.getElementById('settings-signout-btn'),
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
  walkthroughToastTitle: document.getElementById('walkthrough-toast-title'),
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
  cloakShortcutsModal: document.getElementById('cloak-shortcuts-modal'),
  cloakShortcutsCloseBtn: document.getElementById('cloak-shortcuts-close-btn'),
  cloakPresetBtns: document.querySelectorAll('.cloak-preset-btn'),
  cloakTriggerHideBtn: document.getElementById('cloak-trigger-hide-btn'),
  quickHideOverlay: document.getElementById('quick-hide-overlay'),
  quickHideReturnBtn: document.getElementById('quick-hide-return-btn'),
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

  try {
    const prefsRaw = localStorage.getItem(STORAGE_USER_PREFS_KEY);
    if (prefsRaw) {
      const parsedPrefs = JSON.parse(prefsRaw);
      if (parsedPrefs && typeof parsedPrefs === 'object') {
        const validSorts = new Set(['default', 'newest', 'az', 'recent', 'most-played', 'favorites']);
        state.prefs = {
          animatedWallpaper: parsedPrefs.animatedWallpaper !== false,
          compactGrid: Boolean(parsedPrefs.compactGrid),
          pauseCarousel: Boolean(parsedPrefs.pauseCarousel),
          showSavedStrip: parsedPrefs.showSavedStrip !== false,
          catalogSort: validSorts.has(parsedPrefs.catalogSort) ? parsedPrefs.catalogSort : 'default',
          theaterMode: Boolean(parsedPrefs.theaterMode),
        };
      }
    }
  } catch {
    // Use defaults
  }
}

function saveUserPrefs() {
  try {
    localStorage.setItem(STORAGE_USER_PREFS_KEY, JSON.stringify(state.prefs));
  } catch {
    // Ignore storage quota issues
  }
}

function applyUserPrefsToUI({ rerenderCatalog = false } = {}) {
  const { animatedWallpaper, compactGrid, pauseCarousel } = state.prefs;

  if (els.wallpaperVideo) {
    els.wallpaperVideo.classList.toggle('is-visible', animatedWallpaper);
    if (!animatedWallpaper) {
      setWallpaperPaused(true);
    } else if (!state.activeGameId && state.heroInView && !document.hidden) {
      setWallpaperPaused(false);
    }
  }

  state.featuredPaused = Boolean(pauseCarousel);
  if (pauseCarousel) {
    stopFeaturedAutoScroll();
    restartFeaturedProgressBar();
  } else if (!state.activeGameId && state.heroInView && !document.hidden) {
    startFeaturedAutoScroll();
  }

  if (els.gamesGrid) {
    els.gamesGrid.className = compactGrid
      ? 'mt-5 sm:mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5'
      : 'mt-5 sm:mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6';
  }

  if (els.settingBgVideoToggle) els.settingBgVideoToggle.checked = animatedWallpaper;
  if (els.settingCompactGridToggle) els.settingCompactGridToggle.checked = compactGrid;
  if (els.settingPauseCarouselToggle) els.settingPauseCarouselToggle.checked = pauseCarousel;
  if (els.settingShowSavedStripToggle) els.settingShowSavedStripToggle.checked = state.prefs.showSavedStrip;
  if (els.catalogSortSelect) els.catalogSortSelect.value = state.prefs.catalogSort || 'default';
  applyTheaterModeUI();

  if (rerenderCatalog) {
    renderCatalog();
  }
}

function applyTheaterModeUI() {
  const active = Boolean(state.prefs.theaterMode);
  if (els.playerSection) {
    els.playerSection.classList.toggle('is-theater-mode', active);
  }
  if (els.playerTheaterBtn) {
    els.playerTheaterBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    els.playerTheaterBtn.textContent = active ? 'Standard View' : 'Theater';
    els.playerTheaterBtn.className = active
      ? 'min-h-[38px] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'min-h-[38px] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';
  }
}

function toggleTheaterMode() {
  state.prefs.theaterMode = !state.prefs.theaterMode;
  saveUserPrefs();
  applyTheaterModeUI();
  els.playerTheaterBtn?.blur();
}

function syncCloakPresetButtonsUI() {
  const activePreset = getSavedCloakPresetId();
  if (!els.cloakPresetBtns) return;
  els.cloakPresetBtns.forEach((btn) => {
    const isCurrent = btn.dataset.cloakPreset === activePreset;
    btn.className = isCurrent
      ? 'cloak-preset-btn px-3 py-2 text-xs font-bold rounded-lg border border-amber-400 bg-amber-400/15 text-amber-200 cursor-pointer text-left'
      : 'cloak-preset-btn px-3 py-2 text-xs font-semibold rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400 cursor-pointer text-left';
  });
}

function openCloakShortcutsModal() {
  if (!els.cloakShortcutsModal) return;
  syncCloakPresetButtonsUI();
  els.cloakShortcutsModal.classList.remove('hidden');
}

function closeCloakShortcutsModal() {
  if (els.cloakShortcutsModal) {
    els.cloakShortcutsModal.classList.add('hidden');
  }
}

function isQuickHideOpen() {
  return Boolean(els.quickHideOverlay && !els.quickHideOverlay.classList.contains('hidden'));
}

function setQuickHideOverlay(enabled) {
  if (!els.quickHideOverlay) return;
  const show = Boolean(enabled);
  if (show) {
    closeCloakShortcutsModal();
    if (state.activeGameId) {
      closePlayerAndReturnHome();
    }
    els.quickHideOverlay.classList.remove('hidden');
  } else {
    els.quickHideOverlay.classList.add('hidden');
  }
}

function updatePlayerClockLabel() {
  if (!els.playerClockLabel) return;
  try {
    const nowText = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    els.playerClockLabel.textContent = nowText;
  } catch {
    els.playerClockLabel.textContent = '';
  }
}

function renderPlayerRecentBar() {
  if (!els.playerRecentBar || !els.playerRecentList) return;
  const recentIds = Object.entries(state.saves)
    .sort(([, a], [, b]) => (b?.savedAt || 0) - (a?.savedAt || 0))
    .map(([id]) => id)
    .filter((id) => {
      const g = getGameById(id);
      return Boolean(g && !isGameDisabled(id));
    })
    .slice(0, 6);

  els.playerRecentList.replaceChildren();
  if (recentIds.length < 2) {
    els.playerRecentBar.classList.add('hidden');
    return;
  }

  recentIds.forEach((id) => {
    const game = getGameById(id);
    if (!game) return;
    const isCurrent = id === state.activeGameId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = game.title;
    btn.className = isCurrent
      ? 'px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-amber-400 rounded-md whitespace-nowrap cursor-default'
      : 'px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 hover:text-amber-300 border border-slate-700 rounded-md whitespace-nowrap cursor-pointer transition-colors';
    if (!isCurrent) {
      btn.addEventListener('click', () => launchGame(game.id));
    }
    els.playerRecentList.appendChild(btn);
  });
  els.playerRecentBar.classList.remove('hidden');
  refreshOverflowSliders(els.playerRecentBar);
}

function updateUrlGameParam(gameId) {
  try {
    const url = new URL(window.location.href);
    if (gameId) {
      url.searchParams.set('game', gameId);
    } else {
      url.searchParams.delete('game');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history restrictions
  }
}

function focusActiveGameIframe() {
  const iframeEl = els.iframeStage ? els.iframeStage.querySelector('iframe') : null;
  if (!iframeEl) return;
  try {
    els.iframeStage.scrollIntoView({ behavior: 'smooth', block: 'center' });
    iframeEl.focus();
  } catch {
    // Ignore cross-origin focus errors
  }
}

function launchNextCategoryGame() {
  if (state.games.length === 0) return;
  const current = state.activeGameId ? getGameById(state.activeGameId) : null;
  const sameCatPool = current
    ? state.games.filter((g) => g.id !== current.id && g.category === current.category && !isGameDisabled(g.id))
    : [];
  const fallbackPool = state.games.filter((g) => g.id !== state.activeGameId && !isGameDisabled(g.id));
  const pool = sameCatPool.length > 0 ? sameCatPool : fallbackPool;
  if (pool.length === 0) return;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  launchGame(picked.id);
}

function launchRandomInActiveCategory() {
  if (state.games.length === 0) return;
  const filtered = getFilteredGames().filter((g) => !isGameDisabled(g.id) && g.id !== state.activeGameId);
  const pool = filtered.length > 0 ? filtered : state.games.filter((g) => !isGameDisabled(g.id));
  if (pool.length === 0) return;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  launchGame(picked.id);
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
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  }
  teardownActiveIframe();
  state.activeGameId = null;
  state.inGameSuggestions = [];
  updateUrlGameParam('');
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

function escapeSvgText(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getGamePalette(category) {
  switch (String(category || '').toLowerCase()) {
    case 'apps':
      return { bg1: '#0c4a6e', bg2: '#0f172a', accent: '#38bdf8' };
    case 'sports':
      return { bg1: '#064e3b', bg2: '#0f172a', accent: '#34d399' };
    case 'action':
      return { bg1: '#7c2d12', bg2: '#0f172a', accent: '#fb923c' };
    case 'horror':
      return { bg1: '#4c0519', bg2: '#09090b', accent: '#f43f5e' };
    case 'racing':
      return { bg1: '#1e3a8a', bg2: '#0f172a', accent: '#38bdf8' };
    case 'idle':
      return { bg1: '#4c1d95', bg2: '#0f172a', accent: '#c084fc' };
    default:
      return { bg1: '#78350f', bg2: '#0f172a', accent: '#fbbf24' };
  }
}

function buildFallbackGameCoverDataUrl(game) {
  const title = (game && game.title) ? String(game.title).trim() : 'Game';
  const category = (game && game.category) ? String(game.category).trim() : 'Arcade';
  const { bg1, bg2, accent } = getGamePalette(category);
  const words = title.split(/\s+/).filter(Boolean);
  const monogram = (words.length >= 2 ? words[0][0] + words[1][0] : title.slice(0, 2)).toUpperCase();
  const safeTitle = escapeSvgText(title.length > 22 ? `${title.slice(0, 20)}...` : title);
  const safeCategory = escapeSvgText(category.toUpperCase());
  const safeMonogram = escapeSvgText(monogram);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 256" width="320" height="256">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="256" rx="16" fill="url(#g)"/>
    <circle cx="160" cy="108" r="68" fill="${accent}" fill-opacity="0.14"/>
    <circle cx="160" cy="108" r="46" fill="#020617" fill-opacity="0.72" stroke="${accent}" stroke-width="3"/>
    <text x="160" y="121" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="34" font-weight="800" fill="${accent}">${safeMonogram}</text>
    <rect x="110" y="20" width="100" height="22" rx="11" fill="#020617" fill-opacity="0.65" stroke="${accent}" stroke-opacity="0.45"/>
    <text x="160" y="35" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="10" font-weight="700" letter-spacing="1.2" fill="${accent}">${safeCategory}</text>
    <text x="160" y="202" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="20" font-weight="700" fill="#f8fafc">${safeTitle}</text>
    <text x="160" y="226" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="600" fill="#94a3b8">PLAY NOW</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

async function clearStaleLocalAssetCaches() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.includes('local-games-assets') && !k.includes('v3'))
          .map((k) => caches.delete(k))
      );
    }
  } catch {
    // Ignore CacheStorage restrictions
  }
}

function attachResilientGameImage(img, game, { fallbackClassName } = {}) {
  const resolved = game && game.thumbnail ? resolveAssetUrl(game.thumbnail) : '';
  if (!resolved) {
    img.src = buildFallbackGameCoverDataUrl(game);
    if (fallbackClassName) img.className = fallbackClassName;
    return;
  }

  img.referrerPolicy = 'no-referrer';
  img.dataset.imgAttempt = '0';

  img.addEventListener('error', async () => {
    const attempt = Number(img.dataset.imgAttempt || '0');
    if (attempt === 0) {
      img.dataset.imgAttempt = '1';
      if (resolved.startsWith('./') || resolved.startsWith('/')) {
        await clearStaleLocalAssetCaches();
      } else {
        img.referrerPolicy = '';
      }
      const sep = resolved.includes('?') ? '&' : '?';
      img.src = `${resolved}${sep}_imgfix=${Date.now()}`;
      return;
    }

    if (attempt === 1) {
      img.dataset.imgAttempt = '2';
      img.referrerPolicy = '';
      if (fallbackClassName) img.className = fallbackClassName;
      img.src = buildFallbackGameCoverDataUrl(game);
    }
  });

  img.src = resolved;
}

function buildThumbnailContainer(game) {
  const wrapper = document.createElement('div');
  wrapper.className =
    'relative aspect-[5/4] w-full overflow-hidden bg-slate-950/95 border-b border-slate-800/80 flex items-center justify-center';

  const img = document.createElement('img');
  img.alt = `${game.title} official logo`;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.className = 'game-card-thumb h-full w-full object-contain p-1.5';
  attachResilientGameImage(img, game, {
    fallbackClassName: 'game-card-thumb h-full w-full object-cover',
  });
  wrapper.appendChild(img);
  return wrapper;
}

function getFilteredGames() {
  const query = state.searchQuery.trim().toLowerCase();

  const list = state.games.filter((game) => {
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

  const sortMode = (state.prefs && state.prefs.catalogSort) || 'default';
  if (sortMode === 'newest') {
    return [...list].reverse();
  }
  if (sortMode === 'az') {
    return [...list].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  }
  if (sortMode === 'recent') {
    return [...list].sort((a, b) => {
      const ta = (state.saves[a.id] && state.saves[a.id].savedAt) || 0;
      const tb = (state.saves[b.id] && state.saves[b.id].savedAt) || 0;
      return tb - ta;
    });
  }
  if (sortMode === 'most-played') {
    return [...list].sort((a, b) => {
      const pa = (state.saves[a.id] && state.saves[a.id].playSeconds) || 0;
      const pb = (state.saves[b.id] && state.saves[b.id].playSeconds) || 0;
      return pb - pa;
    });
  }
  if (sortMode === 'favorites') {
    return [...list].sort((a, b) => {
      const fa = state.favorites.has(a.id) ? 1 : 0;
      const fb = state.favorites.has(b.id) ? 1 : 0;
      return fb - fa;
    });
  }
  return list;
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

function isGameDisabled(gameId) {
  return Boolean(
    gameId &&
      state.siteSettings &&
      state.siteSettings.disabledSet instanceof Set &&
      state.siteSettings.disabledSet.has(gameId)
  );
}

function isBlockedByMaintenance() {
  return Boolean(state.siteSettings && state.siteSettings.maintenanceMode && !hasStaffPanelAccess());
}

function getActiveSpotlights(nowMs = Date.now()) {
  const list = Array.isArray(state.siteSettings && state.siteSettings.spotlights)
    ? state.siteSettings.spotlights
    : [];
  return list.filter((sp) => sp && sp.gameId && (!sp.expiresAtMs || sp.expiresAtMs > nowMs));
}

function getFeaturedGames() {
  const picked = [];
  const usedIds = new Set();
  const activeSpotlights = getActiveSpotlights();

  activeSpotlights.forEach((sp) => {
    if (!sp || !sp.gameId || isGameDisabled(sp.gameId) || usedIds.has(sp.gameId)) return;
    const spotlightMatch = state.games.find((g) => g.id === sp.gameId);
    if (spotlightMatch) {
      picked.push(spotlightMatch);
      usedIds.add(spotlightMatch.id);
    }
  });

  FEATURED_GAME_IDS.forEach((id) => {
    const match = state.games.find((g) => g.id === id);
    if (match && !usedIds.has(match.id) && !isGameDisabled(match.id)) {
      picked.push(match);
      usedIds.add(match.id);
    }
  });

  if (picked.length === 0) {
    for (const game of state.games) {
      if (!usedIds.has(game.id) && !isGameDisabled(game.id)) {
        picked.push(game);
        usedIds.add(game.id);
        if (picked.length >= 5) break;
      }
    }
  }

  if (picked.length === 0) {
    for (const game of state.games.slice(0, 5)) {
      picked.push(game);
    }
  }

  return picked;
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

function createFeaturedSlideElement(game, activeSpotlights = getActiveSpotlights()) {
  const slide = document.createElement('div');
  slide.className = 'featured-slide relative w-full h-full shrink-0 flex items-center justify-center group';

  const img = document.createElement('img');
  img.alt = `${game.title} featured game logo`;
  img.className = 'featured-slide-img h-full w-full max-h-[260px] object-contain p-5 pb-16 bg-slate-900/70';
  attachResilientGameImage(img, game);
  slide.appendChild(img);

  const overlay = document.createElement('div');
  overlay.className =
    'pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent';

  const infoBar = document.createElement('div');
  infoBar.className = 'absolute inset-x-0 bottom-0 p-5 flex flex-wrap items-end justify-between gap-4';

  const textWrap = document.createElement('div');
  const kicker = document.createElement('p');
  kicker.className = 'featured-slide-kicker text-xs font-medium text-amber-400';
  const matchedSpotlight = activeSpotlights.find((sp) => sp.gameId === game.id) || null;
  if (matchedSpotlight && matchedSpotlight.tagline) {
    kicker.textContent = `Staff Spotlight · ${matchedSpotlight.tagline} · ${game.category}`;
  } else if (matchedSpotlight) {
    kicker.textContent = `Staff Spotlight · ${game.category}`;
  } else {
    kicker.textContent = `Featured Pick · ${game.category}`;
  }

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

  // Append a clone of the 1st slide at the end so sliding past the last featured game glides seamlessly back to #1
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

function syncHeroResumeLastButton() {
  if (!els.heroResumeLastBtn) return;
  const latestEntry = Object.entries(state.saves)
    .sort(([, a], [, b]) => (b?.savedAt || 0) - (a?.savedAt || 0))
    .find(([id]) => {
      const g = getGameById(id);
      return Boolean(g && !isGameDisabled(id));
    });
  if (!latestEntry) {
    els.heroResumeLastBtn.classList.add('hidden');
    delete els.heroResumeLastBtn.dataset.gameId;
    return;
  }
  const latestGame = getGameById(latestEntry[0]);
  if (!latestGame) {
    els.heroResumeLastBtn.classList.add('hidden');
    return;
  }
  els.heroResumeLastBtn.dataset.gameId = latestGame.id;
  els.heroResumeLastBtn.textContent = `Resume ${latestGame.title}`;
  els.heroResumeLastBtn.classList.remove('hidden');
}

function updateStats() {
  pulseStatEl(els.statTotalGames, state.games.length);
  pulseStatEl(els.statFavoritesCount, state.favorites.size);
  pulseStatEl(els.statSavedCount, Object.keys(state.saves).length);
  syncHeroResumeLastButton();
  syncHeroFeaturedCta(false);
}

function updateTabsUI() {
  if (els.catalogHeading) {
    if (state.activeCategory === 'All') els.catalogHeading.textContent = 'All Games & Apps';
    else if (state.activeCategory === 'Apps') els.catalogHeading.textContent = 'Online Apps';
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

function buildPaginationModel(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    pages.push('ellipsis-left');
  }
  for (let p = windowStart; p <= windowEnd; p += 1) {
    pages.push(p);
  }
  if (windowEnd < totalPages - 1) {
    pages.push('ellipsis-right');
  }
  pages.push(totalPages);
  return pages;
}

function renderPaginationControls(
  containerEl,
  { currentPage, totalPages, totalItems, itemLabel = 'saved games', onPageChange }
) {
  if (!containerEl) return;
  containerEl.replaceChildren();
  if (totalPages <= 1 || totalItems <= 0) {
    containerEl.classList.add('hidden');
    return;
  }

  containerEl.classList.remove('hidden');

  const summary = document.createElement('p');
  summary.className = 'text-xs font-mono text-slate-400 tabular-nums';
  summary.textContent = `Page ${currentPage} of ${totalPages} · ${totalItems} ${itemLabel}`;

  const controlsWrap = document.createElement('div');
  controlsWrap.className = 'pg-slider-wrap max-w-full';

  const controls = document.createElement('div');
  controls.className = 'flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5';
  controls.setAttribute('data-auto-slider', '');
  controls.setAttribute('data-slider-label', 'Scroll saved pages');

  const makeNavButton = (label, targetPage, disabled, ariaLabel) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = disabled;
    btn.textContent = label;
    btn.setAttribute('aria-label', ariaLabel);
    btn.className = disabled
      ? 'px-2.5 py-1.5 text-xs font-semibold text-slate-500 bg-slate-900/60 border border-slate-800 rounded-lg cursor-not-allowed opacity-60'
      : 'btn-tactile px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 hover:text-amber-300 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
    if (!disabled) {
      btn.addEventListener('click', () => onPageChange(targetPage));
    }
    return btn;
  };

  controls.appendChild(
    makeNavButton('Prev', Math.max(1, currentPage - 1), currentPage <= 1, 'Previous page')
  );

  const tokens = buildPaginationModel(currentPage, totalPages);
  tokens.forEach((token) => {
    if (typeof token !== 'number') {
      const dots = document.createElement('span');
      dots.className = 'px-1.5 text-xs font-mono text-slate-500 select-none';
      dots.textContent = '...';
      dots.setAttribute('aria-hidden', 'true');
      controls.appendChild(dots);
      return;
    }

    const isActive = token === currentPage;
    const pageBtn = document.createElement('button');
    pageBtn.type = 'button';
    pageBtn.textContent = String(token);
    pageBtn.setAttribute('aria-label', isActive ? `Current page, page ${token}` : `Go to page ${token}`);
    if (isActive) {
      pageBtn.setAttribute('aria-current', 'page');
      pageBtn.className =
        'min-w-[32px] px-2.5 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 border border-amber-300 rounded-lg shadow-sm tabular-nums cursor-default';
    } else {
      pageBtn.className =
        'btn-tactile min-w-[32px] px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 hover:text-amber-300 rounded-lg tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
      pageBtn.addEventListener('click', () => onPageChange(token));
    }
    controls.appendChild(pageBtn);
  });

  controls.appendChild(
    makeNavButton(
      'Next',
      Math.min(totalPages, currentPage + 1),
      currentPage >= totalPages,
      'Next page'
    )
  );

  controlsWrap.appendChild(controls);
  containerEl.appendChild(summary);
  containerEl.appendChild(controlsWrap);
  refreshOverflowSliders(containerEl);
}

function renderSavedGames() {
  if (state.activeGameId || !state.prefs.showSavedStrip) {
    els.savedGrid.replaceChildren();
    if (els.savedPagination) {
      els.savedPagination.replaceChildren();
      els.savedPagination.classList.add('hidden');
    }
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
    state.savedStripPage = 1;
    els.savedGrid.replaceChildren();
    if (els.savedPagination) {
      els.savedPagination.replaceChildren();
      els.savedPagination.classList.add('hidden');
    }
    els.savedSection.classList.add('hidden');
    return;
  }

  const totalPages = Math.max(1, Math.ceil(entries.length / SAVED_STRIP_PAGE_SIZE));
  state.savedStripPage = Math.min(Math.max(1, Number(state.savedStripPage) || 1), totalPages);
  const startIdx = (state.savedStripPage - 1) * SAVED_STRIP_PAGE_SIZE;
  const pageEntries = entries.slice(startIdx, startIdx + SAVED_STRIP_PAGE_SIZE);

  els.savedSection.classList.remove('hidden');
  els.savedGrid.replaceChildren();
  const fragment = document.createDocumentFragment();

  pageEntries.forEach(({ game, info }, idx) => {
    const card = document.createElement('div');
    card.style.setProperty('--stagger', String(Math.min(idx, 8)));
    card.className =
      'game-card game-card-enter flex flex-col justify-between gap-3 p-4 rounded-xl border border-slate-800/90 bg-slate-900/95 hover:border-amber-400/60';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-3 min-w-0';

    const icon = document.createElement('img');
    icon.alt = game.title;
    icon.loading = 'lazy';
    icon.decoding = 'async';
    icon.className = 'h-12 w-12 rounded-lg object-contain bg-slate-950/90 border border-slate-800 p-1 shrink-0';
    attachResilientGameImage(icon, game, {
      fallbackClassName: 'h-12 w-12 rounded-lg object-cover bg-slate-950/90 border border-slate-800 shrink-0',
    });
    left.appendChild(icon);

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

  renderPaginationControls(els.savedPagination, {
    currentPage: state.savedStripPage,
    totalPages,
    totalItems: entries.length,
    itemLabel: entries.length === 1 ? 'saved game' : 'saved games',
    onPageChange: (nextPage) => {
      state.savedStripPage = nextPage;
      renderSavedGames();
      els.savedSection?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
  });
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
  if (savedInfo) {
    if ((savedInfo.playSeconds || 0) >= 60) {
      metaParts.push(formatDuration(savedInfo.playSeconds));
    } else {
      metaParts.push(`Saved ${formatRelativeTime(savedInfo.savedAt)}`);
    }
  }
  if (isFav) metaParts.push('Favorite');
  return metaParts.join(' · ');
}

function createCatalogCardElement(game, idxInBatch) {
  const isPlaying = state.activeGameId === game.id;
  const isFav = state.favorites.has(game.id);
  const savedInfo = state.saves[game.id];
  const disabledGame = isGameDisabled(game.id);
  const staffUser = hasStaffPanelAccess();

  const card = document.createElement('article');
  card.dataset.gameId = game.id;
  const useEnterAnim = idxInBatch < 16;
  if (useEnterAnim) {
    card.style.setProperty('--stagger', String(Math.min(idxInBatch, 8)));
  }
  card.className = `game-card${useEnterAnim ? ' game-card-enter' : ''} group flex flex-col rounded-2xl border ${
    isPlaying
      ? 'border-amber-400'
      : disabledGame
        ? 'border-red-500/40'
        : 'border-slate-800/90 hover:border-amber-400/65'
  } bg-slate-900/95 overflow-hidden`;

  const thumbBtn = document.createElement('button');
  thumbBtn.type = 'button';
  thumbBtn.className =
    'relative block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
  thumbBtn.setAttribute('aria-label', `Play ${game.title}`);
  thumbBtn.appendChild(buildThumbnailContainer(game));
  thumbBtn.addEventListener('click', () => launchGame(game.id));

  const compact = Boolean(state.prefs && state.prefs.compactGrid);
  const body = document.createElement('div');
  body.className = compact
    ? 'flex flex-1 flex-col justify-between p-2.5 sm:p-3.5'
    : 'flex flex-1 flex-col justify-between p-3 sm:p-5';

  const top = document.createElement('div');

  const meta = document.createElement('p');
  meta.className = 'card-meta-line text-[11px] sm:text-xs text-slate-400 truncate';
  meta.textContent = buildCatalogCardMetaText(game, savedInfo, isFav);

  const title = document.createElement('h3');
  title.className = compact
    ? 'mt-1 font-display text-xs sm:text-sm font-bold text-slate-50 leading-snug line-clamp-2 group-hover:text-amber-200 transition-colors'
    : 'mt-1 sm:mt-1.5 font-display text-sm sm:text-lg font-bold text-slate-50 leading-snug line-clamp-2 sm:line-clamp-none group-hover:text-amber-200 transition-colors';
  title.textContent = game.title;

  const desc = document.createElement('p');
  desc.className = compact
    ? 'mt-1 text-[11px] leading-snug text-slate-400 line-clamp-1'
    : 'mt-1.5 sm:mt-2 text-[11px] sm:text-xs leading-relaxed text-slate-400 line-clamp-2';
  desc.textContent = game.description || '';

  top.appendChild(meta);
  if (disabledGame) {
    const maintBadge = document.createElement('span');
    maintBadge.className =
      'mt-1 inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-red-500/15 text-red-300 border border-red-500/35';
    maintBadge.textContent = staffUser ? 'Maintenance (Staff Test)' : 'Under Maintenance';
    top.appendChild(maintBadge);
  }
  top.appendChild(title);
  top.appendChild(desc);

  const footer = document.createElement('div');
  footer.className = compact
    ? 'mt-2.5 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5'
    : 'mt-3.5 sm:mt-5 pt-3 sm:pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 sm:gap-2';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = `card-play-btn btn-tactile min-h-[36px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
    isPlaying
      ? 'bg-emerald-500 text-slate-950'
      : disabledGame && !staffUser
        ? 'bg-slate-800 text-slate-400 border border-slate-700'
        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
  }`;
  playBtn.textContent = isPlaying
    ? 'Playing'
    : disabledGame && !staffUser
      ? 'Maintenance'
      : savedInfo
        ? 'Resume'
        : 'Play';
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
  if (state.activeCategory === 'Saved') {
    els.catalogLoadMoreWrap.classList.add('hidden');
    return;
  }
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
  if (state.activeGameId || state.loading || state.error || state.activeCategory === 'Saved') return;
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

function syncClearFiltersButton() {
  if (!els.catalogClearFiltersBtn) return;
  const hasFilters =
    state.searchQuery.trim().length > 0 ||
    state.activeCategory !== 'All' ||
    Boolean(state.prefs && state.prefs.catalogSort && state.prefs.catalogSort !== 'default');
  els.catalogClearFiltersBtn.classList.toggle('hidden', !hasFilters);
}

function renderCatalog() {
  updateTabsUI();
  updateStats();
  syncClearFiltersButton();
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

  const hideSavedCatalogPagination = () => {
    if (els.catalogSavedPagination) {
      els.catalogSavedPagination.replaceChildren();
      els.catalogSavedPagination.classList.add('hidden');
    }
  };

  if (state.loading) {
    state.filteredGames = [];
    state.renderedCatalogCount = 0;
    els.gamesGrid.replaceChildren();
    hideSavedCatalogPagination();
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
    hideSavedCatalogPagination();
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
  const noun =
    state.activeCategory === 'Apps'
      ? filtered.length === 1
        ? 'app'
        : 'apps'
      : filtered.length === 1
        ? 'title'
        : 'titles';
  els.resultsCount.textContent = `${filtered.length} ${noun}`;

  if (filtered.length === 0) {
    els.gamesGrid.replaceChildren();
    hideSavedCatalogPagination();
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
      state.savedCatalogPage = 1;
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

  if (state.activeCategory === 'Saved') {
    const totalPages = Math.max(1, Math.ceil(filtered.length / SAVED_CATALOG_PAGE_SIZE));
    state.savedCatalogPage = Math.min(Math.max(1, Number(state.savedCatalogPage) || 1), totalPages);
    const start = (state.savedCatalogPage - 1) * SAVED_CATALOG_PAGE_SIZE;
    const end = Math.min(filtered.length, start + SAVED_CATALOG_PAGE_SIZE);
    const fragment = document.createDocumentFragment();
    for (let i = start; i < end; i += 1) {
      fragment.appendChild(createCatalogCardElement(filtered[i], i - start));
    }
    els.gamesGrid.appendChild(fragment);
    state.renderedCatalogCount = filtered.length;
    updateCatalogLoadMoreUI();
    renderPaginationControls(els.catalogSavedPagination, {
      currentPage: state.savedCatalogPage,
      totalPages,
      totalItems: filtered.length,
      itemLabel: filtered.length === 1 ? 'saved game' : 'saved games',
      onPageChange: (nextPage) => {
        state.savedCatalogPage = nextPage;
        renderCatalog();
        els.catalogSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    });
    return;
  }

  hideSavedCatalogPagination();
  appendNextCatalogBatch();
}

function updatePlayerFavoriteButton() {
  if (!state.activeGameId) return;
  const isFav = state.favorites.has(state.activeGameId);
  els.playerFavoriteBtn.textContent = isFav ? 'Saved Favorite' : 'Save Favorite';
  els.playerFavoriteBtn.className = isFav
    ? 'min-h-[38px] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-amber-300 bg-amber-400/10 border border-amber-400/50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
    : 'min-h-[38px] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';
}

function requestStageFullscreen() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  const stage = els.iframeStage;
  const iframeEl = stage ? stage.querySelector('iframe') : null;
  const target = iframeEl || stage;
  if (!target) return;
  const fn =
    target.requestFullscreen ||
    target.webkitRequestFullscreen ||
    target.mozRequestFullScreen ||
    target.msRequestFullscreen;
  if (typeof fn === 'function') {
    Promise.resolve(fn.call(target))
      .then(() => {
        setTimeout(focusActiveGameIframe, 50);
      })
      .catch(() => {
        if (stage && target !== stage && typeof stage.requestFullscreen === 'function') {
          Promise.resolve(stage.requestFullscreen())
            .then(() => setTimeout(focusActiveGameIframe, 50))
            .catch(() => {});
        }
      });
  }
}

function launchGame(gameId, options = {}) {
  const game = state.games.find((g) => g.id === gameId);
  if (!game) return;

  if (isBlockedByMaintenance()) {
    const maintMsg =
      (state.siteSettings && state.siteSettings.maintenanceMessage) ||
      'Games are temporarily paused while the owner updates the site.';
    showToastNotification('Maintenance Mode', maintMsg, 4500);
    return;
  }

  if (isGameDisabled(game.id) && !hasStaffPanelAccess()) {
    showToastNotification(
      'Under Maintenance',
      `${game.title} is temporarily disabled while staff fix it. Please try another game!`,
      4500
    );
    return;
  }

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
  renderPlayerRecentBar();
  updateUrlGameParam(game.id);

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
  refreshOverflowSliders();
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
    if (els.adminPanelModal && !els.adminPanelModal.classList.contains('hidden')) {
      renderAdminToolsView();
    }
    const urlParams = new URLSearchParams(window.location.search);
    const sharedGameId = urlParams.get('game');
    if (sharedGameId && byId.has(sharedGameId) && !isBlockedByMaintenance()) {
      launchGame(sharedGameId);
    } else if (state.walkthrough.startPending && state.games.length > 0) {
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
    state.savedCatalogPage = 1;
    state.searchQuery = '';
    els.searchInput.value = '';
    closePlayerAndReturnHome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.navFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.navFilter || 'All';
      state.savedCatalogPage = 1;
      closePlayerAndReturnHome();
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  els.categoryTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.activeCategory = tab.dataset.category || 'All';
      state.savedCatalogPage = 1;
      closePlayerAndReturnHome();
    });
  });

  els.searchInput.addEventListener('input', (e) => {
    const nextQuery = e.target.value;
    clearTimeout(state.searchDebounceTimer);
    state.searchDebounceTimer = setTimeout(() => {
      state.searchQuery = nextQuery;
      state.savedCatalogPage = 1;
      renderCatalog();
    }, 120);
  });

  if (els.catalogLoadMoreBtn) {
    els.catalogLoadMoreBtn.addEventListener('click', appendNextCatalogBatch);
  }

  els.randomGameBtn.addEventListener('click', launchRandomGame);
  if (els.catalogRandomBtn) {
    els.catalogRandomBtn.addEventListener('click', launchRandomInActiveCategory);
  }

  const launchFeatured = (fullscreen = false) => {
    const featured = getActiveFeaturedGame();
    if (featured) launchGame(featured.id, { fullscreen });
  };
  els.heroPlayFeaturedBtn.addEventListener('click', () => launchFeatured(false));
  if (els.heroResumeLastBtn) {
    els.heroResumeLastBtn.addEventListener('click', () => {
      const targetId = els.heroResumeLastBtn.dataset.gameId;
      if (targetId) launchGame(targetId);
    });
  }
  els.heroFullscreenFeaturedBtn.addEventListener('click', () => launchFeatured(true));

  if (els.openToolsModalBtn) {
    els.openToolsModalBtn.addEventListener('click', openCloakShortcutsModal);
  }
  if (els.footerToolsBtn) {
    els.footerToolsBtn.addEventListener('click', openCloakShortcutsModal);
  }
  if (els.cloakShortcutsCloseBtn) {
    els.cloakShortcutsCloseBtn.addEventListener('click', closeCloakShortcutsModal);
  }
  if (els.cloakShortcutsModal) {
    els.cloakShortcutsModal.addEventListener('click', (e) => {
      if (e.target === els.cloakShortcutsModal) closeCloakShortcutsModal();
    });
  }
  if (els.cloakPresetBtns) {
    els.cloakPresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetId = btn.dataset.cloakPreset || 'default';
        applyTabCloak(presetId, { persist: true });
        syncCloakPresetButtonsUI();
      });
    });
  }
  if (els.cloakTriggerHideBtn) {
    els.cloakTriggerHideBtn.addEventListener('click', () => setQuickHideOverlay(true));
  }
  if (els.quickHideReturnBtn) {
    els.quickHideReturnBtn.addEventListener('click', () => setQuickHideOverlay(false));
  }

  if (els.featuredCarousel) {
    els.featuredCarousel.addEventListener('mouseenter', () => {
      state.featuredPaused = true;
      stopFeaturedAutoScroll();
    });
    els.featuredCarousel.addEventListener('mouseleave', () => {
      state.featuredPaused = Boolean(state.prefs.pauseCarousel);
      startFeaturedAutoScroll();
    });
    els.featuredCarousel.addEventListener('focusin', () => {
      state.featuredPaused = true;
      stopFeaturedAutoScroll();
    });
    els.featuredCarousel.addEventListener('focusout', (e) => {
      if (!els.featuredCarousel.contains(e.relatedTarget)) {
        state.featuredPaused = Boolean(state.prefs.pauseCarousel);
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
  if (els.playerShareBtn) {
    els.playerShareBtn.addEventListener('click', async () => {
      if (!state.activeGameId) return;
      try {
        const shareUrl = new URL(window.location.href);
        shareUrl.searchParams.set('game', state.activeGameId);
        await navigator.clipboard.writeText(shareUrl.toString());
        els.playerShareBtn.textContent = 'Copied Link!';
        setTimeout(() => {
          if (els.playerShareBtn) els.playerShareBtn.textContent = 'Share Link';
        }, 1600);
      } catch {
        els.playerShareBtn.textContent = 'Copy Failed';
      }
    });
  }
  if (els.playerNextRandomBtn) {
    els.playerNextRandomBtn.addEventListener('click', launchNextCategoryGame);
  }
  if (els.playerTheaterBtn) {
    els.playerTheaterBtn.addEventListener('click', toggleTheaterMode);
  }
  if (els.playerPanicBtn) {
    els.playerPanicBtn.addEventListener('click', () => setQuickHideOverlay(true));
  }
  if (els.playerFocusBtn) {
    els.playerFocusBtn.addEventListener('click', focusActiveGameIframe);
  }
  els.playerFullscreenBtn.addEventListener('click', toggleFullscreen);

  if (els.catalogSortSelect) {
    els.catalogSortSelect.addEventListener('change', (e) => {
      state.prefs.catalogSort = e.target.value || 'default';
      state.savedCatalogPage = 1;
      saveUserPrefs();
      renderCatalog();
    });
  }
  if (els.catalogClearFiltersBtn) {
    els.catalogClearFiltersBtn.addEventListener('click', () => {
      state.activeCategory = 'All';
      state.searchQuery = '';
      state.savedCatalogPage = 1;
      state.prefs.catalogSort = 'default';
      if (els.searchInput) els.searchInput.value = '';
      if (els.catalogSortSelect) els.catalogSortSelect.value = 'default';
      saveUserPrefs();
      renderCatalog();
    });
  }

  updatePlayerClockLabel();
  setInterval(updatePlayerClockLabel, 30000);

  const onFsStateChange = () => {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    els.playerFullscreenBtn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    refreshOverflowSliders();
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
  };
  document.addEventListener('fullscreenchange', onFsStateChange);
  document.addEventListener('webkitfullscreenchange', onFsStateChange);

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
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    const isTyping =
      activeTag === 'INPUT' ||
      activeTag === 'TEXTAREA' ||
      activeTag === 'SELECT' ||
      Boolean(document.activeElement && document.activeElement.isContentEditable);

    if (!isTyping && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '`' || e.key === '~')) {
      e.preventDefault();
      setQuickHideOverlay(!isQuickHideOpen());
      return;
    }

    if (e.key === 'Escape') {
      if (isQuickHideOpen()) {
        setQuickHideOverlay(false);
        return;
      }
      if (isRequiredFirstNameModalOpen()) {
        return;
      }
      if (state.walkthrough.active) {
        stopWalkthrough({ skipped: true });
      } else if (els.cloakShortcutsModal && !els.cloakShortcutsModal.classList.contains('hidden')) {
        closeCloakShortcutsModal();
      } else if (isWhatsNewModalOpen()) {
        closeWhatsNewModal();
      } else if (isSiteAnnouncementModalOpen()) {
        closeSiteAnnouncementModal();
      } else if (els.profileDropdownMenu && !els.profileDropdownMenu.classList.contains('hidden')) {
        toggleProfileDropdown(false);
      } else if (els.userSettingsModal && !els.userSettingsModal.classList.contains('hidden') && !state.avatarEditor.busy) {
        closeUserSettingsModal();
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
      } else if (els.panelPinModal && !els.panelPinModal.classList.contains('hidden') && !state.panelPin.busy) {
        closePanelPinModal();
      } else if (els.adminPanelModal && !els.adminPanelModal.classList.contains('hidden')) {
        closeAdminPanel();
      }
      return;
    }

    if (isTyping || e.ctrlKey || e.metaKey || e.altKey || isQuickHideOpen()) return;

    const anyModalOpen = [
      els.deleteConfirmModal,
      els.accountModal,
      els.requiredFirstnameModal,
      els.adminPanelModal,
      els.panelPinModal,
      els.userSettingsModal,
      els.suggestGameModal,
      els.welcomeAccountModal,
      els.walkthroughPromptModal,
      els.installAppModal,
      els.whatsNewModal,
      els.siteAnnouncementModal,
      els.cloakShortcutsModal,
    ].some((m) => m && !m.classList.contains('hidden'));
    if (anyModalOpen || state.walkthrough.active) return;

    if (e.key === '/') {
      e.preventDefault();
      if (state.activeGameId) {
        closePlayerAndReturnHome();
      }
      els.catalogSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      els.searchInput?.focus();
    } else if (e.key === '?') {
      e.preventDefault();
      openCloakShortcutsModal();
    } else if (e.key === 'R' && e.shiftKey) {
      e.preventDefault();
      launchRandomGame();
    } else if (state.activeGameId && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      toggleFullscreen();
    } else if (state.activeGameId && (e.key === 't' || e.key === 'T')) {
      e.preventDefault();
      toggleTheaterMode();
    }
  });

  document.addEventListener('click', (e) => {
    if (
      els.profileDropdownMenu &&
      !els.profileDropdownMenu.classList.contains('hidden') &&
      els.headerProfileWrap &&
      !els.headerProfileWrap.contains(e.target)
    ) {
      toggleProfileDropdown(false);
    }
  });

  if (els.headerProfileBtn) {
    els.headerProfileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleProfileDropdown();
    });
  }
  if (els.profileMenuSettingsBtn) {
    els.profileMenuSettingsBtn.addEventListener('click', () => {
      toggleProfileDropdown(false);
      openUserSettingsModal();
    });
  }
  if (els.userSettingsCloseBtn) {
    els.userSettingsCloseBtn.addEventListener('click', () => {
      if (!state.avatarEditor.busy) closeUserSettingsModal();
    });
  }
  if (els.userSettingsModal) {
    els.userSettingsModal.addEventListener('click', (e) => {
      if (e.target === els.userSettingsModal && !state.avatarEditor.busy) {
        closeUserSettingsModal();
      }
    });
  }
  if (els.avatarChooseBtn && els.avatarFileInput) {
    els.avatarChooseBtn.addEventListener('click', () => {
      if (!state.account.user || state.avatarEditor.busy) return;
      els.avatarFileInput.click();
    });
  }
  if (els.avatarFileInput) {
    els.avatarFileInput.addEventListener('change', handleAvatarFileSelection);
  }
  if (els.avatarRemoveBtn) {
    els.avatarRemoveBtn.addEventListener('click', handleRemoveProfilePictureClick);
  }
  if (els.avatarScaleInput) {
    els.avatarScaleInput.addEventListener('input', (e) => {
      state.avatarEditor.scale = Number(e.target.value) || 1;
      if (els.avatarScaleValue) {
        els.avatarScaleValue.textContent = `${state.avatarEditor.scale.toFixed(2)}x`;
      }
      clampAvatarCropOffsets();
      drawAvatarCropCanvas();
    });
  }
  if (els.avatarCropCanvas) {
    els.avatarCropCanvas.addEventListener('pointerdown', (e) => {
      if (!state.avatarEditor.img || state.avatarEditor.busy) return;
      state.avatarEditor.dragging = true;
      state.avatarEditor.dragStartX = e.clientX;
      state.avatarEditor.dragStartY = e.clientY;
      state.avatarEditor.startOffsetX = state.avatarEditor.offsetX;
      state.avatarEditor.startOffsetY = state.avatarEditor.offsetY;
      try {
        els.avatarCropCanvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture restrictions
      }
    });
    els.avatarCropCanvas.addEventListener('pointermove', (e) => {
      if (!state.avatarEditor.dragging) return;
      const rect = els.avatarCropCanvas.getBoundingClientRect();
      const ratio = rect.width > 0 ? 240 / rect.width : 1;
      state.avatarEditor.offsetX =
        state.avatarEditor.startOffsetX + (e.clientX - state.avatarEditor.dragStartX) * ratio;
      state.avatarEditor.offsetY =
        state.avatarEditor.startOffsetY + (e.clientY - state.avatarEditor.dragStartY) * ratio;
      clampAvatarCropOffsets();
      drawAvatarCropCanvas();
    });
    const endAvatarDrag = (e) => {
      if (!state.avatarEditor.dragging) return;
      state.avatarEditor.dragging = false;
      try {
        els.avatarCropCanvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore pointer release errors
      }
    };
    els.avatarCropCanvas.addEventListener('pointerup', endAvatarDrag);
    els.avatarCropCanvas.addEventListener('pointercancel', endAvatarDrag);
  }
  if (els.avatarCropResetBtn) {
    els.avatarCropResetBtn.addEventListener('click', resetAvatarCropTransform);
  }
  if (els.avatarCropCancelBtn) {
    els.avatarCropCancelBtn.addEventListener('click', closeAvatarEditor);
  }
  if (els.avatarCropNextBtn) {
    els.avatarCropNextBtn.addEventListener('click', handleAvatarCropNextClick);
  }
  if (els.avatarReviewBackBtn) {
    els.avatarReviewBackBtn.addEventListener('click', () => {
      if (!state.avatarEditor.busy) setAvatarEditorStep('crop');
    });
  }
  if (els.avatarReviewCancelBtn) {
    els.avatarReviewCancelBtn.addEventListener('click', () => {
      if (!state.avatarEditor.busy) closeAvatarEditor();
    });
  }
  if (els.avatarConfirmSaveBtn) {
    els.avatarConfirmSaveBtn.addEventListener('click', handleConfirmSaveProfilePicture);
  }
  if (els.settingsFirstnameForm) {
    els.settingsFirstnameForm.addEventListener('submit', handleSettingsFirstNameSubmit);
  }
  if (els.settingBgVideoToggle) {
    els.settingBgVideoToggle.addEventListener('change', () => {
      state.prefs.animatedWallpaper = Boolean(els.settingBgVideoToggle.checked);
      saveUserPrefs();
      applyUserPrefsToUI();
    });
  }
  if (els.settingCompactGridToggle) {
    els.settingCompactGridToggle.addEventListener('change', () => {
      state.prefs.compactGrid = Boolean(els.settingCompactGridToggle.checked);
      saveUserPrefs();
      applyUserPrefsToUI({ rerenderCatalog: true });
    });
  }
  if (els.settingPauseCarouselToggle) {
    els.settingPauseCarouselToggle.addEventListener('change', () => {
      state.prefs.pauseCarousel = Boolean(els.settingPauseCarouselToggle.checked);
      saveUserPrefs();
      applyUserPrefsToUI();
    });
  }
  if (els.settingShowSavedStripToggle) {
    els.settingShowSavedStripToggle.addEventListener('change', () => {
      state.prefs.showSavedStrip = Boolean(els.settingShowSavedStripToggle.checked);
      saveUserPrefs();
      renderSavedGames();
    });
  }
  if (els.settingsWhatsnewBtn) {
    els.settingsWhatsnewBtn.addEventListener('click', () => {
      closeUserSettingsModal();
      openWhatsNewModal({ force: true });
    });
  }
  if (els.settingsTourBtn) {
    els.settingsTourBtn.addEventListener('click', () => {
      closeUserSettingsModal();
      startWalkthrough({ force: true });
    });
  }
  if (els.settingsSignoutBtn) {
    els.settingsSignoutBtn.addEventListener('click', () => {
      closeUserSettingsModal();
      handleSignOut();
    });
  }
  if (els.settingsExportBackupBtn) {
    els.settingsExportBackupBtn.addEventListener('click', handleExportSaveBackup);
  }
  if (els.settingsImportBackupBtn && els.settingsImportBackupInput) {
    els.settingsImportBackupBtn.addEventListener('click', () => {
      els.settingsImportBackupInput.click();
    });
    els.settingsImportBackupInput.addEventListener('change', handleImportSaveBackupFile);
  }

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
  if (els.requiredFirstnameForm) {
    els.requiredFirstnameForm.addEventListener('submit', handleRequiredFirstNameSubmit);
  }
  if (els.requiredFirstnameSignoutBtn) {
    els.requiredFirstnameSignoutBtn.addEventListener('click', () => {
      if (state.account.requiredFirstnameBusy) return;
      closeRequiredFirstNameModal();
      handleSignOut();
    });
  }
  if (els.requiredFirstnameModal) {
    els.requiredFirstnameModal.addEventListener('click', (e) => {
      if (e.target === els.requiredFirstnameModal) {
        setRequiredFirstNameError('Please enter your real first name to continue, or click Sign out.');
        if (els.requiredFirstnameInput) els.requiredFirstnameInput.focus();
      }
    });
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
    els.openAdminPanelBtn.addEventListener('click', handleOpenPanelClick);
  }
  if (els.adminCloseBtn) {
    els.adminCloseBtn.addEventListener('click', closeAdminPanel);
  }
  if (els.adminMarkReadBtn) {
    els.adminMarkReadBtn.addEventListener('click', markAllStaffNotificationsRead);
  }
  if (els.adminRefreshBtn) {
    els.adminRefreshBtn.addEventListener('click', refreshAdminAll);
  }
  if (els.adminPinNudgeBtn) {
    els.adminPinNudgeBtn.addEventListener('click', () => setAdminPanelTab('pin'));
  }
  if (els.adminTabAccounts) {
    els.adminTabAccounts.addEventListener('click', () => setAdminPanelTab('accounts'));
  }
  if (els.adminTabRequests) {
    els.adminTabRequests.addEventListener('click', () => setAdminPanelTab('requests'));
  }
  if (els.adminTabSuggestions) {
    els.adminTabSuggestions.addEventListener('click', () => setAdminPanelTab('suggestions'));
  }
  if (els.adminTabMessages) {
    els.adminTabMessages.addEventListener('click', () => setAdminPanelTab('messages'));
  }
  if (els.adminTabTools) {
    els.adminTabTools.addEventListener('click', () => setAdminPanelTab('tools'));
  }
  if (els.adminTabPin) {
    els.adminTabPin.addEventListener('click', () => setAdminPanelTab('pin'));
  }
  if (els.adminMessageForm) {
    els.adminMessageForm.addEventListener('submit', handleSendStaffMessageSubmit);
  }
  if (els.adminChatClearBtn) {
    els.adminChatClearBtn.addEventListener('click', confirmClearAllStaffMessages);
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
  if (els.panelPinUnlockCancelBtn) {
    els.panelPinUnlockCancelBtn.addEventListener('click', () => {
      if (!state.panelPin.busy) closePanelPinModal();
    });
  }
  if (els.panelPinModal) {
    els.panelPinModal.addEventListener('click', (e) => {
      if (e.target === els.panelPinModal && !state.panelPin.busy) {
        closePanelPinModal();
      }
    });
  }
  if (els.panelPinUnlockForm) {
    els.panelPinUnlockForm.addEventListener('submit', handlePanelPinUnlockSubmit);
  }
  if (els.panelPinSettingsForm) {
    els.panelPinSettingsForm.addEventListener('submit', handleSavePanelPinSubmit);
  }
  if (els.panelPinRemoveBtn) {
    els.panelPinRemoveBtn.addEventListener('click', confirmRemoveOwnPanelPin);
  }
  if (els.adminAnnouncePreviewBtn) {
    els.adminAnnouncePreviewBtn.addEventListener('click', handlePreviewAnnouncementClick);
  }
  if (els.adminAnnounceClearInputsBtn) {
    els.adminAnnounceClearInputsBtn.addEventListener('click', handleClearAnnouncementInputsClick);
  }
  if (els.adminAnnounceSaveBtn) {
    els.adminAnnounceSaveBtn.addEventListener('click', handleSaveAnnouncementClick);
  }
  if (els.adminAnnounceClearBtn) {
    els.adminAnnounceClearBtn.addEventListener('click', handleClearAnnouncementClick);
  }
  if (els.adminSpotlightSearch) {
    els.adminSpotlightSearch.addEventListener('input', (e) => {
      state.admin.spotlightSearch = e.target.value;
      renderSpotlightGameOptions();
    });
  }
  if (els.adminSpotlightClearInputsBtn) {
    els.adminSpotlightClearInputsBtn.addEventListener('click', handleClearSpotlightInputsClick);
  }
  if (els.adminSpotlightSaveBtn) {
    els.adminSpotlightSaveBtn.addEventListener('click', handleSaveSpotlightClick);
  }
  if (els.adminSpotlightClearBtn) {
    els.adminSpotlightClearBtn.addEventListener('click', handleClearSpotlightClick);
  }
  if (els.adminGameToggleSearch) {
    els.adminGameToggleSearch.addEventListener('input', (e) => {
      state.admin.gameToggleSearch = e.target.value;
      renderGameMaintenanceToggleResults();
    });
  }
  if (els.adminMaintenanceSaveBtn) {
    els.adminMaintenanceSaveBtn.addEventListener('click', handleSaveMaintenanceModeClick);
  }
  if (els.adminExportAccountsBtn) {
    els.adminExportAccountsBtn.addEventListener('click', handleExportAccountsJson);
  }
  if (els.adminExportReportsBtn) {
    els.adminExportReportsBtn.addEventListener('click', handleExportReportsJson);
  }
  if (els.adminClearLogsBtn) {
    els.adminClearLogsBtn.addEventListener('click', confirmClearStaffLogs);
  }
  if (els.adminResetMatthewPinBtn) {
    els.adminResetMatthewPinBtn.addEventListener('click', confirmResetAdminMatthewPin);
  }
  if (els.siteAnnouncementModalCloseBtn) {
    els.siteAnnouncementModalCloseBtn.addEventListener('click', closeSiteAnnouncementModal);
  }
  if (els.siteAnnouncementModalOkBtn) {
    els.siteAnnouncementModalOkBtn.addEventListener('click', closeSiteAnnouncementModal);
  }
  if (els.siteAnnouncementModal) {
    els.siteAnnouncementModal.addEventListener('click', (e) => {
      if (e.target === els.siteAnnouncementModal) {
        closeSiteAnnouncementModal();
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
  const effectivePaused = paused || !state.prefs.animatedWallpaper;
  state.wallpaper.paused = effectivePaused;
  const video = els.wallpaperVideo;
  if (!video) return;

  if (effectivePaused) {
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
    if (!state.prefs.animatedWallpaper || state.wallpaper.paused || state.activeGameId || !state.heroInView || document.hidden) return;
    video.muted = true;
    video.loop = true;
    if (video.paused) {
      video.play().catch(() => {});
    }
  };

  video.addEventListener('loadeddata', ensurePlaying);
  video.addEventListener('canplay', ensurePlaying);
  video.addEventListener('ended', () => {
    if (!state.prefs.animatedWallpaper || state.wallpaper.paused) return;
    video.currentTime = 0;
    video.play().catch(() => {});
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setWallpaperPaused(true);
      stopFeaturedAutoScroll();
    } else {
      checkExpiredSpotlights();
      if (!state.activeGameId && state.heroInView) {
        setWallpaperPaused(false);
        startFeaturedAutoScroll();
      }
    }
  });

  window.addEventListener('pointerdown', ensurePlaying, { once: true });
  window.addEventListener('keydown', ensurePlaying, { once: true });

  ensurePlaying();
}

function hasStaffPanelAccess() {
  return Boolean(state.account.user && (state.account.isOwner || state.account.isAdmin));
}

function renderAvatarBadgeContent(containerEl, photoDataUrl, displayLabel) {
  if (!containerEl) return;
  containerEl.replaceChildren();
  const initial = ((displayLabel || 'P').trim().charAt(0) || 'P').toUpperCase();
  if (typeof photoDataUrl === 'string' && photoDataUrl.startsWith('data:image/')) {
    const img = document.createElement('img');
    img.src = photoDataUrl;
    img.alt = `${displayLabel || 'User'} profile photo`;
    img.draggable = false;
    img.className = 'block h-full w-full object-cover rounded-full select-none';
    containerEl.classList.remove('bg-amber-400', 'text-slate-950');
    containerEl.classList.add('bg-slate-900');
    img.addEventListener('error', () => {
      containerEl.replaceChildren();
      containerEl.classList.remove('bg-slate-900');
      containerEl.classList.add('bg-amber-400', 'text-slate-950');
      containerEl.textContent = initial;
    });
    containerEl.appendChild(img);
    return;
  }
  containerEl.classList.remove('bg-slate-900');
  containerEl.classList.add('bg-amber-400', 'text-slate-950');
  containerEl.textContent = initial;
}

function toggleProfileDropdown(forceOpen = null) {
  const menu = els.profileDropdownMenu;
  const btn = els.headerProfileBtn;
  if (!menu || !btn) return;
  const currentlyOpen = !menu.classList.contains('hidden');
  const nextOpen =
    forceOpen !== null ? Boolean(forceOpen) : Boolean(state.account.user) && !currentlyOpen;
  menu.classList.toggle('hidden', !nextOpen);
  btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
}

function setAvatarError(message) {
  if (!els.avatarErrorBox) return;
  if (!message) {
    els.avatarErrorBox.textContent = '';
    els.avatarErrorBox.classList.add('hidden');
    return;
  }
  els.avatarErrorBox.textContent = message;
  els.avatarErrorBox.classList.remove('hidden');
}

function setAvatarReviewFeedback(message, isError = true) {
  if (!els.avatarReviewFeedback) return;
  if (!message) {
    els.avatarReviewFeedback.textContent = '';
    els.avatarReviewFeedback.className = 'hidden text-xs';
    return;
  }
  els.avatarReviewFeedback.textContent = message;
  els.avatarReviewFeedback.className = isError
    ? 'text-xs text-red-300'
    : 'text-xs text-emerald-300';
}

function setSettingsFirstnameFeedback(message, isError = true) {
  if (!els.settingsFirstnameFeedback) return;
  if (!message) {
    els.settingsFirstnameFeedback.textContent = '';
    els.settingsFirstnameFeedback.className = 'hidden text-xs';
    return;
  }
  els.settingsFirstnameFeedback.textContent = message;
  els.settingsFirstnameFeedback.className = isError
    ? 'text-xs text-red-300'
    : 'text-xs text-emerald-300';
}

function revokeAvatarEditorObjectUrl() {
  if (state.avatarEditor.objectUrl) {
    try {
      URL.revokeObjectURL(state.avatarEditor.objectUrl);
    } catch {
      // Ignore cleanup warnings
    }
    state.avatarEditor.objectUrl = '';
  }
}

function setAvatarEditorStep(step) {
  const normalized = step === 'review' ? 'review' : 'crop';
  state.avatarEditor.activeStep = normalized;
  const isCrop = normalized === 'crop';

  const activeCls = 'px-3 py-2 text-center text-xs font-bold rounded-lg bg-amber-400 text-slate-950';
  const inactiveCls =
    'px-3 py-2 text-center text-xs font-bold rounded-lg bg-slate-800 text-slate-300 border border-slate-700';

  if (els.avatarStepTabCrop) els.avatarStepTabCrop.className = isCrop ? activeCls : inactiveCls;
  if (els.avatarStepTabReview) els.avatarStepTabReview.className = !isCrop ? activeCls : inactiveCls;
  if (els.avatarCropStage) els.avatarCropStage.classList.toggle('hidden', !isCrop);
  if (els.avatarReviewStage) els.avatarReviewStage.classList.toggle('hidden', isCrop);
  setAvatarReviewFeedback('');
}

function getAvatarCropMetrics(size = 240) {
  const img = state.avatarEditor.img;
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return { drawW: size, drawH: size, maxX: 0, maxY: 0 };
  }
  const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  const totalScale = baseScale * (state.avatarEditor.scale || 1);
  const drawW = img.naturalWidth * totalScale;
  const drawH = img.naturalHeight * totalScale;
  const maxX = Math.max(0, (drawW - size) / 2);
  const maxY = Math.max(0, (drawH - size) / 2);
  return { drawW, drawH, maxX, maxY };
}

function clampAvatarCropOffsets() {
  const { maxX, maxY } = getAvatarCropMetrics(240);
  state.avatarEditor.offsetX = Math.max(-maxX, Math.min(maxX, state.avatarEditor.offsetX));
  state.avatarEditor.offsetY = Math.max(-maxY, Math.min(maxY, state.avatarEditor.offsetY));
}

function drawAvatarCropCanvas() {
  const canvas = els.avatarCropCanvas;
  const img = state.avatarEditor.img;
  if (!canvas || !img) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = 240;
  clampAvatarCropOffsets();
  const { drawW, drawH } = getAvatarCropMetrics(size);

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  const drawX = size / 2 + state.avatarEditor.offsetX - drawW / 2;
  const drawY = size / 2 + state.avatarEditor.offsetY - drawH / 2;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  // Dim area outside circular avatar preview
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  ctx.arc(size / 2, size / 2, size / 2 - 10, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.68)';
  ctx.fill('evenodd');

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 10, 0, Math.PI * 2);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function resetAvatarCropTransform() {
  state.avatarEditor.scale = 1;
  state.avatarEditor.offsetX = 0;
  state.avatarEditor.offsetY = 0;
  if (els.avatarScaleInput) els.avatarScaleInput.value = '1';
  if (els.avatarScaleValue) els.avatarScaleValue.textContent = '1.00x';
  drawAvatarCropCanvas();
}

function exportCroppedAvatarDataUrl() {
  const img = state.avatarEditor.img;
  if (!img) return '';
  const previewRadius = 110; // matches (240 / 2 - 10)
  const previewScaleRatio = 240 / (previewRadius * 2);

  for (const outSize of [256, 192]) {
    const out = document.createElement('canvas');
    out.width = outSize;
    out.height = outSize;
    const ctx = out.getContext('2d');
    if (!ctx) return '';

    const { drawW, drawH } = getAvatarCropMetrics(240);
    const scaleFactor = (outSize / 240) * previewScaleRatio;
    const scaledW = drawW * scaleFactor;
    const scaledH = drawH * scaleFactor;
    const drawX = outSize / 2 + state.avatarEditor.offsetX * scaleFactor - scaledW / 2;
    const drawY = outSize / 2 + state.avatarEditor.offsetY * scaleFactor - scaledH / 2;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outSize, outSize);
    ctx.drawImage(img, drawX, drawY, scaledW, scaledH);

    for (const quality of [0.86, 0.72, 0.58]) {
      const dataUrl = out.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 185000) {
        return dataUrl;
      }
    }
  }
  return '';
}

function closeAvatarEditor() {
  revokeAvatarEditorObjectUrl();
  state.avatarEditor.img = null;
  state.avatarEditor.croppedDataUrl = '';
  state.avatarEditor.dragging = false;
  state.avatarEditor.busy = false;
  if (els.avatarEditorShell) els.avatarEditorShell.classList.add('hidden');
  setAvatarError('');
  setAvatarReviewFeedback('');
}

function handleAvatarFileSelection(event) {
  setAvatarError('');
  if (!state.account.user) {
    setAvatarError('Create or sign in to an account first to set a profile picture.');
    return;
  }
  const input = event.target;
  const file = input && input.files && input.files[0];
  if (input) input.value = '';
  if (!file) return;

  const mimeOk = file.type ? AVATAR_ACCEPTED_MIME_TYPES.has(file.type.toLowerCase()) : false;
  const extOk = !file.type && AVATAR_ACCEPTED_EXT_REGEX.test(file.name || '');
  if (!mimeOk && !extOk) {
    setAvatarError('Unsupported file format. Please choose a PNG, JPG/JPEG, or WebP image.');
    return;
  }

  if (file.size > AVATAR_MAX_FILE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    setAvatarError(`File size (${sizeMb} MB) exceeds the 5 MB limit. Please pick a smaller image.`);
    return;
  }

  revokeAvatarEditorObjectUrl();
  const objectUrl = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    state.avatarEditor.objectUrl = objectUrl;
    state.avatarEditor.img = img;
    state.avatarEditor.croppedDataUrl = '';
    if (els.avatarEditorShell) els.avatarEditorShell.classList.remove('hidden');
    setAvatarEditorStep('crop');
    resetAvatarCropTransform();
  };
  img.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    setAvatarError('Could not load that image. Please choose a valid PNG, JPG, or WebP photo.');
  };
  img.src = objectUrl;
}

function handleAvatarCropNextClick() {
  if (!state.account.user || !state.avatarEditor.img) return;
  const dataUrl = exportCroppedAvatarDataUrl();
  if (!dataUrl) {
    setAvatarError('Unable to process that crop. Please try another photo.');
    return;
  }
  state.avatarEditor.croppedDataUrl = dataUrl;
  if (els.avatarReviewImgLg) els.avatarReviewImgLg.src = dataUrl;
  if (els.avatarReviewImgSm) els.avatarReviewImgSm.src = dataUrl;
  if (els.avatarReviewNamePreview) {
    els.avatarReviewNamePreview.textContent =
      state.account.firstName || state.account.username || 'Player';
  }
  setAvatarEditorStep('review');
}

function syncUserInAdminAccountsCache() {
  const uid = state.account.user?.uid;
  if (!uid || !Array.isArray(state.admin.accounts)) return;
  const target = state.admin.accounts.find((a) => a.uid === uid);
  if (target) {
    target.firstName = state.account.firstName || '';
    target.photoDataUrl = state.account.photoDataUrl || '';
    if (isAdminPanelOpen() && state.admin.activeTab === 'accounts') {
      renderAdminAccountsList();
      if (state.admin.selectedUid === uid) {
        renderAdminInspector();
      }
    }
  }
}

async function handleConfirmSaveProfilePicture() {
  if (!state.account.user || !state.avatarEditor.croppedDataUrl || state.avatarEditor.busy) return;
  state.avatarEditor.busy = true;
  if (els.avatarConfirmSaveBtn) {
    els.avatarConfirmSaveBtn.disabled = true;
    els.avatarConfirmSaveBtn.textContent = 'Saving...';
  }
  if (els.avatarReviewBackBtn) els.avatarReviewBackBtn.disabled = true;
  if (els.avatarReviewCancelBtn) els.avatarReviewCancelBtn.disabled = true;
  setAvatarReviewFeedback('');

  try {
    const savedUrl = await updateUserProfilePhoto(
      state.account.user.uid,
      state.avatarEditor.croppedDataUrl
    );
    state.account.photoDataUrl = savedUrl;
    syncUserInAdminAccountsCache();
    updateAccountHeaderUI();
    refreshUserSettingsUI();
    closeAvatarEditor();
    showToastNotification(
      'Profile Picture Updated',
      'Your new profile picture is now visible on your profile and to staff.',
      3800
    );
  } catch (err) {
    setAvatarReviewFeedback(
      err instanceof Error ? err.message : 'Unable to save profile picture.',
      true
    );
  } finally {
    state.avatarEditor.busy = false;
    if (els.avatarConfirmSaveBtn) {
      els.avatarConfirmSaveBtn.disabled = false;
      els.avatarConfirmSaveBtn.textContent = 'Set profile picture';
    }
    if (els.avatarReviewBackBtn) els.avatarReviewBackBtn.disabled = false;
    if (els.avatarReviewCancelBtn) els.avatarReviewCancelBtn.disabled = false;
  }
}

async function handleRemoveProfilePictureClick() {
  if (!state.account.user || state.avatarEditor.busy) return;
  state.avatarEditor.busy = true;
  if (els.avatarRemoveBtn) {
    els.avatarRemoveBtn.disabled = true;
    els.avatarRemoveBtn.textContent = 'Removing...';
  }
  setAvatarError('');
  try {
    await updateUserProfilePhoto(state.account.user.uid, '');
    state.account.photoDataUrl = '';
    syncUserInAdminAccountsCache();
    updateAccountHeaderUI();
    refreshUserSettingsUI();
  } catch (err) {
    setAvatarError(err instanceof Error ? err.message : 'Unable to remove profile picture.');
  } finally {
    state.avatarEditor.busy = false;
    if (els.avatarRemoveBtn) {
      els.avatarRemoveBtn.disabled = false;
      els.avatarRemoveBtn.textContent = 'Remove';
    }
  }
}

async function handleSettingsFirstNameSubmit(event) {
  event.preventDefault();
  if (!state.account.user) return;
  const rawName = els.settingsFirstnameInput ? els.settingsFirstnameInput.value : '';
  const check = validateFirstName(rawName);
  if (!check.ok) {
    setSettingsFirstnameFeedback(check.error, true);
    return;
  }
  setSettingsFirstnameFeedback('Saving first name...', false);
  if (els.settingsFirstnameSaveBtn) els.settingsFirstnameSaveBtn.disabled = true;
  try {
    const savedName = await updateUserFirstName(state.account.user.uid, check.firstName);
    state.account.firstName = savedName;
    syncUserInAdminAccountsCache();
    updateAccountHeaderUI();
    refreshUserSettingsUI();
    setSettingsFirstnameFeedback(`Saved first name "${savedName}".`, false);
  } catch (err) {
    setSettingsFirstnameFeedback(
      err instanceof Error ? err.message : 'Unable to save first name.',
      true
    );
  } finally {
    if (els.settingsFirstnameSaveBtn) els.settingsFirstnameSaveBtn.disabled = false;
  }
}

function setSettingsBackupFeedback(message, isError = false) {
  if (!els.settingsBackupFeedback) return;
  if (!message) {
    els.settingsBackupFeedback.textContent = '';
    els.settingsBackupFeedback.className = 'hidden text-xs';
    return;
  }
  els.settingsBackupFeedback.textContent = message;
  els.settingsBackupFeedback.className = isError ? 'text-xs text-red-300' : 'text-xs text-emerald-300';
}

function refreshUserSettingsStats() {
  const saveEntries = Object.entries(state.saves || {});
  let totalSec = 0;
  let topId = '';
  let topSec = -1;
  saveEntries.forEach(([id, info]) => {
    const sec = Number(info && info.playSeconds) || 0;
    totalSec += sec;
    if (sec > topSec) {
      topSec = sec;
      topId = id;
    }
  });
  const totalMins = Math.floor(totalSec / 60);
  const playtimeText =
    totalMins < 60
      ? `${totalMins}m`
      : `${Math.floor(totalMins / 60)}h ${totalMins % 60}m`;

  if (els.settingsStatPlaytime) els.settingsStatPlaytime.textContent = playtimeText;
  if (els.settingsStatPlayed) els.settingsStatPlayed.textContent = String(saveEntries.length);
  if (els.settingsStatFavs) els.settingsStatFavs.textContent = String(state.favorites.size);
  if (els.settingsStatTopGame) {
    const topGame = topId ? getGameById(topId) : null;
    els.settingsStatTopGame.textContent = topGame ? topGame.title : '—';
  }
}

function handleExportSaveBackup() {
  try {
    const payload = {
      version: 1,
      app: "Pancake's Games",
      exportedAt: new Date().toISOString(),
      favorites: [...state.favorites],
      saves: state.saves,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `pancakes-games-backup-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    setSettingsBackupFeedback('Save backup exported! Keep this file to restore saves anywhere.', false);
  } catch {
    setSettingsBackupFeedback('Could not export save backup.', true);
  }
}

function handleImportSaveBackupFile(event) {
  const input = event.target;
  const file = input && input.files && input.files[0];
  if (input) input.value = '';
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    setSettingsBackupFeedback('Backup file is too large (max 2 MB).', true);
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid backup format.');
      }
      let importedSaves = 0;
      let importedFavs = 0;

      if (Array.isArray(parsed.favorites)) {
        parsed.favorites.forEach((id) => {
          if (typeof id === 'string' && id.trim() && !state.favorites.has(id)) {
            state.favorites.add(id);
            importedFavs += 1;
          }
        });
        saveFavorites();
        if (state.account.user) {
          syncFavoritesToCloud(state.account.user.uid, state.favorites).catch(() => {});
        }
      }

      if (parsed.saves && typeof parsed.saves === 'object' && !Array.isArray(parsed.saves)) {
        Object.entries(parsed.saves).forEach(([id, info]) => {
          if (typeof id !== 'string' || !info || typeof info !== 'object') return;
          const prev = state.saves[id];
          const nextPlay = Math.max(Number(prev?.playSeconds) || 0, Number(info.playSeconds) || 0);
          const nextSavedAt = Math.max(Number(prev?.savedAt) || 0, Number(info.savedAt) || Date.now());
          const nextNote = typeof info.note === 'string' && info.note.trim() ? info.note.trim() : (prev?.note || '');
          state.saves[id] = { savedAt: nextSavedAt, playSeconds: nextPlay, note: nextNote };
          importedSaves += 1;
          if (state.account.user) {
            syncGameToAccountCloud(id, state.saves[id]);
          }
        });
        persistSavesToStorage();
      }

      refreshUserSettingsStats();
      renderCatalog();
      setSettingsBackupFeedback(
        `Restored ${importedSaves} saved title${importedSaves === 1 ? '' : 's'} and added ${importedFavs} new favorite${importedFavs === 1 ? '' : 's'}.`,
        false
      );
    } catch {
      setSettingsBackupFeedback('Could not read that backup file. Please choose a valid .json backup.', true);
    }
  };
  reader.onerror = () => {
    setSettingsBackupFeedback('Unable to read the selected file.', true);
  };
  reader.readAsText(file);
}

function refreshUserSettingsUI() {
  if (!state.account.user) return;
  const label = state.account.firstName || state.account.username || 'Player';
  renderAvatarBadgeContent(els.settingsCurrentAvatar, state.account.photoDataUrl, label);
  if (els.settingsProfileUsername) {
    els.settingsProfileUsername.textContent = state.account.username || 'Player';
  }
  if (els.settingsProfileRole) {
    els.settingsProfileRole.textContent = state.account.isOwner
      ? 'Owner'
      : state.account.isAdmin
        ? 'Admin'
        : 'Player';
  }
  if (els.settingsProfileFirstname) {
    els.settingsProfileFirstname.textContent = state.account.firstName
      ? `First name: ${state.account.firstName}`
      : 'First name: Not set yet';
  }
  if (els.settingsFirstnameInput) {
    els.settingsFirstnameInput.value = state.account.firstName || '';
  }
  if (els.avatarRemoveBtn) {
    els.avatarRemoveBtn.classList.toggle('hidden', !state.account.photoDataUrl);
  }
  refreshUserSettingsStats();
  applyUserPrefsToUI();
}

function openUserSettingsModal() {
  if (!state.account.user) {
    openAccountModal('signup');
    return;
  }
  if (!els.userSettingsModal) return;
  toggleProfileDropdown(false);
  closeAvatarEditor();
  setSettingsFirstnameFeedback('');
  setSettingsBackupFeedback('');
  refreshUserSettingsUI();
  els.userSettingsModal.classList.remove('hidden');
  if (els.userSettingsCloseBtn) {
    els.userSettingsCloseBtn.focus();
  }
}

function closeUserSettingsModal() {
  closeAvatarEditor();
  setSettingsFirstnameFeedback('');
  if (els.userSettingsModal) {
    els.userSettingsModal.classList.add('hidden');
  }
}

function updateAccountHeaderUI() {
  const isSignedIn = Boolean(state.account.user);
  const showPanelBtn = Boolean(isSignedIn && (state.account.isOwner || state.account.isAdmin));
  if (els.headerGuestActions) {
    els.headerGuestActions.classList.toggle('hidden', isSignedIn);
  }
  if (els.headerUserActions) {
    els.headerUserActions.classList.toggle('hidden', !isSignedIn);
  }
  if (!isSignedIn) {
    toggleProfileDropdown(false);
    closeUserSettingsModal();
    closeRequiredFirstNameModal();
  }
  if (els.openAdminPanelBtn) {
    els.openAdminPanelBtn.classList.toggle('hidden', !showPanelBtn);
    const labelText = state.account.isOwner ? 'Control Panel' : 'Admin Panel';
    if (els.openAdminPanelLabel) {
      els.openAdminPanelLabel.textContent = labelText;
    } else {
      els.openAdminPanelBtn.textContent = labelText;
    }
  }
  updateStaffNotificationUI();

  const avatarLabel = state.account.firstName || state.account.username || 'P';
  if (els.headerProfileAvatar) {
    renderAvatarBadgeContent(els.headerProfileAvatar, state.account.photoDataUrl, avatarLabel);
  }
  if (els.profileMenuAvatar) {
    renderAvatarBadgeContent(els.profileMenuAvatar, state.account.photoDataUrl, avatarLabel);
  }
  if (els.profileMenuName) {
    els.profileMenuName.textContent = !isSignedIn
      ? 'Guest'
      : state.account.firstName
        ? `${state.account.firstName} (@${state.account.username})`
        : state.account.username || 'Player';
  }
  if (els.profileMenuSub) {
    els.profileMenuSub.textContent = state.account.isOwner
      ? 'Owner Account'
      : state.account.isAdmin
        ? 'Admin Account'
        : 'Player Account';
  }

  if (els.headerUsernameBadge) {
    if (!isSignedIn) {
      els.headerUsernameBadge.textContent = '';
    } else if (state.account.isOwner) {
      els.headerUsernameBadge.textContent = `${state.account.username || 'Owner'} · Owner`;
    } else if (state.account.isAdmin) {
      els.headerUsernameBadge.textContent = `${state.account.username || 'matthew'} · Admin`;
    } else {
      els.headerUsernameBadge.textContent = state.account.username || 'Player';
    }
  }
  renderSiteMaintenanceBanner();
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
  if (els.accountFirstnameInput) els.accountFirstnameInput.disabled = busy;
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
      ? 'Enter your real first name and pick a username and password to keep all your game saves synced.'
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
  if (els.accountFirstnameField) {
    els.accountFirstnameField.classList.toggle('hidden', !isSignup);
    els.accountFirstnameField.style.display = isSignup ? '' : 'none';
  }
  if (els.accountFirstnameInput) {
    els.accountFirstnameInput.required = isSignup;
  }
  if (els.accountPasswordInput) {
    els.accountPasswordInput.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    els.accountPasswordInput.placeholder = isSignup ? 'At least 6 characters' : 'Enter your password';
  }
  if (els.accountSubmitBtn && !state.account.busy) {
    els.accountSubmitBtn.textContent = isSignup ? 'Sign up' : 'Sign in';
  }
}

function isRequiredFirstNameModalOpen() {
  return Boolean(
    els.requiredFirstnameModal && !els.requiredFirstnameModal.classList.contains('hidden')
  );
}

function setRequiredFirstNameError(message) {
  if (!els.requiredFirstnameError) return;
  if (!message) {
    els.requiredFirstnameError.textContent = '';
    els.requiredFirstnameError.classList.add('hidden');
  } else {
    els.requiredFirstnameError.textContent = message;
    els.requiredFirstnameError.classList.remove('hidden');
  }
}

function needsRequiredFirstName() {
  if (!state.account.user || !state.account.profileLoaded) return false;
  return !validateFirstName(state.account.firstName).ok;
}

function openRequiredFirstNameModal() {
  if (!els.requiredFirstnameModal || !state.account.user) return;
  toggleProfileDropdown(false);
  closeUserSettingsModal();
  setRequiredFirstNameError('');
  if (els.requiredFirstnameAccountLabel) {
    const uname = state.account.username || getDisplayUsername(state.account.user);
    els.requiredFirstnameAccountLabel.textContent = `Signed in as @${uname}`;
  }
  if (els.requiredFirstnameInput) {
    els.requiredFirstnameInput.value = '';
  }
  els.requiredFirstnameModal.classList.remove('hidden');
  if (els.requiredFirstnameInput) {
    els.requiredFirstnameInput.focus();
  }
}

function closeRequiredFirstNameModal() {
  if (!els.requiredFirstnameModal) return;
  els.requiredFirstnameModal.classList.add('hidden');
  setRequiredFirstNameError('');
  if (els.requiredFirstnameInput) {
    els.requiredFirstnameInput.value = '';
  }
}

function syncRequiredFirstNameGate() {
  if (needsRequiredFirstName()) {
    openRequiredFirstNameModal();
  } else {
    closeRequiredFirstNameModal();
  }
}

async function handleRequiredFirstNameSubmit(event) {
  event.preventDefault();
  if (!state.account.user || state.account.requiredFirstnameBusy) return;
  const rawName = els.requiredFirstnameInput ? els.requiredFirstnameInput.value : '';
  const check = validateFirstName(rawName);
  if (!check.ok) {
    setRequiredFirstNameError(check.error);
    if (els.requiredFirstnameInput) els.requiredFirstnameInput.focus();
    return;
  }
  setRequiredFirstNameError('');
  state.account.requiredFirstnameBusy = true;
  if (els.requiredFirstnameSubmitBtn) {
    els.requiredFirstnameSubmitBtn.disabled = true;
    els.requiredFirstnameSubmitBtn.textContent = 'Saving...';
  }
  if (els.requiredFirstnameSignoutBtn) {
    els.requiredFirstnameSignoutBtn.disabled = true;
  }
  if (els.requiredFirstnameInput) {
    els.requiredFirstnameInput.disabled = true;
  }
  try {
    const savedName = await updateUserFirstName(state.account.user.uid, check.firstName);
    state.account.firstName = savedName;
    syncUserInAdminAccountsCache();
    updateAccountHeaderUI();
    refreshUserSettingsUI();
    closeRequiredFirstNameModal();
    showToastNotification(
      'First Name Saved',
      `Welcome, ${savedName}! Your account is ready to play.`,
      3500
    );
  } catch (err) {
    setRequiredFirstNameError(
      err instanceof Error ? err.message : 'Unable to save your first name right now.'
    );
  } finally {
    state.account.requiredFirstnameBusy = false;
    if (els.requiredFirstnameSubmitBtn) {
      els.requiredFirstnameSubmitBtn.disabled = false;
      els.requiredFirstnameSubmitBtn.textContent = 'Save & Continue';
    }
    if (els.requiredFirstnameSignoutBtn) {
      els.requiredFirstnameSignoutBtn.disabled = false;
    }
    if (els.requiredFirstnameInput) {
      els.requiredFirstnameInput.disabled = false;
    }
  }
}

function openAccountModal(mode = 'signup') {
  if (!els.accountModal) return;
  setAccountModalMode(mode);
  if (els.accountFirstnameInput) {
    els.accountFirstnameInput.value = '';
  }
  if (els.accountPasswordInput) {
    els.accountPasswordInput.value = '';
  }
  els.accountModal.classList.remove('hidden');
  if (mode === 'signup' && els.accountFirstnameInput) {
    els.accountFirstnameInput.focus();
  } else if (els.accountUsernameInput) {
    els.accountUsernameInput.focus();
  }
}

function closeAccountModal({ keepPendingSuggest = false, keepPendingWalkthrough = false } = {}) {
  if (!els.accountModal) return;
  els.accountModal.classList.add('hidden');
  setAccountError('');
  if (els.accountFirstnameInput) {
    els.accountFirstnameInput.value = '';
  }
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
  state.savedStripPage = 1;
  state.savedCatalogPage = 1;
  state.account.lastCloudSyncAt = {};
  persistSavesToStorage();

  const prof = accountData && accountData.profile ? accountData.profile : null;
  state.account.user = user;
  state.account.profileLoaded = Boolean(accountData && 'profile' in accountData);
  state.account.username = getDisplayUsername(user, prof);
  state.account.firstName = prof && typeof prof.firstName === 'string' ? prof.firstName : '';
  state.account.photoDataUrl =
    prof && typeof prof.photoDataUrl === 'string' && prof.photoDataUrl.startsWith('data:image/')
      ? prof.photoDataUrl
      : '';
  state.account.isOwner = isOwnerAccount(prof, user);
  state.account.isAdmin = isStaffAdminAccount(prof, user);
  state.account.role = getAccountRole(prof, user);
  updateAccountHeaderUI();
  updateSuggestAuthUI();
  syncRequiredFirstNameGate();

  if (accountData && accountData.moderation && accountData.moderation.action === 'warned') {
    const warnReason = accountData.moderation.reason || 'Please follow site rules.';
    showToastNotification(
      `Account Notice (${accountData.moderation.updatedByUsername || 'Staff'})`,
      warnReason,
      9000
    );
  }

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

  const firstName = els.accountFirstnameInput ? els.accountFirstnameInput.value : '';
  const username = els.accountUsernameInput ? els.accountUsernameInput.value : '';
  const password = els.accountPasswordInput ? els.accountPasswordInput.value : '';

  setAccountError('');

  if (state.account.mode === 'signup') {
    const fnCheck = validateFirstName(firstName);
    if (!fnCheck.ok) {
      setAccountError(fnCheck.error);
      if (els.accountFirstnameInput) els.accountFirstnameInput.focus();
      return;
    }
  }

  setAccountBusy(true);
  state.account.suppressNextAuthSync = true;

  try {
    if (state.account.mode === 'signup') {
      commitActiveGameSave(false, false);
      const guestSnapshot = {
        firstName,
        favorites: [...state.favorites],
        saves: { ...state.saves },
        storageEntries: collectPgGameStorageEntries(),
      };
      const result = await signUpWithUsername(username, password, guestSnapshot);
      state.account.user = result.user;
      state.account.profileLoaded = true;
      state.account.username = getDisplayUsername(result.user, result.profile);
      state.account.firstName =
        result.profile && typeof result.profile.firstName === 'string' ? result.profile.firstName : '';
      state.account.photoDataUrl =
        result.profile && typeof result.profile.photoDataUrl === 'string'
          ? result.profile.photoDataUrl
          : '';
      state.account.isOwner = isOwnerAccount(result.profile, result.user);
      state.account.isAdmin = isStaffAdminAccount(result.profile, result.user);
      state.account.role = getAccountRole(result.profile, result.user);
      state.panelPin = { hasPin: false, unlocked: false, checking: false, busy: false };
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
      if (hasStaffPanelAccess() && result.user) {
        startStaffRealtimeListeners(result.user.uid);
      } else {
        stopStaffRealtimeListeners();
      }
    } else {
      const result = await signInWithUsername(username, password);
      state.walkthrough.pendingAfterSignup = false;
      state.panelPin = { hasPin: false, unlocked: false, checking: false, busy: false };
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
      if (hasStaffPanelAccess() && result.user) {
        startStaffRealtimeListeners(result.user.uid);
      } else {
        stopStaffRealtimeListeners();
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

  stopStaffRealtimeListeners();
  toggleProfileDropdown(false);
  closeUserSettingsModal();
  closeRequiredFirstNameModal();
  state.account.user = null;
  state.account.profileLoaded = false;
  state.account.username = '';
  state.account.firstName = '';
  state.account.photoDataUrl = '';
  state.account.isOwner = false;
  state.account.isAdmin = false;
  state.account.role = 'player';
  state.account.lastCloudSyncAt = {};
  state.panelPin = { hasPin: false, unlocked: false, checking: false, busy: false };
  closePanelPinModal();
  closeAdminPanel();
  state.admin.accounts = [];
  state.admin.deletionRequests = [];
  state.admin.moderatedMap = new Map();
  state.admin.deletedAccounts = [];
  state.admin.suggestions = [];
  state.admin.staffLogs = [];
  state.admin.messages = [];
  state.admin.matthewPinStatus = null;
  state.admin.selectedUid = null;
  state.admin.selectedDetails = null;
  state.admin.inspectorActionMode = null;
  recomputeStaffNotifications();
  setAdminPanelTab('accounts');
  state.favorites = new Set();
  state.saves = {};
  state.savedStripPage = 1;
  state.savedCatalogPage = 1;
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

function getStaffSeenStorageKey(uid) {
  return `pancakes_games_staff_seen_${uid}_v1`;
}

function loadStaffSeenTimestamps(uid) {
  const defaults = { messagesMs: 0, suggestionsMs: 0, requestsMs: 0, logsMs: 0 };
  if (!uid) {
    state.admin.seenTimestamps = defaults;
    return defaults;
  }
  try {
    const raw = localStorage.getItem(getStaffSeenStorageKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        state.admin.seenTimestamps = {
          messagesMs: Number(parsed.messagesMs) || 0,
          suggestionsMs: Number(parsed.suggestionsMs) || 0,
          requestsMs: Number(parsed.requestsMs) || 0,
          logsMs: Number(parsed.logsMs) || 0,
        };
        return state.admin.seenTimestamps;
      }
    }
  } catch {
    // Ignore localStorage issues
  }
  state.admin.seenTimestamps = defaults;
  return defaults;
}

function saveStaffSeenTimestamps(uid) {
  if (!uid) return;
  try {
    localStorage.setItem(getStaffSeenStorageKey(uid), JSON.stringify(state.admin.seenTimestamps));
  } catch {
    // Ignore localStorage issues
  }
}

function isAdminPanelOpen() {
  return Boolean(els.adminPanelModal && !els.adminPanelModal.classList.contains('hidden'));
}

function getLatestSectionTimestamp(section) {
  let maxMs = Date.now();
  if (section === 'messages') {
    for (const m of state.admin.messages || []) {
      if ((m.createdAtMs || 0) > maxMs) maxMs = m.createdAtMs;
    }
  } else if (section === 'suggestions') {
    for (const s of state.admin.suggestions || []) {
      if ((s.createdAtMs || 0) > maxMs) maxMs = s.createdAtMs;
    }
  } else if (section === 'requests') {
    for (const r of state.admin.deletionRequests || []) {
      const ts = r.updatedAtMs || r.createdAtMs || 0;
      if (ts > maxMs) maxMs = ts;
    }
  } else if (section === 'logs') {
    for (const l of state.admin.staffLogs || []) {
      if ((l.createdAtMs || 0) > maxMs) maxMs = l.createdAtMs;
    }
  }
  return maxMs;
}

function markStaffSectionRead(section) {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  const keyMap = {
    messages: 'messagesMs',
    suggestions: 'suggestionsMs',
    requests: 'requestsMs',
    logs: 'logsMs',
  };
  const field = keyMap[section];
  if (!field) return;
  const nextTs = Math.max(Number(state.admin.seenTimestamps?.[field]) || 0, getLatestSectionTimestamp(section));
  state.admin.seenTimestamps = {
    ...state.admin.seenTimestamps,
    [field]: nextTs,
  };
  saveStaffSeenTimestamps(state.account.user.uid);
  recomputeStaffNotifications();
}

function markAllStaffNotificationsRead() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  state.admin.seenTimestamps = {
    messagesMs: Math.max(Number(state.admin.seenTimestamps?.messagesMs) || 0, getLatestSectionTimestamp('messages')),
    suggestionsMs: Math.max(Number(state.admin.seenTimestamps?.suggestionsMs) || 0, getLatestSectionTimestamp('suggestions')),
    requestsMs: Math.max(Number(state.admin.seenTimestamps?.requestsMs) || 0, getLatestSectionTimestamp('requests')),
    logsMs: Math.max(Number(state.admin.seenTimestamps?.logsMs) || 0, getLatestSectionTimestamp('logs')),
  };
  saveStaffSeenTimestamps(state.account.user.uid);
  recomputeStaffNotifications();
  setAdminStatus('Marked all panel notifications as read.', false);
}

function updateStaffNotificationUI() {
  const counts = state.admin.unreadCounts || { total: 0, messages: 0, suggestions: 0, requests: 0, logs: 0 };
  const showBadge = hasStaffPanelAccess() && counts.total > 0;
  if (els.adminPanelNotifBadge) {
    if (showBadge) {
      els.adminPanelNotifBadge.textContent = counts.total > 99 ? '99+' : String(counts.total);
      els.adminPanelNotifBadge.setAttribute(
        'aria-label',
        `${counts.total} unread panel ${counts.total === 1 ? 'notification' : 'notifications'}`
      );
      els.adminPanelNotifBadge.className =
        'absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none flex items-center justify-center shadow-md ring-2 ring-slate-950 tabular-nums pointer-events-none';
    } else {
      els.adminPanelNotifBadge.textContent = '0';
      els.adminPanelNotifBadge.className = 'hidden';
    }
  }
  if (els.adminMarkReadBtn) {
    els.adminMarkReadBtn.classList.toggle('hidden', !showBadge);
  }
}

function recomputeStaffNotifications() {
  if (!hasStaffPanelAccess() || !state.account.user) {
    state.admin.unreadCounts = { total: 0, messages: 0, suggestions: 0, requests: 0, logs: 0 };
    updateStaffNotificationUI();
    updateAdminTabCounts();
    return state.admin.unreadCounts;
  }

  const myUid = state.account.user.uid;
  const seen = state.admin.seenTimestamps || { messagesMs: 0, suggestionsMs: 0, requestsMs: 0, logsMs: 0 };

  if (isAdminPanelOpen()) {
    let changed = false;
    if (state.admin.activeTab === 'messages') {
      const latest = getLatestSectionTimestamp('messages');
      if (latest > (seen.messagesMs || 0)) {
        seen.messagesMs = latest;
        changed = true;
      }
    } else if (state.admin.activeTab === 'suggestions') {
      const latest = getLatestSectionTimestamp('suggestions');
      if (latest > (seen.suggestionsMs || 0)) {
        seen.suggestionsMs = latest;
        changed = true;
      }
    } else if (state.admin.activeTab === 'requests') {
      const latest = getLatestSectionTimestamp('requests');
      if (latest > (seen.requestsMs || 0)) {
        seen.requestsMs = latest;
        changed = true;
      }
    } else if (state.admin.activeTab === 'tools') {
      const latest = getLatestSectionTimestamp('logs');
      if (latest > (seen.logsMs || 0)) {
        seen.logsMs = latest;
        changed = true;
      }
    }
    if (changed) {
      state.admin.seenTimestamps = { ...seen };
      saveStaffSeenTimestamps(myUid);
    }
  }

  const unreadMessages = (state.admin.messages || []).filter(
    (m) => m.senderUid && m.senderUid !== myUid && (m.createdAtMs || 0) > (seen.messagesMs || 0)
  ).length;

  const unreadSuggestions = (state.admin.suggestions || []).filter(
    (s) => s.status === 'open' && (s.createdAtMs || 0) > (seen.suggestionsMs || 0)
  ).length;

  const unreadRequests = (state.admin.deletionRequests || []).filter((r) => {
    if (state.account.isOwner) {
      return r.status === 'pending' && (r.createdAtMs || 0) > (seen.requestsMs || 0);
    }
    return (
      (r.status === 'approved' || r.status === 'rejected') &&
      r.requestedByUid === myUid &&
      (r.updatedAtMs || r.createdAtMs || 0) > (seen.requestsMs || 0)
    );
  }).length;

  const unreadLogs = (state.admin.staffLogs || []).filter(
    (l) => l.actorUid && l.actorUid !== myUid && (l.createdAtMs || 0) > (seen.logsMs || 0)
  ).length;

  const total = unreadMessages + unreadSuggestions + unreadRequests + unreadLogs;
  state.admin.unreadCounts = {
    total,
    messages: unreadMessages,
    suggestions: unreadSuggestions,
    requests: unreadRequests,
    logs: unreadLogs,
  };

  updateStaffNotificationUI();
  updateAdminTabCounts();
  return state.admin.unreadCounts;
}

function stopStaffRealtimeListeners() {
  if (typeof state.admin.staffFeedUnsub === 'function') {
    try {
      state.admin.staffFeedUnsub();
    } catch {
      // Ignore cleanup issues
    }
  }
  state.admin.staffFeedUnsub = null;
  state.admin.staffFeedUid = '';
}

function startStaffRealtimeListeners(uid) {
  if (!uid || !hasStaffPanelAccess()) {
    stopStaffRealtimeListeners();
    return;
  }
  if (state.admin.staffFeedUnsub && state.admin.staffFeedUid === uid) {
    recomputeStaffNotifications();
    return;
  }
  stopStaffRealtimeListeners();
  loadStaffSeenTimestamps(uid);
  state.admin.staffFeedUid = uid;
  state.admin.staffFeedUnsub = subscribeToStaffRealtimeFeed({
    onMessages(messages) {
      state.admin.messages = messages;
      state.admin.messagesLoading = false;
      recomputeStaffNotifications();
      if (isAdminPanelOpen() && state.admin.activeTab === 'messages') {
        renderAdminMessagesList();
      }
    },
    onSuggestions(suggestions) {
      state.admin.suggestions = suggestions;
      state.admin.suggestionsLoading = false;
      recomputeStaffNotifications();
      if (isAdminPanelOpen() && state.admin.activeTab === 'suggestions') {
        renderAdminSuggestionsList();
      }
    },
    onRequests(requests) {
      state.admin.deletionRequests = requests;
      state.admin.requestsLoading = false;
      recomputeStaffNotifications();
      if (isAdminPanelOpen() && state.admin.activeTab === 'requests') {
        renderDeletionRequestsList();
      }
    },
    onLogs(logs) {
      state.admin.staffLogs = logs;
      recomputeStaffNotifications();
      if (isAdminPanelOpen() && state.admin.activeTab === 'tools') {
        renderStaffLogsList();
      }
    },
  });
}

function renderAdminMessagesList() {
  const listEl = els.adminMessagesList;
  if (!listEl) return;
  listEl.replaceChildren();

  if (els.adminChatPartnerLabel) {
    els.adminChatPartnerLabel.textContent = state.account.isOwner
      ? 'Private staff chat with Admin (matthew).'
      : 'Private staff chat with Owner (TheGGhampter).';
  }

  const messages = Array.isArray(state.admin.messages) ? state.admin.messages : [];
  if (els.adminChatClearBtn) {
    els.adminChatClearBtn.classList.toggle('hidden', !state.account.isOwner || messages.length === 0);
  }

  if (state.admin.messagesLoading && messages.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading messages...';
    listEl.appendChild(p);
    return;
  }

  if (messages.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'py-8 text-center space-y-1';
    const t = document.createElement('p');
    t.className = 'text-xs font-semibold text-slate-300';
    t.textContent = 'No messages yet';
    const sub = document.createElement('p');
    sub.className = 'text-[11px] text-slate-500';
    sub.textContent = 'Send a message below to coordinate directly between Owner and Admin.';
    empty.appendChild(t);
    empty.appendChild(sub);
    listEl.appendChild(empty);
    return;
  }

  const myUid = state.account.user?.uid || '';
  messages.forEach((msg) => {
    const isMine = Boolean(myUid && msg.senderUid === myUid);
    const isOwnerMsg = msg.senderRole === 'owner';

    const row = document.createElement('div');
    row.className = isMine ? 'flex flex-col items-end' : 'flex flex-col items-start';

    const bubble = document.createElement('div');
    bubble.className = [
      'max-w-[85%] sm:max-w-[75%] rounded-2xl border px-3.5 py-2.5 space-y-1',
      isOwnerMsg
        ? isMine
          ? 'border-amber-400/50 bg-amber-400/20 text-slate-50'
          : 'border-amber-400/40 bg-amber-400/10 text-slate-100'
        : isMine
          ? 'border-sky-400/50 bg-sky-500/20 text-slate-50'
          : 'border-sky-400/40 bg-sky-500/10 text-slate-100',
    ].join(' ');

    const metaRow = document.createElement('div');
    metaRow.className = 'flex items-center justify-between gap-2';

    const senderWrap = document.createElement('div');
    senderWrap.className = 'flex items-center gap-1.5';

    const roleTag = document.createElement('span');
    roleTag.className = isOwnerMsg
      ? 'px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-amber-400 text-slate-950'
      : 'px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-sky-400 text-slate-950';
    roleTag.textContent = isOwnerMsg ? 'Owner' : 'Admin';

    const nameEl = document.createElement('span');
    nameEl.className = 'text-[11px] font-semibold text-slate-200';
    nameEl.textContent = msg.senderUsername || (isOwnerMsg ? 'TheGGhampter' : 'matthew');

    const timeEl = document.createElement('span');
    timeEl.className = 'text-[10px] font-mono text-slate-400';
    timeEl.textContent = msg.createdAtMs ? formatRelativeTime(msg.createdAtMs) : 'Sending...';

    senderWrap.appendChild(roleTag);
    senderWrap.appendChild(nameEl);
    metaRow.appendChild(senderWrap);
    metaRow.appendChild(timeEl);

    if (state.account.isOwner || isMine) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className =
        'ml-1 text-slate-400 hover:text-red-300 text-xs font-bold leading-none cursor-pointer px-1';
      delBtn.title = 'Delete message';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', () => confirmDeleteSingleStaffMessage(msg));
      metaRow.appendChild(delBtn);
    }

    const bodyEl = document.createElement('p');
    bodyEl.className = 'text-xs sm:text-sm leading-relaxed break-words whitespace-pre-wrap';
    bodyEl.textContent = msg.body;

    bubble.appendChild(metaRow);
    bubble.appendChild(bodyEl);
    row.appendChild(bubble);
    listEl.appendChild(row);
  });

  listEl.scrollTop = listEl.scrollHeight;
}

async function handleSendStaffMessageSubmit(event) {
  event.preventDefault();
  if (!hasStaffPanelAccess() || !state.account.user || state.admin.messagesBusy) return;
  const rawBody = els.adminMessageInput ? els.adminMessageInput.value.trim() : '';
  if (!rawBody) return;

  state.admin.messagesBusy = true;
  if (els.adminMessageSendBtn) {
    els.adminMessageSendBtn.disabled = true;
    els.adminMessageSendBtn.textContent = 'Sending...';
  }
  try {
    setAdminStatus('');
    await sendStaffMessage({
      body: rawBody,
      senderUsername: state.account.username || (state.account.isOwner ? 'TheGGhampter' : 'matthew'),
      senderRole: state.account.isOwner ? 'owner' : 'admin',
    });
    if (els.adminMessageInput) {
      els.adminMessageInput.value = '';
      els.adminMessageInput.focus();
    }
    markStaffSectionRead('messages');
    state.admin.messages = await fetchStaffMessages();
    renderAdminMessagesList();
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to send message.', true);
  } finally {
    state.admin.messagesBusy = false;
    if (els.adminMessageSendBtn) {
      els.adminMessageSendBtn.disabled = false;
      els.adminMessageSendBtn.textContent = 'Send Message';
    }
  }
}

function confirmDeleteSingleStaffMessage(msg) {
  if (!hasStaffPanelAccess() || !msg || !msg.messageId) return;
  openDeleteConfirmModal({
    title: 'Delete Staff Message?',
    message: 'Remove this message from the Owner & Admin chat?',
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await deleteStaffMessage(msg.messageId);
        state.admin.messages = state.admin.messages.filter((m) => m.messageId !== msg.messageId);
        recomputeStaffNotifications();
        renderAdminMessagesList();
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Unable to delete message.', true);
      }
    },
  });
}

function confirmClearAllStaffMessages() {
  if (!state.account.isOwner) return;
  const ids = (state.admin.messages || []).map((m) => m.messageId).filter(Boolean);
  if (ids.length === 0) return;
  openDeleteConfirmModal({
    title: 'Clear Owner ↔ Admin Chat?',
    message: `Permanently delete all ${ids.length} messages from the staff chat?`,
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await clearAllStaffMessages(ids);
        state.admin.messages = [];
        recomputeStaffNotifications();
        renderAdminMessagesList();
        setAdminStatus('Cleared Owner & Admin chat history.', false);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Unable to clear chat.', true);
      }
    },
  });
}

async function recordStaffLog(action, target = '', details = '') {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  const actorUsername = state.account.username || (state.account.isOwner ? 'Owner' : 'matthew');
  const actorRole = state.account.isOwner ? 'owner' : 'admin';
  const logId = await logStaffAction({ action, target, details, actorUsername, actorRole });
  if (logId) {
    state.admin.staffLogs = [
      {
        logId,
        action,
        target: String(target || '').slice(0, 128),
        details: String(details || '').slice(0, 240),
        actorUid: state.account.user.uid,
        actorUsername,
        actorRole,
        createdAtMs: Date.now(),
      },
      ...(Array.isArray(state.admin.staffLogs) ? state.admin.staffLogs : []),
    ].slice(0, 100);
    renderStaffLogsList();
  }
}

function updateAdminHeaderAndStats() {
  const isOwner = state.account.isOwner;
  if (els.adminPanelTitle) {
    els.adminPanelTitle.textContent = isOwner ? 'Owner Control Panel' : 'Admin Control Panel';
  }
  if (els.adminRoleBadge) {
    els.adminRoleBadge.textContent = isOwner ? 'Owner' : 'Admin';
    els.adminRoleBadge.className = isOwner
      ? 'px-2 py-0.5 text-[11px] font-semibold text-amber-950 bg-amber-400 rounded-md'
      : 'px-2 py-0.5 text-[11px] font-semibold text-sky-950 bg-sky-400 rounded-md';
  }
  if (els.adminPanelSubtitle) {
    els.adminPanelSubtitle.textContent = isOwner
      ? 'Signed in as Owner · Full control over accounts, delete requests, chat, banners & PIN'
      : 'Signed in as Admin · Inspect accounts, request deletions, chat with Owner & configure PIN';
  }

  const totalAccounts = state.admin.accounts.length;
  const pendingReqs = state.admin.deletionRequests.filter((r) => r.status === 'pending').length;
  const openReports = state.admin.suggestions.filter((s) => s.status !== 'fixed').length;
  const moderatedCount = state.admin.moderatedMap instanceof Map ? state.admin.moderatedMap.size : 0;

  if (els.adminAccountCount) {
    els.adminAccountCount.textContent = `${totalAccounts} ${totalAccounts === 1 ? 'account' : 'accounts'}`;
  }
  if (els.adminStatAccounts) els.adminStatAccounts.textContent = String(totalAccounts);
  if (els.adminStatRequests) els.adminStatRequests.textContent = String(pendingReqs);
  if (els.adminStatReports) els.adminStatReports.textContent = String(openReports);
  if (els.adminStatModerated) els.adminStatModerated.textContent = String(moderatedCount);

  if (els.adminPinSetupNudge) {
    els.adminPinSetupNudge.classList.toggle('hidden', state.panelPin.hasPin);
  }
}

function updateAdminTabCounts() {
  const unread = state.admin.unreadCounts || { total: 0, messages: 0, suggestions: 0, requests: 0, logs: 0 };
  const pendingCount = state.admin.deletionRequests.filter((r) => r.status === 'pending').length;
  if (els.adminTabRequests) {
    const baseReq =
      pendingCount > 0
        ? `Delete Requests (${pendingCount})`
        : `Delete Requests (${state.admin.deletionRequests.length})`;
    els.adminTabRequests.textContent = unread.requests > 0 ? `${baseReq} · ${unread.requests} new` : baseReq;
  }
  if (els.adminTabSuggestions) {
    const baseSug = `Reports & Ideas (${state.admin.suggestions.length})`;
    els.adminTabSuggestions.textContent = unread.suggestions > 0 ? `${baseSug} · ${unread.suggestions} new` : baseSug;
  }
  if (els.adminTabMessages) {
    const msgTotal = (state.admin.messages || []).length;
    if (unread.messages > 0) {
      els.adminTabMessages.textContent = `Messages (${unread.messages} new)`;
    } else if (msgTotal > 0) {
      els.adminTabMessages.textContent = `Messages (${msgTotal})`;
    } else {
      els.adminTabMessages.textContent = 'Messages';
    }
  }
  if (els.adminTabTools) {
    els.adminTabTools.textContent = unread.logs > 0 ? `Site Controls (${unread.logs} new)` : 'Site Controls';
  }
  updateAdminHeaderAndStats();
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
      'Select an account on the left to inspect saves, moderate the account, or request deletion.';
    container.appendChild(empty);
    return;
  }

  const isSelf = selected.uid === state.account.user?.uid;
  const canOwnerManage = state.account.isOwner && !selected.isOwner && !isSelf;
  const canAdminManage = state.account.isAdmin && !selected.isOwner && !selected.isAdmin && !isSelf;
  const canModerate = canOwnerManage || canAdminManage;
  const modInfo = state.admin.moderatedMap instanceof Map ? state.admin.moderatedMap.get(selected.uid) : null;

  const header = document.createElement('div');
  header.className = 'flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800';

  const identityRow = document.createElement('div');
  identityRow.className = 'flex items-center gap-3 min-w-0';

  const avatarEl = document.createElement('div');
  avatarEl.className =
    'flex h-14 w-14 shrink-0 items-center justify-center rounded-full overflow-hidden bg-amber-400 text-lg font-bold text-slate-950 border-2 border-amber-400/50';
  renderAvatarBadgeContent(
    avatarEl,
    selected.photoDataUrl,
    selected.firstName || selected.username
  );

  const titleWrap = document.createElement('div');
  titleWrap.className = 'min-w-0';
  const titleRow = document.createElement('div');
  titleRow.className = 'flex flex-wrap items-center gap-2';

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
  } else if (selected.isAdmin) {
    const badge = document.createElement('span');
    badge.className =
      'px-2 py-0.5 text-[10px] font-semibold text-sky-300 bg-sky-400/15 border border-sky-400/40 rounded-md';
    badge.textContent = 'Admin';
    titleRow.appendChild(badge);
  }

  if (modInfo) {
    const modBadge = document.createElement('span');
    modBadge.className =
      modInfo.action === 'suspended'
        ? 'px-2 py-0.5 text-[10px] font-semibold text-red-300 bg-red-500/15 border border-red-500/40 rounded-md'
        : 'px-2 py-0.5 text-[10px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-md';
    modBadge.textContent = modInfo.action === 'suspended' ? 'Suspended' : 'Warned';
    titleRow.appendChild(modBadge);
  }

  const metaEl = document.createElement('p');
  metaEl.className = 'mt-1 text-xs text-slate-400 font-mono';
  metaEl.textContent = `First name: ${selected.firstName || 'Not provided'} · Joined ${formatAdminDate(
    selected.createdAtMs
  )} · ${selected.favorites.length} favorites`;

  titleWrap.appendChild(titleRow);
  titleWrap.appendChild(metaEl);
  identityRow.appendChild(avatarEl);
  identityRow.appendChild(titleWrap);
  header.appendChild(identityRow);

  const btnGroup = document.createElement('div');
  btnGroup.className = 'flex flex-wrap items-center gap-2';

  if (canModerate) {
    const modBtn = document.createElement('button');
    modBtn.type = 'button';
    modBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-amber-200 bg-amber-400/10 border border-amber-400/35 hover:bg-amber-400/20 rounded-lg whitespace-nowrap cursor-pointer';
    modBtn.textContent = modInfo ? 'Edit Moderation' : 'Warn / Suspend';
    modBtn.addEventListener('click', () => {
      state.admin.inspectorActionMode =
        state.admin.inspectorActionMode === 'moderate' ? null : 'moderate';
      renderAdminInspector();
    });
    btnGroup.appendChild(modBtn);

    if (modInfo) {
      const clearModBtn = document.createElement('button');
      clearModBtn.type = 'button';
      clearModBtn.className =
        'btn-tactile px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/35 hover:bg-emerald-500/20 rounded-lg whitespace-nowrap cursor-pointer';
      clearModBtn.textContent = 'Lift Moderation';
      clearModBtn.addEventListener('click', async () => {
        try {
          setAdminStatus('');
          await clearUserModeration(selected.uid);
          state.admin.moderatedMap.delete(selected.uid);
          updateAdminTabCounts();
          renderAdminAccountsList();
          renderAdminInspector();
          setAdminStatus(`Cleared moderation for "${selected.username}".`, false);
          recordStaffLog('moderation_clear', selected.username, 'Lifted account warning/suspension');
        } catch (err) {
          setAdminStatus(err instanceof Error ? err.message : 'Unable to clear moderation.', true);
        }
      });
      btnGroup.appendChild(clearModBtn);
    }
  }

  if (canOwnerManage) {
    const wipeBtn = document.createElement('button');
    wipeBtn.type = 'button';
    wipeBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 border border-slate-700 hover:border-amber-400 rounded-lg whitespace-nowrap cursor-pointer';
    wipeBtn.textContent = 'Wipe Saves';
    wipeBtn.addEventListener('click', () => confirmOwnerWipeUserSaves(selected));
    btnGroup.appendChild(wipeBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/40 hover:bg-red-500/20 rounded-lg whitespace-nowrap cursor-pointer';
    delBtn.textContent = 'Delete Account';
    delBtn.addEventListener('click', () => confirmAdminDeleteAccount(selected));
    btnGroup.appendChild(delBtn);
  } else if (canAdminManage) {
    const reqDelBtn = document.createElement('button');
    reqDelBtn.type = 'button';
    reqDelBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/40 hover:bg-red-500/20 rounded-lg whitespace-nowrap cursor-pointer';
    reqDelBtn.textContent = 'Request Deletion';
    reqDelBtn.addEventListener('click', () => {
      state.admin.inspectorActionMode =
        state.admin.inspectorActionMode === 'delete-request' ? null : 'delete-request';
      renderAdminInspector();
    });
    btnGroup.appendChild(reqDelBtn);
  }

  if (btnGroup.children.length > 0) {
    header.appendChild(btnGroup);
  }

  container.appendChild(header);

  if (modInfo) {
    const noticeBox = document.createElement('div');
    noticeBox.className =
      modInfo.action === 'suspended'
        ? 'mt-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200'
        : 'mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200';
    noticeBox.textContent = `${
      modInfo.action === 'suspended' ? 'Suspended' : 'Warning'
    } by ${modInfo.updatedByUsername}: ${modInfo.reason}`;
    container.appendChild(noticeBox);
  }

  if (state.admin.inspectorActionMode === 'delete-request' && canAdminManage) {
    const formCard = document.createElement('form');
    formCard.className =
      'mt-3 rounded-xl border border-red-500/40 bg-slate-900/90 p-3.5 space-y-2.5';

    const title = document.createElement('p');
    title.className = 'text-xs font-bold text-red-200';
    title.textContent = `Request Account Deletion for "${selected.username}"`;

    const reasonInput = document.createElement('textarea');
    reasonInput.rows = 2;
    reasonInput.maxLength = 500;
    reasonInput.required = true;
    reasonInput.placeholder = 'Explain to the Owner why this account should be deleted...';
    reasonInput.className =
      'w-full px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 bg-slate-950/90 border border-slate-700 rounded-lg focus:outline-none focus:border-red-400 resize-none';

    const row = document.createElement('div');
    row.className = 'flex items-center justify-end gap-2';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      state.admin.inspectorActionMode = null;
      renderAdminInspector();
    });

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className =
      'btn-tactile px-3.5 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-lg cursor-pointer';
    submitBtn.textContent = 'Send Request to Owner';

    row.appendChild(cancelBtn);
    row.appendChild(submitBtn);
    formCard.appendChild(title);
    formCard.appendChild(reasonInput);
    formCard.appendChild(row);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      try {
        setAdminStatus('');
        const reasonText = reasonInput.value.trim();
        await submitDeletionRequest(
          {
            targetUid: selected.uid,
            targetUsername: selected.username,
            reason: reasonText,
          },
          state.account.username
        );
        state.admin.inspectorActionMode = null;
        await refreshDeletionRequests();
        renderAdminInspector();
        setAdminStatus(`Sent deletion request for "${selected.username}" to Owner.`, false);
        recordStaffLog('deletion_request_create', selected.username, reasonText);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Unable to send deletion request.', true);
      } finally {
        submitBtn.disabled = false;
      }
    });

    container.appendChild(formCard);
  } else if (state.admin.inspectorActionMode === 'moderate' && canModerate) {
    const formCard = document.createElement('form');
    formCard.className =
      'mt-3 rounded-xl border border-amber-400/40 bg-slate-900/90 p-3.5 space-y-2.5';

    const title = document.createElement('p');
    title.className = 'text-xs font-bold text-amber-200';
    title.textContent = `Moderate "${selected.username}"`;

    const actionSelect = document.createElement('select');
    actionSelect.className =
      'w-full px-3 py-1.5 text-xs text-slate-100 bg-slate-950/90 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400';
    const warnOpt = document.createElement('option');
    warnOpt.value = 'warned';
    warnOpt.textContent = 'Send Account Warning (shown on sign-in)';
    const suspOpt = document.createElement('option');
    suspOpt.value = 'suspended';
    suspOpt.textContent = 'Suspend Account (blocks sign-in & staff access)';
    actionSelect.appendChild(warnOpt);
    actionSelect.appendChild(suspOpt);
    if (modInfo && modInfo.action === 'suspended') {
      actionSelect.value = 'suspended';
    }

    const reasonInput = document.createElement('input');
    reasonInput.type = 'text';
    reasonInput.maxLength = 300;
    reasonInput.required = true;
    reasonInput.value = modInfo ? modInfo.reason : '';
    reasonInput.placeholder = 'Reason shown to the user...';
    reasonInput.className =
      'w-full px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 bg-slate-950/90 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400';

    const row = document.createElement('div');
    row.className = 'flex items-center justify-end gap-2';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className =
      'btn-tactile px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      state.admin.inspectorActionMode = null;
      renderAdminInspector();
    });

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className =
      'btn-tactile px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer';
    submitBtn.textContent = 'Save Moderation';

    row.appendChild(cancelBtn);
    row.appendChild(submitBtn);
    formCard.appendChild(title);
    formCard.appendChild(actionSelect);
    formCard.appendChild(reasonInput);
    formCard.appendChild(row);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      submitBtn.disabled = true;
      try {
        setAdminStatus('');
        const modAction = actionSelect.value === 'suspended' ? 'suspended' : 'warned';
        const modReason = reasonInput.value.trim();
        await moderateUserAccount(
          {
            targetUid: selected.uid,
            targetUsername: selected.username,
            action: modAction,
            reason: modReason,
          },
          state.account.username
        );
        state.admin.moderatedMap.set(selected.uid, {
          uid: selected.uid,
          username: selected.username,
          action: modAction,
          reason: modReason,
          updatedByUsername: state.account.username,
          updatedAtMs: Date.now(),
        });
        state.admin.inspectorActionMode = null;
        updateAdminTabCounts();
        renderAdminAccountsList();
        renderAdminInspector();
        setAdminStatus(`Updated moderation status for "${selected.username}".`, false);
        recordStaffLog('moderation_set', selected.username, `${modAction}: ${modReason}`);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Unable to moderate account.', true);
      } finally {
        submitBtn.disabled = false;
      }
    });

    container.appendChild(formCard);
  }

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
      const displayTitle = gameObj ? gameObj.title : save.gameId;
      const row = document.createElement('div');
      row.className = 'rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2';

      const topLine = document.createElement('div');
      topLine.className = 'flex items-center justify-between gap-2';
      const gameName = document.createElement('span');
      gameName.className = 'text-xs font-semibold text-slate-100 truncate flex-1 min-w-0';
      gameName.textContent = displayTitle;

      const rightWrap = document.createElement('div');
      rightWrap.className = 'flex items-center gap-2 shrink-0';

      const timeEl = document.createElement('span');
      timeEl.className = 'text-[11px] font-mono text-slate-400';
      timeEl.textContent = `${formatDuration(save.playSeconds)} · ${formatRelativeTime(save.savedAt)}`;
      rightWrap.appendChild(timeEl);

      if (canOwnerManage) {
        const rmSaveBtn = document.createElement('button');
        rmSaveBtn.type = 'button';
        rmSaveBtn.className =
          'btn-tactile px-2 py-0.5 text-[10px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded cursor-pointer';
        rmSaveBtn.textContent = 'Remove Save';
        rmSaveBtn.addEventListener('click', () =>
          confirmOwnerDeleteSingleSave(selected, save.gameId, displayTitle)
        );
        rightWrap.appendChild(rmSaveBtn);
      }

      topLine.appendChild(gameName);
      topLine.appendChild(rightWrap);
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
  updateAdminHeaderAndStats();

  if (state.admin.loading) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading accounts...';
    listEl.appendChild(p);
    return;
  }

  const filterBar = document.createElement('div');
  filterBar.className = 'flex flex-wrap items-center justify-between gap-1.5 pb-1';

  const chipWrap = document.createElement('div');
  chipWrap.className = 'flex flex-wrap items-center gap-1.5';
  const staffCount = state.admin.accounts.filter((a) => a.isOwner || a.isAdmin).length;
  [
    { id: 'all', label: `All (${state.admin.accounts.length})` },
    {
      id: 'moderated',
      label: `Moderated (${state.admin.accounts.filter((a) => state.admin.moderatedMap.has(a.uid)).length})`,
    },
    { id: 'staff', label: `Staff (${staffCount})` },
  ].forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const active = state.admin.accountsFilter === opt.id;
    btn.className = active
      ? 'btn-tactile px-2.5 py-1 text-[11px] font-bold rounded-md bg-amber-400 text-slate-950 cursor-pointer'
      : 'btn-tactile px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 cursor-pointer';
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      state.admin.accountsFilter = opt.id;
      renderAdminAccountsList();
    });
    chipWrap.appendChild(btn);
  });

  const sortSelect = document.createElement('select');
  sortSelect.setAttribute('aria-label', 'Sort accounts');
  sortSelect.className =
    'px-2 py-1 text-[11px] font-semibold text-slate-200 bg-slate-900 border border-slate-700 rounded-md focus:outline-none focus:border-amber-400 cursor-pointer';
  [
    { id: 'default', label: 'Sort: Staff First' },
    { id: 'newest', label: 'Sort: Newest' },
    { id: 'favorites', label: 'Sort: Most Favs' },
    { id: 'az', label: 'Sort: A–Z' },
  ].forEach((opt) => {
    const option = document.createElement('option');
    option.value = opt.id;
    option.textContent = opt.label;
    sortSelect.appendChild(option);
  });
  sortSelect.value = state.admin.accountsSort || 'default';
  sortSelect.addEventListener('change', (e) => {
    state.admin.accountsSort = e.target.value;
    renderAdminAccountsList();
  });

  filterBar.appendChild(chipWrap);
  filterBar.appendChild(sortSelect);
  listEl.appendChild(filterBar);

  const q = state.admin.searchQuery.trim().toLowerCase();
  const filtered = state.admin.accounts.filter((a) => {
    if (state.admin.accountsFilter === 'moderated' && !state.admin.moderatedMap.has(a.uid)) {
      return false;
    }
    if (state.admin.accountsFilter === 'staff' && !a.isOwner && !a.isAdmin) {
      return false;
    }
    if (
      q &&
      !a.username.toLowerCase().includes(q) &&
      !(a.firstName || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  if (state.admin.accountsSort === 'newest') {
    filtered.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } else if (state.admin.accountsSort === 'favorites') {
    filtered.sort(
      (a, b) =>
        b.favorites.length - a.favorites.length || a.username.localeCompare(b.username)
    );
  } else if (state.admin.accountsSort === 'az') {
    filtered.sort((a, b) => a.username.localeCompare(b.username));
  }

  if (filtered.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = q
      ? 'No accounts match that search.'
      : state.admin.accountsFilter === 'moderated'
        ? 'No moderated accounts right now.'
        : state.admin.accountsFilter === 'staff'
          ? 'No staff accounts loaded.'
          : 'No accounts created yet.';
    listEl.appendChild(p);
    return;
  }

  filtered.forEach((account) => {
    const isSelected = account.uid === state.admin.selectedUid;
    const modInfo = state.admin.moderatedMap.get(account.uid);
    const isSelf = account.uid === state.account.user?.uid;

    const row = document.createElement('div');
    row.className = `rounded-xl border p-3 transition-colors ${
      isSelected
        ? 'border-amber-400/70 bg-amber-400/10'
        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
    }`;

    const topRow = document.createElement('div');
    topRow.className = 'flex items-center gap-2.5';

    const avatarEl = document.createElement('div');
    avatarEl.className =
      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full overflow-hidden bg-amber-400 text-xs font-bold text-slate-950 border border-amber-400/45';
    renderAvatarBadgeContent(
      avatarEl,
      account.photoDataUrl,
      account.firstName || account.username
    );

    const info = document.createElement('div');
    info.className = 'min-w-0 flex-1';

    const nameLine = document.createElement('div');
    nameLine.className = 'flex flex-wrap items-center gap-1.5';
    const nameEl = document.createElement('p');
    nameEl.className = 'text-sm font-semibold text-slate-100 truncate';
    nameEl.textContent = account.username;
    nameLine.appendChild(nameEl);

    if (account.firstName) {
      const fnBadge = document.createElement('span');
      fnBadge.className = 'text-[11px] font-medium text-amber-200/90 truncate';
      fnBadge.textContent = `(${account.firstName})`;
      nameLine.appendChild(fnBadge);
    }

    if (account.isOwner) {
      const badge = document.createElement('span');
      badge.className =
        'px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 bg-amber-400/15 border border-amber-400/35 rounded';
      badge.textContent = 'Owner';
      nameLine.appendChild(badge);
    } else if (account.isAdmin) {
      const badge = document.createElement('span');
      badge.className =
        'px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 bg-sky-400/15 border border-sky-400/35 rounded';
      badge.textContent = 'Admin';
      nameLine.appendChild(badge);
    }

    if (modInfo) {
      const modBadge = document.createElement('span');
      modBadge.className =
        modInfo.action === 'suspended'
          ? 'px-1.5 py-0.5 text-[10px] font-semibold text-red-300 bg-red-500/15 border border-red-500/35 rounded'
          : 'px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/35 rounded';
      modBadge.textContent = modInfo.action === 'suspended' ? 'Suspended' : 'Warned';
      nameLine.appendChild(modBadge);
    }

    const sub = document.createElement('p');
    sub.className = 'text-[11px] text-slate-400 mt-0.5 truncate';
    sub.textContent = `Joined ${formatAdminDate(account.createdAtMs)} · ${account.favorites.length} favs`;

    info.appendChild(nameLine);
    info.appendChild(sub);
    topRow.appendChild(avatarEl);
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

    if (state.account.isOwner && !account.isOwner && !isSelf) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className =
        'btn-tactile ml-auto px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md cursor-pointer';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => confirmAdminDeleteAccount(account));
      actions.appendChild(delBtn);
    } else if (state.account.isAdmin && !account.isOwner && !account.isAdmin && !isSelf) {
      const reqBtn = document.createElement('button');
      reqBtn.type = 'button';
      reqBtn.className =
        'btn-tactile ml-auto px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md cursor-pointer';
      reqBtn.textContent = 'Req Delete';
      reqBtn.addEventListener('click', () => {
        state.admin.inspectorActionMode = 'delete-request';
        selectAdminAccount(account.uid, { preserveActionMode: true });
      });
      actions.appendChild(reqBtn);
    }

    row.appendChild(topRow);
    row.appendChild(actions);
    listEl.appendChild(row);
  });
}

async function selectAdminAccount(uid, { preserveActionMode = false } = {}) {
  if (!hasStaffPanelAccess()) return;
  state.admin.selectedUid = uid;
  state.admin.selectedDetails = null;
  if (!preserveActionMode) {
    state.admin.inspectorActionMode = null;
  }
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

function confirmOwnerDeleteSingleSave(account, gameId, gameTitle) {
  if (!state.account.isOwner || !account || account.isOwner || !gameId) return;
  openDeleteConfirmModal({
    title: `Remove "${gameTitle}" Save?`,
    message: `This deletes only the saved progress for ${gameTitle} on ${account.username}'s account.`,
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await ownerDeleteSingleGameSave(account.uid, gameId);
        if (state.admin.selectedUid === account.uid) {
          await selectAdminAccount(account.uid);
        }
        setAdminStatus(`Removed "${gameTitle}" save for "${account.username}".`, false);
        recordStaffLog('remove_single_save', account.username, `Removed save for ${gameTitle}`);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Failed to remove saved game.', true);
      }
    },
  });
}

function confirmOwnerWipeUserSaves(account) {
  if (!state.account.isOwner || !account || account.isOwner) return;
  openDeleteConfirmModal({
    title: `Wipe Saves for "${account.username}"?`,
    message: `This will erase all cloud saves and stored game data for ${account.username}, while keeping their account open.`,
    onConfirm: async () => {
      try {
        setAdminStatus('');
        const count = await ownerWipeUserSaves(account.uid);
        if (state.admin.selectedUid === account.uid) {
          await selectAdminAccount(account.uid);
        }
        setAdminStatus(`Wiped ${count} saved entries for "${account.username}".`, false);
        recordStaffLog('wipe_user_saves', account.username, `Wiped ${count} save entries`);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Failed to wipe user saves.', true);
      }
    },
  });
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
        state.admin.moderatedMap.delete(account.uid);
        if (state.admin.selectedUid === account.uid) {
          state.admin.selectedUid = null;
          state.admin.selectedDetails = null;
        }
        renderAdminAccountsList();
        renderAdminInspector();
        await Promise.all([refreshDeletionRequests(), refreshAdminToolsData()]);
        setAdminStatus(`Deleted account "${account.username}".`, false);
        recordStaffLog('delete_account', account.username, 'Permanently deleted account and saves');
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

function setAdminPanelTab(tabName) {
  const validTabs = ['accounts', 'requests', 'suggestions', 'messages', 'tools', 'pin'];
  const normalized = validTabs.includes(tabName) ? tabName : 'accounts';
  state.admin.activeTab = normalized;

  const activeCls =
    'btn-tactile px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-400 text-slate-950 cursor-pointer';
  const inactiveCls =
    'btn-tactile px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer';

  if (els.adminTabAccounts) {
    els.adminTabAccounts.className = normalized === 'accounts' ? activeCls : inactiveCls;
  }
  if (els.adminTabRequests) {
    els.adminTabRequests.className = normalized === 'requests' ? activeCls : inactiveCls;
  }
  if (els.adminTabSuggestions) {
    els.adminTabSuggestions.className = normalized === 'suggestions' ? activeCls : inactiveCls;
  }
  if (els.adminTabMessages) {
    els.adminTabMessages.className = normalized === 'messages' ? activeCls : inactiveCls;
  }
  if (els.adminTabTools) {
    els.adminTabTools.className = normalized === 'tools' ? activeCls : inactiveCls;
  }
  if (els.adminTabPin) {
    els.adminTabPin.className = normalized === 'pin' ? activeCls : inactiveCls;
  }
  if (els.adminSearchInput) {
    els.adminSearchInput.classList.toggle('hidden', normalized !== 'accounts');
  }
  if (els.adminAccountsView) {
    els.adminAccountsView.classList.toggle('hidden', normalized !== 'accounts');
  }
  if (els.adminRequestsView) {
    els.adminRequestsView.classList.toggle('hidden', normalized !== 'requests');
  }
  if (els.adminSuggestionsView) {
    els.adminSuggestionsView.classList.toggle('hidden', normalized !== 'suggestions');
  }
  if (els.adminMessagesView) {
    els.adminMessagesView.classList.toggle('hidden', normalized !== 'messages');
  }
  if (els.adminToolsView) {
    els.adminToolsView.classList.toggle('hidden', normalized !== 'tools');
  }
  if (els.adminPinView) {
    els.adminPinView.classList.toggle('hidden', normalized !== 'pin');
  }

  if (isAdminPanelOpen()) {
    if (normalized === 'requests') markStaffSectionRead('requests');
    if (normalized === 'suggestions') markStaffSectionRead('suggestions');
    if (normalized === 'messages') markStaffSectionRead('messages');
    if (normalized === 'tools') markStaffSectionRead('logs');
  }

  if (normalized === 'messages') {
    renderAdminMessagesList();
    if (els.adminMessageInput) els.adminMessageInput.focus();
  }
  if (normalized === 'pin') {
    renderPanelPinSettingsUI();
  }
}

function renderDeletionRequestsList() {
  const container = els.adminRequestsView;
  if (!container) return;
  container.replaceChildren();
  updateAdminTabCounts();

  if (state.admin.requestsLoading) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading deletion requests...';
    container.appendChild(p);
    return;
  }

  const allReqs = state.admin.deletionRequests;
  const pendingCount = allReqs.filter((r) => r.status === 'pending').length;
  const approvedCount = allReqs.filter((r) => r.status === 'approved').length;
  const rejectedCount = allReqs.filter((r) => r.status === 'rejected').length;

  const filterBar = document.createElement('div');
  filterBar.className = 'flex flex-wrap items-center gap-2 pb-1';
  [
    { id: 'pending', label: `Pending (${pendingCount})` },
    { id: 'all', label: `All (${allReqs.length})` },
    { id: 'approved', label: `Approved (${approvedCount})` },
    { id: 'rejected', label: `Rejected (${rejectedCount})` },
  ].forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.admin.requestsFilter === opt.id;
    btn.className = isActive
      ? 'btn-tactile px-3 py-1 text-[11px] font-bold rounded-md bg-amber-400 text-slate-950 cursor-pointer'
      : 'btn-tactile px-3 py-1 text-[11px] font-semibold rounded-md bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer';
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      state.admin.requestsFilter = opt.id;
      renderDeletionRequestsList();
    });
    filterBar.appendChild(btn);
  });

  if (state.account.isOwner && approvedCount + rejectedCount > 0) {
    const resolvedIds = allReqs
      .filter((r) => r.status === 'approved' || r.status === 'rejected')
      .map((r) => r.requestId);
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className =
      'btn-tactile ml-auto px-3 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md cursor-pointer';
    clearBtn.textContent = `Clear Resolved (${resolvedIds.length})`;
    clearBtn.addEventListener('click', () => {
      openDeleteConfirmModal({
        title: 'Clear Resolved Deletion Requests?',
        message: `Remove ${resolvedIds.length} already-approved and rejected requests from history? Pending requests will stay intact.`,
        onConfirm: async () => {
          try {
            setAdminStatus('');
            const removed = await clearResolvedDeletionRequests(resolvedIds);
            state.admin.deletionRequests = state.admin.deletionRequests.filter(
              (r) => !resolvedIds.includes(r.requestId)
            );
            renderDeletionRequestsList();
            setAdminStatus(`Cleared ${removed} resolved deletion requests.`, false);
            recordStaffLog('clear_resolved_requests', 'Delete Requests', `Cleared ${removed} resolved entries`);
          } catch (err) {
            setAdminStatus(
              err instanceof Error ? err.message : 'Unable to clear resolved requests.',
              true
            );
          }
        },
      });
    });
    filterBar.appendChild(clearBtn);
  }
  container.appendChild(filterBar);

  const visible = allReqs.filter((req) =>
    state.admin.requestsFilter === 'all' ? true : req.status === state.admin.requestsFilter
  );

  if (visible.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'text-xs text-slate-400';
    empty.textContent =
      allReqs.length === 0
        ? 'No account deletion requests yet. Admins can request deletions from the Accounts tab.'
        : 'No deletion requests in this filter.';
    container.appendChild(empty);
    return;
  }

  visible.forEach((req) => {
    const card = document.createElement('div');
    card.className = 'rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5';

    const top = document.createElement('div');
    top.className = 'flex flex-wrap items-start justify-between gap-2';

    const info = document.createElement('div');
    const titleLine = document.createElement('div');
    titleLine.className = 'flex flex-wrap items-center gap-2';

    const statusBadge = document.createElement('span');
    if (req.status === 'approved') {
      statusBadge.className =
        'px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 rounded-md';
      statusBadge.textContent = 'Approved & Deleted';
    } else if (req.status === 'rejected') {
      statusBadge.className =
        'px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300 bg-slate-700/60 border border-slate-600 rounded-md';
      statusBadge.textContent = 'Rejected';
    } else {
      statusBadge.className =
        'px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-300 bg-amber-400/15 border border-amber-400/35 rounded-md';
      statusBadge.textContent = 'Pending Owner Review';
    }

    const targetName = document.createElement('h3');
    targetName.className = 'text-sm font-bold text-slate-50';
    targetName.textContent = `Account: ${req.targetUsername}`;

    titleLine.appendChild(statusBadge);
    titleLine.appendChild(targetName);

    const meta = document.createElement('p');
    meta.className = 'mt-1 text-[11px] text-slate-400';
    meta.textContent = `Requested by ${req.requestedByUsername} · ${
      req.createdAtMs ? formatRelativeTime(req.createdAtMs) : 'Recently'
    }`;

    info.appendChild(titleLine);
    info.appendChild(meta);
    top.appendChild(info);

    if (
      req.status === 'pending' &&
      !state.account.isOwner &&
      req.requestedByUid === state.account.user?.uid
    ) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className =
        'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md cursor-pointer';
      cancelBtn.textContent = 'Withdraw Request';
      cancelBtn.addEventListener('click', async () => {
        try {
          setAdminStatus('');
          await withdrawDeletionRequest(req.requestId);
          state.admin.deletionRequests = state.admin.deletionRequests.filter(
            (item) => item.requestId !== req.requestId
          );
          renderDeletionRequestsList();
          setAdminStatus(`Withdrew deletion request for "${req.targetUsername}".`, false);
          recordStaffLog('deletion_request_withdraw', req.targetUsername, 'Admin withdrew pending request');
        } catch (err) {
          setAdminStatus(err instanceof Error ? err.message : 'Unable to withdraw request.', true);
        }
      });
      top.appendChild(cancelBtn);
    }

    card.appendChild(top);

    const reasonEl = document.createElement('p');
    reasonEl.className =
      'rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 whitespace-pre-wrap break-words';
    reasonEl.textContent = `Reason: ${req.reason}`;
    card.appendChild(reasonEl);

    if (req.reviewNote) {
      const noteEl = document.createElement('p');
      noteEl.className = 'text-xs text-amber-300/90';
      noteEl.textContent = `Owner Note: ${req.reviewNote}`;
      card.appendChild(noteEl);
    }

    if (state.account.isOwner && req.status === 'pending') {
      const actionBar = document.createElement('div');
      actionBar.className = 'pt-1 flex flex-wrap items-center gap-2';

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.maxLength = 300;
      noteInput.placeholder = 'Optional review note...';
      noteInput.className =
        'flex-1 min-w-[180px] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 bg-slate-950/90 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400';

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className =
        'btn-tactile px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg cursor-pointer';
      rejectBtn.textContent = 'Reject';
      rejectBtn.addEventListener('click', async () => {
        rejectBtn.disabled = true;
        try {
          setAdminStatus('');
          const noteText = noteInput.value.trim();
          await resolveDeletionRequest({
            requestId: req.requestId,
            decision: 'rejected',
            targetUid: req.targetUid,
            targetUsername: req.targetUsername,
            reviewNote: noteText,
          });
          await refreshDeletionRequests();
          setAdminStatus(`Rejected deletion request for "${req.targetUsername}".`, false);
          recordStaffLog('deletion_request_reject', req.targetUsername, noteText || 'Rejected by Owner');
        } catch (err) {
          setAdminStatus(err instanceof Error ? err.message : 'Unable to reject request.', true);
          rejectBtn.disabled = false;
        }
      });

      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className =
        'btn-tactile px-3.5 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-lg cursor-pointer';
      approveBtn.textContent = 'Approve & Delete';
      approveBtn.addEventListener('click', () => {
        openDeleteConfirmModal({
          title: `Approve & Delete "${req.targetUsername}"?`,
          message: `This will approve ${req.requestedByUsername}'s request and permanently delete ${req.targetUsername}'s account and saves.`,
          onConfirm: async () => {
            try {
              setAdminStatus('');
              const noteText = noteInput.value.trim();
              await resolveDeletionRequest({
                requestId: req.requestId,
                decision: 'approved',
                targetUid: req.targetUid,
                targetUsername: req.targetUsername,
                reviewNote: noteText,
              });
              await refreshAdminAll();
              setAdminStatus(`Approved & deleted account "${req.targetUsername}".`, false);
              recordStaffLog(
                'deletion_request_approve',
                req.targetUsername,
                noteText || 'Approved and deleted account'
              );
            } catch (err) {
              setAdminStatus(err instanceof Error ? err.message : 'Unable to approve request.', true);
            }
          },
        });
      });

      actionBar.appendChild(noteInput);
      actionBar.appendChild(rejectBtn);
      actionBar.appendChild(approveBtn);
      card.appendChild(actionBar);
    }

    container.appendChild(card);
  });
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

  const controlsWrap = document.createElement('div');
  controlsWrap.className = 'space-y-2 pb-1';

  const typeBar = document.createElement('div');
  typeBar.className = 'flex flex-wrap items-center justify-between gap-2';

  const typeChips = document.createElement('div');
  typeChips.className = 'flex flex-wrap items-center gap-1.5';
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
    typeChips.appendChild(btn);
  });

  const statusChips = document.createElement('div');
  statusChips.className = 'flex flex-wrap items-center gap-1.5';
  [
    { id: 'all', label: 'Any Status' },
    { id: 'open', label: 'Open' },
    { id: 'planned', label: 'Planned' },
    { id: 'fixed', label: 'Fixed' },
  ].forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = (state.admin.suggestionsStatusFilter || 'all') === opt.id;
    btn.className = isActive
      ? 'btn-tactile px-2.5 py-1 text-[11px] font-bold rounded-md bg-sky-400 text-slate-950 cursor-pointer'
      : 'btn-tactile px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800 cursor-pointer';
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      state.admin.suggestionsStatusFilter = opt.id;
      renderAdminSuggestionsList();
    });
    statusChips.appendChild(btn);
  });

  typeBar.appendChild(typeChips);
  typeBar.appendChild(statusChips);
  controlsWrap.appendChild(typeBar);

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.value = state.admin.suggestionsSearchQuery || '';
  searchInput.placeholder = 'Search reports, ideas, notes, or submitter username...';
  searchInput.className =
    'w-full px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 bg-slate-950/90 border border-slate-700 rounded-lg focus:outline-none focus:border-amber-400';
  controlsWrap.appendChild(searchInput);

  const itemsWrap = document.createElement('div');
  itemsWrap.className = 'space-y-3';

  const renderItems = () => {
    itemsWrap.replaceChildren();
    const statusFilter = state.admin.suggestionsStatusFilter || 'all';
    const searchQ = (state.admin.suggestionsSearchQuery || '').trim().toLowerCase();

    const visibleSuggestions = allSuggestions.filter((sug) => {
      if (state.admin.suggestionsFilter === 'bug' && sug.suggestionType !== 'bug') return false;
      if (state.admin.suggestionsFilter === 'feature' && sug.suggestionType !== 'feature') return false;
      if (
        state.admin.suggestionsFilter === 'game' &&
        (sug.suggestionType === 'feature' || sug.suggestionType === 'bug')
      ) {
        return false;
      }
      if (statusFilter !== 'all' && sug.status !== statusFilter) return false;
      if (searchQ) {
        const hay = `${sug.title} ${sug.notes || ''} ${sug.submittedByUsername} ${sug.staffReply || ''}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    });

    if (visibleSuggestions.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'text-xs text-slate-400';
      empty.textContent =
        allSuggestions.length === 0
          ? 'No game suggestions, feature ideas, or bug reports submitted yet.'
          : 'No submissions match these filters.';
      itemsWrap.appendChild(empty);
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
      topRow.className = 'flex flex-wrap items-start justify-between gap-3';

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

      const statusBadge = document.createElement('span');
      if (sug.status === 'fixed') {
        statusBadge.className =
          'px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 rounded-md shrink-0';
        statusBadge.textContent = 'Fixed';
      } else if (sug.status === 'planned') {
        statusBadge.className =
          'px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-300 bg-sky-500/15 border border-sky-500/35 rounded-md shrink-0';
        statusBadge.textContent = 'Planned';
      } else {
        statusBadge.className =
          'px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300 bg-slate-800 border border-slate-700 rounded-md shrink-0';
        statusBadge.textContent = 'Open';
      }

      const titleEl = document.createElement('h3');
      titleEl.className = 'text-sm font-semibold text-slate-50 break-words';
      titleEl.textContent = sug.title;

      titleLine.appendChild(typeBadge);
      titleLine.appendChild(statusBadge);
      titleLine.appendChild(titleEl);

      const metaEl = document.createElement('p');
      metaEl.className = 'mt-1 text-[11px] text-slate-400';
      const timeLabel = sug.createdAtMs ? formatRelativeTime(sug.createdAtMs) : 'Recently';
      metaEl.textContent = sug.handledByUsername
        ? `Submitted by ${sug.submittedByUsername} · ${timeLabel} · Updated by ${sug.handledByUsername}`
        : `Submitted by ${sug.submittedByUsername} · ${timeLabel}`;

      titleWrap.appendChild(titleLine);
      titleWrap.appendChild(metaEl);

      const actionBtns = document.createElement('div');
      actionBtns.className = 'flex flex-wrap items-center gap-1.5 shrink-0';

      [
        { status: 'planned', label: 'Planned' },
        { status: 'fixed', label: 'Fixed' },
        { status: 'open', label: 'Reopen' },
      ].forEach((act) => {
        if (sug.status === act.status) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md cursor-pointer';
        btn.textContent = act.label;
        btn.addEventListener('click', async () => {
          try {
            setAdminStatus('');
            await updateSuggestionStatus(
              sug.suggestionId,
              act.status,
              state.account.username,
              sug.staffReply || ''
            );
            sug.status = act.status;
            sug.handledByUsername = state.account.username;
            updateAdminTabCounts();
            renderItems();
            setAdminStatus(`Marked "${sug.title}" as ${act.status}.`, false);
            recordStaffLog('report_status', sug.title, `Changed status to ${act.status}`);
          } catch (err) {
            setAdminStatus(err instanceof Error ? err.message : 'Unable to update status.', true);
          }
        });
        actionBtns.appendChild(btn);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className =
        'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md whitespace-nowrap shrink-0 cursor-pointer';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => confirmAdminDeleteSuggestion(sug));
      actionBtns.appendChild(delBtn);

      topRow.appendChild(titleWrap);
      topRow.appendChild(actionBtns);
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

      if (sug.staffReply) {
        const replyBanner = document.createElement('p');
        replyBanner.className =
          'mt-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-200 break-words';
        replyBanner.textContent = `Staff Note (${sug.handledByUsername || 'Staff'}): ${sug.staffReply}`;
        card.appendChild(replyBanner);
      }

      const replyBar = document.createElement('form');
      replyBar.className = 'mt-2.5 flex flex-wrap items-center gap-2';

      const replyInput = document.createElement('input');
      replyInput.type = 'text';
      replyInput.maxLength = 300;
      replyInput.value = sug.staffReply || '';
      replyInput.placeholder = 'Write a staff triage note or reply (up to 300 chars)...';
      replyInput.className =
        'flex-1 min-w-[200px] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 bg-slate-950/90 border border-slate-700 rounded-lg focus:outline-none focus:border-sky-400';

      const replyBtn = document.createElement('button');
      replyBtn.type = 'submit';
      replyBtn.className =
        'btn-tactile px-3 py-1.5 text-[11px] font-semibold text-sky-200 bg-sky-500/15 border border-sky-500/35 hover:bg-sky-500/25 rounded-lg cursor-pointer whitespace-nowrap';
      replyBtn.textContent = 'Save Note';

      replyBar.appendChild(replyInput);
      replyBar.appendChild(replyBtn);
      replyBar.addEventListener('submit', async (e) => {
        e.preventDefault();
        replyBtn.disabled = true;
        try {
          setAdminStatus('');
          const cleanNote = replyInput.value.trim();
          await updateSuggestionStatus(
            sug.suggestionId,
            sug.status,
            state.account.username,
            cleanNote
          );
          sug.staffReply = cleanNote;
          sug.handledByUsername = state.account.username;
          renderItems();
          setAdminStatus(`Saved staff note on "${sug.title}".`, false);
          recordStaffLog('report_reply', sug.title, cleanNote || 'Cleared staff note');
        } catch (err) {
          setAdminStatus(err instanceof Error ? err.message : 'Unable to save note.', true);
        } finally {
          replyBtn.disabled = false;
        }
      });
      card.appendChild(replyBar);

      itemsWrap.appendChild(card);
    });
  };

  searchInput.addEventListener('input', (e) => {
    state.admin.suggestionsSearchQuery = e.target.value;
    renderItems();
  });

  container.appendChild(controlsWrap);
  container.appendChild(itemsWrap);
  renderItems();
}

function confirmAdminDeleteSuggestion(sug) {
  if (!hasStaffPanelAccess() || !sug) return;
  openDeleteConfirmModal({
    title: `Remove Report / Idea "${sug.title}"?`,
    message: 'This will remove the item from the staff reports & suggestions list.',
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await adminDeleteGameSuggestion(sug.suggestionId);
        state.admin.suggestions = state.admin.suggestions.filter(
          (item) => item.suggestionId !== sug.suggestionId
        );
        renderAdminSuggestionsList();
        setAdminStatus(`Removed "${sug.title}".`, false);
        recordStaffLog('report_delete', sug.title, 'Removed suggestion or bug report');
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Failed to remove item.', true);
      }
    },
  });
}

function getAnnouncementToneStyle(rawTone) {
  if (rawTone === 'emerald') {
    return {
      tone: 'emerald',
      label: 'Update',
      bannerCls: 'mt-4 rounded-xl border border-emerald-400/45 bg-emerald-500/10 px-4 py-3 shadow-lg',
      bannerBadgeCls:
        'mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-emerald-400 text-slate-950',
      modalBorderCls: 'border-emerald-400/50',
      modalBadgeCls:
        'px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-md bg-emerald-400 text-slate-950',
    };
  }
  if (rawTone === 'red') {
    return {
      tone: 'red',
      label: 'Alert',
      bannerCls: 'mt-4 rounded-xl border border-red-400/45 bg-red-500/10 px-4 py-3 shadow-lg',
      bannerBadgeCls:
        'mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-red-500 text-white',
      modalBorderCls: 'border-red-400/50',
      modalBadgeCls:
        'px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-md bg-red-500 text-white',
    };
  }
  if (rawTone === 'amber') {
    return {
      tone: 'amber',
      label: 'Notice',
      bannerCls: 'mt-4 rounded-xl border border-amber-400/45 bg-amber-500/10 px-4 py-3 shadow-lg',
      bannerBadgeCls:
        'mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-400 text-slate-950',
      modalBorderCls: 'border-amber-400/45',
      modalBadgeCls:
        'px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-md bg-amber-400 text-slate-950',
    };
  }
  return {
    tone: 'announcement',
    label: 'Announcement',
    bannerCls: 'mt-4 rounded-xl border border-sky-400/50 bg-sky-500/10 px-4 py-3 shadow-lg',
    bannerBadgeCls:
      'mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-sky-400 text-slate-950',
    modalBorderCls: 'border-sky-400/50',
    modalBadgeCls:
      'px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded-md bg-sky-400 text-slate-950',
  };
}

function hasActiveSiteAnnouncement(data) {
  return Boolean(data && data.enabled && (data.title || data.message));
}

function isSiteAnnouncementModalOpen() {
  return Boolean(
    els.siteAnnouncementModal && !els.siteAnnouncementModal.classList.contains('hidden')
  );
}

function openSiteAnnouncementModal({ overrideData = null, force = false } = {}) {
  const modal = els.siteAnnouncementModal;
  if (!modal) return false;
  const data = overrideData || state.announcement.data;
  if (!force && !hasActiveSiteAnnouncement(data)) {
    return false;
  }

  const style = getAnnouncementToneStyle(data ? data.tone : 'announcement');
  if (els.siteAnnouncementModalCard) {
    els.siteAnnouncementModalCard.className = `w-full max-w-md rounded-2xl border ${style.modalBorderCls} bg-slate-900 p-5 sm:p-6 shadow-2xl my-auto space-y-4`;
  }
  if (els.siteAnnouncementModalBadge) {
    els.siteAnnouncementModalBadge.className = style.modalBadgeCls;
    els.siteAnnouncementModalBadge.textContent = style.label;
  }
  if (els.siteAnnouncementModalTitle) {
    els.siteAnnouncementModalTitle.textContent =
      (data && data.title) || 'Site Announcement';
  }
  if (els.siteAnnouncementModalBody) {
    const msg = (data && data.message) || '';
    els.siteAnnouncementModalBody.textContent = msg;
    els.siteAnnouncementModalBody.classList.toggle('hidden', !msg);
  }
  if (els.siteAnnouncementModalMeta) {
    const parts = [];
    if (data && data.updatedByUsername) parts.push(`Posted by ${data.updatedByUsername}`);
    if (data && data.updatedAtMs) parts.push(formatAdminDate(data.updatedAtMs));
    els.siteAnnouncementModalMeta.textContent = parts.join(' · ');
    els.siteAnnouncementModalMeta.classList.toggle('hidden', parts.length === 0);
  }

  modal.classList.remove('hidden');
  if (els.siteAnnouncementModalOkBtn) {
    els.siteAnnouncementModalOkBtn.focus();
  }
  return true;
}

function closeSiteAnnouncementModal() {
  if (!els.siteAnnouncementModal) return;
  els.siteAnnouncementModal.classList.add('hidden');
  if (state.whatsNew.pendingWelcome) {
    state.whatsNew.pendingWelcome = false;
    if (!state.account.user && !hasOnboarded()) {
      openWelcomeModal();
    }
  }
}

function maybeShowSiteAnnouncementAfterWhatsNew() {
  if (hasActiveSiteAnnouncement(state.announcement.data)) {
    return openSiteAnnouncementModal();
  }
  return false;
}

async function loadSiteAnnouncementData() {
  const data = await fetchSiteAnnouncement();
  state.announcement.data = data;
}

function startSiteAnnouncementListener() {
  loadSiteAnnouncementData();
  if (typeof state.announcement.unsub === 'function') {
    try {
      state.announcement.unsub();
    } catch {
      // Ignore cleanup issues
    }
  }
  state.announcement.unsub = subscribeToSiteAnnouncement((data) => {
    state.announcement.data = data;
    state.admin.announcement = data;
    if (isAdminPanelOpen() && state.admin.activeTab === 'tools') {
      updateAnnouncementStatusBadge(data);
    }
  });
}

function applySiteSettingsData(data) {
  const cleanDisabled = Array.isArray(data && data.disabledGameIds)
    ? data.disabledGameIds.filter((id) => typeof id === 'string')
    : [];
  const rawSpotlights = Array.isArray(data && data.spotlights) ? data.spotlights : [];
  const cleanSpotlights = rawSpotlights
    .filter((sp) => sp && typeof sp.gameId === 'string' && sp.gameId)
    .map((sp, idx) => ({
      id: typeof sp.id === 'string' && sp.id ? sp.id : `sp_${idx + 1}_${sp.gameId}`,
      gameId: sp.gameId,
      tagline: typeof sp.tagline === 'string' ? sp.tagline : '',
      expiresAtMs: Number(sp.expiresAtMs) > 0 ? Math.floor(Number(sp.expiresAtMs)) : 0,
    }));
  if (cleanSpotlights.length === 0 && data && typeof data.featuredGameId === 'string' && data.featuredGameId) {
    cleanSpotlights.push({
      id: 'legacy_1',
      gameId: data.featuredGameId,
      tagline: typeof data.featuredTagline === 'string' ? data.featuredTagline : '',
      expiresAtMs: 0,
    });
  }

  state.siteSettings = {
    featuredGameId: cleanSpotlights[0] ? cleanSpotlights[0].gameId : '',
    featuredTagline: cleanSpotlights[0] ? cleanSpotlights[0].tagline : '',
    spotlights: cleanSpotlights,
    disabledGameIds: cleanDisabled,
    disabledSet: new Set(cleanDisabled),
    maintenanceMode: Boolean(data && data.maintenanceMode),
    maintenanceMessage:
      data && typeof data.maintenanceMessage === 'string' ? data.maintenanceMessage : '',
    updatedByUsername:
      data && typeof data.updatedByUsername === 'string' ? data.updatedByUsername : '',
    updatedAtMs: data && typeof data.updatedAtMs === 'number' ? data.updatedAtMs : 0,
  };
}

function formatDatetimeLocalValue(ms) {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

function formatSpotlightExpiryLabel(expiresAtMs) {
  if (!expiresAtMs) return 'Stays until deleted';
  const now = Date.now();
  if (expiresAtMs <= now) return 'Expired — removing...';
  const diffMin = Math.ceil((expiresAtMs - now) / 60000);
  const exactStr = new Date(expiresAtMs).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  if (diffMin < 60) return `Auto-removes in ${diffMin}m (${exactStr})`;
  return `Auto-removes ${exactStr}`;
}

async function checkExpiredSpotlights() {
  const list = Array.isArray(state.siteSettings && state.siteSettings.spotlights)
    ? state.siteSettings.spotlights
    : [];
  if (list.length === 0) return;

  const now = Date.now();
  const hasExpired = list.some((sp) => sp.expiresAtMs > 0 && sp.expiresAtMs <= now);
  if (!hasExpired) return;

  const remaining = list.filter((sp) => !sp.expiresAtMs || sp.expiresAtMs > now);
  applySiteSettingsData({
    ...state.siteSettings,
    spotlights: remaining,
    featuredGameId: remaining[0] ? remaining[0].gameId : '',
    featuredTagline: remaining[0] ? remaining[0].tagline : '',
  });
  if (state.games.length > 0) {
    renderFeaturedCarousel();
  }
  if (isAdminPanelOpen() && state.admin.activeTab === 'tools') {
    renderAdminSpotlightsList();
    renderSpotlightGameOptions();
  }

  if (hasStaffPanelAccess()) {
    try {
      await saveSiteSettings(
        {
          spotlights: remaining,
          disabledGameIds: state.siteSettings.disabledGameIds || [],
          maintenanceMode: Boolean(state.siteSettings.maintenanceMode),
          maintenanceMessage: state.siteSettings.maintenanceMessage || '',
        },
        state.account.username || 'Staff'
      );
    } catch {
      // Non-critical background cleanup
    }
  }
}

function startSpotlightExpirationWatcher() {
  if (state.spotlightExpiryTimer) {
    clearInterval(state.spotlightExpiryTimer);
  }
  state.spotlightExpiryTimer = setInterval(checkExpiredSpotlights, 15000);
}

function renderSiteMaintenanceBanner() {
  const banner = els.siteMaintenanceBanner;
  if (!banner) return;
  const active = Boolean(state.siteSettings && state.siteSettings.maintenanceMode);
  banner.classList.toggle('hidden', !active);
  if (active && els.siteMaintenanceMessage) {
    const customMsg = (state.siteSettings.maintenanceMessage || '').trim();
    const baseMsg = customMsg || 'Game launches are temporarily paused while we update the arcade.';
    els.siteMaintenanceMessage.textContent = hasStaffPanelAccess()
      ? `${baseMsg} (Staff can still test games while maintenance mode is active.)`
      : baseMsg;
  }
}

async function loadSiteSettingsConfig() {
  const data = await fetchSiteSettings();
  applySiteSettingsData(data);
  checkExpiredSpotlights();
  renderSiteMaintenanceBanner();
  if (state.games.length > 0) {
    renderFeaturedCarousel();
    renderCatalog();
  }
}

function renderSpotlightGameOptions() {
  const select = els.adminSpotlightSelect;
  if (!select) return;
  const currentVal = select.value || '';
  const search = (state.admin.spotlightSearch || '').trim().toLowerCase();

  select.replaceChildren();
  const defOpt = document.createElement('option');
  defOpt.value = '';
  defOpt.textContent = 'Choose a game to add to Spotlight...';
  select.appendChild(defOpt);

  const sorted = [...state.games].sort((a, b) => a.title.localeCompare(b.title));
  let count = 0;
  for (const game of sorted) {
    if (search && !game.title.toLowerCase().includes(search) && !game.id.toLowerCase().includes(search)) {
      continue;
    }
    const opt = document.createElement('option');
    opt.value = game.id;
    opt.textContent = isGameDisabled(game.id) ? `${game.title} (Under Maintenance)` : game.title;
    select.appendChild(opt);
    count += 1;
    if (count >= 250 && !search) break;
  }
  if (currentVal && [...select.options].some((o) => o.value === currentVal)) {
    select.value = currentVal;
  } else {
    select.value = '';
  }
}

function renderAdminSpotlightsList() {
  const listEl = els.adminSpotlightsList;
  if (!listEl) return;
  listEl.replaceChildren();

  const activeList = getActiveSpotlights();
  if (els.adminSpotlightClearBtn) {
    els.adminSpotlightClearBtn.classList.toggle('hidden', activeList.length === 0);
  }

  if (activeList.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-500';
    p.textContent = `No custom spotlights added yet. Showing all ${FEATURED_GAME_IDS.length} default featured games.`;
    listEl.appendChild(p);
    return;
  }

  activeList.forEach((sp, idx) => {
    const game = getGameById(sp.gameId);
    const titleText = game ? game.title : sp.gameId;

    const card = document.createElement('div');
    card.className =
      'rounded-xl border border-amber-400/35 bg-slate-950/75 p-3 space-y-2.5';

    const top = document.createElement('div');
    top.className = 'flex flex-wrap items-center justify-between gap-2';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-2.5 min-w-0';

    if (game) {
      const thumb = document.createElement('img');
      thumb.alt = titleText;
      thumb.className =
        'h-9 w-9 rounded-lg object-contain bg-slate-900 border border-slate-800 p-0.5 shrink-0';
      attachResilientGameImage(thumb, game, {
        fallbackClassName:
          'h-9 w-9 rounded-lg object-cover bg-slate-900 border border-slate-800 shrink-0',
      });
      left.appendChild(thumb);
    }

    const info = document.createElement('div');
    info.className = 'min-w-0';

    const titleRow = document.createElement('div');
    titleRow.className = 'flex flex-wrap items-center gap-1.5';

    const slotBadge = document.createElement('span');
    slotBadge.className =
      'px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-400 text-slate-950';
    slotBadge.textContent = `Slide #${idx + 1}`;
    titleRow.appendChild(slotBadge);

    const nameEl = document.createElement('p');
    nameEl.className = 'text-xs font-bold text-slate-100 truncate';
    nameEl.textContent = titleText;
    titleRow.appendChild(nameEl);

    if (sp.tagline) {
      const tagEl = document.createElement('span');
      tagEl.className = 'text-[11px] text-amber-300 truncate';
      tagEl.textContent = `· ${sp.tagline}`;
      titleRow.appendChild(tagEl);
    }

    const expLabel = document.createElement('p');
    expLabel.className = 'text-[11px] font-mono text-slate-400 mt-0.5';
    expLabel.textContent = formatSpotlightExpiryLabel(sp.expiresAtMs);

    info.appendChild(titleRow);
    info.appendChild(expLabel);
    left.appendChild(info);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className =
      'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-lg cursor-pointer shrink-0';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => handleDeleteSingleSpotlight(sp.id, titleText));

    top.appendChild(left);
    top.appendChild(delBtn);

    const timerRow = document.createElement('div');
    timerRow.className = 'flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80';

    const timerLbl = document.createElement('span');
    timerLbl.className = 'text-[11px] font-semibold text-slate-300';
    timerLbl.textContent = 'Auto-remove:';

    const dtInput = document.createElement('input');
    dtInput.type = 'datetime-local';
    dtInput.value = formatDatetimeLocalValue(sp.expiresAtMs);
    dtInput.setAttribute('aria-label', `Auto-remove date and time for ${titleText}`);
    dtInput.className =
      'px-2.5 py-1 text-[11px] text-slate-100 bg-slate-900 border border-slate-700 rounded-md focus:outline-none focus:border-amber-400 [color-scheme:dark]';

    const saveTimerBtn = document.createElement('button');
    saveTimerBtn.type = 'button';
    saveTimerBtn.className =
      'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-amber-200 bg-amber-400/10 border border-amber-400/35 hover:bg-amber-400/20 rounded-md cursor-pointer';
    saveTimerBtn.textContent = 'Save Time';
    saveTimerBtn.addEventListener('click', () => {
      const rawVal = dtInput.value ? dtInput.value.trim() : '';
      if (!rawVal) {
        handleUpdateSpotlightExpiry(sp.id, titleText, 0);
        return;
      }
      const parsedMs = new Date(rawVal).getTime();
      if (!Number.isFinite(parsedMs) || parsedMs <= Date.now()) {
        if (els.adminSpotlightFeedback) {
          els.adminSpotlightFeedback.textContent = 'Please pick a future date & time for auto-removal.';
          els.adminSpotlightFeedback.className = 'text-xs text-amber-300';
        }
        return;
      }
      handleUpdateSpotlightExpiry(sp.id, titleText, parsedMs);
    });

    const neverBtn = document.createElement('button');
    neverBtn.type = 'button';
    neverBtn.className =
      'btn-tactile px-2 py-1 text-[11px] font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md cursor-pointer';
    neverBtn.textContent = 'Keep Until Deleted';
    neverBtn.addEventListener('click', () => handleUpdateSpotlightExpiry(sp.id, titleText, 0));

    timerRow.appendChild(timerLbl);
    timerRow.appendChild(dtInput);
    timerRow.appendChild(saveTimerBtn);
    if (sp.expiresAtMs > 0) {
      timerRow.appendChild(neverBtn);
    }

    card.appendChild(top);
    card.appendChild(timerRow);
    listEl.appendChild(card);
  });
}

async function persistSpotlightsUpdate(nextSpotlights, feedbackMsg, logTarget, logDetails) {
  const nextPayload = {
    spotlights: nextSpotlights,
    disabledGameIds: state.siteSettings.disabledGameIds || [],
    maintenanceMode: Boolean(state.siteSettings.maintenanceMode),
    maintenanceMessage: state.siteSettings.maintenanceMessage || '',
  };
  await saveSiteSettings(nextPayload, state.account.username);
  applySiteSettingsData({
    ...nextPayload,
    updatedByUsername: state.account.username,
    updatedAtMs: Date.now(),
  });
  state.featuredIndex = 0;
  renderFeaturedCarousel();
  renderSpotlightGameOptions();
  renderAdminSpotlightsList();
  if (els.adminSpotlightFeedback && feedbackMsg) {
    els.adminSpotlightFeedback.textContent = feedbackMsg;
    els.adminSpotlightFeedback.className = 'text-xs text-emerald-300';
  }
  if (logTarget) {
    recordStaffLog('spotlight', logTarget, logDetails || 'Updated featured spotlights');
  }
}

async function handleDeleteSingleSpotlight(spotlightId, titleText) {
  if (!hasStaffPanelAccess() || !spotlightId) return;
  if (els.adminSpotlightFeedback) {
    els.adminSpotlightFeedback.textContent = `Removing "${titleText}" spotlight...`;
    els.adminSpotlightFeedback.className = 'text-xs text-slate-300';
  }
  try {
    const remaining = getActiveSpotlights().filter((sp) => sp.id !== spotlightId);
    await persistSpotlightsUpdate(
      remaining,
      `Deleted "${titleText}" from custom spotlights.`,
      titleText,
      'Deleted featured spotlight'
    );
  } catch (err) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to delete spotlight.';
      els.adminSpotlightFeedback.className = 'text-xs text-red-300';
    }
  }
}

async function handleUpdateSpotlightExpiry(spotlightId, titleText, expiresAtMs) {
  if (!hasStaffPanelAccess() || !spotlightId) return;
  if (els.adminSpotlightFeedback) {
    els.adminSpotlightFeedback.textContent = `Updating timer for "${titleText}"...`;
    els.adminSpotlightFeedback.className = 'text-xs text-slate-300';
  }
  try {
    const updated = getActiveSpotlights().map((sp) =>
      sp.id === spotlightId ? { ...sp, expiresAtMs } : sp
    );
    const msg = expiresAtMs
      ? `"${titleText}" will auto-remove on ${new Date(expiresAtMs).toLocaleString()}.`
      : `"${titleText}" will stay in spotlights until deleted.`;
    await persistSpotlightsUpdate(updated, msg, titleText, msg);
  } catch (err) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to update spotlight timer.';
      els.adminSpotlightFeedback.className = 'text-xs text-red-300';
    }
  }
}

function renderDisabledGameChips() {
  const chipsWrap = els.adminDisabledGamesChips;
  const countBadge = els.adminDisabledGamesCount;
  const disabledIds = Array.isArray(state.siteSettings.disabledGameIds)
    ? state.siteSettings.disabledGameIds
    : [];

  if (countBadge) {
    countBadge.textContent = `${disabledIds.length} disabled`;
  }
  if (!chipsWrap) return;
  chipsWrap.replaceChildren();

  if (disabledIds.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-[11px] text-slate-500';
    p.textContent = 'All games are currently live for players.';
    chipsWrap.appendChild(p);
    return;
  }

  disabledIds.forEach((gameId) => {
    const game = getGameById(gameId);
    const chip = document.createElement('span');
    chip.className =
      'inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-red-200 bg-red-500/15 border border-red-500/35 rounded-md';

    const label = document.createElement('span');
    label.textContent = game ? game.title : gameId;

    const enableBtn = document.createElement('button');
    enableBtn.type = 'button';
    enableBtn.className = 'text-red-300 hover:text-white font-bold cursor-pointer';
    enableBtn.title = 'Re-enable game';
    enableBtn.textContent = '×';
    enableBtn.addEventListener('click', () => toggleGameDisabled(gameId));

    chip.appendChild(label);
    chip.appendChild(enableBtn);
    chipsWrap.appendChild(chip);
  });
}

function renderGameMaintenanceToggleResults() {
  const resultsEl = els.adminGameToggleResults;
  if (!resultsEl) return;
  resultsEl.replaceChildren();

  if (state.games.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading game catalog...';
    resultsEl.appendChild(p);
    return;
  }

  const q = (state.admin.gameToggleSearch || '').trim().toLowerCase();
  let matches;
  if (q) {
    matches = state.games.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q)
    );
  } else {
    const disabledList = state.games.filter((g) => isGameDisabled(g.id));
    const liveSample = state.games.filter((g) => !isGameDisabled(g.id)).slice(0, 12);
    matches = [...disabledList, ...liveSample];
  }

  if (matches.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'No games match that search.';
    resultsEl.appendChild(p);
    return;
  }

  matches.slice(0, 25).forEach((game) => {
    const disabled = isGameDisabled(game.id);
    const row = document.createElement('div');
    row.className =
      'flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2';

    const left = document.createElement('div');
    left.className = 'min-w-0';
    const titleEl = document.createElement('p');
    titleEl.className = 'text-xs font-semibold text-slate-100 truncate';
    titleEl.textContent = game.title;
    const catEl = document.createElement('p');
    catEl.className = 'text-[10px] text-slate-400';
    catEl.textContent = `${game.category}${disabled ? ' · Disabled for players' : ' · Live'}`;
    left.appendChild(titleEl);
    left.appendChild(catEl);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = disabled
      ? 'btn-tactile px-2.5 py-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 rounded-md cursor-pointer shrink-0'
      : 'btn-tactile px-2.5 py-1 text-[11px] font-semibold text-red-300 bg-red-500/10 border border-red-500/35 hover:bg-red-500/20 rounded-md cursor-pointer shrink-0';
    btn.textContent = disabled ? 'Restore Game' : 'Disable Game';
    btn.addEventListener('click', () => toggleGameDisabled(game.id));

    row.appendChild(left);
    row.appendChild(btn);
    resultsEl.appendChild(row);
  });
}

async function toggleGameDisabled(gameId) {
  if (!hasStaffPanelAccess() || !gameId) return;
  const game = getGameById(gameId);
  const title = game ? game.title : gameId;
  const current = Array.isArray(state.siteSettings.disabledGameIds)
    ? [...state.siteSettings.disabledGameIds]
    : [];
  const wasDisabled = current.includes(gameId);
  const nextDisabled = wasDisabled
    ? current.filter((id) => id !== gameId)
    : [...current, gameId].slice(0, 200);

  if (els.adminGameToggleFeedback) {
    els.adminGameToggleFeedback.textContent = 'Saving game status...';
    els.adminGameToggleFeedback.className = 'text-xs text-slate-300';
  }

  try {
    const nextPayload = {
      spotlights: getActiveSpotlights(),
      disabledGameIds: nextDisabled,
      maintenanceMode: Boolean(state.siteSettings.maintenanceMode),
      maintenanceMessage: state.siteSettings.maintenanceMessage || '',
    };
    await saveSiteSettings(nextPayload, state.account.username);
    applySiteSettingsData({
      ...nextPayload,
      updatedByUsername: state.account.username,
      updatedAtMs: Date.now(),
    });
    renderDisabledGameChips();
    renderGameMaintenanceToggleResults();
    renderSpotlightGameOptions();
    renderFeaturedCarousel();
    renderCatalog();
    if (els.adminGameToggleFeedback) {
      els.adminGameToggleFeedback.textContent = wasDisabled
        ? `Restored "${title}" for all players.`
        : `Marked "${title}" Under Maintenance for players.`;
      els.adminGameToggleFeedback.className = 'text-xs text-emerald-300';
    }
    recordStaffLog(
      'game_toggle',
      title,
      wasDisabled ? 'Restored game to live' : 'Set game Under Maintenance'
    );
  } catch (err) {
    if (els.adminGameToggleFeedback) {
      els.adminGameToggleFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to update game status.';
      els.adminGameToggleFeedback.className = 'text-xs text-red-300';
    }
  }
}

async function handleSaveSpotlightClick() {
  if (!hasStaffPanelAccess()) return;
  const pickedId = els.adminSpotlightSelect ? els.adminSpotlightSelect.value : '';
  const tagline = els.adminSpotlightTagline ? els.adminSpotlightTagline.value.trim() : '';
  const rawExpires = els.adminSpotlightExpiresInput
    ? els.adminSpotlightExpiresInput.value.trim()
    : '';

  if (!pickedId) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent = 'Select a game above to add as a Spotlight slide.';
      els.adminSpotlightFeedback.className = 'text-xs text-amber-300';
    }
    return;
  }

  let expiresAtMs = 0;
  if (rawExpires) {
    const parsedMs = new Date(rawExpires).getTime();
    if (!Number.isFinite(parsedMs) || parsedMs <= Date.now()) {
      if (els.adminSpotlightFeedback) {
        els.adminSpotlightFeedback.textContent =
          'Please pick a future date & time, or click Clear to leave it blank so it stays until deleted.';
        els.adminSpotlightFeedback.className = 'text-xs text-amber-300';
      }
      return;
    }
    expiresAtMs = parsedMs;
  }

  const activeList = getActiveSpotlights();
  if (activeList.some((sp) => sp.gameId === pickedId)) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent =
        'That game is already in your active Spotlights list below — adjust its timer or delete it first.';
      els.adminSpotlightFeedback.className = 'text-xs text-amber-300';
    }
    return;
  }
  if (activeList.length >= 20) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent = 'Maximum of 20 active spotlights reached. Delete one first.';
      els.adminSpotlightFeedback.className = 'text-xs text-amber-300';
    }
    return;
  }

  if (els.adminSpotlightFeedback) {
    els.adminSpotlightFeedback.textContent = 'Adding spotlight...';
    els.adminSpotlightFeedback.className = 'text-xs text-slate-300';
  }
  try {
    const newItem = {
      id: `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      gameId: pickedId,
      tagline,
      expiresAtMs,
    };
    const nextSpotlights = [newItem, ...activeList];
    const pickedGame = getGameById(pickedId);
    const label = pickedGame ? pickedGame.title : pickedId;
    const expiryNote = expiresAtMs
      ? ` (auto-removes ${new Date(expiresAtMs).toLocaleString()})`
      : '';
    await persistSpotlightsUpdate(
      nextSpotlights,
      `Added "${label}" to Featured Spotlights${expiryNote}! Existing featured games stayed on the carousel.`,
      label,
      `${tagline || 'Added featured spotlight'}${expiryNote}`
    );
    if (els.adminSpotlightSelect) els.adminSpotlightSelect.value = '';
    if (els.adminSpotlightTagline) els.adminSpotlightTagline.value = '';
    if (els.adminSpotlightExpiresInput) els.adminSpotlightExpiresInput.value = '';
  } catch (err) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to add spotlight.';
      els.adminSpotlightFeedback.className = 'text-xs text-red-300';
    }
  }
}

function handleClearSpotlightInputsClick() {
  if (!hasStaffPanelAccess()) return;
  state.admin.spotlightSearch = '';
  if (els.adminSpotlightSearch) els.adminSpotlightSearch.value = '';
  renderSpotlightGameOptions();
  if (els.adminSpotlightSelect) els.adminSpotlightSelect.value = '';
  if (els.adminSpotlightTagline) els.adminSpotlightTagline.value = '';
  if (els.adminSpotlightExpiresInput) els.adminSpotlightExpiresInput.value = '';
  if (els.adminSpotlightFeedback) {
    els.adminSpotlightFeedback.textContent =
      'Spotlight fields cleared — pick a game to add to the spotlight carousel.';
    els.adminSpotlightFeedback.className = 'text-xs text-slate-300';
  }
  if (els.adminSpotlightSearch) {
    els.adminSpotlightSearch.focus();
  }
}

async function handleClearSpotlightClick() {
  if (!hasStaffPanelAccess()) return;
  if (els.adminSpotlightFeedback) {
    els.adminSpotlightFeedback.textContent = 'Clearing custom spotlights...';
    els.adminSpotlightFeedback.className = 'text-xs text-slate-300';
  }
  try {
    await persistSpotlightsUpdate(
      [],
      'Cleared all custom spotlights. Showing default featured games.',
      'All Custom Spotlights',
      'Cleared custom spotlights'
    );
  } catch (err) {
    if (els.adminSpotlightFeedback) {
      els.adminSpotlightFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to clear spotlights.';
      els.adminSpotlightFeedback.className = 'text-xs text-red-300';
    }
  }
}

async function handleSaveMaintenanceModeClick() {
  if (!state.account.isOwner) return;
  const enabled = Boolean(els.adminMaintenanceEnabled && els.adminMaintenanceEnabled.checked);
  const message = els.adminMaintenanceMessage ? els.adminMaintenanceMessage.value.trim() : '';

  if (els.adminMaintenanceFeedback) {
    els.adminMaintenanceFeedback.textContent = 'Saving maintenance mode...';
    els.adminMaintenanceFeedback.className = 'text-xs text-slate-300';
  }
  try {
    const nextPayload = {
      spotlights: getActiveSpotlights(),
      disabledGameIds: state.siteSettings.disabledGameIds || [],
      maintenanceMode: enabled,
      maintenanceMessage: message,
    };
    await saveSiteSettings(nextPayload, state.account.username);
    applySiteSettingsData({
      ...nextPayload,
      updatedByUsername: state.account.username,
      updatedAtMs: Date.now(),
    });
    renderSiteMaintenanceBanner();
    if (els.adminMaintenanceFeedback) {
      els.adminMaintenanceFeedback.textContent = enabled
        ? 'Site Maintenance Mode enabled for visitors.'
        : 'Site Maintenance Mode turned off — arcade is live.';
      els.adminMaintenanceFeedback.className = 'text-xs text-emerald-300';
    }
    recordStaffLog(
      'maintenance_mode',
      enabled ? 'Enabled' : 'Disabled',
      message || (enabled ? 'Paused game launches for visitors' : 'Resumed normal access')
    );
  } catch (err) {
    if (els.adminMaintenanceFeedback) {
      els.adminMaintenanceFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to save maintenance mode.';
      els.adminMaintenanceFeedback.className = 'text-xs text-red-300';
    }
  }
}

function renderStaffLogsList() {
  const listEl = els.adminStaffLogList;
  if (!listEl) return;
  listEl.replaceChildren();

  const logs = Array.isArray(state.admin.staffLogs) ? state.admin.staffLogs : [];
  if (els.adminClearLogsBtn) {
    els.adminClearLogsBtn.classList.toggle('hidden', !state.account.isOwner || logs.length === 0);
  }

  if (state.admin.toolsLoading && logs.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400';
    p.textContent = 'Loading staff activity log...';
    listEl.appendChild(p);
    return;
  }

  if (logs.length === 0) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-500';
    p.textContent = 'No staff actions logged yet.';
    listEl.appendChild(p);
    return;
  }

  logs.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 space-y-1';

    const top = document.createElement('div');
    top.className = 'flex flex-wrap items-center justify-between gap-2';

    const left = document.createElement('div');
    left.className = 'flex flex-wrap items-center gap-1.5 min-w-0';

    const roleBadge = document.createElement('span');
    roleBadge.className =
      entry.actorRole === 'owner'
        ? 'px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-950 bg-amber-400 rounded'
        : 'px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-950 bg-sky-400 rounded';
    roleBadge.textContent = entry.actorUsername || entry.actorRole;

    const actionEl = document.createElement('span');
    actionEl.className = 'text-xs font-semibold text-slate-100';
    actionEl.textContent = entry.target ? `${entry.action} → ${entry.target}` : entry.action;

    left.appendChild(roleBadge);
    left.appendChild(actionEl);

    const timeEl = document.createElement('span');
    timeEl.className = 'text-[10px] font-mono text-slate-400 shrink-0';
    timeEl.textContent = entry.createdAtMs ? formatRelativeTime(entry.createdAtMs) : 'Just now';

    top.appendChild(left);
    top.appendChild(timeEl);
    row.appendChild(top);

    if (entry.details) {
      const detailsEl = document.createElement('p');
      detailsEl.className = 'text-[11px] text-slate-400 break-words';
      detailsEl.textContent = entry.details;
      row.appendChild(detailsEl);
    }

    listEl.appendChild(row);
  });
}

function confirmClearStaffLogs() {
  if (!state.account.isOwner) return;
  const logIds = (state.admin.staffLogs || []).map((l) => l.logId).filter(Boolean);
  if (logIds.length === 0) return;
  openDeleteConfirmModal({
    title: 'Clear Staff Activity Log?',
    message: `Remove ${logIds.length} recorded audit entries from the staff log?`,
    onConfirm: async () => {
      try {
        setAdminStatus('');
        const cleared = await clearStaffLogs(logIds);
        state.admin.staffLogs = [];
        renderStaffLogsList();
        setAdminStatus(`Cleared ${cleared} staff audit log entries.`, false);
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Unable to clear staff log.', true);
      }
    },
  });
}

function downloadJsonFile(filename, payload) {
  try {
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to export JSON.', true);
  }
}

function handleExportAccountsJson() {
  if (!hasStaffPanelAccess()) return;
  const rows = (state.admin.accounts || []).map((a) => ({
    uid: a.uid,
    username: a.username,
    firstName: a.firstName || '',
    hasProfilePhoto: Boolean(a.photoDataUrl),
    role: a.role,
    favoritesCount: Array.isArray(a.favorites) ? a.favorites.length : 0,
    favorites: a.favorites || [],
    createdAt: a.createdAtMs ? new Date(a.createdAtMs).toISOString() : null,
  }));
  const stamp = new Date().toISOString().slice(0, 10);
  downloadJsonFile(`pancakes-games-accounts-${stamp}.json`, rows);
  setAdminStatus(`Exported ${rows.length} accounts as JSON.`, false);
}

function handleExportReportsJson() {
  if (!hasStaffPanelAccess()) return;
  const rows = (state.admin.suggestions || []).map((s) => ({
    suggestionId: s.suggestionId,
    type: s.suggestionType,
    status: s.status,
    title: s.title,
    siteUrl: s.siteUrl || '',
    notes: s.notes || '',
    staffReply: s.staffReply || '',
    handledBy: s.handledByUsername || '',
    submittedBy: s.submittedByUsername,
    createdAt: s.createdAtMs ? new Date(s.createdAtMs).toISOString() : null,
  }));
  const stamp = new Date().toISOString().slice(0, 10);
  downloadJsonFile(`pancakes-games-reports-${stamp}.json`, rows);
  setAdminStatus(`Exported ${rows.length} reports & ideas as JSON.`, false);
}

function updateAnnouncementStatusBadge(ann) {
  const isLive = Boolean(ann && ann.enabled && (ann.title || ann.message));
  if (els.adminAnnounceEnabled) {
    els.adminAnnounceEnabled.checked = isLive;
  }
  if (els.adminAnnounceStatusBadge) {
    els.adminAnnounceStatusBadge.textContent = isLive ? 'Live on Site' : 'Hidden';
    els.adminAnnounceStatusBadge.className = isLive
      ? 'px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
      : 'px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-800 text-slate-300 border border-slate-700';
  }
}

function renderAdminToolsView() {
  const ann = state.admin.announcement || state.announcement.data;
  updateAnnouncementStatusBadge(ann);
  if (els.adminAnnounceTitle) els.adminAnnounceTitle.value = ann && ann.title ? ann.title : '';
  if (els.adminAnnounceTone) els.adminAnnounceTone.value = ann && ann.tone ? ann.tone : 'announcement';
  if (els.adminAnnounceMessage) els.adminAnnounceMessage.value = ann && ann.message ? ann.message : '';

  renderSpotlightGameOptions();
  renderAdminSpotlightsList();
  renderDisabledGameChips();
  renderGameMaintenanceToggleResults();

  if (els.adminMaintenanceCard) {
    els.adminMaintenanceCard.classList.toggle('hidden', !state.account.isOwner);
  }
  if (state.account.isOwner) {
    if (els.adminMaintenanceEnabled) {
      els.adminMaintenanceEnabled.checked = Boolean(state.siteSettings.maintenanceMode);
    }
    if (els.adminMaintenanceMessage) {
      els.adminMaintenanceMessage.value = state.siteSettings.maintenanceMessage || '';
    }
  }

  if (els.adminOwnerStaffCard) {
    els.adminOwnerStaffCard.classList.toggle('hidden', !state.account.isOwner);
  }
  if (state.account.isOwner) {
    const mStatus = state.admin.matthewPinStatus;
    if (els.adminMatthewPinStatus) {
      if (!mStatus) {
        els.adminMatthewPinStatus.textContent = 'Checking admin access status...';
      } else if (!mStatus.adminClaimed) {
        els.adminMatthewPinStatus.textContent =
          'The matthew account has not signed in to claim Admin Panel access yet.';
      } else if (mStatus.hasPin) {
        els.adminMatthewPinStatus.textContent = `Admin Panel active · PIN lock enabled (updated ${formatAdminDate(
          mStatus.updatedAtMs
        )})`;
      } else {
        els.adminMatthewPinStatus.textContent = 'Admin Panel active · No PIN set yet.';
      }
    }
    if (els.adminResetMatthewPinBtn) {
      els.adminResetMatthewPinBtn.classList.toggle('hidden', !(mStatus && mStatus.adminClaimed && mStatus.hasPin));
    }
  }

  renderStaffLogsList();

  if (els.adminDeletedLogList) {
    els.adminDeletedLogList.replaceChildren();
    if (state.admin.toolsLoading) {
      const p = document.createElement('p');
      p.className = 'text-xs text-slate-400';
      p.textContent = 'Loading deleted accounts history...';
      els.adminDeletedLogList.appendChild(p);
    } else if (!state.admin.deletedAccounts || state.admin.deletedAccounts.length === 0) {
      const p = document.createElement('p');
      p.className = 'text-xs text-slate-500';
      p.textContent = 'No deleted accounts recorded.';
      els.adminDeletedLogList.appendChild(p);
    } else {
      state.admin.deletedAccounts.forEach((entry) => {
        const row = document.createElement('div');
        row.className =
          'flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2';
        const left = document.createElement('span');
        left.className = 'font-semibold text-slate-200';
        left.textContent = entry.username;
        const right = document.createElement('span');
        right.className = 'text-[11px] font-mono text-slate-400';
        right.textContent = formatAdminDate(entry.deletedAtMs);
        row.appendChild(left);
        row.appendChild(right);
        els.adminDeletedLogList.appendChild(row);
      });
    }
  }
}

function handlePreviewAnnouncementClick() {
  if (!hasStaffPanelAccess()) return;
  const title = els.adminAnnounceTitle ? els.adminAnnounceTitle.value.trim() : '';
  const message = els.adminAnnounceMessage ? els.adminAnnounceMessage.value.trim() : '';
  const tone = els.adminAnnounceTone ? els.adminAnnounceTone.value : 'announcement';
  if (!title && !message) {
    if (els.adminAnnounceFeedback) {
      els.adminAnnounceFeedback.textContent = 'Type a headline or message first to preview the popup.';
      els.adminAnnounceFeedback.className = 'text-xs text-amber-300';
    }
    return;
  }
  openSiteAnnouncementModal({
    overrideData: {
      enabled: true,
      title: title || 'Site Announcement',
      message,
      tone,
      updatedByUsername: state.account.username || 'Staff',
      updatedAtMs: Date.now(),
    },
    force: true,
  });
}

function handleClearAnnouncementInputsClick() {
  if (!hasStaffPanelAccess()) return;
  if (els.adminAnnounceTitle) els.adminAnnounceTitle.value = '';
  if (els.adminAnnounceMessage) els.adminAnnounceMessage.value = '';
  if (els.adminAnnounceTone) els.adminAnnounceTone.value = 'announcement';
  if (els.adminAnnounceFeedback) {
    els.adminAnnounceFeedback.textContent =
      'Inputs cleared — type your next announcement and click Publish Popup.';
    els.adminAnnounceFeedback.className = 'text-xs text-slate-300';
  }
  if (els.adminAnnounceTitle) {
    els.adminAnnounceTitle.focus();
  }
}

async function handleSaveAnnouncementClick() {
  if (!hasStaffPanelAccess()) return;
  const enabled = true;
  const title = els.adminAnnounceTitle ? els.adminAnnounceTitle.value.trim() : '';
  const message = els.adminAnnounceMessage ? els.adminAnnounceMessage.value.trim() : '';
  const tone = els.adminAnnounceTone ? els.adminAnnounceTone.value : 'announcement';

  if (!title && !message) {
    if (els.adminAnnounceFeedback) {
      els.adminAnnounceFeedback.textContent = 'Enter a headline or message before publishing.';
      els.adminAnnounceFeedback.className = 'text-xs text-amber-300';
    }
    return;
  }

  if (els.adminAnnounceFeedback) {
    els.adminAnnounceFeedback.textContent = 'Publishing announcement popup...';
    els.adminAnnounceFeedback.className = 'text-xs text-slate-300';
  }
  try {
    await saveSiteAnnouncement({ enabled, title, message, tone }, state.account.username);
    const localCopy = {
      enabled: true,
      title,
      message,
      tone,
      updatedByUsername: state.account.username || 'Staff',
      updatedAtMs: Date.now(),
    };
    state.announcement.data = localCopy;
    state.admin.announcement = localCopy;
    updateAnnouncementStatusBadge(localCopy);
    if (els.adminAnnounceFeedback) {
      els.adminAnnounceFeedback.textContent =
        'Announcement popup published! Visitors will see it every time they close What’s New.';
      els.adminAnnounceFeedback.className = 'text-xs text-emerald-300';
    }
    recordStaffLog('announcement', title || 'Published', `[${tone}] ${message.slice(0, 120)}`);
  } catch (err) {
    if (els.adminAnnounceFeedback) {
      els.adminAnnounceFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to save announcement.';
      els.adminAnnounceFeedback.className = 'text-xs text-red-300';
    }
  }
}

async function handleClearAnnouncementClick() {
  if (!hasStaffPanelAccess()) return;
  if (els.adminAnnounceFeedback) {
    els.adminAnnounceFeedback.textContent = 'Turning off announcement...';
    els.adminAnnounceFeedback.className = 'text-xs text-slate-300';
  }
  try {
    const title = els.adminAnnounceTitle ? els.adminAnnounceTitle.value.trim() : '';
    const message = els.adminAnnounceMessage ? els.adminAnnounceMessage.value.trim() : '';
    const tone = els.adminAnnounceTone ? els.adminAnnounceTone.value : 'announcement';
    await saveSiteAnnouncement(
      {
        enabled: false,
        title,
        message,
        tone,
      },
      state.account.username
    );
    const offCopy = {
      enabled: false,
      title,
      message,
      tone,
      updatedByUsername: state.account.username || 'Staff',
      updatedAtMs: Date.now(),
    };
    state.announcement.data = offCopy;
    state.admin.announcement = offCopy;
    updateAnnouncementStatusBadge(offCopy);
    closeSiteAnnouncementModal();
    if (els.adminAnnounceFeedback) {
      els.adminAnnounceFeedback.textContent = 'Announcement popup turned off.';
      els.adminAnnounceFeedback.className = 'text-xs text-emerald-300';
    }
    recordStaffLog('announcement', 'Turned Off', 'Hid site-wide announcement');
  } catch (err) {
    if (els.adminAnnounceFeedback) {
      els.adminAnnounceFeedback.textContent =
        err instanceof Error ? err.message : 'Unable to turn off announcement.';
      els.adminAnnounceFeedback.className = 'text-xs text-red-300';
    }
  }
}

function confirmResetAdminMatthewPin() {
  const mStatus = state.admin.matthewPinStatus;
  if (!state.account.isOwner || !mStatus || !mStatus.adminUid) return;
  openDeleteConfirmModal({
    title: "Reset Admin's Panel PIN?",
    message:
      'This removes the current Panel PIN for matthew so they can sign in to their Admin Panel and set a new PIN.',
    onConfirm: async () => {
      try {
        setAdminStatus('');
        await removePanelPin(mStatus.adminUid);
        state.admin.matthewPinStatus = await fetchAdminMatthewPinStatus();
        renderAdminToolsView();
        setAdminStatus("Reset matthew's Panel PIN.", false);
        recordStaffLog('reset_admin_pin', 'matthew', 'Owner reset Admin Panel PIN');
      } catch (err) {
        setAdminStatus(err instanceof Error ? err.message : 'Unable to reset admin PIN.', true);
      }
    },
  });
}

function renderPanelPinSettingsUI() {
  const hasPin = state.panelPin.hasPin;
  if (els.panelPinStatusText) {
    els.panelPinStatusText.textContent = hasPin
      ? 'PIN Lock is active. Opening your panel requires entering your 4–8 digit PIN.'
      : 'No PIN is set yet. Create a 4–8 digit PIN below so only you can unlock your panel.';
  }
  if (els.panelPinStatusBadge) {
    els.panelPinStatusBadge.textContent = hasPin ? 'PIN Active' : 'No PIN Set';
    els.panelPinStatusBadge.className = hasPin
      ? 'px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shrink-0'
      : 'px-2.5 py-1 text-[11px] font-semibold rounded-md bg-amber-400/15 text-amber-300 border border-amber-400/40 shrink-0';
  }
  if (els.panelPinRemoveBtn) {
    els.panelPinRemoveBtn.classList.toggle('hidden', !hasPin);
  }
  if (els.panelPinSaveBtn) {
    els.panelPinSaveBtn.textContent = hasPin ? 'Update Panel PIN' : 'Save Panel PIN';
  }
  updateAdminHeaderAndStats();
}

function setPanelPinSettingsFeedback(msg, isError = true) {
  if (!els.panelPinSettingsFeedback) return;
  if (!msg) {
    els.panelPinSettingsFeedback.textContent = '';
    els.panelPinSettingsFeedback.className = 'hidden rounded-lg px-3 py-2 text-xs';
    return;
  }
  els.panelPinSettingsFeedback.textContent = msg;
  els.panelPinSettingsFeedback.className = isError
    ? 'rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300'
    : 'rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300';
}

async function handleSavePanelPinSubmit(event) {
  event.preventDefault();
  if (!hasStaffPanelAccess() || !state.account.user || state.panelPin.busy) return;
  const newPin = els.panelPinNewInput ? els.panelPinNewInput.value : '';
  const confirmPin = els.panelPinConfirmInput ? els.panelPinConfirmInput.value : '';

  setPanelPinSettingsFeedback('');
  const check = validatePinFormat(newPin);
  if (!check.ok) {
    setPanelPinSettingsFeedback(check.error, true);
    return;
  }
  if (check.pin !== confirmPin.trim()) {
    setPanelPinSettingsFeedback('Both PIN fields must match.', true);
    return;
  }

  state.panelPin.busy = true;
  if (els.panelPinSaveBtn) els.panelPinSaveBtn.disabled = true;
  try {
    const role = state.account.isOwner ? 'owner' : 'admin';
    await setPanelPin(state.account.user.uid, role, check.pin);
    state.panelPin.hasPin = true;
    state.panelPin.unlocked = true;
    if (els.panelPinNewInput) els.panelPinNewInput.value = '';
    if (els.panelPinConfirmInput) els.panelPinConfirmInput.value = '';
    renderPanelPinSettingsUI();
    setPanelPinSettingsFeedback(
      'Panel PIN saved! Your panel will prompt for this PIN when reopened or unlocked.',
      false
    );
  } catch (err) {
    setPanelPinSettingsFeedback(
      err instanceof Error ? err.message : 'Unable to save Panel PIN.',
      true
    );
  } finally {
    state.panelPin.busy = false;
    if (els.panelPinSaveBtn) els.panelPinSaveBtn.disabled = false;
  }
}

function confirmRemoveOwnPanelPin() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  openDeleteConfirmModal({
    title: 'Remove Panel Access PIN?',
    message: 'Anyone using your signed-in browser will be able to open your panel without a PIN.',
    onConfirm: async () => {
      try {
        setPanelPinSettingsFeedback('');
        await removePanelPin(state.account.user.uid);
        state.panelPin.hasPin = false;
        state.panelPin.unlocked = false;
        renderPanelPinSettingsUI();
        setPanelPinSettingsFeedback('Panel PIN removed.', false);
      } catch (err) {
        setPanelPinSettingsFeedback(
          err instanceof Error ? err.message : 'Unable to remove Panel PIN.',
          true
        );
      }
    },
  });
}

function openPanelPinModal() {
  if (!els.panelPinModal) return;
  if (els.panelPinModalTitle) {
    els.panelPinModalTitle.textContent = state.account.isOwner ? 'Owner Panel PIN' : 'Admin Panel PIN';
  }
  if (els.panelPinModalSubtitle) {
    els.panelPinModalSubtitle.textContent = state.account.isOwner
      ? 'Enter your 4–8 digit Owner PIN to unlock the Control Panel.'
      : 'Enter your 4–8 digit Admin PIN to unlock the Admin Panel.';
  }
  if (els.panelPinUnlockInput) els.panelPinUnlockInput.value = '';
  if (els.panelPinUnlockError) {
    els.panelPinUnlockError.textContent = '';
    els.panelPinUnlockError.classList.add('hidden');
  }
  els.panelPinModal.classList.remove('hidden');
  if (els.panelPinUnlockInput) els.panelPinUnlockInput.focus();
}

function closePanelPinModal() {
  if (!els.panelPinModal) return;
  els.panelPinModal.classList.add('hidden');
  if (els.panelPinUnlockInput) els.panelPinUnlockInput.value = '';
  if (els.panelPinUnlockError) {
    els.panelPinUnlockError.textContent = '';
    els.panelPinUnlockError.classList.add('hidden');
  }
}

async function handlePanelPinUnlockSubmit(event) {
  event.preventDefault();
  if (!hasStaffPanelAccess() || !state.account.user || state.panelPin.busy) return;
  const rawPin = els.panelPinUnlockInput ? els.panelPinUnlockInput.value : '';
  const check = validatePinFormat(rawPin);
  if (!check.ok) {
    if (els.panelPinUnlockError) {
      els.panelPinUnlockError.textContent = check.error;
      els.panelPinUnlockError.classList.remove('hidden');
    }
    return;
  }

  state.panelPin.busy = true;
  if (els.panelPinUnlockSubmitBtn) {
    els.panelPinUnlockSubmitBtn.disabled = true;
    els.panelPinUnlockSubmitBtn.textContent = 'Checking...';
  }

  try {
    const ok = await verifyPanelPin(state.account.user.uid, check.pin);
    if (ok) {
      state.panelPin.unlocked = true;
      closePanelPinModal();
      revealAdminPanel();
    } else {
      if (els.panelPinUnlockError) {
        els.panelPinUnlockError.textContent = 'Incorrect PIN. Please try again.';
        els.panelPinUnlockError.classList.remove('hidden');
      }
      if (els.panelPinUnlockInput) {
        els.panelPinUnlockInput.value = '';
        els.panelPinUnlockInput.focus();
      }
    }
  } catch (err) {
    if (els.panelPinUnlockError) {
      els.panelPinUnlockError.textContent =
        err instanceof Error ? err.message : 'Unable to verify PIN right now.';
      els.panelPinUnlockError.classList.remove('hidden');
    }
  } finally {
    state.panelPin.busy = false;
    if (els.panelPinUnlockSubmitBtn) {
      els.panelPinUnlockSubmitBtn.disabled = false;
      els.panelPinUnlockSubmitBtn.textContent = 'Unlock Panel';
    }
  }
}


async function refreshAdminAccounts() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  state.admin.loading = true;
  setAdminStatus('');
  renderAdminAccountsList();

  try {
    await ensureStaffLock(state.account.user, {
      usernameLower: state.account.isOwner ? 'thegghampter' : 'matthew',
    });
    const [accounts, modMap] = await Promise.all([adminFetchAllAccounts(), fetchModeratedUsers()]);
    state.admin.accounts = accounts;
    state.admin.moderatedMap = modMap;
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

async function refreshDeletionRequests() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  state.admin.requestsLoading = true;
  renderDeletionRequestsList();
  try {
    state.admin.deletionRequests = await fetchDeletionRequests();
    recomputeStaffNotifications();
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load deletion requests.', true);
  } finally {
    state.admin.requestsLoading = false;
    renderDeletionRequestsList();
  }
}

async function refreshAdminSuggestions() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  state.admin.suggestionsLoading = true;
  renderAdminSuggestionsList();

  try {
    await ensureStaffLock(state.account.user, {
      usernameLower: state.account.isOwner ? 'thegghampter' : 'matthew',
    });
    state.admin.suggestions = await adminFetchGameSuggestions();
    recomputeStaffNotifications();
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load suggestions.', true);
  } finally {
    state.admin.suggestionsLoading = false;
    renderAdminSuggestionsList();
  }
}

async function refreshAdminMessages() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  state.admin.messagesLoading = true;
  renderAdminMessagesList();
  try {
    state.admin.messages = await fetchStaffMessages();
    recomputeStaffNotifications();
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load messages.', true);
  } finally {
    state.admin.messagesLoading = false;
    renderAdminMessagesList();
  }
}

async function refreshAdminToolsData() {
  if (!hasStaffPanelAccess() || !state.account.user) return;
  state.admin.toolsLoading = true;
  renderAdminToolsView();
  try {
    const tasks = [
      fetchSiteAnnouncement(),
      fetchDeletedAccountsHistory(),
      fetchSiteSettings(),
      fetchStaffLogs(),
    ];
    if (state.account.isOwner) {
      tasks.push(fetchAdminMatthewPinStatus());
    }
    const [ann, deletedLog, siteCfg, staffLogs, matthewPin] = await Promise.all(tasks);
    state.admin.announcement = ann;
    state.admin.deletedAccounts = deletedLog || [];
    if (siteCfg) {
      applySiteSettingsData(siteCfg);
      renderSiteMaintenanceBanner();
      if (state.games.length > 0) {
        renderFeaturedCarousel();
        renderCatalog();
      }
    }
    state.admin.staffLogs = staffLogs || [];
    if (state.account.isOwner) {
      state.admin.matthewPinStatus = matthewPin || null;
    }
    recomputeStaffNotifications();
  } catch (err) {
    setAdminStatus(err instanceof Error ? err.message : 'Unable to load site tools.', true);
  } finally {
    state.admin.toolsLoading = false;
    renderAdminToolsView();
  }
}

async function refreshAdminAll() {
  await Promise.all([
    refreshAdminAccounts(),
    refreshDeletionRequests(),
    refreshAdminSuggestions(),
    refreshAdminMessages(),
    refreshAdminToolsData(),
  ]);
  renderPanelPinSettingsUI();
  recomputeStaffNotifications();
}

function revealAdminPanel() {
  if (!hasStaffPanelAccess() || !els.adminPanelModal) return;
  updateAdminHeaderAndStats();
  els.adminPanelModal.classList.remove('hidden');
  setAdminPanelTab(state.admin.activeTab || 'accounts');
  refreshAdminAll();
  refreshOverflowSliders(els.adminPanelModal);
  if (state.admin.activeTab === 'accounts' && els.adminSearchInput) {
    els.adminSearchInput.focus();
  }
}

async function handleOpenPanelClick() {
  if (!hasStaffPanelAccess() || !state.account.user || state.panelPin.checking) return;
  state.panelPin.checking = true;
  try {
    await ensureStaffLock(state.account.user, {
      usernameLower: state.account.isOwner ? 'thegghampter' : 'matthew',
    });
    const pinState = await fetchPanelPinState(state.account.user.uid);
    state.panelPin.hasPin = pinState.hasPin;
    if (pinState.hasPin && !state.panelPin.unlocked) {
      openPanelPinModal();
    } else {
      revealAdminPanel();
    }
  } catch (err) {
    console.warn('Panel PIN check failed:', err);
    showToastNotification(
      'Unable to Open Panel',
      err instanceof Error && err.message
        ? err.message
        : 'Could not verify your panel access right now. Please try again.',
      4500
    );
  } finally {
    state.panelPin.checking = false;
  }
}

function closeAdminPanel() {
  state.panelPin.unlocked = false;
  if (!els.adminPanelModal) return;
  els.adminPanelModal.classList.add('hidden');
  setAdminStatus('');
  setPanelPinSettingsFeedback('');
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
    const toastTitle =
      created.suggestionType === 'bug'
        ? 'Bug Report Sent'
        : created.suggestionType === 'feature'
          ? 'Feature Idea Sent'
          : 'Game Suggestion Sent';
    const feedbackMsg =
      created.suggestionType === 'bug'
        ? `Bug report sent for "${created.title}"! The site owner can see it now.`
        : `${created.suggestionType === 'feature' ? 'Feature' : 'Game'} suggestion sent for "${created.title}"! The site owner can see it now.`;
    closeSuggestModal();
    showToastNotification(toastTitle, feedbackMsg);
    if (hasStaffPanelAccess() && els.adminPanelModal && !els.adminPanelModal.classList.contains('hidden')) {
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

function showToastNotification(title, bodyText, durationMs = 5500) {
  if (!els.walkthroughToast) return;
  if (els.walkthroughToastTitle) {
    els.walkthroughToastTitle.textContent = title || 'Done';
  }
  if (els.walkthroughToastBody) {
    els.walkthroughToastBody.textContent = bodyText || '';
  }
  els.walkthroughToast.classList.remove('hidden', 'wt-toast-enter');
  void els.walkthroughToast.offsetWidth;
  els.walkthroughToast.classList.add('wt-toast-enter');
  clearTimeout(state.walkthrough.toastTimer);
  state.walkthrough.toastTimer = setTimeout(hideWalkthroughToast, durationMs);
}

function showWalkthroughToast() {
  const msg = state.account.user
    ? "You're all set! Pick any game and your progress will auto-save."
    : "You're all set! Pick any game, or click Sign up in the top right anytime to sync your saves.";
  showToastNotification('Tour Complete', msg, 6500);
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

function parseWhatsNewEndOfDayMs(dateStr) {
  if (typeof dateStr !== 'string' || !dateStr.trim()) return 0;
  const parsed = new Date(dateStr.trim());
  if (!Number.isFinite(parsed.getTime())) return 0;
  parsed.setHours(23, 59, 59, 999);
  return parsed.getTime();
}

function getVisibleWhatsNewItems() {
  const now = Date.now();
  const recent = WHATS_NEW_ITEMS.filter((item) => {
    const endOfDayMs = parseWhatsNewEndOfDayMs(item && item.date);
    if (!endOfDayMs) return true;
    return now - endOfDayMs <= WHATS_NEW_MAX_AGE_MS;
  });
  if (recent.length >= WHATS_NEW_MIN_KEEP) {
    return recent;
  }
  return WHATS_NEW_ITEMS.slice(0, Math.min(WHATS_NEW_MIN_KEEP, WHATS_NEW_ITEMS.length));
}

function renderWhatsNewList() {
  if (!els.whatsNewList) return;
  const items = getVisibleWhatsNewItems();
  const frag = document.createDocumentFragment();
  items.forEach((item, index) => {
    const li = document.createElement('li');
    li.className =
      index === 0
        ? 'py-3 first:pt-0'
        : index === items.length - 1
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
  const wasOpen = isWhatsNewModalOpen();
  markWhatsNewSeen();
  els.whatsNewModal.classList.add('hidden');
  if (wasOpen && maybeShowSiteAnnouncementAfterWhatsNew()) {
    return;
  }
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
      stopStaffRealtimeListeners();
      closeRequiredFirstNameModal();
      state.account.user = null;
      state.account.profileLoaded = false;
      state.account.username = '';
      state.account.firstName = '';
      state.account.photoDataUrl = '';
      state.account.isOwner = false;
      state.account.isAdmin = false;
      state.account.role = 'player';
      state.panelPin = { hasPin: false, unlocked: false, checking: false, busy: false };
      state.admin.messages = [];
      recomputeStaffNotifications();
      closePanelPinModal();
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
    state.account.isAdmin = isStaffAdminAccount(null, user);
    state.account.role = getAccountRole(null, user);
    state.panelPin = { hasPin: false, unlocked: false, checking: false, busy: false };
    updateAccountHeaderUI();
    updateSuggestAuthUI();

    try {
      const profile = await ensureUserProfile(user);
      state.account.isOwner = isOwnerAccount(profile, user);
      state.account.isAdmin = isStaffAdminAccount(profile, user);
      state.account.role = getAccountRole(profile, user);
      const accountData = await loadUserAccountData(user.uid);
      applyAccountDataToWebsite(accountData, user);
      if (state.account.isOwner || state.account.isAdmin) {
        startStaffRealtimeListeners(user.uid);
      } else {
        stopStaffRealtimeListeners();
      }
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
  clearStaleLocalAssetCaches();
  try {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        updateSW?.(true);
      },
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
applyUserPrefsToUI();
initOverflowSliders();
initWallpaperLooper();
initCatalogScrollObserver();
initHeroVisibilityObserver();
wireEvents();
initPWAAndMobileInstall();
initAccountAuthSync();
startSiteAnnouncementListener();
loadSiteSettingsConfig();
startSpotlightExpirationWatcher();
openWhatsNewModal();
fetchGamesCatalog();
