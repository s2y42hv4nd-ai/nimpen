/**
 * Content Check Calendar — app.js
 * iPhone 12 Pro Max optimerad
 * IndexedDB via Dexie — klarar 70 000+ spel
 */

'use strict';

// ══════════════════════════════════════════════════════════
// DEXIE — IndexedDB
// ══════════════════════════════════════════════════════════

const db = new Dexie('CCC');
db.version(1).stores({
  meta:   'key',    // { key:'consoles', value:{...} }
  checks: 'id',     // { id:'NES__Contra', platforms:['tiktok','youtube'] }
  urls:   'id',     // { id:'NES__Contra__tiktok', url:'https://...' }
  misc:   'key',    // { key:'last_backup_date', value:'2025-06-10' }
});
// v2 — säkerhetsnät för restore: sparar en automatisk snapshot innan varje restore-operation
db.version(2).stores({
  meta:   'key',
  checks: 'id',
  urls:   'id',
  misc:   'key',
  restoreSnapshots: 'key', // { key:'pre-restore-snapshot', value:{consoles,checks,urls,savedAt} }
});

async function requestPersistentStorage() {
  if (navigator.storage && navigator.storage.persist) {
    const granted = await navigator.storage.persist();
    console.log(`[CCC] Persistent storage: ${granted ? '✅ beviljad' : '⚠️ ej beviljad'}`);
  }
}

// ══════════════════════════════════════════════════════════
// CONSTANTS
// ══════════════════════════════════════════════════════════

const PLATFORMS = [
  { id: 'tiktok',    label: 'TikTok',    placeholder: 'https://tiktok.com/@ditt-konto/video/...', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.3 6.3 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.79 1.53V6.77a4.85 4.85 0 01-1.02-.08z"/></svg>' },
  { id: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/reel/...', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>' },
  { id: 'youtube',   label: 'YouTube',   placeholder: 'https://youtube.com/shorts/...', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>' },
  { id: 'facebook',  label: 'Facebook',  placeholder: 'https://facebook.com/reel/...', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>' },
  { id: 'x',         label: 'X',         placeholder: 'https://x.com/i/status/...', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>' },
  { id: 'snapchat',  label: 'Snapchat',  placeholder: 'https://snapchat.com/spotlight/...', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.166.006c.93-.007 3.9.26 5.332 3.57.418.965.318 2.602.235 3.865l-.006.116c-.005.078-.01.154-.014.226.24.13.657.27 1.327.164.59-.092 1.077.157 1.104.73.024.511-.388.978-1.254 1.142-.105.02-.217.04-.334.056-.595.087-1.006.365-1.218.827-.17.37-.146.688-.013.896l.023.034c.45.654 1.588 1.905 3.525 2.255.267.049.438.31.37.573-.27 1.054-1.908 1.526-2.663 1.687-.11.358-.17 1.012.31 1.638.074.099.036.24-.085.294-1.658.744-3.254.94-4.448 1.021-.77.053-1.317.094-1.663.566-.332.456-.73 1.007-2.492 1.007-1.773 0-2.173-.554-2.503-1.008-.344-.472-.89-.513-1.657-.566-1.194-.081-2.792-.278-4.449-1.021-.12-.054-.159-.195-.085-.294.48-.626.42-1.28.31-1.638-.753-.16-2.393-.633-2.663-1.687-.067-.263.104-.524.37-.573 1.939-.35 3.076-1.601 3.526-2.255l.022-.034c.133-.208.158-.527-.012-.896-.213-.462-.623-.74-1.219-.827a6.578 6.578 0 01-.333-.056c-.867-.164-1.279-.631-1.255-1.142.028-.573.515-.822 1.105-.73.673.105 1.09-.034 1.327-.164l-.014-.226-.006-.116c-.083-1.263-.183-2.9.235-3.865C8.1.265 11.07.013 12 .006z"/></svg>' },
];

// Virtual scroll — trunkerar titlar i CSS, håller fast höjd
// Kort: padding 7+8=15, title ~17, gap 5, platform 40, url-dot 17 = ~94 → avrundat
const CARD_HEIGHT    = 82;
const CARD_GAP       = 8;
const OVERSCAN_COUNT = 6;

// ══════════════════════════════════════════════════════════
// BUILTIN CONSOLES
// ══════════════════════════════════════════════════════════

const BUILTIN_CONSOLES = [
  { name: 'Magnavox Odyssey',            category: 'home_70s', emoji: '🕹️' },
  { name: 'Magnavox Odyssey 2',          category: 'home_70s', emoji: '🕹️' },
  { name: 'Fairchild Channel F',         category: 'home_70s', emoji: '🕹️' },
  { name: 'Atari 2600',                 category: 'home_70s', emoji: '🟡', family: 'atari' },
  { name: 'Intellivision',              category: 'home_70s', emoji: '🕹️' },
  { name: 'Atari 5200',                 category: 'home_80s', emoji: '🟡', family: 'atari' },
  { name: 'ColecoVision',               category: 'home_80s', emoji: '🕹️' },
  { name: 'Vectrex',                    category: 'home_80s', emoji: '🕹️' },
  { name: 'Atari 7800',                category: 'home_80s', emoji: '🟡', family: 'atari' },
  { name: 'NES',                        category: 'home_80s', emoji: '🟥' },
  { name: 'Sega Master System',         category: 'home_80s', emoji: '🔵' },
  { name: 'TurboGrafx-16 / PC Engine', category: 'home_80s', emoji: '🕹️' },
  { name: 'Sega Mega Drive / Genesis', category: 'home_90s', emoji: '🔵' },
  { name: 'Neo Geo AES',               category: 'home_90s', emoji: '🕹️' },
  { name: 'SNES',                      category: 'home_90s', emoji: '🟥' },
  { name: 'Atari Jaguar',              category: 'home_90s', emoji: '🟡', family: 'atari' },
  { name: 'Sega Saturn',               category: 'home_90s', emoji: '🔵' },
  { name: 'Sony PlayStation',          category: 'home_90s', emoji: '🔵' },
  { name: 'Nintendo 64',               category: 'home_90s', emoji: '🟥' },
  { name: 'Sega Dreamcast',            category: 'home_00s', emoji: '🔵' },
  { name: 'PlayStation 2',             category: 'home_00s', emoji: '🔵' },
  { name: 'Nintendo GameCube',         category: 'home_00s', emoji: '🟣' },
  { name: 'Xbox',                      category: 'home_00s', emoji: '🟢' },
  { name: 'Xbox 360',                  category: 'home_00s', emoji: '🟢' },
  { name: 'PlayStation 3',             category: 'home_00s', emoji: '🔵' },
  { name: 'Nintendo Wii',              category: 'home_00s', emoji: '⬜' },
  { name: 'Nintendo Wii U',            category: 'home_00s', emoji: '⬜' },
  { name: 'PlayStation 4',             category: 'home_00s', emoji: '🔵' },
  { name: 'Xbox One',                  category: 'home_00s', emoji: '🟢' },
  { name: 'Nintendo Switch',           category: 'home_00s', emoji: '🟥' },
  { name: 'PlayStation 5',             category: 'home_00s', emoji: '🔵' },
  { name: 'Xbox Series X/S',           category: 'home_00s', emoji: '🟢' },
  { name: 'Famicom Disk System',       category: 'addon', emoji: '💾' },
  { name: 'Sega CD',                   category: 'addon', emoji: '💿' },
  { name: 'Sega 32X',                  category: 'addon', emoji: '💿' },
  { name: 'Atari Jaguar CD',           category: 'addon', emoji: '💿', family: 'atari' },
  { name: 'Game & Watch',              category: 'handheld', emoji: '⌚' },
  { name: 'Atari Lynx',                category: 'handheld', emoji: '🟡', family: 'atari' },
  { name: 'Game Boy',                  category: 'handheld', emoji: '🟦' },
  { name: 'Sega Game Gear',            category: 'handheld', emoji: '🔵' },
  { name: 'Sega Nomad',                category: 'handheld', emoji: '🔵' },
  { name: 'Game Boy Color',            category: 'handheld', emoji: '🟩' },
  { name: 'Neo Geo Pocket',            category: 'handheld', emoji: '📱' },
  { name: 'Neo Geo Pocket Color',      category: 'handheld', emoji: '📱' },
  { name: 'WonderSwan',                category: 'handheld', emoji: '📱' },
  { name: 'Game Boy Advance',          category: 'handheld', emoji: '🟩' },
  { name: 'Nokia N-Gage',              category: 'handheld', emoji: '📱' },
  { name: 'Nintendo DS',               category: 'handheld', emoji: '📱' },
  { name: 'PlayStation Portable',      category: 'handheld', emoji: '📱' },
  { name: 'Nintendo 3DS',              category: 'handheld', emoji: '📱' },
  { name: 'PlayStation Vita',          category: 'handheld', emoji: '📱' },
  { name: 'Apple II',                  category: 'computer', emoji: '🍎' },
  { name: 'Atari 400/800',             category: 'computer', emoji: '🟡', family: 'atari' },
  { name: 'Commodore 64/128',          category: 'computer', emoji: '🖥️' },
  { name: 'ZX Spectrum',              category: 'computer', emoji: '🖥️' },
  { name: 'MSX',                       category: 'computer', emoji: '🖥️' },
  { name: 'MSX2',                      category: 'computer', emoji: '🖥️' },
  { name: 'Amstrad CPC',               category: 'computer', emoji: '🖥️' },
  { name: 'Sharp X68000',              category: 'computer', emoji: '🖥️' },
  { name: 'Atari ST',                  category: 'computer', emoji: '🟡', family: 'atari' },
  { name: 'Acorn Archimedes',          category: 'computer', emoji: '🖥️' },
  { name: 'Amiga 1000',                category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'Amiga 500',                 category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'Amiga 2000',                category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'Amiga 3000',                category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'Amiga 600',                 category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'Amiga 1200',                category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'Amiga 4000',                category: 'amiga', emoji: '🖥️', family: 'amiga' },
  { name: 'IBM PC',                    category: 'pc', emoji: '💻' },
  { name: 'MS-DOS (286/386/486)',      category: 'pc', emoji: '💻' },
  { name: 'Capcom CPS-1',             category: 'arcade', emoji: '🕹️' },
  // Neo Geo MVS borttagen
  { name: 'Capcom CPS-2',             category: 'arcade', emoji: '🕹️' },
  { name: 'Sega Model 2',             category: 'arcade', emoji: '🕹️' },
  { name: 'Sega Model 3',             category: 'arcade', emoji: '🕹️' },
  { name: 'Sega ST-V',                category: 'arcade', emoji: '🕹️' },
  { name: 'Capcom CPS-3',             category: 'arcade', emoji: '🕹️' },
  { name: 'Sega Naomi',               category: 'arcade', emoji: '🕹️' },
  { name: 'Namco System 11/12/246',   category: 'arcade', emoji: '🕹️' },
  { name: 'M.A.M.E.',                 category: 'arcade', emoji: '👾' },
  { name: 'OpenBOR',                  category: 'arcade', emoji: '👾' },
  // Virtual Boy borttagen
];

const CATEGORY_LABELS = {
  home_70s: '🏠 Hemkonsoler — 1970-tal',
  home_80s: '🏠 Hemkonsoler — 1980-tal',
  home_90s: '🏠 Hemkonsoler — 1990-tal',
  home_00s: '🏠 Hemkonsoler — 2000-tal+',
  addon:    '➕ Tillbehör',
  handheld: '📱 Handhållna / Portabla',
  computer: '💻 Hemdatorer',
  amiga:    '🖥️ Amiga-serien',
  pc:       '💻 IBM PC & Kompatibla',
  arcade:   '🕹️ Arkadsystem',
  niche:    '🌏 Japanska / Nisch',
  imported: '📂 Importerade',
};

// ══════════════════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════════════════

const state = {
  consoles: {},
  activeConsole: null,
  visibleGames:  [],
  scroll: { containerHeight:0, totalHeight:0, scrollTop:0, startIndex:0, endIndex:0 },
  filterMode:  'all',
  sortMode:    'title-asc',
  sidebarOpen: false,
  searchQuery: '',
};

// ══════════════════════════════════════════════════════════
// DOM REFERENCES
// ══════════════════════════════════════════════════════════
// initDOM() samlar alla document.getElementById-anrop på ett ställe.
// Körs en gång vid appstart (se init() längst ner i filen) och resultatet
// sparas i den globala `dom`-variabeln, så all övrig kod kan fortsätta
// referera dom.xxx exakt som tidigare utan att ändras.

let dom = {};

function initDOM() {
  return {
    uploadBtn:        document.getElementById('upload-btn'),
    welcomeUploadBtn: document.getElementById('welcome-upload-btn'),
    welcomeBrowseBtn: document.getElementById('welcome-browse-btn'),
    exportBtn:        document.getElementById('export-btn'),
    fileInput:        document.getElementById('file-input'),
    sidebarToggle:    document.getElementById('sidebar-toggle'),
    sidebarClose:     document.getElementById('sidebar-close'),
    sidebarOverlay:   document.getElementById('sidebar-overlay'),
    sidebar:          document.getElementById('sidebar'),
    sidebarEmpty:     document.getElementById('sidebar-empty'),
    consoleList:      document.getElementById('console-list'),
    consoleCountBadge:document.getElementById('console-count-badge'),
    welcomeState:     document.getElementById('welcome-state'),
    wcHome:           document.getElementById('wc-home'),
    wcHand:           document.getElementById('wc-hand'),
    wcPc:             document.getElementById('wc-pc'),
    gamesView:        document.getElementById('games-view'),
    dropOverlay:      document.getElementById('drop-overlay'),
    gamesConsoleName: document.getElementById('games-console-name'),
    gamesConsoleIcon: document.getElementById('games-console-icon'),
    gamesConsoleCat:  document.getElementById('games-console-cat'),
    gamesConsoleStats:document.getElementById('games-console-stats'),
    headerProgressFill:  document.getElementById('header-progress-fill'),
    headerProgressLabel: document.getElementById('header-progress-label'),
    vsContainer:  document.getElementById('virtual-scroll-container'),
    vsWrapper:    document.getElementById('vs-wrapper'),
    vsSpacer:     document.getElementById('virtual-scroll-spacer'),
    vsItems:      document.getElementById('virtual-scroll-items'),
    appFooter:    document.getElementById('app-footer'),
    footerProgressPct:    document.getElementById('footer-progress-pct'),
    footerProgressDetail: document.getElementById('footer-progress-detail'),
    footerRingCircle:     document.getElementById('footer-ring-circle'),
    resetConsoleBtn: document.getElementById('reset-console-btn'),
    saveAllBtn:      document.getElementById('save-all-btn'),
    toastContainer:  document.getElementById('toast-container'),
    txtFileInput:    document.getElementById('txt-file-input'),
    txtUploadPanel:  document.getElementById('txt-upload-panel'),
    txtUploadBtn:    document.getElementById('txt-upload-btn'),
    txtPreviewPanel: document.getElementById('txt-preview-panel'),
    consoleHeaderBar:document.getElementById('console-header-bar'),
    searchBar:        document.getElementById('search-bar'),
    searchInput:      document.getElementById('search-input'),
    searchClear:      document.getElementById('search-clear'),
    searchCount:      document.getElementById('search-count'),
    sortBtn:          document.getElementById('ch-sort-btn'),
    filterBtn:        document.getElementById('ch-filter-btn'),
    sortDropdown:     document.getElementById('sort-dropdown'),
    filterDropdown:   document.getElementById('filter-dropdown'),
    resetModalBackdrop: document.getElementById('reset-modal-backdrop'),
    resetModalDesc:     document.getElementById('reset-modal-desc'),
    resetCancelBtn:     document.getElementById('reset-cancel-btn'),
    resetConfirmBtn:    document.getElementById('reset-confirm-btn'),
    homeBtn:            document.getElementById('home-btn'),
    pasteBtn:           document.getElementById('paste-btn'),
    backupBtn:          document.getElementById('backup-btn'),
    restoreBtn:         document.getElementById('restore-btn'),
    restoreFileInput:   document.getElementById('restore-file-input'),
    welcomeRestoreBtn:  document.getElementById('welcome-restore-btn'),
    welcomeLastBackup:  document.getElementById('welcome-last-backup'),
    welcomeBackupDate:  document.getElementById('welcome-backup-date'),
    restoreModalBackdrop: document.getElementById('restore-modal-backdrop'),
    restoreModalDesc:     document.getElementById('restore-modal-desc'),
    restoreCancelBtn:     document.getElementById('restore-cancel-btn'),
    restoreConfirmBtn:    document.getElementById('restore-confirm-btn'),
    urlModalBackdrop:   document.getElementById('url-modal-backdrop'),
    urlModalTitle:      document.getElementById('url-modal-title'),
    urlModalGame:       document.getElementById('url-modal-game'),
    urlModalInput:      document.getElementById('url-modal-input'),
    urlModalSaveBtn:    document.getElementById('url-modal-save'),
    urlModalCancelBtn:  document.getElementById('url-modal-cancel'),
    urlModalDelete:     document.getElementById('url-modal-delete'),
    alphNav:            document.getElementById('alpha-nav'),
    alphaNavInner:      document.getElementById('alpha-nav-inner'),
    welcomeStats:       document.getElementById('welcome-stats'),
    wsConsoles:         document.getElementById('ws-consoles'),
    wsGames:            document.getElementById('ws-games'),
    wsPct:              document.getElementById('ws-pct'),
    radialOverlay:      document.getElementById('radial-overlay'),
    radialRing:         document.getElementById('radial-ring'),
    radialLabel:        document.getElementById('radial-label'),
    thumbBar:           document.getElementById('thumb-bar'),
    thumbStats:         document.getElementById('thumb-stats'),
    statsView:          document.getElementById('stats-view'),
    statsBackBtn:       document.getElementById('stats-back-btn'),
    statsRingFill:      document.getElementById('stats-ring-fill'),
    statsRingPct:       document.getElementById('stats-ring-pct'),
    statsChecked:       document.getElementById('stats-checked'),
    statsTotal:         document.getElementById('stats-total'),
    statsTagline:       document.getElementById('stats-tagline'),
    statsPlatformBars:  document.getElementById('stats-platform-bars'),
    statsBestConsole:   document.getElementById('stats-best-console'),
    statsCategories:    document.getElementById('stats-categories'),
    statsUrls:          document.getElementById('stats-urls'),
    thumbConsoles:      document.getElementById('thumb-consoles'),
    thumbImport:        document.getElementById('thumb-import'),
    thumbData:          document.getElementById('thumb-data'),
    thumbDataMenu:      document.getElementById('thumb-data-menu'),
    tdmBackup:          document.getElementById('tdm-backup'),
    tdmRestore:         document.getElementById('tdm-restore'),
    thumbBackup:        null,   // Ersatt av Data-menyn
    thumbRestore:       null,   // Ersatt av Data-menyn
    thumbNointro:       document.getElementById('thumb-nointro'),
    nointroFileInput:   document.getElementById('nointro-file-input'),
    nointroBackdrop:    document.getElementById('nointro-modal-backdrop'),
    nointroConsoleName: document.getElementById('nointro-console-name'),
    nointroTotal:       document.getElementById('nointro-total'),
    nointroCleaned:     document.getElementById('nointro-cleaned'),
    nointroDupes:       document.getElementById('nointro-dupes'),
    nointroPreviewList: document.getElementById('nointro-preview-list'),
    nointroCancelBtn:   document.getElementById('nointro-cancel-btn'),
    nointroConfirmBtn:  document.getElementById('nointro-confirm-btn'),
    niStatCleanedBtn:   document.getElementById('nointro-stat-cleaned-btn'),
    niStatDupesBtn:     document.getElementById('nointro-stat-dupes-btn'),
    niDetailBackdrop:   document.getElementById('ni-detail-backdrop'),
    niDetailTitle:      document.getElementById('ni-detail-title'),
    niDetailCount:      document.getElementById('ni-detail-count'),
    niDetailList:       document.getElementById('ni-detail-list'),
    niDetailCloseBtn:   document.getElementById('ni-detail-close-btn'),
    niDetailExportBtn:  document.getElementById('ni-detail-export-btn'),
    welcomePlatforms:   document.getElementById('welcome-platforms'),
    wpHint:             document.getElementById('wp-hint'),
    profileBackdrop:    document.getElementById('profile-modal-backdrop'),
    profileCancelBtn:   document.getElementById('profile-cancel-btn'),
    profileSaveBtn:     document.getElementById('profile-save-btn'),
    chExportTxtBtn:     document.getElementById('ch-export-txt-btn'),
  };
}

// ══════════════════════════════════════════════════════════
// INDEXEDDB STORAGE — ersätter localStorage
// ══════════════════════════════════════════════════════════

function checksKey(consoleName, gameTitle) {
  return `${consoleName}__${gameTitle}`;
}
function urlsKey(consoleName, gameTitle, platformId) {
  return `${consoleName}__${gameTitle}__${platformId}`;
}

// Synkron in-memory cache för checks — laddas vid selectConsole
// Gör att buildGameCard inte behöver await per kort
const checksCache = new Map();
const urlsCache   = new Map();

async function preloadConsoleData(consoleName) {
  checksCache.clear();
  urlsCache.clear();
  const c = state.consoles[consoleName];
  if (!c || !c.games.length) return;

  try {
    // Hämta alla checks för denna konsol i ett svep
    const prefix = consoleName + '__';
    const [allChecks, allUrls] = await Promise.all([
      db.checks.where('id').startsWith(prefix).toArray(),
      db.urls.where('id').startsWith(prefix).toArray(),
    ]);
    allChecks.forEach(r => checksCache.set(r.id, r.platforms));
    allUrls.forEach(r => urlsCache.set(r.id, r.url));
  } catch (err) {
    console.error(`[CCC] preloadConsoleData misslyckades för "${consoleName}":`, err);
    showToast('Kunde inte läsa sparade checkboxar för denna konsol.', 'error', 3500);
    // Fortsätter med tomma caches snarare än att krascha hela konsolvyn
  }
}

function loadChecks(consoleName, gameTitle) {
  return checksCache.get(checksKey(consoleName, gameTitle)) || [];
}

async function saveChecks(consoleName, gameTitle, platforms) {
  const id = checksKey(consoleName, gameTitle);
  try {
    if (platforms.length === 0) {
      checksCache.delete(id);
      await db.checks.delete(id);
    } else {
      checksCache.set(id, platforms);
      await db.checks.put({ id, platforms });
    }
  } catch (err) {
    console.error(`[CCC] saveChecks misslyckades för "${id}":`, err);
    showToast('Kunde inte spara checkbox-status — försök igen.', 'error', 3000);
    throw err;
  }
}

async function clearConsoleChecks(consoleName) {
  try {
    const prefix = consoleName + '__';
    const keys = await db.checks.where('id').startsWith(prefix).primaryKeys();
    await db.checks.bulkDelete(keys);
    keys.forEach(k => checksCache.delete(k));
  } catch (err) {
    console.error(`[CCC] clearConsoleChecks misslyckades för "${consoleName}":`, err);
    showToast('Kunde inte rensa checkboxar för konsolen.', 'error', 3000);
    throw err;
  }
}

function loadUrl(consoleName, gameTitle, platformId) {
  return urlsCache.get(urlsKey(consoleName, gameTitle, platformId)) || '';
}

async function saveUrl(consoleName, gameTitle, platformId, url) {
  const id = urlsKey(consoleName, gameTitle, platformId);
  try {
    if (url) {
      urlsCache.set(id, url);
      await db.urls.put({ id, url });
    } else {
      urlsCache.delete(id);
      await db.urls.delete(id);
    }
  } catch (err) {
    console.error(`[CCC] saveUrl misslyckades för "${id}":`, err);
    showToast('Kunde inte spara URL — försök igen.', 'error', 3000);
    throw err;
  }
}

async function clearConsoleUrls(consoleName) {
  try {
    const prefix = consoleName + '__';
    const keys = await db.urls.where('id').startsWith(prefix).primaryKeys();
    await db.urls.bulkDelete(keys);
    keys.forEach(k => urlsCache.delete(k));
  } catch (err) {
    console.error(`[CCC] clearConsoleUrls misslyckades för "${consoleName}":`, err);
    showToast('Kunde inte rensa URLs för konsolen.', 'error', 3000);
    throw err;
  }
}

async function persistMetadata() {
  try {
    const slim = {};
    Object.keys(state.consoles).forEach(name => {
      const c = state.consoles[name];
      slim[name] = { name: c.name, category: c.category, emoji: c.emoji, family: c.family || null, games: c.games };
    });
    await db.meta.put({ key: 'consoles', value: slim });
  } catch (err) {
    console.error('[CCC] persistMetadata misslyckades:', err);
    showToast('Kunde inte spara ändringen — försök igen.', 'error', 3000);
    throw err; // Låt anroparen veta att det gick fel, viktigt vid t.ex. import
  }
}

// Alias saveConsoles → persistMetadata
const saveConsoles = persistMetadata;

async function loadPersistedMetadata() {
  try {
    const rec = await db.meta.get('consoles');
    if (rec && rec.value) state.consoles = rec.value;
  } catch (err) {
    console.error('[CCC] loadPersistedMetadata misslyckades — startar med tom konsollista:', err);
    showToast('Kunde inte läsa sparad data. Appen startar med en tom lista.', 'error', 4000);
  }
}

// ══════════════════════════════════════════════════════════
// APPSTATE — samlat API-lager ovanpå state/checksCache/urlsCache
// ══════════════════════════════════════════════════════════
//
// Syfte: minska antalet globala variabler som resten av koden behöver
// känna till direkt. Istället för att varje funktion i appen pratar
// direkt med `state`, `checksCache`, `urlsCache` och Dexie-tabellerna
// var och en för sig, samlas de vanligaste operationerna här som ett
// litet, namngivet API.
//
// OBS: state/checksCache/urlsCache lämnas kvar som globala variabler
// (inte privata inuti appState) eftersom stora delar av filen — virtual
// scroll, sidebar-rendering, radial-menyn, swipe-gester m.m. — redan
// läser dem direkt för prestandaskäl (synkron åtkomst i renderingsloopar,
// se preloadConsoleData). Att tvinga om alla dessa anrop till
// appState.xxx i en enda passering hade varit en stor, riskabel
// refaktorering. appState fungerar istället som den NYA, rekommenderade
// ingången för framtida kod, samtidigt som befintlig kod fortsätter
// fungera oförändrad.
const appState = {
  /** Direkt åtkomst till det underliggande state-objektet, om man behöver det. */
  get raw() { return state; },

  /** Vilken konsol är aktiv just nu. */
  get activeConsole() { return state.activeConsole; },

  /** Hämtar konsol-data (namn, kategori, spellista) för ett konsolnamn. */
  getConsole(name) {
    return state.consoles[name] || null;
  },

  /**
   * Laddar en konsol som "aktiv" — preloadar dess checks/URLs till cache
   * och uppdaterar UI. Detta är samma flöde som selectConsole(), men
   * exponerat under ett tydligare namn för framtida anrop.
   */
  async loadConsole(name) {
    return selectConsole(name);
  },

  /**
   * Sparar/uppdaterar metadata för en konsol (kategori, emoji, family)
   * och persisterar hela katalogen till IndexedDB.
   */
  async saveConsole(name, patch) {
    if (!state.consoles[name]) {
      throw new Error(`appState.saveConsole: konsolen "${name}" finns inte.`);
    }
    Object.assign(state.consoles[name], patch);
    await persistMetadata();
  },

  /**
   * Lägger till en lista nya spel på en konsol (skapar konsolen om den
   * inte redan finns) och hoppar tyst över exakta dubbletter (case-insensitive).
   * Returnerar { added, skipped }.
   */
  async importGames(consoleName, games, opts = {}) {
    if (!state.consoles[consoleName]) {
      state.consoles[consoleName] = {
        name: consoleName,
        category: opts.category || 'imported',
        emoji: opts.emoji || '📂',
        family: opts.family || null,
        games: [],
      };
    }
    const existing = new Set(state.consoles[consoleName].games.map(g => g.title.toLowerCase()));
    let added = 0, skipped = 0;
    games.forEach(g => {
      const title = typeof g === 'string' ? g : g.title;
      if (!title || existing.has(title.toLowerCase())) { skipped++; return; }
      existing.add(title.toLowerCase());
      state.consoles[consoleName].games.push({ title, date: (g && g.date) || '' });
      added++;
    });
    await persistMetadata();
    return { added, skipped };
  },

  /** Checkboxstatus för ett spel — direkt proxy mot checksCache. */
  getChecks(consoleName, gameTitle) {
    return loadChecks(consoleName, gameTitle);
  },

  /** Sparar checkboxstatus för ett spel. */
  async setChecks(consoleName, gameTitle, platforms) {
    return saveChecks(consoleName, gameTitle, platforms);
  },

  /** Statistik (totalt/checkat) för en konsol — se getConsoleStats(). */
  getStats(consoleName) {
    return getConsoleStats(consoleName);
  },
};

async function updateLastBackupLabel() {
  try {
    const rec = await db.misc.get('last_backup_date');
    if (rec && dom.welcomeLastBackup) {
      dom.welcomeBackupDate.textContent = rec.value;
      dom.welcomeLastBackup.style.display = '';
    }
  } catch {}
}

// ══════════════════════════════════════════════════════════
// URL MODAL
// ══════════════════════════════════════════════════════════

const urlModalState = { consoleName: '', gameTitle: '', platformId: '', platformLabel: '' };

function openUrlModal(consoleName, gameTitle, platformId, platformLabel) {
  urlModalState.consoleName   = consoleName;
  urlModalState.gameTitle     = gameTitle;
  urlModalState.platformId    = platformId;
  urlModalState.platformLabel = platformLabel;

  const existing = loadUrl(consoleName, gameTitle, platformId);
  const platform = PLATFORMS.find(p => p.id === platformId);
  dom.urlModalTitle.textContent    = `${platformLabel} — URL`;
  dom.urlModalGame.textContent     = gameTitle;
  dom.urlModalInput.value          = existing;
  dom.urlModalInput.placeholder    = platform?.placeholder || 'https://...';
  dom.urlModalDelete.style.display = existing ? '' : 'none';
  dom.urlModalBackdrop.hidden = false;
  setTimeout(() => dom.urlModalInput.focus(), 240);
}

function closeUrlModal() {
  dom.urlModalBackdrop.hidden = true;
  dom.urlModalInput.value = '';
}

async function saveUrlFromModal() {
  let url = dom.urlModalInput.value.trim();
  if (url && !url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
  await saveUrl(urlModalState.consoleName, urlModalState.gameTitle, urlModalState.platformId, url);
  refreshUrlDot(urlModalState.consoleName, urlModalState.gameTitle, urlModalState.platformId);
  closeUrlModal();
  showToast(url ? 'URL sparad ✓' : 'URL borttagen', url ? 'success' : 'info');
}

async function deleteUrlFromModal() {
  await saveUrl(urlModalState.consoleName, urlModalState.gameTitle, urlModalState.platformId, '');
  refreshUrlDot(urlModalState.consoleName, urlModalState.gameTitle, urlModalState.platformId);
  closeUrlModal();
  showToast('URL borttagen', 'info');
}

function refreshUrlDot(consoleName, gameTitle, platformId) {
  dom.vsItems.querySelectorAll('.game-card').forEach(card => {
    if (card.dataset.title === gameTitle) {
      const dot = card.querySelector(`.url-dot[data-platform="${platformId}"]`);
      if (dot) {
        const hasUrl = !!loadUrl(consoleName, gameTitle, platformId);
        dot.classList.toggle('has-url', hasUrl);
        dot.title = hasUrl ? 'Öppna URL' : 'Lägg till URL';
      }
    }
  });
}

// ══════════════════════════════════════════════════════════
// BACKUP & RESTORE
// ══════════════════════════════════════════════════════════

let pendingRestorePayload = null;

async function saveBackup() {
  const hasData = Object.values(state.consoles).some(c => c.games.length > 0);
  if (!hasData) { showToast('Ingen data att spara än.', 'info'); return; }

  const today = new Date().toISOString().slice(0, 10);
  const payload = await buildBackupPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `CCC-${today}.json`;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);

  await db.misc.put({ key: 'last_backup_date', value: today });
  await updateLastBackupLabel();
  showToast(`💾 Backup sparad: CCC-${today}.json`, 'success', 4000);
}

async function buildBackupPayload() {
  const payload = { version: 3, exportedAt: new Date().toISOString(), appName: 'Content Check Calendar', consoles: {}, checks: {}, urls: {} };
  Object.keys(state.consoles).forEach(name => {
    const c = state.consoles[name];
    payload.consoles[name] = { name: c.name, category: c.category, emoji: c.emoji, family: c.family || null, games: c.games };
  });
  const [allChecks, allUrls] = await Promise.all([db.checks.toArray(), db.urls.toArray()]);
  allChecks.forEach(r => { payload.checks[r.id] = r.platforms; });
  allUrls.forEach(r => { payload.urls[r.id] = r.url; });
  return payload;
}

function handleRestoreFileSelected(file) {
  if (!file || !file.name.endsWith('.json')) {
    showToast('Välj en .json-backupfil (CCC-YYYY-MM-DD.json)', 'error'); return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const payload = JSON.parse(e.target.result);
      if (!payload.consoles || !payload.checks) throw new Error('Ogiltig backupfil');
      const checkCount = Object.keys(payload.checks).length;
      const urlCount   = Object.keys(payload.urls || {}).length;
      const dateStr    = payload.exportedAt ? payload.exportedAt.slice(0, 10) : 'okänt datum';
      dom.restoreModalDesc.textContent =
        `Fil: ${file.name} (${dateStr}) — ${checkCount} checkboxar, ${urlCount} URLs. ` +
        `Detta skriver över ALLT — en automatisk säkerhetskopia av din nuvarande data skapas innan återställningen påbörjas.`;
      pendingRestorePayload = payload;
      dom.restoreModalBackdrop.hidden = false;
    } catch { showToast('Kunde inte läsa filen — är det en CCC-backupfil?', 'error'); }
  };
  reader.readAsText(file, 'UTF-8');
}

/**
 * Sparar en intern snapshot av nuvarande tillstånd INNAN en restore-operation körs.
 * Detta är säkerhetsnätet — om restore misslyckas eller ger fel resultat kan
 * användaren alltid återgå till exakt det läge appen var i precis innan.
 * Sparas i en egen Dexie-tabell (restoreSnapshots), inte som nedladdad fil,
 * så det krävs ingen extra åtgärd av användaren för att skyddet ska finnas.
 */
async function createPreRestoreSnapshot() {
  const snapshot = await buildBackupPayload();
  snapshot.savedAt = new Date().toISOString();
  await db.restoreSnapshots.put({ key: 'pre-restore-snapshot', value: snapshot });
  return snapshot;
}

/**
 * Återställer från den automatiska snapshoten — anropas om en restore-operation
 * kraschar halvvägs, så användaren aldrig hamnar i ett korrupt/halvskrivet state.
 */
async function rollbackToPreRestoreSnapshot() {
  const record = await db.restoreSnapshots.get('pre-restore-snapshot');
  if (!record || !record.value) {
    console.error('[CCC] Ingen snapshot att återställa från — kan inte rulla tillbaka.');
    return false;
  }
  const snap = record.value;
  await db.transaction('rw', db.meta, db.checks, db.urls, async () => {
    await db.checks.clear();
    await db.urls.clear();
    const checkRows = Object.entries(snap.checks).map(([id, platforms]) => ({ id, platforms }));
    const urlRows   = Object.entries(snap.urls || {}).map(([id, url]) => ({ id, url }));
    await db.checks.bulkPut(checkRows);
    await db.urls.bulkPut(urlRows);
    await db.meta.put({ key: 'consoles', value: snap.consoles });
  });
  state.consoles = snap.consoles;
  checksCache.clear();
  urlsCache.clear();
  return true;
}

/**
 * Huvudfunktion för restore. Flöde:
 * 1. Skapa automatisk snapshot av nuvarande data (säkerhetsnät)
 * 2. Kör hela skriv-operationen i en Dexie-transaktion (allt-eller-inget)
 * 3. Om något kastar fel under steg 2 — rulla tillbaka till snapshoten från steg 1
 * 4. Uppdatera UI bara om allt lyckades
 */
async function executeRestore() {
  if (!pendingRestorePayload) return;

  // Avbryt pågående kort-interaktioner innan vi byter ut all data under fötterna
  cancelPendingCardInteractions();

  const p = pendingRestorePayload;
  pendingRestorePayload = null;
  dom.restoreModalBackdrop.hidden = true;

  showToast('Skapar säkerhetskopia…', 'info', 1500);

  let snapshotOk = false;
  try {
    await createPreRestoreSnapshot();
    snapshotOk = true;
  } catch (err) {
    console.error('[CCC] Kunde inte skapa säkerhetskopia innan restore:', err);
    showToast('Kunde inte skapa säkerhetskopia — avbryter återställning för säkerhets skull.', 'error', 5000);
    return; // Vägrar fortsätta utan säkerhetsnät
  }

  try {
    // Allt-eller-inget: om något steg kastar fel rullas HELA transaktionen
    // tillbaka automatiskt av Dexie, ingen delvis skriven data blir kvar.
    await db.transaction('rw', db.meta, db.checks, db.urls, async () => {
      await db.checks.clear();
      await db.urls.clear();

      const checkRows = Object.entries(p.checks).map(([id, platforms]) => ({ id, platforms }));
      const urlRows   = Object.entries(p.urls || {}).map(([id, url]) => ({ id, url }));

      if (!Array.isArray(checkRows) || checkRows.some(r => !r.id)) {
        throw new Error('Ogiltig checks-data i backupfilen.');
      }

      await db.checks.bulkPut(checkRows);
      await db.urls.bulkPut(urlRows);
      await db.meta.put({ key: 'consoles', value: p.consoles });

      // Spara antal för toast-meddelandet efter transaktionen
      executeRestore._lastCheckCount = checkRows.length;
    });

    // Transaktionen lyckades — uppdatera in-memory state och UI
    state.consoles = p.consoles;
    checksCache.clear();
    urlsCache.clear();
    seedBuiltinConsoles();
    renderSidebar();
    goHome();
    await updateLastBackupLabel();

    showToast(
      `✓ Backup återställd — ${executeRestore._lastCheckCount || 0} checkboxar inlästa`,
      'success', 4500
    );
  } catch (err) {
    console.error('[CCC] Restore misslyckades, rullar tillbaka:', err);
    showToast('Återställning misslyckades — återgår till tidigare data…', 'error', 3000);

    try {
      const rolledBack = await rollbackToPreRestoreSnapshot();
      if (rolledBack) {
        renderSidebar();
        goHome();
        showToast('✓ Återgick säkert till data innan återställningsförsöket.', 'success', 4000);
      } else {
        showToast('Kritiskt fel: kunde inte återgå automatiskt. Kontakta support.', 'error', 6000);
      }
    } catch (rollbackErr) {
      console.error('[CCC] KRITISKT: även rollback misslyckades:', rollbackErr);
      showToast('Kritiskt fel vid återställning. Starta om appen och försök igen.', 'error', 6000);
    }
  }
}

async function exportAllData() {
  const data = { exportedAt: new Date().toISOString(), version: 2, consoles: {} };
  const allChecks = await db.checks.toArray();
  const checkMap = {};
  allChecks.forEach(r => { checkMap[r.id] = r.platforms; });
  Object.keys(state.consoles).forEach(name => {
    data.consoles[name] = {};
    state.consoles[name].games.forEach(game => {
      const c = checkMap[checksKey(name, game.title)];
      if (c && c.length) data.consoles[name][game.title] = c;
    });
  });
  return JSON.stringify(data, null, 2);
}

// ══════════════════════════════════════════════════════════
// CONSOLE SETUP
// ══════════════════════════════════════════════════════════

function seedBuiltinConsoles() {
  BUILTIN_CONSOLES.forEach(({ name, category, emoji, family }) => {
    if (!state.consoles[name]) {
      state.consoles[name] = { name, category, emoji, family: family || null, games: [] };
    } else {
      state.consoles[name].category = category;
      state.consoles[name].emoji    = emoji;
      state.consoles[name].family   = family || null;
    }
  });
}

function getConsoleStats(consoleName) {
  const c = state.consoles[consoleName];
  if (!c) return { total: 0, checked: 0 };
  let checked = 0;
  const prefix = consoleName + '__';
  checksCache.forEach((platforms, key) => {
    if (key.startsWith(prefix) && platforms.length > 0) checked++;
  });
  return { total: c.games.length, checked };
}

function importConsoles(parsed) {
  let dupes = 0;
  parsed.forEach(({ name, games, category, emoji }) => {
    if (!state.consoles[name]) state.consoles[name] = { name, category, emoji, games: [] };
    const existing = new Set(state.consoles[name].games.map(g => g.title.toLowerCase()));
    games.forEach(g => {
      if (existing.has(g.title.toLowerCase())) { dupes++; return; }
      existing.add(g.title.toLowerCase());
      state.consoles[name].games.push(g);
    });
  });
  return dupes;
}

// ══════════════════════════════════════════════════════════
// FILE PARSER
// ══════════════════════════════════════════════════════════

function parseFile(text) {
  const trimmed = text.trim();
  if (isCsvFormat(trimmed))        return parseCsv(trimmed);
  if (isNoIntroXmlFormat(trimmed)) return parseNoIntroXml(trimmed);
  return parseNoIntroText(trimmed);
}
function isCsvFormat(text) { const f = text.split('\n')[0].toLowerCase(); return f.includes('title') && f.includes(','); }
function isNoIntroXmlFormat(text) { return text.startsWith('<?xml') || text.startsWith('<datafile') || text.includes('<game name='); }

function parseCsv(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z_]/g,''));
  const titleIdx   = findColIdx(headers,['title','name','game']);
  const dateIdx    = findColIdx(headers,['release_date','date','year','releasedate']);
  const consoleIdx = findColIdx(headers,['console','platform','system','system_name']);
  if (titleIdx === -1) throw new Error('CSV saknar "title"-kolumn.');
  const map = {};
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const title = (cols[titleIdx]||'').trim(); if (!title) continue;
    const date = dateIdx !== -1 ? normalizeDate((cols[dateIdx]||'').trim()) : '';
    const con = consoleIdx !== -1 ? (cols[consoleIdx]||'Importerade spel').trim() : 'Importerade spel';
    if (!map[con]) map[con] = [];
    map[con].push({ title, date });
  }
  return Object.entries(map).map(([name,games]) => ({ name, games, category:'imported', emoji:'📂' }));
}
function parseCsvLine(line) {
  const res=[]; let cur=''; let inQ=false;
  for (let i=0;i<line.length;i++) {
    const ch=line[i];
    if (ch==='"') { if(inQ&&line[i+1]==='"'){cur+='"';i++;}else{inQ=!inQ;} }
    else if (ch===','&&!inQ) { res.push(cur); cur=''; }
    else { cur+=ch; }
  }
  res.push(cur); return res;
}
function findColIdx(headers, candidates) { for(const c of candidates){const i=headers.indexOf(c);if(i!==-1)return i;} return -1; }

/**
 * Äldre/enklare DAT-parser, används av den klassiska "Importera"-knappen
 * (parseFile-flödet för .dat-filer som inte går via No-Intro-modalen).
 * Uppgraderad till DOMParser av samma robusthetsskäl som parseNoIntroDat ovan.
 */
function parseNoIntroXml(text) {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(text, 'application/xml');

  const parserError = xmlDoc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Filen innehåller ogiltig XML och kunde inte läsas in.');
  }

  let consoleName = 'Okänd';
  const headerName = xmlDoc.querySelector('header > name');
  if (headerName && headerName.textContent.trim()) {
    consoleName = headerName.textContent.trim();
  } else {
    const datafileEl = xmlDoc.querySelector('datafile');
    if (datafileEl && datafileEl.getAttribute('name')) {
      consoleName = datafileEl.getAttribute('name').trim();
    }
  }

  const games = [];
  xmlDoc.querySelectorAll('game, machine').forEach(el => {
    const name = el.getAttribute('name');
    if (!name || !name.trim()) return;
    const dateAttr = el.getAttribute('date') || '';
    const dateMatch = dateAttr.match(/^(\d{4}(?:-\d{2}(?:-\d{2})?)?)/);
    games.push({ title: name.trim(), date: dateMatch ? normalizeDate(dateMatch[1]) : '' });
  });

  if (!games.length) throw new Error('Inga spel hittades. Kontrollera att det är en No-Intro DAT-fil.');

  const builtIn = BUILTIN_CONSOLES.find(c =>
    consoleName.toLowerCase().includes(c.name.toLowerCase().split('/')[0].trim()) ||
    c.name.toLowerCase().includes(consoleName.toLowerCase())
  );
  return [{ name: consoleName, games, category: builtIn?.category || 'imported', emoji: builtIn?.emoji || '📂' }];
}

function decodeXmlEntities(str) {
  return str.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'");
}

function parseNoIntroText(text) {
  const lines=text.split('\n'); const map={}; let cur=null;
  for(let i=0;i<lines.length;i++) {
    const line=lines[i].trim();
    if(!line||/^[-=]{3,}$/.test(line)) continue;
    if(!line.startsWith('-')&&!line.startsWith('!')&&cur===null) { cur=line.replace(/^[#\s]+/,'').trim(); if(!map[cur])map[cur]=[]; continue; }
    if(!line.startsWith('-')&&isLikelyConsoleName(line)&&i>0) { cur=line; if(!map[cur])map[cur]=[]; continue; }
    if(cur) {
      const cleaned=line.replace(/^[-!*•]\s*/,'').trim(); if(!cleaned) continue;
      const dm=cleaned.match(/\((\d{4}(?:-\d{2}(?:-\d{2})?)?)\)|[\[（](\d{4}(?:-\d{2}(?:-\d{2})?)?)/);
      const date=dm?normalizeDate(dm[1]||dm[2]):'';
      const title=cleaned.replace(/\s*\([A-Za-z ,]+\)\s*/g,' ').replace(/\s*\[.*?\]\s*/g,' ').replace(/\s+/g,' ').trim();
      if(title) map[cur].push({title,date});
    }
  }
  if(!Object.keys(map).length) {
    const fb=lines.map(l=>l.trim().replace(/^[-!*•]\s*/,'').trim()).filter(l=>l&&l.length>1);
    if(fb.length) map['Importerade spel']=fb.map(title=>({title,date:''}));
  }
  return Object.entries(map).filter(([,g])=>g.length>0).map(([name,games])=>({name,games,category:'imported',emoji:'📂'}));
}

function isLikelyConsoleName(line) {
  if(line.length>60) return false;
  if(/^\d/.test(line)) return false;
  if(line.includes(':')&&line.indexOf(':')>line.length*0.7) return true;
  return /^[A-Z]/.test(line)&&!/[.!?]$/.test(line);
}

function normalizeDate(d) {
  if(!d) return '';
  const p=d.split('-');
  if(p.length===1) return `${p[0]}-01-01`;
  if(p.length===2) return `${p[0]}-${p[1]}-01`;
  return d;
}

// ══════════════════════════════════════════════════════════
// ALFA-NAV — alfabetisk snabbnavigering
// ══════════════════════════════════════════════════════════

const ALPHA_CHARS = '#ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ'.split('');

function buildAlphaNav() {
  // Alfabetisk snabbnavigering borttagen — funktionen finns kvar som no-op
  // så att övriga anrop i koden inte behöver ändras.
  if (dom.alphNav) dom.alphNav.hidden = true;
}

function scrollToLetter(char, letterIndex) {
  const idx = letterIndex[char];
  if (idx === undefined) return;
  const targetScroll = idx * ITEM_TOTAL_H;
  dom.vsContainer.scrollTo({ top: targetScroll, behavior: 'smooth' });

  // Blinka aktiv knapp
  dom.alphaNavInner.querySelectorAll('.alpha-btn').forEach(b => {
    b.classList.toggle('active', b.textContent === char);
  });
  setTimeout(() => {
    dom.alphaNavInner.querySelectorAll('.alpha-btn.active').forEach(b => b.classList.remove('active'));
  }, 600);
}

function setupAlphaNavDrag(letterIndex) {
  const inner = dom.alphaNavInner;
  let dragging = false;

  const getCharFromTouch = (clientY) => {
    const rect = inner.getBoundingClientRect();
    const btns = inner.querySelectorAll('.alpha-btn.has-entries');
    for (const btn of btns) {
      const br = btn.getBoundingClientRect();
      if (clientY >= br.top && clientY <= br.bottom) return btn.textContent;
    }
    return null;
  };

  inner.addEventListener('touchstart', e => {
    dragging = true;
    const char = getCharFromTouch(e.touches[0].clientY);
    if (char) scrollToLetter(char, letterIndex);
  }, { passive: true });

  inner.addEventListener('touchmove', e => {
    if (!dragging) return;
    const char = getCharFromTouch(e.touches[0].clientY);
    if (char) scrollToLetter(char, letterIndex);
  }, { passive: true });

  inner.addEventListener('touchend', () => { dragging = false; });
}

// ══════════════════════════════════════════════════════════
// FILTER & SORT
// ══════════════════════════════════════════════════════════

function computeVisibleGames() {
  const consoleName = state.activeConsole;
  if (!consoleName) return;
  const c = state.consoles[consoleName];
  if (!c) return;
  let games = [...c.games];

  // Enkel contains-sökning — "mast" matchar "Master Flash", "Asteroids" etc.
  const q = state.searchQuery.trim().toLowerCase();
  if (q) {
    games = games.filter(g => g.title.toLowerCase().includes(q));
  }

  // Filter
  if (state.filterMode === 'checked')   games = games.filter(g => loadChecks(consoleName,g.title).length > 0);
  if (state.filterMode === 'unchecked') games = games.filter(g => loadChecks(consoleName,g.title).length === 0);
  if (state.filterMode === 'has-url')   games = games.filter(g => loadUrlsForGame(consoleName, g.title));

  games = sortGames(games, consoleName);
  state.visibleGames = games;
}

function loadUrlsForGame(consoleName, title) {
  // Kolla om spelet har minst en URL på någon plattform
  // urlsCache nyckelformat: "consoleName::title::platformId"
  const prefix = `${consoleName}::${title}::`;
  for (const [key, val] of urlsCache) {
    if (key.startsWith(prefix) && val) return true;
  }
  return false;
}

function sortGames(games, consoleName) {
  return [...games].sort((a,b) => {
    switch(state.sortMode) {
      case 'title-asc':  return a.title.localeCompare(b.title);
      case 'title-desc': return b.title.localeCompare(a.title);
      case 'date-asc':   return compareDates(a.date,b.date);
      case 'date-desc':  return compareDates(b.date,a.date);
      case 'status-checked': { const ca=loadChecks(consoleName,a.title).length,cb=loadChecks(consoleName,b.title).length; return cb-ca||a.title.localeCompare(b.title); }
      case 'status-unchecked': { const ca=loadChecks(consoleName,a.title).length,cb=loadChecks(consoleName,b.title).length; return ca-cb||a.title.localeCompare(b.title); }
      default: return 0;
    }
  });
}
function compareDates(a,b) { if(!a&&!b)return 0; if(!a)return 1; if(!b)return -1; return a.localeCompare(b); }

// ══════════════════════════════════════════════════════════
// VIRTUAL SCROLL — fast CARD_HEIGHT, title trunkeras i CSS
// ══════════════════════════════════════════════════════════

const ITEM_TOTAL_H = CARD_HEIGHT + CARD_GAP;

function updateVirtualScroll() {
  const container = dom.vsContainer;
  const itemCount = state.visibleGames.length;
  const totalH    = itemCount > 0 ? itemCount * ITEM_TOTAL_H - CARD_GAP : 0;
  const containerH= container.clientHeight;
  const scrollTop = container.scrollTop;
  dom.vsSpacer.style.height = `${totalH + CARD_GAP * 2}px`;
  if (itemCount === 0) { dom.vsItems.innerHTML = ''; return; }
  const startIdx = Math.max(0, Math.floor(scrollTop / ITEM_TOTAL_H) - OVERSCAN_COUNT);
  const endIdx   = Math.min(itemCount - 1, Math.ceil((scrollTop + containerH) / ITEM_TOTAL_H) + OVERSCAN_COUNT);
  state.scroll = { containerHeight: containerH, totalHeight: totalH, scrollTop, startIndex: startIdx, endIndex: endIdx };
  renderVisibleCards(startIdx, endIdx);
}

function renderVisibleCards(startIdx, endIdx) {
  const consoleName = state.activeConsole;
  dom.vsItems.querySelectorAll('.game-card').forEach(card => {
    const idx = parseInt(card.dataset.index, 10);
    if (idx < startIdx || idx > endIdx) card.remove();
  });
  const existing = new Set();
  dom.vsItems.querySelectorAll('.game-card').forEach(card => existing.add(parseInt(card.dataset.index, 10)));
  const frag = document.createDocumentFragment();
  for (let i = startIdx; i <= endIdx; i++) {
    if (existing.has(i)) continue;
    const game = state.visibleGames[i];
    const card = buildGameCard(game, i, consoleName, loadChecks(consoleName, game.title));
    card.style.top = `${i * ITEM_TOTAL_H}px`;
    frag.appendChild(card);
  }
  dom.vsItems.appendChild(frag);
}

function buildGameCard(game, index, consoleName, checkedPlatforms) {
  const card = document.createElement('div');
  card.className = 'game-card';
  card.dataset.index = index;
  card.dataset.title = game.title;
  card.setAttribute('role', 'listitem');
  const n = checkedPlatforms.length, total = PLATFORMS.length;
  if (n === total) card.classList.add('fully-checked','status-green');
  else if (n === 0) card.classList.add('status-red');
  else card.classList.add('status-yellow');
  if (n > 0) card.classList.add('has-checks');

  const top = document.createElement('div'); top.className = 'game-card-top';
  const info = document.createElement('div'); info.className = 'game-info';
  const titleEl = document.createElement('div'); titleEl.className = 'game-title';
  titleEl.textContent = game.title; titleEl.title = game.title;
  info.appendChild(titleEl);
  if (game.date) { const d = document.createElement('div'); d.className='game-date'; d.textContent=formatDate(game.date); info.appendChild(d); }
  const badge = document.createElement('div'); badge.className='complete-badge'; badge.title='Alla plattformar klara'; badge.setAttribute('aria-hidden','true');
  top.appendChild(info); top.appendChild(badge); card.appendChild(top);

  const iconsRow = document.createElement('div'); iconsRow.className='platform-icons'; iconsRow.setAttribute('role','group'); iconsRow.setAttribute('aria-label',`Plattformar för ${game.title}`);
  PLATFORMS.forEach(platform => {
    const wrap = document.createElement('div'); wrap.className = 'platform-cell';
    const btn = document.createElement('button'); btn.className='platform-btn'; btn.dataset.platform=platform.id; btn.type='button'; btn.title=platform.label; btn.setAttribute('aria-label',platform.label);
    const isChecked = checkedPlatforms.includes(platform.id);
    btn.setAttribute('aria-pressed', isChecked.toString()); if (isChecked) btn.classList.add('checked');
    const icon = document.createElement('span'); icon.className='platform-icon'; icon.setAttribute('aria-hidden','true'); icon.innerHTML=platform.svg; btn.appendChild(icon);
    btn.addEventListener('click', () => handlePlatformToggle(card, consoleName, game.title, platform.id));
    wrap.appendChild(btn);
    const dot = document.createElement('button'); dot.className='url-dot'; dot.dataset.platform=platform.id; dot.type='button';
    const hasUrl = !!loadUrl(consoleName, game.title, platform.id);
    dot.classList.toggle('has-url', hasUrl); dot.title = hasUrl ? 'Öppna URL' : 'Lägg till URL'; dot.setAttribute('aria-label',`URL för ${platform.label}`);
    dot.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>';
    dot.addEventListener('click', e => {
      e.stopPropagation();
      const existingUrl = loadUrl(consoleName, game.title, platform.id);
      if (existingUrl) window.open(existingUrl, '_blank', 'noopener');
      else openUrlModal(consoleName, game.title, platform.id, platform.label);
    });
    let pressTimer;
    dot.addEventListener('pointerdown', () => { pressTimer = setTimeout(() => openUrlModal(consoleName, game.title, platform.id, platform.label), 500); });
    dot.addEventListener('pointerup',    () => clearTimeout(pressTimer));
    dot.addEventListener('pointerleave', () => clearTimeout(pressTimer));
    wrap.appendChild(dot); iconsRow.appendChild(wrap);
  });
  card.appendChild(iconsRow);

  // Long-press → radial menu
  setupLongPressOnCard(card, consoleName, game.title);

  // Swipe höger = checka alla · Swipe vänster = rensa alla
  setupSwipeOnCard(card, consoleName, game.title);

  return card;
}

/**
 * Swipe-gester på spelkort.
 * Höger → checka alla plattformar. Vänster → rensa alla.
 * Visuell feedback: kortet glider med fingret + bakgrundsfärg signalerar åtgärd.
 */
function setupSwipeOnCard(card, consoleName, gameTitle) {
  let startX = 0, startY = 0, currentX = 0, isSwiping = false, swipeLocked = false;
  const SWIPE_THRESHOLD = 70;
  const MAX_SWIPE = 110;

  card.addEventListener('touchstart', e => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    currentX = startX;
    isSwiping = true;
    swipeLocked = false;
    card.style.transition = 'none';
  }, { passive: true });

  card.addEventListener('touchmove', e => {
    if (!isSwiping) return;
    currentX = e.touches[0].clientX;
    const dx = currentX - startX;
    const dy = Math.abs(e.touches[0].clientY - startY);

    // Lås bara in horisontell swipe, inte vertikal scroll
    if (!swipeLocked) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > dy) swipeLocked = true;
      else if (dy > 10) { isSwiping = false; return; }
    }
    if (!swipeLocked) return;

    const clamped = Math.max(-MAX_SWIPE, Math.min(MAX_SWIPE, dx));
    card.style.transform = `translateX(${clamped}px)`;

    card.classList.remove('swipe-check', 'swipe-clear');
    if (clamped > 25)  card.classList.add('swipe-check');
    if (clamped < -25) card.classList.add('swipe-clear');
  }, { passive: true });

  card.addEventListener('touchend', () => {
    if (!isSwiping) return;
    isSwiping = false;
    const dx = currentX - startX;

    card.style.transition = 'transform 0.28s var(--spring-snap)';
    card.style.transform = '';
    card.classList.remove('swipe-check', 'swipe-clear');

    if (swipeLocked && dx > SWIPE_THRESHOLD) {
      swipeCheckAll(card, consoleName, gameTitle);
    } else if (swipeLocked && dx < -SWIPE_THRESHOLD) {
      swipeClearAll(card, consoleName, gameTitle);
    }
  });
}

async function swipeCheckAll(card, consoleName, gameTitle) {
  const allIds = PLATFORMS.map(p => p.id);
  await saveChecks(consoleName, gameTitle, allIds);
  PLATFORMS.forEach(p => {
    const btn = card.querySelector(`.platform-btn[data-platform="${p.id}"]`);
    if (btn) { btn.classList.add('checked'); btn.setAttribute('aria-pressed','true'); }
  });
  card.classList.remove('status-red','status-yellow');
  card.classList.add('status-green','fully-checked','has-checks');
  updateProgressUI();
  updateSidebarConsoleStat(consoleName);
  if (navigator.vibrate) navigator.vibrate(12);
  showToast(`✓ Alla plattformar — ${gameTitle}`, 'success', 2000);
}

async function swipeClearAll(card, consoleName, gameTitle) {
  await saveChecks(consoleName, gameTitle, []);
  PLATFORMS.forEach(p => {
    const btn = card.querySelector(`.platform-btn[data-platform="${p.id}"]`);
    if (btn) { btn.classList.remove('checked'); btn.setAttribute('aria-pressed','false'); }
  });
  card.classList.remove('status-green','status-yellow','fully-checked','has-checks');
  card.classList.add('status-red');
  updateProgressUI();
  updateSidebarConsoleStat(consoleName);
  if (navigator.vibrate) navigator.vibrate([6,30,6]);
  showToast(`Rensade — ${gameTitle}`, 'info', 1800);
}

function formatDate(date) {
  if (!date) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [y,m,d] = date.split('-');
    const months = ['Jan','Feb','Mar','Apr','Maj','Jun','Jul','Aug','Sep','Okt','Nov','Dec'];
    return `${parseInt(d)} ${months[parseInt(m)-1]} ${y}`;
  }
  return date;
}

// ══════════════════════════════════════════════════════════
// PLATFORM TOGGLE
// ══════════════════════════════════════════════════════════

async function handlePlatformToggle(card, consoleName, gameTitle, platformId) {
  const checks = loadChecks(consoleName, gameTitle);
  const idx = checks.indexOf(platformId); const nowOn = idx === -1;
  if (nowOn) checks.push(platformId); else checks.splice(idx, 1);
  await saveChecks(consoleName, gameTitle, checks);
  const btn = card.querySelector(`.platform-btn[data-platform="${platformId}"]`);
  if (btn) {
    btn.classList.toggle('checked', nowOn); btn.setAttribute('aria-pressed', nowOn.toString());
    btn.classList.remove('pulse'); void btn.offsetWidth; btn.classList.add('pulse');
    btn.addEventListener('animationend', () => btn.classList.remove('pulse'), { once: true });
  }
  const fullyChecked = checks.length === PLATFORMS.length;
  card.classList.toggle('fully-checked', fullyChecked);
  card.classList.toggle('has-checks', checks.length > 0);
  card.classList.remove('status-red','status-yellow','status-green');
  if (checks.length===0) card.classList.add('status-red');
  else if (checks.length<PLATFORMS.length) card.classList.add('status-yellow');
  else card.classList.add('status-green');
  updateProgressUI(); updateSidebarConsoleStat(consoleName);
  if (nowOn) checkMilestone(consoleName);
}

function checkMilestone(consoleName) {
  const stats = getConsoleStats(consoleName);
  const milestones = [10,25,50,100,250,500];
  if (milestones.includes(stats.checked)) showToast(`🎉 Milstolpe: ${stats.checked} spel postade på ${consoleName}!`, 'success', 4000);
  if (stats.total>0 && stats.checked===stats.total) showToast(`🏆 100% klart på ${consoleName}! Alla spel postade!`, 'success', 5000);
}

// ══════════════════════════════════════════════════════════
// PROGRESS UI
// ══════════════════════════════════════════════════════════

function updateProgressUI() {
  if (!state.activeConsole) return;
  const stats = getConsoleStats(state.activeConsole);
  const pct = stats.total > 0 ? Math.round((stats.checked / stats.total) * 100) : 0;
  dom.headerProgressFill.style.width  = `${pct}%`;
  dom.headerProgressLabel.textContent = `${pct}%`;
  dom.gamesConsoleStats.textContent   = `${stats.checked} / ${stats.total}`;
  const track = dom.headerProgressFill.parentElement;
  if (track) track.setAttribute('aria-valuenow', pct);
  dom.footerProgressPct.textContent    = `${pct}%`;
  dom.footerProgressDetail.textContent = `${stats.checked} av ${stats.total}`;
  const circumference = 75.4;
  dom.footerRingCircle.style.strokeDashoffset = (circumference - (pct/100)*circumference).toString();
}

function updateSidebarConsoleStat(consoleName) {
  const item = dom.consoleList.querySelector(`.console-item[data-console="${CSS.escape(consoleName)}"]`);
  if (!item) return;
  const stats = getConsoleStats(consoleName);
  const pct = stats.total > 0 ? Math.round((stats.checked/stats.total)*100) : 0;
  const meta = item.querySelector('.console-item-meta');
  if (meta) meta.innerHTML = `<span class="ci-checked">${stats.checked}</span><span>/ ${stats.total}</span><span>·</span><span>${pct}%</span>`;
  const fill = item.querySelector('.console-item-bar-fill');
  if (fill) fill.style.width = `${pct}%`;
}

// ══════════════════════════════════════════════════════════
// SIDEBAR
// ══════════════════════════════════════════════════════════

// Håll koll på ihopfällda kategorier i minnet
const collapsedCategories = new Set(
  JSON.parse(localStorage.getItem('ccc_collapsed_cats') || '[]')
);

function toggleCategory(cat, labelEl) {
  if (collapsedCategories.has(cat)) {
    collapsedCategories.delete(cat);
  } else {
    collapsedCategories.add(cat);
  }
  localStorage.setItem('ccc_collapsed_cats', JSON.stringify([...collapsedCategories]));
  const isCollapsed = collapsedCategories.has(cat);
  labelEl.classList.toggle('collapsed', isCollapsed);
  // Visa/dölj alla console-item i denna kategori
  let el = labelEl.nextElementSibling;
  while (el && !el.classList.contains('console-category-label')) {
    el.style.display = isCollapsed ? 'none' : '';
    el = el.nextElementSibling;
  }
}

// ══════════════════════════════════════════════════════════
// SENAST AKTIVA KONSOLER
// ══════════════════════════════════════════════════════════

const RECENT_KEY = 'ccc_recent_consoles';
const RECENT_MAX = 3;

function getRecentConsoles() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); }
  catch { return []; }
}

function pushRecentConsole(name) {
  let recent = getRecentConsoles().filter(n => n !== name);
  recent.unshift(name);
  recent = recent.slice(0, RECENT_MAX);
  localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
}

function buildRecentSection() {
  const recent = getRecentConsoles().filter(name => state.consoles[name]);
  if (!recent.length) return null;

  const section = document.createElement('div');
  section.className = 'recent-section';

  const label = document.createElement('div');
  label.className = 'recent-label';
  label.textContent = '⚡ Senaste';
  section.appendChild(label);

  const chipRow = document.createElement('div');
  chipRow.className = 'recent-chips';

  recent.forEach(name => {
    const c = state.consoles[name];
    const stats = getConsoleStats(name);
    const pct = stats.total > 0 ? Math.round((stats.checked / stats.total) * 100) : 0;

    const chip = document.createElement('button');
    chip.className = 'recent-chip' + (state.activeConsole === name ? ' active' : '');
    chip.type = 'button';
    chip.innerHTML = `
      <span class="recent-chip-emoji">${c.emoji || '🕹️'}</span>
      <span class="recent-chip-name">${escapeHtml(name)}</span>
      <span class="recent-chip-pct">${pct}%</span>
    `;
    chip.addEventListener('click', () => { selectConsole(name); closeSidebar(); });
    chipRow.appendChild(chip);
  });

  section.appendChild(chipRow);
  return section;
}

// Familjedefinitioner — namn + emoji för den samlade flik-raden
const CONSOLE_FAMILIES = {
  atari: { label: 'Atari', emoji: '🟡' },
  amiga: { label: 'Amiga', emoji: '🖥️' },
};

const expandedFamilies = new Set(
  JSON.parse(localStorage.getItem('ccc_expanded_families') || '[]')
);

function toggleFamily(familyKey, rowEl, childrenWrap) {
  const wasOpen = expandedFamilies.has(familyKey);
  if (wasOpen) {
    expandedFamilies.delete(familyKey);
  } else {
    expandedFamilies.add(familyKey);
  }
  localStorage.setItem('ccc_expanded_families', JSON.stringify([...expandedFamilies]));

  const nowOpen = !wasOpen;
  rowEl.classList.toggle('family-open', nowOpen);
  rowEl.setAttribute('aria-expanded', nowOpen.toString());
  childrenWrap.hidden = !nowOpen;
  if (navigator.vibrate) navigator.vibrate(5);
}

function buildFamilyRow(familyKey, memberNames) {
  const def = CONSOLE_FAMILIES[familyKey];
  const isOpen = expandedFamilies.has(familyKey);

  // Aggregerad stats för hela familjen
  let totalGames = 0, totalChecked = 0;
  memberNames.forEach(name => {
    const s = getConsoleStats(name);
    totalGames += s.total;
    totalChecked += s.checked;
  });
  const pct = totalGames > 0 ? Math.round((totalChecked / totalGames) * 100) : 0;

  const wrapper = document.createElement('div');
  wrapper.className = 'family-group';

  const row = document.createElement('button');
  row.className = 'console-item family-row' + (isOpen ? ' family-open' : '');
  row.type = 'button';
  row.innerHTML = `
    <span class="console-item-name">${def.emoji} ${def.label} <span class="family-count">(${memberNames.length})</span></span>
    <div class="console-item-meta"><span class="ci-checked">${totalChecked}</span><span>/ ${totalGames}</span><span>·</span><span>${pct}%</span></div>
    <div class="console-item-bar"><div class="console-item-bar-fill" style="width:${pct}%"></div></div>
    <svg class="family-chevron" viewBox="0 0 12 12" fill="none"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
  `;

  const childrenWrap = document.createElement('div');
  childrenWrap.className = 'family-children';
  childrenWrap.hidden = !isOpen;
  memberNames.sort((a,b) => a.localeCompare(b)).forEach(name => {
    childrenWrap.appendChild(buildConsoleItem(name, true));
  });

  row.addEventListener('click', () => toggleFamily(familyKey, row, childrenWrap));

  wrapper.appendChild(row);
  wrapper.appendChild(childrenWrap);
  return wrapper;
}

function renderSidebar() {
  const allNames = Object.keys(state.consoles);
  dom.consoleCountBadge.textContent = allNames.length.toString();
  dom.wcHome.textContent = allNames.filter(n=>(state.consoles[n].category||'').startsWith('home_')).length.toString();
  dom.wcHand.textContent = allNames.filter(n=>state.consoles[n].category==='handheld').length.toString();
  dom.wcPc.textContent   = allNames.filter(n=>['computer','amiga','pc'].includes(state.consoles[n].category)).length.toString();
  if (!allNames.length) { dom.sidebarEmpty.style.display=''; dom.consoleList.innerHTML=''; return; }
  dom.sidebarEmpty.style.display = 'none';

  const frag = document.createDocumentFragment();

  const recentSection = buildRecentSection();
  if (recentSection) frag.appendChild(recentSection);

  // ── STEG 1: Bryt ut Atari/Amiga till egna toppnivå-flikar, oavsett decennium ──
  const familyBuckets = {};   // { atari: [...namn], amiga: [...namn] }
  const remainingNames = [];

  allNames.forEach(name => {
    const family = state.consoles[name].family;
    if (family && CONSOLE_FAMILIES[family]) {
      if (!familyBuckets[family]) familyBuckets[family] = [];
      familyBuckets[family].push(name);
    } else {
      remainingNames.push(name);
    }
  });

  // Rendera familjeflikarna FÖRST, i fast ordning (Atari, sen Amiga)
  Object.keys(CONSOLE_FAMILIES).forEach(familyKey => {
    if (familyBuckets[familyKey] && familyBuckets[familyKey].length) {
      frag.appendChild(buildFamilyRow(familyKey, familyBuckets[familyKey]));
    }
  });

  // ── STEG 2: Resten grupperas som vanligt på decennium/kategori ──
  const ORDER = ['home_70s','home_80s','home_90s','home_00s','addon','handheld','computer','amiga','pc','arcade','niche','imported'];
  const groups = {}; ORDER.forEach(cat => { groups[cat]=[]; });
  remainingNames.forEach(name => { const cat=state.consoles[name].category||'imported'; if(!groups[cat])groups[cat]=[]; groups[cat].push(name); });
  ORDER.forEach(cat => { if(groups[cat]) groups[cat].sort((a,b)=>a.localeCompare(b)); });

  ORDER.forEach(cat => {
    if (!groups[cat]||!groups[cat].length) return;
    const isCollapsed = collapsedCategories.has(cat);

    const label = document.createElement('div');
    label.className = 'console-category-label' + (isCollapsed ? ' collapsed' : '');
    label.setAttribute('data-cat', cat);
    label.setAttribute('role', 'button');
    label.setAttribute('aria-expanded', (!isCollapsed).toString());

    const chevron = `<svg class="cat-chevron" viewBox="0 0 12 12" fill="none"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    label.innerHTML = `<span>${escapeHtml(CATEGORY_LABELS[cat]||cat)}</span>${chevron}`;
    label.addEventListener('click', () => toggleCategory(cat, label));

    frag.appendChild(label);

    groups[cat].forEach(name => {
      const item = buildConsoleItem(name);
      if (isCollapsed) item.style.display = 'none';
      frag.appendChild(item);
    });
  });

  dom.consoleList.innerHTML = ''; dom.consoleList.appendChild(frag);
}

function buildConsoleItem(name, isFamilyChild) {
  const c=state.consoles[name]; const stats=getConsoleStats(name); const pct=stats.total>0?Math.round((stats.checked/stats.total)*100):0;
  const item=document.createElement('button');
  item.className=`console-item${state.activeConsole===name?' active':''}${isFamilyChild ? ' family-child' : ''}`;
  item.dataset.console=name; item.type='button'; item.setAttribute('role','option'); item.setAttribute('aria-selected',(state.activeConsole===name).toString());
  item.innerHTML=`<span class="console-item-name" title="${escapeHtml(name)}">${escapeHtml((c.emoji||'🕹️')+' '+name)}</span><div class="console-item-meta"><span class="ci-checked">${stats.checked}</span><span>/ ${stats.total}</span><span>·</span><span>${pct}%</span></div><div class="console-item-bar"><div class="console-item-bar-fill" style="width:${pct}%"></div></div>`;
  item.addEventListener('click', () => { selectConsole(name); closeSidebar(); });

  setupConsoleItemLongPress(item, name);

  return item;
}

/**
 * Long-press på ett konsolnamn i sidebaren öppnar en liten kontextmeny
 * med "Ta bort"-alternativet. Skiljer sig från spelkortens radial-meny
 * (som öppnas runt fingret) — här används en enklare popover-meny direkt
 * under raden, eftersom sidebaren är smalare och en cirkulär meny skulle
 * lätt hamna utanför synligt område.
 */
function setupConsoleItemLongPress(item, consoleName) {
  let pressTimer = null;
  let startX = 0, startY = 0;

  item.addEventListener('pointerdown', e => {
    startX = e.clientX; startY = e.clientY;
    pressTimer = setTimeout(() => {
      if (navigator.vibrate) navigator.vibrate(10);
      openConsoleDeleteMenu(item, consoleName);
    }, 480);
    activeCardPressTimers.add(pressTimer);
  });

  const cancel = () => {
    clearTimeout(pressTimer);
    activeCardPressTimers.delete(pressTimer);
    pressTimer = null;
  };

  item.addEventListener('pointermove', e => {
    if (!pressTimer) return;
    if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) cancel();
  });
  item.addEventListener('pointerup', cancel);
  item.addEventListener('pointerleave', cancel);
  item.addEventListener('contextmenu', e => e.preventDefault());
}

let consoleDeleteMenuEl = null;

function openConsoleDeleteMenu(item, consoleName) {
  closeConsoleDeleteMenu();

  const menu = document.createElement('div');
  menu.className = 'console-delete-menu';
  menu.innerHTML = `
    <button class="console-delete-btn" type="button">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>
      Ta bort "${escapeHtml(consoleName)}"
    </button>
  `;
  item.style.position = 'relative';
  item.appendChild(menu);
  consoleDeleteMenuEl = menu;

  requestAnimationFrame(() => menu.classList.add('visible'));

  menu.querySelector('.console-delete-btn').addEventListener('click', e => {
    e.stopPropagation();
    closeConsoleDeleteMenu();
    openConsoleDeleteConfirm(consoleName);
  });

  // Stäng menyn om man trycker någon annanstans
  const outsideHandler = e => {
    if (!menu.contains(e.target)) {
      closeConsoleDeleteMenu();
      document.removeEventListener('pointerdown', outsideHandler);
    }
  };
  setTimeout(() => document.addEventListener('pointerdown', outsideHandler), 50);
}

function closeConsoleDeleteMenu() {
  if (consoleDeleteMenuEl) {
    consoleDeleteMenuEl.remove();
    consoleDeleteMenuEl = null;
  }
}

let pendingDeleteConsoleName = null;

function openConsoleDeleteConfirm(consoleName) {
  pendingDeleteConsoleName = consoleName;
  const stats = getConsoleStats(consoleName);
  dom.resetModalDesc.textContent =
    `"${consoleName}" tas bort permanent, inklusive ${stats.total} spel och alla checkboxar/URLs för denna konsol. Detta kan inte ångras.`;
  document.getElementById('reset-modal-title').textContent = 'Ta bort konsol?';
  document.getElementById('reset-confirm-btn').textContent = 'Ta bort';
  dom.resetModalBackdrop.hidden = false;
  dom.resetModalBackdrop.dataset.mode = 'delete-console';
}

async function executeConsoleDelete(consoleName) {
  try {
    await clearConsoleChecks(consoleName);
    await clearConsoleUrls(consoleName);
    delete state.consoles[consoleName];
    await persistMetadata();

    if (state.activeConsole === consoleName) {
      goHome();
    }
    renderSidebar();
    showToast(`"${consoleName}" togs bort.`, 'success', 3000);
  } catch (err) {
    console.error(`[CCC] Kunde inte ta bort konsolen "${consoleName}":`, err);
    showToast('Kunde inte ta bort konsolen — försök igen.', 'error', 3500);
  }
}

// ══════════════════════════════════════════════════════════
// CONSOLE SELECTION
// ══════════════════════════════════════════════════════════

async function selectConsole(consoleName) {
  // Avbryt eventuella pågående interaktioner (long-press, öppen radial-meny)
  // INNAN vi byter konsol — annars kan en timer som triggar efter bytet
  // öppna radial-menyn med fel konsol/spel-kontext (race condition).
  cancelPendingCardInteractions();

  // Rensa gammal lista direkt så den inte syns när ny konsol laddas
  state.visibleGames = [];
  dom.vsItems.innerHTML = '';
  dom.vsSpacer.style.height = '0px';
  if (dom.alphNav) dom.alphNav.hidden = true;
  dom.vsContainer.scrollTop = 0;

  state.activeConsole = consoleName;
  state.searchQuery = '';
  if (dom.searchInput) { dom.searchInput.value = ''; dom.searchClear.hidden = true; dom.searchCount.hidden = true; }
  if (dom.statsView && !dom.statsView.hidden) { dom.statsView.hidden = true; if (dom.thumbStats) dom.thumbStats.classList.remove('active'); }
  pushRecentConsole(consoleName);
  document.body.classList.remove('welcome-visible');
  dom.homeBtn.style.display='';
  dom.consoleList.querySelectorAll('.console-item').forEach(item => {
    const active = item.dataset.console===consoleName;
    item.classList.toggle('active',active);
    item.setAttribute('aria-selected',active.toString());
  });
  dom.welcomeState.style.display = 'none';
  dom.gamesView.hidden=false;
  const c = state.consoles[consoleName];
  dom.gamesConsoleIcon.textContent = c?.emoji||'🕹️';
  dom.gamesConsoleName.textContent = consoleName;
  dom.gamesConsoleCat.textContent  = CATEGORY_LABELS[c?.category]||'';

  // Preloada checks + URLs för ny konsol
  await preloadConsoleData(consoleName);
  computeVisibleGames();
  updateProgressUI();
  showCorrectPanel();
  updateVirtualScroll();
  buildAlphaNav();
  renderSidebar();
}

function showCorrectPanel() {
  const c = state.activeConsole ? state.consoles[state.activeConsole] : null;
  const hasGames = c && c.games.length > 0;
  dom.txtPreviewPanel.hidden=true;
  if (dom.searchBar) dom.searchBar.hidden=true;
  if (dom.sortDropdown) dom.sortDropdown.hidden=true;
  if (dom.filterDropdown) dom.filterDropdown.hidden=true;
  if (!hasGames) {
    dom.txtUploadPanel.hidden=false;
    dom.consoleHeaderBar.hidden=true;
    dom.vsContainer.hidden=true;
    dom.appFooter.hidden=true;
    if (dom.alphNav) dom.alphNav.hidden=true;
    if (dom.vsWrapper) dom.vsWrapper.hidden=true; // Hela wrappern, inte bara scroll-delen
  } else {
    dom.txtUploadPanel.hidden=true;
    dom.consoleHeaderBar.hidden=false;
    dom.vsContainer.hidden=false;
    dom.appFooter.hidden=true;
    if (dom.vsWrapper) dom.vsWrapper.hidden=false;
    if (dom.searchBar) dom.searchBar.hidden=false;
  }
}

// ══════════════════════════════════════════════════════════
// FILE UPLOAD
// ══════════════════════════════════════════════════════════

async function processFile(file) {
  const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
  if (!['.txt','.csv','.dat','.xml'].includes(ext)) { showToast(`Ogiltigt format: ${ext}. Använd .dat, .xml, .txt eller .csv`, 'error'); return; }
  try {
    const text=await readFileAsText(file); const parsed=parseFile(text);
    if (!parsed.length) { showToast('Filen innehöll inga spel.', 'error'); return; }
    const totalGames=parsed.reduce((s,c)=>s+c.games.length,0);
    const dupes=importConsoles(parsed);
    await persistMetadata(); renderSidebar();
    const firstNew=parsed[0].name; await selectConsole(firstNew);
    let msg=`Importerade ${parsed.length} konsol${parsed.length!==1?'er':''} · ${totalGames.toLocaleString()} spel`;
    if (dupes>0) msg+=` · ${dupes} duplikat hoppades över`;
    showToast(msg,'success');
  } catch(err) { console.error(err); showToast(`Importfel: ${err.message}`,'error'); }
}

function readFileAsText(file) {
  return new Promise((res,rej) => { const r=new FileReader(); r.onload=e=>res(e.target.result); r.onerror=()=>rej(new Error('Kunde inte läsa filen')); r.readAsText(file,'UTF-8'); });
}

// TXT import
function parseTxtGameList(text) { return text.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')); }

/**
 * Kör en lista med rena titlar (en per rad från en .txt-fil) genom EXAKT
 * samma rensnings- och filtreringslogik som No-Intro/DAT-importen
 * (cleanTitleUltraClean + isFilteredOut), så användaren får samma
 * förhandsgranskning med tabbar (Spel / Filtrerade & duplikat) och
 * möjlighet att själv bocka i/ur vad som ska importeras — istället för
 * att txt-import och DAT-import beter sig olika.
 *
 * Skillnad mot parseNoIntroDat: ingen XML att tolka, raderna är redan
 * rena titlar. Men varje titel körs ändå igenom samma regex-rensning,
 * eftersom en del .txt-listor (t.ex. exporterade från andra verktyg)
 * fortfarande innehåller (USA)/(v1.2)/[!]-taggar i klartext.
 */
function parseTxtGameListForPreview(text) {
  const rawEntries = parseTxtGameList(text);
  if (!rawEntries.length) {
    throw new Error('Filen verkar tom.');
  }

  const seenClean = new Set();
  const seenRaw   = new Set();
  let dupeCount = 0;
  let filteredCount = 0;
  const entries = [];
  const filteredEntries = [];

  rawEntries.forEach(raw => {
    if (seenRaw.has(raw)) return;
    seenRaw.add(raw);

    let clean;
    try {
      clean = cleanTitleUltraClean(raw);
    } catch (err) {
      console.warn('[CCC] Kunde inte rensa titel, hoppar över:', raw, err);
      filteredCount++;
      filteredEntries.push({ raw, clean: raw });
      return;
    }

    if (isFilteredOut(raw)) {
      filteredCount++;
      filteredEntries.push({ raw, clean: clean || raw });
      return;
    }

    if (!clean) return;

    const isDupe = seenClean.has(clean.toLowerCase());
    if (isDupe) dupeCount++;
    else seenClean.add(clean.toLowerCase());

    entries.push({ raw, clean, isDupe });
  });

  return { consoleName: state.activeConsole || 'txt-import', entries, filteredEntries, dupeCount, filteredCount, sourceLabel: 'Textfil (.txt)' };
}

function matchConsoleByFilename(stem) {
  const lower=stem.toLowerCase().trim();
  if (state.consoles[stem]) return stem;
  const exact=Object.keys(state.consoles).find(n=>n.toLowerCase()===lower); if(exact) return exact;
  const fuzzy=Object.keys(state.consoles).find(n=>{ const nl=n.toLowerCase(); return nl.includes(lower)||lower.includes(nl); });
  return fuzzy||null;
}

async function handleTxtFileSelected(file) {
  if (!state.activeConsole) { showToast('Välj en konsol i menyn först.','info'); openSidebar(); return; }
  try {
    const text = await readFileAsText(file);
    const data = parseTxtGameListForPreview(text);

    if (!data.entries.length && !data.filteredEntries.length) {
      showToast('Filen verkar tom.', 'error'); return;
    }

    // BUGFIX: niPendingData måste sättas här, precis som i handleNoIntroFile
    // (DAT-importflödet). Utan detta avbryter confirmNoIntroImport() tyst
    // på sin första rad ("if (!niPendingData) return;") när man trycker
    // Spara — modalen stängs men ingenting importeras, utan synligt fel.
    // Detta var orsaken till att "Importera"-knappen för .txt-filer inte
    // sparade något till den valda konsolen.
    niPendingData = data;

    // Samma förhandsgranskning som No-Intro/DAT-import: tabbar för
    // Spel/Filtrerade, checkbox per rad, markera/avmarkera alla.
    // Konsolen låses till den aktiva konsolen redan inuti showNoIntroModal
    // (niLockedTargetConsole), precis som för DAT-import.
    showNoIntroModal(data, file.name);
  } catch(err) { showToast(`Fel: ${err.message}`,'error'); }
}

// confirmTxtImport/cancelTxtImport borttagna — txt-import går nu via
// samma förhandsgranskningsmodal som No-Intro-import (showNoIntroModal),
// och bekräftas/avbryts därför av confirmNoIntroImport()/closeNoIntroModal()
// precis som DAT-importen. Se handleTxtFileSelected ovan.

// ══════════════════════════════════════════════════════════
// DRAG & DROP
// ══════════════════════════════════════════════════════════

function setupDragDrop() {
  let counter=0; const app=document.querySelector('.app-shell');
  app.addEventListener('dragenter',e=>{e.preventDefault();counter++;if(counter===1)dom.dropOverlay.classList.add('active');});
  app.addEventListener('dragleave',e=>{e.preventDefault();counter--;if(counter===0)dom.dropOverlay.classList.remove('active');});
  app.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';});
  app.addEventListener('drop',e=>{e.preventDefault();counter=0;dom.dropOverlay.classList.remove('active');if(e.dataTransfer.files.length)processFile(e.dataTransfer.files[0]);});
}

// ══════════════════════════════════════════════════════════
// EXPORT
// ══════════════════════════════════════════════════════════

async function exportData() {
  const hasData=Object.values(state.consoles).some(c=>c.games.length>0);
  if (!hasData) { showToast('Ingen speldata att exportera ännu.','info'); return; }
  const json=await exportAllData();
  const blob=new Blob([json],{type:'application/json'}); const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=`ccc-backup-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  showToast('Exporterad som JSON ✓','success');
}

// ══════════════════════════════════════════════════════════
// RESET & NAVIGATION
// ══════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════
// STATS HUB — beräkning och rendering
// ══════════════════════════════════════════════════════════

let statsPeriod = 'all'; // 'all' | 'year' | '30d' | '7d'

function openStatsView() {
  // Dölj alla andra vyer
  dom.welcomeState.style.display = 'none';
  dom.gamesView.hidden = true;
  dom.statsView.hidden = false;
  document.body.classList.remove('welcome-visible');
  dom.homeBtn.style.display = '';
  if (dom.thumbStats) dom.thumbStats.classList.add('active');
  renderStats();
}

function closeStatsView() {
  dom.statsView.hidden = true;
  if (dom.thumbStats) dom.thumbStats.classList.remove('active');
  // Gå tillbaka till välkomstskärmen om ingen konsol är aktiv
  if (!state.activeConsole) {
    goHome();
  } else {
    dom.gamesView.hidden = false;
    dom.homeBtn.style.display = '';
  }
}

function computeGlobalStats(period) {
  const consoleNames = Object.keys(state.consoles || {});
  let totalGames = 0, totalChecked = 0;
  const platformCounts = {};
  PLATFORMS.forEach(p => { platformCounts[p.id] = 0; });
  const categoryStats = {};
  let bestConsole = null, bestPct = -1;
  let totalUrls = 0;
  const urlPerPlatform = {};
  PLATFORMS.forEach(p => { urlPerPlatform[p.id] = 0; });

  consoleNames.forEach(name => {
    const c = state.consoles[name];
    if (!c || !c.games.length) return;
    const cat = c.category || 'imported';
    if (!categoryStats[cat]) categoryStats[cat] = { total: 0, checked: 0, emoji: c.emoji || '🕹️' };

    c.games.forEach(g => {
      totalGames++;
      categoryStats[cat].total++;
      const checks = loadChecks(name, g.title);
      if (checks.length > 0) {
        totalChecked++;
        categoryStats[cat].checked++;
        checks.forEach(pid => { if (platformCounts[pid] !== undefined) platformCounts[pid]++; });
      }
      PLATFORMS.forEach(p => {
        const url = loadUrl(name, g.title, p.id);
        if (url) { totalUrls++; urlPerPlatform[p.id]++; }
      });
    });

    const stats = getConsoleStats(name);
    const pct = stats.total > 0 ? stats.checked / stats.total : 0;
    if (stats.total > 0 && pct > bestPct) {
      bestPct = pct;
      bestConsole = { name, emoji: c.emoji || '🕹️', pct, checked: stats.checked, total: stats.total };
    }
  });

  return { totalGames, totalChecked, platformCounts, categoryStats, bestConsole, totalUrls, urlPerPlatform };
}

function renderStats() {
  if (!dom.statsView || dom.statsView.hidden) return;
  const data = computeGlobalStats(statsPeriod);
  const pct = data.totalGames > 0 ? Math.round((data.totalChecked / data.totalGames) * 100) : 0;

  // Ring-animation
  const circumference = 2 * Math.PI * 52; // 326.73
  const offset = circumference - (pct / 100) * circumference;
  dom.statsRingFill.style.strokeDashoffset = offset.toFixed(2);
  dom.statsRingPct.textContent = `${pct}%`;
  dom.statsChecked.textContent = data.totalChecked.toLocaleString();
  dom.statsTotal.textContent = data.totalGames.toLocaleString();
  dom.statsTagline.textContent = statsTagline(pct, data.totalChecked);

  // Plattformsbars
  const maxPlatform = Math.max(...Object.values(data.platformCounts), 1);
  dom.statsPlatformBars.innerHTML = PLATFORMS.map(p => {
    const count = data.platformCounts[p.id] || 0;
    const w = Math.round((count / maxPlatform) * 100);
    return `<div class="spb-row">
      <div class="spb-icon">${p.svg}</div>
      <div class="spb-label">${p.label}</div>
      <div class="spb-bar-wrap"><div class="spb-bar" style="width:${w}%"></div></div>
      <div class="spb-num">${count.toLocaleString()}</div>
    </div>`;
  }).join('');

  // Bästa konsol
  if (data.bestConsole) {
    const bp = Math.round(data.bestConsole.pct * 100);
    dom.statsBestConsole.innerHTML = `
      <div class="sbc-card">
        <span class="sbc-emoji">${data.bestConsole.emoji}</span>
        <div class="sbc-info">
          <div class="sbc-name">${data.bestConsole.name}</div>
          <div class="sbc-detail">${data.bestConsole.checked} / ${data.bestConsole.total} spel</div>
        </div>
        <div class="sbc-pct">${bp}%</div>
      </div>`;
  } else {
    dom.statsBestConsole.innerHTML = '<div class="stats-empty">Inga data ännu</div>';
  }

  // Kategorier
  const catOrder = ['home_70s','home_80s','home_90s','home_00s','handheld','computer','amiga','pc','arcade','niche','addon','imported'];
  const catLabels = {
    home_70s:'Hemkonsoler 70-tal', home_80s:'Hemkonsoler 80-tal',
    home_90s:'Hemkonsoler 90-tal', home_00s:'Hemkonsoler 00-tal',
    handheld:'Handheld', computer:'Hemdatorer', amiga:'Amiga',
    pc:'PC', arcade:'Arkad', niche:'Nisch', addon:'Tilläggssystem', imported:'Importerade'
  };
  const catColors = {
    home_70s:'#A593FF', home_80s:'#7B8FFF', home_90s:'#22D3EE',
    home_00s:'#4ADE80', handheld:'#FB923C', computer:'#F59E0B',
    amiga:'#EC4899', pc:'#94A3B8', arcade:'#FF6B8A', niche:'#A78BFA',
    addon:'#34D399', imported:'#6B7280'
  };
  dom.statsCategories.innerHTML = catOrder
    .filter(k => data.categoryStats[k] && data.categoryStats[k].total > 0)
    .map(k => {
      const s = data.categoryStats[k];
      const p = Math.round((s.checked / s.total) * 100);
      const col = catColors[k] || '#A593FF';
      return `<div class="sc-row">
        <div class="sc-label">${catLabels[k] || k}</div>
        <div class="sc-bar-wrap">
          <div class="sc-bar" style="width:${p}%;background:${col}"></div>
        </div>
        <div class="sc-pct" style="color:${col}">${p}%</div>
        <div class="sc-detail">${s.checked}/${s.total}</div>
      </div>`;
    }).join('') || '<div class="stats-empty">Inga data ännu</div>';

  // URL-stats
  const urlTotal = data.totalUrls;
  dom.statsUrls.innerHTML = `
    <div class="su-total"><span class="su-num">${urlTotal.toLocaleString()}</span><span class="su-label">totalt sparade länkar</span></div>
    <div class="su-platforms">${PLATFORMS.map(p => {
      const n = data.urlPerPlatform[p.id] || 0;
      if (!n) return '';
      return `<div class="sup-row"><div class="sup-icon">${p.svg}</div><div class="sup-label">${p.label}</div><div class="sup-num">${n}</div></div>`;
    }).join('')}</div>`;
}

function statsTagline(pct, checked) {
  if (checked === 0) return 'Kom igång — börja posta!';
  if (pct < 10) return 'Resan har börjat!';
  if (pct < 25) return 'Bra start!';
  if (pct < 50) return 'Halvvägs dit!';
  if (pct < 75) return 'Imponerande framsteg!';
  if (pct < 100) return 'Nästan i mål!';
  return '🏆 Komplett! Legendariskt!';
}


function goHome() {
  cancelPendingCardInteractions();
  state.activeConsole=null; dom.gamesView.hidden=true; dom.appFooter.hidden=true; dom.welcomeState.style.display='';
  document.body.classList.add('welcome-visible');
  dom.homeBtn.style.display='none';
  dom.consoleList.querySelectorAll('.console-item').forEach(i=>{i.classList.remove('active');i.setAttribute('aria-selected','false');});
  updateWelcomeStats();
}

// Totalstatistik över alla konsoler — visas på välkomstsidan ("Min progress")
function updateWelcomeStats() {
  if (!dom.welcomeStats) return;
  const consoleNames = Object.keys(state.consoles || {});
  if (!consoleNames.length) { dom.welcomeStats.style.display = 'none'; return; }
  let totalGames = 0, totalChecked = 0;
  consoleNames.forEach(name => {
    const stats = getConsoleStats(name);
    totalGames += stats.total;
    totalChecked += stats.checked;
  });
  const pct = totalGames > 0 ? Math.round((totalChecked / totalGames) * 100) : 0;
  dom.wsConsoles.textContent = consoleNames.length;
  dom.wsGames.textContent = totalGames.toLocaleString();
  dom.wsPct.textContent = `${pct}%`;
  dom.welcomeStats.style.display = 'flex';
}

function openResetModal() {
  if (!state.activeConsole) { showToast('Ingen konsol vald','info'); return; }
  dom.resetModalDesc.textContent=`Alla checkmarkeringar för "${state.activeConsole}" tas bort permanent.`;
  document.getElementById('reset-modal-title').textContent = 'Återställ konsol?';
  document.getElementById('reset-confirm-btn').textContent = 'Återställ';
  dom.resetModalBackdrop.dataset.mode = 'reset-checks';
  dom.resetModalBackdrop.hidden=false;
}

async function executeReset() {
  const mode = dom.resetModalBackdrop.dataset.mode || 'reset-checks';
  dom.resetModalBackdrop.hidden=true;

  if (mode === 'delete-console') {
    const nameToDelete = pendingDeleteConsoleName;
    pendingDeleteConsoleName = null;
    if (nameToDelete) await executeConsoleDelete(nameToDelete);
    return;
  }

  // Standardläge: rensa bara checkboxar/URLs, behåll spellistan
  if (!state.activeConsole) return;
  await clearConsoleChecks(state.activeConsole);
  await clearConsoleUrls(state.activeConsole);
  showToast(`Återställt: ${state.activeConsole}`,'success');
  computeVisibleGames(); updateProgressUI(); updateSidebarConsoleStat(state.activeConsole);
  dom.vsContainer.scrollTop=0; updateVirtualScroll();
}

// ══════════════════════════════════════════════════════════
// SIDEBAR CONTROLS
// ══════════════════════════════════════════════════════════

function openSidebar()  {
  state.sidebarOpen=true;
  dom.sidebar.classList.add('open');
  dom.sidebarOverlay.classList.add('visible');
  dom.sidebarOverlay.removeAttribute('aria-hidden');
  dom.sidebarToggle.setAttribute('aria-expanded','true');
  document.body.style.overflow='hidden';
  if (dom.thumbConsoles) dom.thumbConsoles.classList.add('active');
}
function closeSidebar() {
  state.sidebarOpen=false;
  dom.sidebar.classList.remove('open');
  dom.sidebarOverlay.classList.remove('visible');
  dom.sidebarOverlay.setAttribute('aria-hidden','true');
  dom.sidebarToggle.setAttribute('aria-expanded','false');
  document.body.style.overflow='';
  if (dom.thumbConsoles) dom.thumbConsoles.classList.remove('active');
}
function toggleSidebar(){ state.sidebarOpen ? closeSidebar() : openSidebar(); }

// ══════════════════════════════════════════════════════════
// TOAST
// ══════════════════════════════════════════════════════════

function showToast(message, type='info', duration=3200) {
  const icons={success:'✓',error:'✕',info:'ℹ'};
  const toast=document.createElement('div'); toast.className=`toast toast-${type}`;
  toast.innerHTML=`<span class="toast-icon" aria-hidden="true">${icons[type]}</span><span>${escapeHtml(message)}</span>`;
  dom.toastContainer.appendChild(toast);
  setTimeout(()=>{ toast.classList.add('toast-out'); toast.addEventListener('animationend',()=>toast.remove(),{once:true}); }, duration);
}

function escapeHtml(str) { return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

// ══════════════════════════════════════════════════════════
// EVENT LISTENERS
// ══════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════
// RADIAL ACTION MENU — long-press på spelkort
// ══════════════════════════════════════════════════════════

const RADIAL_ACTIONS = [
  {
    id: 'note',
    cls: 'action-note',
    label: 'Not',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    angle: -140,
  },
  {
    id: 'delete-game',
    cls: 'action-delete-game',
    label: 'Radera',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>',
    angle: 140,
  },
];

const RADIAL_RADIUS = 88; // px från fingercentrum till item-center
let radialActive = false;
let radialGameTitle = '';
let radialConsoleName = '';
let radialPressTimer = null;

function openRadialMenu(x, y, consoleName, gameTitle) {
  radialActive      = true;
  radialGameTitle   = gameTitle;
  radialConsoleName = consoleName;

  // Klämma positionen så menyn aldrig hamnar utanför skärmen
  const margin = RADIAL_RADIUS + 60;
  const cx = Math.min(Math.max(x, margin), window.innerWidth  - margin);
  const cy = Math.min(Math.max(y, margin + 60), window.innerHeight - margin);

  dom.radialRing.style.left = `${cx}px`;
  dom.radialRing.style.top  = `${cy}px`;
  dom.radialLabel.textContent = gameTitle.length > 28 ? gameTitle.slice(0, 26) + '…' : gameTitle;

  // Bygg/rensa items
  dom.radialRing.innerHTML = '';

  RADIAL_ACTIONS.forEach((action, i) => {
    const rad   = (action.angle * Math.PI) / 180;
    const ix    = Math.round(Math.cos(rad) * RADIAL_RADIUS);
    const iy    = Math.round(Math.sin(rad) * RADIAL_RADIUS);

    const btn = document.createElement('button');
    btn.className  = `radial-item ${action.cls}`;
    btn.style.left = `${ix}px`;
    btn.style.top  = `${iy}px`;
    btn.innerHTML  = `${action.svg}<span class="radial-item-label">${action.label}</span>`;
    btn.setAttribute('aria-label', action.label);
    btn.type = 'button';

    // Stagger-animation
    setTimeout(() => btn.classList.add('visible'), i * 45);

    btn.addEventListener('pointerdown', () => {
      if (navigator.vibrate) navigator.vibrate(6); // subtil klick-känsla vid tryck
    });
    btn.addEventListener('pointerup', e => {
      e.stopPropagation();
      handleRadialAction(action.id);
    });

    dom.radialRing.appendChild(btn);
  });

  dom.radialOverlay.hidden = false;

  // Haptisk feedback
  if (navigator.vibrate) navigator.vibrate([8, 40, 8]);
}

function closeRadialMenu() {
  if (!radialActive) return;
  radialActive = false;

  // Items kollapsar tillbaka
  dom.radialRing.querySelectorAll('.radial-item').forEach(item => {
    item.classList.remove('visible');
  });

  setTimeout(() => { dom.radialOverlay.hidden = true; }, 200);
}

async function handleRadialAction(actionId) {
  closeRadialMenu();

  if (actionId === 'note') {
    // Enkel prompt — kan senare ersättas med en riktig modal
    const existing = loadUrl(radialConsoleName, radialGameTitle, 'note') || '';
    const note = window.prompt(`Anteckning för:\n${radialGameTitle}`, existing);
    if (note !== null) {
      await saveUrl(radialConsoleName, radialGameTitle, 'note', note.trim());
      showToast(note.trim() ? 'Anteckning sparad ✓' : 'Anteckning borttagen', 'success', 2200);
    }
  }

  else if (actionId === 'delete-game') {
    const confirmed = window.confirm(`Radera "${radialGameTitle}" från ${radialConsoleName}?\n\nDetta tar bort spelet och all dess data (checkmarkeringar, URLs) permanent.`);
    if (!confirmed) return;

    const c = state.consoles[radialConsoleName];
    if (!c) return;

    // Ta bort spelet ur konsollistan
    c.games = c.games.filter(g => g.title !== radialGameTitle);

    // Rensa checks och URLs för det borttagna spelet
    await db.checks.where('key').startsWith(`${radialConsoleName}::${radialGameTitle}::`).delete();
    await db.urls.where('key').startsWith(`${radialConsoleName}::${radialGameTitle}::`).delete();

    await persistMetadata();

    // Ta bort kortet från DOM direkt utan att vänta på full re-render
    const card = dom.vsItems.querySelector(`.game-card[data-title="${CSS.escape(radialGameTitle)}"]`);
    if (card) card.remove();

    // Uppdatera state och UI
    state.visibleGames = state.visibleGames.filter(g => g.title !== radialGameTitle);
    updateProgressUI();
    updateSidebarConsoleStat(radialConsoleName);
    renderSidebar();

    if (navigator.vibrate) navigator.vibrate([10, 50, 10]);
    showToast(`"${radialGameTitle}" raderades`, 'info', 3000);
  }
}

// Håller koll på alla aktiva long-press-timers från spelkort, så de kan
// avbrytas centralt vid konsolbyte/restore (förhindrar race conditions
// där en timer triggar EFTER att kontexten den gäller inte längre finns).
const activeCardPressTimers = new Set();

/**
 * Avbryter alla pågående kort-interaktioner: long-press-timers och
 * en eventuellt öppen radial-meny. Anropas innan konsolbyte, restore,
 * och reset — varje gång applikationskontext byts under användaren.
 */
function cancelPendingCardInteractions() {
  activeCardPressTimers.forEach(timerId => clearTimeout(timerId));
  activeCardPressTimers.clear();
  if (typeof radialActive !== 'undefined' && radialActive) {
    closeRadialMenu();
  }
}

function setupLongPressOnCard(card, consoleName, gameTitle) {
  let pressTimer  = null;
  let didLongPress = false;
  let startX = 0, startY = 0;

  card.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== undefined) return;
    didLongPress = false;
    startX = e.clientX; startY = e.clientY;

    pressTimer = setTimeout(() => {
      didLongPress = true;
      activeCardPressTimers.delete(pressTimer);
      openRadialMenu(e.clientX, e.clientY, consoleName, gameTitle);
      card.releasePointerCapture?.(e.pointerId);
    }, 480);
    activeCardPressTimers.add(pressTimer);
  });

  card.addEventListener('pointermove', e => {
    if (!pressTimer) return;
    const dx = Math.abs(e.clientX - startX);
    const dy = Math.abs(e.clientY - startY);
    if (dx > 8 || dy > 8) {
      clearTimeout(pressTimer);
      activeCardPressTimers.delete(pressTimer);
      pressTimer = null;
    }
  });

  card.addEventListener('pointerup',    () => {
    clearTimeout(pressTimer);
    activeCardPressTimers.delete(pressTimer);
    pressTimer = null;
  });
  card.addEventListener('pointerleave', () => {
    clearTimeout(pressTimer);
    activeCardPressTimers.delete(pressTimer);
    pressTimer = null;
  });
  card.addEventListener('contextmenu',  e  => { e.preventDefault(); }); // blockera Safari context-menu
}

// ══════════════════════════════════════════════════════════
// DAT PARSER & CLEANER — No-Intro / Redump / TOSEC / FBNeo
// ══════════════════════════════════════════════════════════

/**
 * Filtrerar bort skräp-entries innan rensning.
 * Mer aggressiv än tidigare — fångar pirat, bad dumps, översättningar,
 * och alla parent/clone/device-flaggor som inte ska visas som spel.
 */
function isFilteredOut(raw) {
  const r = raw.trim();

  // BIOS / system / firmware
  if (/^\[bios\]/i.test(r)) return true;
  if (/\[bios\]/i.test(raw)) return true;
  if (/^bios\b/i.test(r)) return true;           // "BIOS (USA)" — utan hakparentes
  if (/^bios\s*$/i.test(r)) return true;
  if (/^\[.*(program|utility|utilities|system|firmware|service|test)\]/i.test(r)) return true;

  // Otestat / icke-release material
  if (/\(beta(\s*\d*)?\)/i.test(raw)) return true;
  if (/\(proto(type)?(\s*\d*)?\)/i.test(raw)) return true;
  if (/\(demo(\s*\d*)?\)/i.test(raw)) return true;
  if (/\(sample\)/i.test(raw)) return true;
  if (/\(kiosk(\s*demo)?\)/i.test(raw)) return true;
  if (/\(review(\s*code)?\)/i.test(raw)) return true;

  // Otillförlitliga / modifierade dumps
  if (/\(hack\)/i.test(raw)) return true;
  if (/\(homebrew\)/i.test(raw)) return true;
  if (/\(unlicensed\)/i.test(raw)) return true;
  if (/\(pirate\)/i.test(raw)) return true;
  // Otillförlitliga / modifierade dumps — No-Intro hakparentes-koder
  if (/\[b\d*\]/i.test(raw)) return true;       // Bad dump [b], [b1]...
  if (/\[o\d*\]/i.test(raw)) return true;       // Overdump [o]
  if (/\[t[^\]]*\]/i.test(raw)) return true;    // Translation [t], [t english], [t+Eng1.0]
  if (/\[h[^\]]*\]/i.test(raw)) return true;    // Hack [h...] — kräver h följt av ngt
  if (/\[f\d*\]/i.test(raw)) return true;       // Fixed [f]
  // [a]/[a1] tas INTE med som filter — "Alternate" i No-Intro är ett legitimt
  // licensierat spel för en annan marknad, inte ett kvalitetsproblem.
  // Den tidigare regeln /\[[a-z]\d*\]/i (uppsamlingsfilter för "okänd flagga")
  // var för bred — matchade plattformsindikationer som [SNES], [NES] och
  // titel-förkortningar i hakparentes och filtrerade bort vanliga spel.

  // Arkad-specifikt (FBNeo/MAME-attribut hanteras separat, men vissa DAT har dem i namnet)
  if (/\(parent\)/i.test(raw)) return true;
  if (/\(clone\)/i.test(raw)) return true;
  if (/\(device\)/i.test(raw)) return true;

  // MAME-specifika kvalitetsflaggor — samma andning som [b]/[h]/[t] ovan,
  // fast i MAME:s egen taggstil (rena ord i parentes, inte hakparentes-koder).
  // Matchar bara om HELA parentesinnehållet är flaggan (ords gränser),
  // så en riktig titel som råkar innehålla ordet inte filtreras av misstag.
  if (/\((unprotected|encrypted|bootleg|alt|altrev|no\s*nag)\)/i.test(raw)) return true;

  // MAME-varianttaggar — beskriver en ANNAN spelvariant (cabinet-typ,
  // kontroller, spelarantal, svårighetsgrad), inte ett kvalitetsproblem.
  // Flaggas separat istället för att städas tyst, eftersom två varianter
  // annars skulle bli textmässigt identiska och en av dem försvinna som
  // "dubblett" — det vill vi inte dölja, vi vill att användaren ser det.
  if (/\((upright|cockpit|cocktail)(\s*,.*)?\)/i.test(raw)) return true;
  if (/\(\d+\s*players?\)/i.test(raw)) return true;          // "(2 Players)", "(4 players)"
  if (/\((joystick|trackball|paddle|spinner|analog)(\s*,.*)?\)/i.test(raw)) return true;
  if (/\((easy|harder|hardest|normal)\)/i.test(raw)) return true;

  return false;
}

/**
 * Ultra-clean rensning för No-Intro / Redump / TOSEC.
 *
 * Rensar i en STRIKT, medveten ordning — ordningen spelar roll eftersom
 * vissa mönster (t.ex. TOSEC år+publisher) annars kan feltolkas som andra
 * taggar om de körs i fel ordning. Resultatet: multi-disc-spel som
 * "Final Fantasy VII (Disc 1)" och "Final Fantasy VII (Disc 2)" får
 * IDENTISK rensad titel, så de grupperas korrekt som samma spel.
 *
 * Edge cases denna funktion är testad mot:
 * - Multi-disc: "(Disc 1)", "(CD2)", "(DVD1)" → tas bort helt
 * - Kombinerade språkkoder: "(En,Fr,De,Es,It)" → tas bort helt
 * - TOSEC år+publisher: "(1985)(Ocean)" → tas bort helt
 * - Bindestreck i titel: "Castlevania - Symphony" → "Castlevania: Symphony"
 * - Specialtecken (&, ', ") hanteras redan korrekt av DOMParser innan denna
 *   funktion anropas, så ingen extra unescaping behövs här.
 */
function cleanTitleUltraClean(raw) {
  if (typeof raw !== 'string') {
    console.warn('[CCC] cleanTitleUltraClean fick icke-sträng input:', raw);
    return '';
  }

  let s = raw;

  // 1) Regioner och språk — alla varianter från No-Intro/Redump/TOSEC
  s = s.replace(/\s*\((USA|Europe|Japan|World|Asia|Australia|Brazil|Canada|China|France|Germany|Italy|Korea|Netherlands|Russia|Spain|Sweden|Taiwan|UK|Unknown)\b[^)]*\)/gi, '');
  s = s.replace(/\s*\((En|Fr|De|Es|It|Nl|Pt|Sv|Ko|Zh|Ru|Da|No|Fi|Pl)(,\s*(En|Fr|De|Es|It|Nl|Pt|Sv|Ko|Zh|Ru|Da|No|Fi|Pl))*\)/gi, '');
  s = s.replace(/\s*\([A-Za-z]{2,3}(,[A-Za-z]{2,3})+\)/g, ''); // kombinerade språkkoder t.ex. (En,Fr,De)

  // 2) Versioner och revisioner — t.ex. "(v1.2)", "(Rev A)"
  s = s.replace(/\s*\(v\s?[\d.]+[a-z]?\)/gi, '');
  s = s.replace(/\s*\(Rev\s*[A-Z0-9.]+\)/gi, '');

  // 3) Media-taggar — tas bort helt så multi-disc-spel får IDENTISK titel.
  //    Detta är medvetet en bred matchning: en spelserie där bara skivnumret
  //    skiljer ska räknas som samma spel, inte sex separata poster.
  s = s.replace(/\s*\(Disc\s*\d+[A-Za-z]?\)/gi, '');
  s = s.replace(/\s*\(CD\s*\d+\)/gi, '');
  s = s.replace(/\s*\(DVD\s*\d+\)/gi, '');
  s = s.replace(/\s*\(Side\s*[A-B]\)/gi, '');
  s = s.replace(/\s*\(Track\s*\d+\)/gi, '');
  s = s.replace(/\s*\(M\d+\)/gi, '');

  // 4) Alternativ-taggar — varianter av samma release, ska inte synas i namnet
  s = s.replace(/\s*\((Alt|RE|OVP|Reprint|Rental)(\s*\d+)?\)/gi, '');

  // 5) TOSEC-stil år+publisher, t.ex. "(1985)(Ocean)" eller "(1985)(Ocean)(GB)".
  //    Måste köras EFTER region/version-stegen ovan, annars kan ett 4-siffrigt
  //    årtal av misstag matcha en version-regex istället.
  s = s.replace(/\s*\(\d{4}\)(\([^)]*\))*/g, '');
  s = s.replace(/\s*\(\d{2,4}[x\-]?\d{0,2}\)\s*(\([^)]+\))*/g, '');

  // 6) Allt kvarvarande i hakparenteser — No-Intro-flaggor som inte redan
  //    fångats av isFilteredOut(), t.ex. okända/framtida taggformat.
  s = s.replace(/\s*\[[^\]]*\]/g, '');

  // 7) Allt kvarvarande i parenteser — sista uppsamlingen för okända taggar
  //    som inte matchade något specifikt mönster ovan.
  s = s.replace(/\s*\([^)]*\)/g, '');

  // 8) Normalisera — gör titeln visuellt konsekvent
  s = s.replace(/\s+-\s+/g, ': '); // "Castlevania - SOTN" → "Castlevania: SOTN"
  s = s.replace(/\s{2,}/g, ' ');   // kollapsa dubbla mellanslag som blivit kvar
  return s.trim();
}

/**
 * Backward-compat alias — gamla anrop i koden pekar fortfarande hit.
 */
function cleanNoIntroTitle(raw) {
  return cleanTitleUltraClean(raw);
}

/**
 * Parser A — No-Intro / Redump / TOSEC
 * Läser name="..." på <game>/<machine>-element via DOMParser istället för regex.
 *
 * Varför DOMParser och inte regex:
 * - Hanterar specialtecken (&amp;, &lt;, citattecken i titlar) korrekt automatiskt,
 *   ingen manuell decodeXmlEntities behövs för dessa fält längre.
 * - Klarar nästlade taggar och oväntad whitespace utan att gå sönder.
 * - Ger en tydlig parsererror-status (parsererror-element) om XML:en är trasig,
 *   istället för att regex tyst missar poster eller plockar fel data.
 */
function parseNoIntroDat(text) {
  let xmlDoc;
  try {
    const parser = new DOMParser();
    xmlDoc = parser.parseFromString(text, 'application/xml');
  } catch (err) {
    console.error('[CCC] DOMParser kunde inte tolka filen:', err);
    throw new Error('Filen kunde inte tolkas som XML. Är den skadad eller fel format?');
  }

  // DOMParser kastar inte fel vid trasig XML — den infogar ett <parsererror>-element istället.
  const parserError = xmlDoc.querySelector('parsererror');
  if (parserError) {
    console.error('[CCC] XML parsererror:', parserError.textContent);
    throw new Error('DAT-filen innehåller ogiltig XML och kunde inte läsas in.');
  }

  // Konsolnamn — från <header><name> eller <datafile name="...">
  let consoleName = 'Okänd konsol';
  const headerName = xmlDoc.querySelector('header > name');
  if (headerName && headerName.textContent.trim()) {
    consoleName = headerName.textContent.trim();
  } else {
    const datafileEl = xmlDoc.querySelector('datafile');
    if (datafileEl && datafileEl.getAttribute('name')) {
      consoleName = datafileEl.getAttribute('name').trim();
    }
  }

  // Alla <game> och <machine>-element, oavsett nästlingsdjup
  const gameEls = xmlDoc.querySelectorAll('game, machine');
  const rawEntries = [];
  gameEls.forEach(el => {
    const name = el.getAttribute('name');
    if (name && name.trim()) rawEntries.push(name.trim());
  });

  if (!rawEntries.length) {
    throw new Error('Inga spel hittades i filen. Är det en No-Intro/Redump/TOSEC DAT?');
  }

  const seenClean = new Set();
  const seenRaw   = new Set();
  let dupeCount = 0;
  let filteredCount = 0;
  const entries = [];
  const filteredEntries = [];

  rawEntries.forEach(raw => {
    if (seenRaw.has(raw)) return;
    seenRaw.add(raw);

    let clean;
    try {
      clean = cleanTitleUltraClean(raw);
    } catch (err) {
      // Om rensningen av en enskild titel kraschar (oväntat specialtecken etc),
      // logga det men låt resten av importen fortsätta — en trasig titel
      // ska inte stoppa hela importen av 10 000+ andra spel.
      console.warn('[CCC] Kunde inte rensa titel, hoppar över:', raw, err);
      filteredCount++;
      filteredEntries.push({ raw, clean: raw });
      return;
    }

    if (isFilteredOut(raw)) {
      filteredCount++;
      filteredEntries.push({ raw, clean: clean || raw });
      return;
    }

    if (!clean) return;

    const isDupe = seenClean.has(clean.toLowerCase());
    if (isDupe) dupeCount++;
    else seenClean.add(clean.toLowerCase());

    entries.push({ raw, clean, isDupe });
  });

  return { consoleName, entries, filteredEntries, dupeCount, filteredCount, sourceLabel: 'No-Intro / Redump / TOSEC' };
}

/**
 * Parser B — FBNeo (rekommenderas över MAME — kuraterad, ~5000 spel vs ~40000 skräp-entries)
 * Läser <description>, INTE name. Filtrerar bort kloner (cloneof), BIOS och devices.
 * Använder DOMParser för samma robusthetsskäl som Parser A ovan.
 */
function parseFBNeoXml(text) {
  let xmlDoc;
  try {
    const parser = new DOMParser();
    xmlDoc = parser.parseFromString(text, 'application/xml');
  } catch (err) {
    console.error('[CCC] DOMParser kunde inte tolka FBNeo-filen:', err);
    throw new Error('Filen kunde inte tolkas som XML. Är den skadad eller fel format?');
  }

  const parserError = xmlDoc.querySelector('parsererror');
  if (parserError) {
    console.error('[CCC] FBNeo XML parsererror:', parserError.textContent);
    throw new Error('FBNeo-filen innehåller ogiltig XML och kunde inte läsas in.');
  }

  let consoleName = 'FBNeo Arcade';
  const headerName = xmlDoc.querySelector('header > name');
  if (headerName && headerName.textContent.trim()) {
    consoleName = headerName.textContent.trim();
  }

  const gameEls = xmlDoc.querySelectorAll('game');
  const rawEntries = [];

  gameEls.forEach(el => {
    // Filtrera bort kloner — endast parent-ROMs ska visas
    if (el.getAttribute('cloneof')) return;
    // Filtrera bort BIOS och devices
    if ((el.getAttribute('isbios') || '').toLowerCase() === 'yes') return;
    if ((el.getAttribute('isdevice') || '').toLowerCase() === 'yes') return;

    const descEl = el.querySelector('description');
    if (!descEl || !descEl.textContent.trim()) return;

    rawEntries.push(descEl.textContent.trim());
  });

  if (!rawEntries.length) {
    throw new Error('Inga spelbara FBNeo-entries hittades. Kontrollera att filen har <description>-fält.');
  }

  const seenClean = new Set();
  const seenRaw   = new Set();
  let dupeCount = 0;
  const entries = [];

  rawEntries.forEach(raw => {
    if (seenRaw.has(raw)) return;
    seenRaw.add(raw);

    if (isFilteredOut(raw)) return;

    // FBNeo description-fält har sällan parenteser att rensa — bara normalisera
    const clean = raw.replace(/\s{2,}/g, ' ').trim();
    if (!clean) return;

    const isDupe = seenClean.has(clean.toLowerCase());
    if (isDupe) dupeCount++;
    else seenClean.add(clean.toLowerCase());

    entries.push({ raw, clean, isDupe });
  });

  return { consoleName, entries, dupeCount, filteredCount: 0, sourceLabel: 'FBNeo Arcade' };
}

/**
 * Auto-detect: avgör om filen är FBNeo-stil (cloneof/isbios-attribut förekommer)
 * eller standard No-Intro/Redump/TOSEC, och kör rätt parser.
 * Görs med en snabb textsökning innan DOMParser, eftersom det är billigare
 * att avgöra formatet på rå text än att parsa hela trädet två gånger.
 */
function parseDatAuto(text) {
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw new Error('Filen är tom eller kunde inte läsas.');
  }
  const looksLikeFBNeo = /\bcloneof\s*=\s*"/i.test(text) || /\bisbios\s*=\s*"/i.test(text);
  try {
    return looksLikeFBNeo ? parseFBNeoXml(text) : parseNoIntroDat(text);
  } catch (err) {
    // Loggar vilken parser som valdes och vad som gick fel — gör felsökning
    // av en specifik DAT-fil mycket enklare än ett generiskt felmeddelande.
    console.error(`[CCC] Parser-fel (${looksLikeFBNeo ? 'FBNeo' : 'No-Intro/Redump/TOSEC'}):`, err);
    throw err;
  }
}

// ── No-Intro modal state ──
let niPendingData = null; // { consoleName, entries, dupeCount }
let niLockedTargetConsole = null; // Konsolen vald när No-Intro-modalen öppnades, låst mot byte under tiden modalen är öppen

async function handleNoIntroFile(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['dat','xml'].includes(ext)) {
    showToast('Välj en .dat eller .xml No-Intro-fil', 'error'); return;
  }

  showToast('Läser DAT-fil…', 'info', 1500);

  try {
    const text = await readFileAsText(file);
    const data = parseDatAuto(text);

    if (!data.entries || !data.entries.length) {
      console.warn('[CCC] DAT-fil parsades men gav 0 aktiva spel:', file.name);
      showToast('Filen lästes in men innehöll inga importerbara spel.', 'info', 4000);
      return;
    }

    niPendingData = data;
    showNoIntroModal(data, file.name);
  } catch (err) {
    // Logga fullt fel + filnamn för felsökning, visa kort meddelande till användaren
    console.error(`[CCC] Import misslyckades för "${file.name}":`, err);
    showToast(`Kunde inte läsa filen: ${err.message}`, 'error', 5000);
  }
}

// Sparar senaste filtrerade/duplicerade listan för export via stat-rutorna
let niLastCleanedList = [];
let niLastFilteredList = [];
let niDetailCurrentList = [];
let niDetailCurrentLabel = '';

function openNiDetailModal(type) {
  const isCleaned = type === 'cleaned';
  niDetailCurrentList  = isCleaned ? niLastCleanedList : niLastFilteredList;
  niDetailCurrentLabel = isCleaned ? 'rensade-spel' : 'filtrerade-duplikat';

  dom.niDetailTitle.textContent = isCleaned ? 'Rensade spel' : 'Filtrerade & duplikat';
  dom.niDetailCount.textContent = `${niDetailCurrentList.length} ${isCleaned ? 'spel kvar efter rensning' : 'borttagna poster'}`;

  dom.niDetailList.innerHTML = '';
  const frag = document.createDocumentFragment();
  niDetailCurrentList.forEach(line => {
    const row = document.createElement('div');
    row.className = 'ni-detail-row';
    row.textContent = line;
    frag.appendChild(row);
  });
  dom.niDetailList.appendChild(frag);

  dom.niDetailBackdrop.hidden = false;
}

function closeNiDetailModal() {
  dom.niDetailBackdrop.hidden = true;
}

function exportNiDetailAsTxt() {
  if (!niDetailCurrentList.length) { showToast('Listan är tom', 'info'); return; }
  const text = niDetailCurrentList.join('\n');
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ccc-${niDetailCurrentLabel}-${new Date().toISOString().slice(0,10)}.txt`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Fil nedladdad ✓', 'success', 2000);
}

/**
 * Exporterar den AKTIVA konsolens fullständiga, rensade spellista som .txt
 * — en titel per rad, alfabetiskt sorterad. Detta är den slutgiltiga listan
 * efter all filtrering/rensning, alltså exakt vad som faktiskt ligger i
 * appen för konsolen just nu (inte bara den senaste DAT-importen).
 */
function exportActiveConsoleListAsTxt() {
  const consoleName = state.activeConsole;
  if (!consoleName || !state.consoles[consoleName]) {
    showToast('Ingen konsol vald.', 'info');
    return;
  }
  const games = state.consoles[consoleName].games;
  if (!games || !games.length) {
    showToast('Denna konsol har inga spel att exportera ännu.', 'info');
    return;
  }

  const titles = games.map(g => g.title).sort((a, b) => a.localeCompare(b));
  const text = titles.join('\n');
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = consoleName.replace(/[^a-z0-9åäö]+/gi, '-').replace(/^-+|-+$/g, '');
  a.download = `ccc-${safeName}-spellista-${new Date().toISOString().slice(0,10)}.txt`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`✓ ${titles.length} titlar exporterade som .txt`, 'success', 2500);
}

function showNoIntroModal({ consoleName, entries, filteredEntries, dupeCount, sourceLabel, filteredCount }, fileName) {
  const total   = entries.length;
  const cleaned = entries.filter(e => !e.isDupe).length;

  // Visa BÅDE filens interna konsolnamn OCH vart importen faktiskt hamnar
  // (den aktiva konsolen användaren redan valt) — undviker förvirring
  // kring varför ett namn i filen inte styr vart spelen importeras.
  // Konsolen LÅSES här (niLockedTargetConsole), inte vid bekräftelse,
  // så ett konsolbyte via sidofältet medan modalen är öppen inte kan
  // få importen att hamna på fel konsol.
  niLockedTargetConsole = state.activeConsole || null;
  const targetConsole = niLockedTargetConsole || 'Ingen konsol vald';
  const label = sourceLabel
    ? `${sourceLabel} → importeras till: ${targetConsole}`
    : `Importeras till: ${targetConsole}`;
  document.getElementById('nointro-console-name').textContent = label;
  dom.nointroTotal.textContent   = total.toString();
  dom.nointroCleaned.textContent = cleaned.toString();
  dom.nointroDupes.textContent   = (dupeCount + (filteredCount || 0)).toString();
  dom.nointroConfirmBtn.disabled = false;

  const activeEntries = entries.filter(e => !e.isDupe);
  niLastCleanedList = activeEntries.map(e => e.clean);

  const filteredAll = [
    ...(filteredEntries || []).map(e => ({ ...e, reason: 'filtrerad' })),
    ...entries.filter(e => e.isDupe).map(e => ({ ...e, reason: 'duplikat' })),
  ];
  niLastFilteredList = filteredAll.map(e => `${e.clean || e.raw}  [${e.reason}]  ←  ${e.raw}`);

  dom.nointroPreviewList.innerHTML = '';
  const frag = document.createDocumentFragment();

  // ── Tabbar: Spel att importera / Filtrerade & duplikat ──
  const tabs = document.createElement('div');
  tabs.className = 'ni-tabs';
  tabs.innerHTML = `
    <button class="ni-tab active" id="ni-tab-active" type="button">Spel <span class="ni-tab-count">${activeEntries.length}</span></button>
    <button class="ni-tab" id="ni-tab-filtered" type="button">Filtrerade/duplikat <span class="ni-tab-count">${filteredAll.length}</span></button>
  `;
  frag.appendChild(tabs);

  // ── Toolbar: markera/avmarkera alla ──
  const toolbar = document.createElement('div');
  toolbar.className = 'ni-toolbar';
  toolbar.innerHTML = `
    <button class="ni-text-btn" id="ni-check-all">Markera alla</button>
    <button class="ni-text-btn" id="ni-uncheck-all">Avmarkera alla</button>
    <span class="ni-selected-count" id="ni-selected-count">${cleaned} valda</span>
  `;
  frag.appendChild(toolbar);

  // ── Panel: aktiva spel ──
  const activePanel = document.createElement('div');
  activePanel.className = 'ni-panel ni-panel-active';
  activePanel.id = 'ni-panel-active';
  const activeFrag = document.createDocumentFragment();
  activeEntries.forEach((entry, i) => {
    const row = document.createElement('label');
    row.className = 'ni-row ni-row-active';
    row.style.animationDelay = `${Math.min(i * 4, 200)}ms`;
    row.innerHTML = `
      <input type="checkbox" class="ni-cb" checked data-clean="${escapeHtml(entry.clean)}" data-raw="${escapeHtml(entry.raw)}">
      <span class="ni-clean-text">${escapeHtml(entry.clean)}</span>
      <span class="ni-raw-text">${escapeHtml(entry.raw)}</span>
    `;
    activeFrag.appendChild(row);
  });
  activePanel.appendChild(activeFrag);

  // ── Panel: filtrerade / duplikat — avmarkerade, genomstrukna, men valbara ──
  const filteredPanel = document.createElement('div');
  filteredPanel.className = 'ni-panel ni-panel-filtered';
  filteredPanel.id = 'ni-panel-filtered';
  filteredPanel.hidden = true;

  if (filteredAll.length > 0) {
    const filteredFrag = document.createDocumentFragment();
    filteredAll.forEach((entry, i) => {
      const row = document.createElement('label');
      row.className = 'ni-row ni-row-filtered';
      row.style.animationDelay = `${Math.min(i * 4, 200)}ms`;
      const badge = entry.reason === 'duplikat' ? 'duplikat' : 'filtrerad';
      row.innerHTML = `
        <input type="checkbox" class="ni-cb ni-cb-filtered" data-clean="${escapeHtml(entry.clean)}" data-raw="${escapeHtml(entry.raw||entry.title||'')}">
        <span class="ni-clean-text ni-strikethrough">${escapeHtml(entry.clean)}</span>
        <span class="ni-badge-reason ni-badge-${entry.reason}">${badge}</span>
      `;
      filteredFrag.appendChild(row);
    });
    filteredPanel.appendChild(filteredFrag);
  } else {
    const empty = document.createElement('div');
    empty.className = 'ni-empty-hint';
    empty.textContent = 'Inga filtrerade poster eller duplikat hittades.';
    filteredPanel.appendChild(empty);
  }

  frag.appendChild(activePanel);
  frag.appendChild(filteredPanel);
  dom.nointroPreviewList.appendChild(frag);

  // ── Tab-växling ──
  const tabActiveBtn   = document.getElementById('ni-tab-active');
  const tabFilteredBtn = document.getElementById('ni-tab-filtered');
  tabActiveBtn.addEventListener('click', () => {
    tabActiveBtn.classList.add('active');
    tabFilteredBtn.classList.remove('active');
    activePanel.hidden = false;
    filteredPanel.hidden = true;
  });
  tabFilteredBtn.addEventListener('click', () => {
    tabFilteredBtn.classList.add('active');
    tabActiveBtn.classList.remove('active');
    filteredPanel.hidden = false;
    activePanel.hidden = true;
  });

  // ── Toolbar event listeners — verkar bara på synlig panel ──
  updateNiSelectedCount();
  document.getElementById('ni-check-all')?.addEventListener('click', () => {
    const visiblePanel = activePanel.hidden ? filteredPanel : activePanel;
    visiblePanel.querySelectorAll('.ni-cb').forEach(cb => { cb.checked = true; });
    updateNiSelectedCount();
  });
  document.getElementById('ni-uncheck-all')?.addEventListener('click', () => {
    const visiblePanel = activePanel.hidden ? filteredPanel : activePanel;
    visiblePanel.querySelectorAll('.ni-cb').forEach(cb => { cb.checked = false; });
    updateNiSelectedCount();
  });
  dom.nointroPreviewList.addEventListener('change', updateNiSelectedCount);

  dom.nointroBackdrop.hidden = false;
}

function updateNiSelectedCount() {
  const total = dom.nointroPreviewList.querySelectorAll('.ni-cb:checked').length;
  const el = document.getElementById('ni-selected-count');
  if (el) el.textContent = `${total} valda`;
  if (dom.nointroConfirmBtn) dom.nointroConfirmBtn.disabled = total === 0;
}

function closeNoIntroModal() {
  dom.nointroBackdrop.hidden = true;
  niPendingData = null;
  niLockedTargetConsole = null;
}

async function confirmNoIntroImport() {
  console.log('[CCC] confirmNoIntroImport: start, niPendingData =', niPendingData);
  if (!niPendingData) { console.warn('[CCC] confirmNoIntroImport: niPendingData saknas, avbryter'); return; }
  const { consoleName: datConsoleName } = niPendingData;

  // Samla in bara ibockade spel
  const checkedCleans = [];
  dom.nointroPreviewList.querySelectorAll('.ni-cb:checked').forEach(cb => {
    if (cb.dataset.clean) checkedCleans.push(cb.dataset.clean);
  });
  console.log('[CCC] confirmNoIntroImport: checkedCleans.length =', checkedCleans.length);

  if (!checkedCleans.length) { showToast('Inga spel valda', 'info'); return; }

  // VIKTIGT: läs ut niLockedTargetConsole INNAN closeNoIntroModal() anropas.
  // closeNoIntroModal() nollställer niLockedTargetConsole (och niPendingData)
  // som en del av att städa upp modal-state — om vi läser variabeln EFTER
  // den anropats blir targetConsole alltid null och importen avbryts tyst
  // utan synlig felmeddelande (modalen stängs ju samtidigt). Den här
  // ordningen var fel i ett tidigare race-condition-fix och bröt knappen helt.
  const targetConsole = niLockedTargetConsole;
  console.log('[CCC] confirmNoIntroImport: targetConsole =', targetConsole);
  closeNoIntroModal();

  if (!targetConsole) {
    console.warn('[CCC] confirmNoIntroImport: targetConsole var null/tom, avbryter');
    showToast('Ingen konsol vald — välj en konsol i menyn innan import.', 'error', 4000);
    return;
  }

  if (!state.consoles[targetConsole]) {
    // Skulle inte kunna hända i praktiken (aktiv konsol finns alltid i state),
    // men skyddar mot edge-case om state korrumperats.
    const builtIn = BUILTIN_CONSOLES.find(c =>
      datConsoleName.toLowerCase().includes(c.name.toLowerCase().split('/')[0].trim())
    );
    state.consoles[targetConsole] = {
      name:     targetConsole,
      category: builtIn?.category || 'imported',
      emoji:    builtIn?.emoji    || '📂',
      games:    [],
    };
  }

  const existing = new Set(state.consoles[targetConsole].games.map(g => g.title.toLowerCase()));
  let added = 0, skipped = 0;

  checkedCleans.forEach(clean => {
    if (existing.has(clean.toLowerCase())) { skipped++; return; }
    existing.add(clean.toLowerCase());
    state.consoles[targetConsole].games.push({ title: clean, date: '' });
    added++;
  });

  // VIKTIGT: try/catch runt hela resten av sekvensen. Utan detta tystar ett
  // kastat fel (t.ex. från persistMetadata om IndexedDB-skrivningen
  // misslyckas) HELA resten av funktionen utan synligt felmeddelande —
  // knappen "verkar fungera" (modalen stängs) men inget importeras och
  // användaren har ingen ledtråd om varför. Detta var en trolig orsak till
  // "Importera-knappen gör ingenting" som inte syntes utan konsolloggar.
  console.log('[CCC] confirmNoIntroImport: added =', added, 'skipped =', skipped, '— sparar...');
  try {
    await persistMetadata();
    console.log('[CCC] confirmNoIntroImport: persistMetadata OK');
    renderSidebar();
    await selectConsole(targetConsole);
    console.log('[CCC] confirmNoIntroImport: KLART');

    showToast(
      `✓ ${added.toLocaleString()} spel importerade${skipped ? ` · ${skipped} hoppades över` : ''}`,
      'success', 4000
    );
  } catch (err) {
    console.error('[CCC] Import misslyckades efter att spel lagts till i minnet:', err);
    showToast(`Import misslyckades: ${err.message || 'okänt fel'}. Försök igen.`, 'error', 6000);
  }
}

// ══════════════════════════════════════════════════════════
// PROFIL-DJUPLÄNKAR — öppna egen profil direkt i appen
// ══════════════════════════════════════════════════════════

const PROFILE_KEY = 'ccc_platform_profiles';

const PLATFORM_DEEPLINKS = {
  tiktok:    { app: u => `tiktok://user?username=${encodeURIComponent(u)}`,        web: u => `https://www.tiktok.com/@${u}` },
  instagram: { app: u => `instagram://user?username=${encodeURIComponent(u)}`,     web: u => `https://www.instagram.com/${u}` },
  youtube:   { app: u => `youtube://www.youtube.com/${u.startsWith('@')?u:'@'+u}`, web: u => `https://www.youtube.com/${u.startsWith('@')?u:'@'+u}` },
  facebook:  { app: u => `fb://facewebmodal/f?href=https://facebook.com/${u}`,     web: u => `https://www.facebook.com/${u}` },
  x:         { app: u => `twitter://user?screen_name=${encodeURIComponent(u)}`,    web: u => `https://x.com/${u}` },
  snapchat:  { app: u => `snapchat://add/${u}`,                                    web: u => `https://www.snapchat.com/add/${u}` },
};

function getPlatformProfiles() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}'); }
  catch { return {}; }
}

function savePlatformProfiles(profiles) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
}

function hasAnyProfile() {
  const p = getPlatformProfiles();
  return Object.values(p).some(v => v && v.trim());
}

function openPlatformProfile(platformId) {
  const profiles = getPlatformProfiles();
  const username = (profiles[platformId] || '').trim().replace(/^@/, '');

  if (!username) {
    openProfileModal();
    return;
  }

  const links = PLATFORM_DEEPLINKS[platformId];
  if (!links) return;

  const appUrl = links.app(username);
  const webUrl = links.web(username);

  // Försök öppna appen via djuplänk. iOS Safari faller tillbaka till webben
  // automatiskt om appen inte är installerad (efter en kort timeout).
  const fallbackTimer = setTimeout(() => {
    window.location.href = webUrl;
  }, 600);

  window.addEventListener('pagehide', () => clearTimeout(fallbackTimer), { once: true });
  window.location.href = appUrl;

  if (navigator.vibrate) navigator.vibrate(8);
}

function openProfileModal() {
  const profiles = getPlatformProfiles();
  Object.keys(PLATFORM_DEEPLINKS).forEach(id => {
    const input = document.getElementById(`pf-${id}`);
    if (input) input.value = profiles[id] || '';
  });
  dom.profileBackdrop.hidden = false;
}

function closeProfileModal() {
  dom.profileBackdrop.hidden = true;
}

function saveProfilesFromModal() {
  const profiles = {};
  Object.keys(PLATFORM_DEEPLINKS).forEach(id => {
    const input = document.getElementById(`pf-${id}`);
    if (input) profiles[id] = input.value.trim().replace(/^@/, '');
  });
  savePlatformProfiles(profiles);
  closeProfileModal();
  updateWpHint();
  showToast('Profiler sparade ✓', 'success', 2000);
}

function updateWpHint() {
  if (!dom.wpHint) return;
  dom.wpHint.textContent = hasAnyProfile()
    ? 'Tryck för att öppna din profil'
    : 'Tryck för att lägga till dina profiler';
}

function setupEventListeners() {

  // ── Thumb Bar ──
  dom.thumbConsoles.addEventListener('click', () => {
    toggleSidebar();
    dom.thumbConsoles.classList.toggle('active', state.sidebarOpen);
  });
  dom.thumbImport.addEventListener('click', () => {
    if (!state.activeConsole) { showToast('Välj en konsol i menyn först.', 'info'); openSidebar(); return; }
    dom.txtFileInput.click();
  });
  // ── Data-meny (Backup + Återställ i dropdown) ──
  if (dom.thumbData) {
    dom.thumbData.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = !dom.thumbDataMenu.hidden;
      dom.thumbDataMenu.hidden = isOpen;
      dom.thumbData.classList.toggle('active', !isOpen);
    });
  }
  if (dom.tdmBackup) dom.tdmBackup.addEventListener('click', () => { dom.thumbDataMenu.hidden = true; dom.thumbData.classList.remove('active'); saveBackup(); });
  if (dom.tdmRestore) dom.tdmRestore.addEventListener('click', () => { dom.thumbDataMenu.hidden = true; dom.thumbData.classList.remove('active'); dom.restoreFileInput.click(); });
  document.addEventListener('pointerdown', e => {
    if (!dom.thumbDataMenu || dom.thumbDataMenu.hidden) return;
    const wrap = document.getElementById('thumb-data-wrap');
    if (wrap && !wrap.contains(e.target)) { dom.thumbDataMenu.hidden = true; dom.thumbData.classList.remove('active'); }
  });
  // thumbExport borttagen

  // ── Stats ──
  if (dom.thumbStats) {
    dom.thumbStats.addEventListener('click', () => {
      if (!dom.statsView.hidden) { closeStatsView(); return; }
      openStatsView();
    });
  }
  if (dom.statsBackBtn) {
    dom.statsBackBtn.addEventListener('click', closeStatsView);
  }
  document.querySelectorAll('.period-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.period-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      statsPeriod = btn.dataset.period;
      renderStats();
    });
  });

  // ── No-Intro ──
  dom.thumbNointro.addEventListener('click', () => {
    if (!state.activeConsole) {
      showToast('Välj en konsol först — No-Intro-import går alltid till den konsol du har öppen.', 'info', 4000);
      return;
    }
    dom.nointroFileInput.click();
  });
  dom.nointroFileInput.addEventListener('change', e => {
    if (e.target.files.length) { handleNoIntroFile(e.target.files[0]); e.target.value = ''; }
  });
  dom.nointroCancelBtn.addEventListener('click', closeNoIntroModal);
  dom.nointroConfirmBtn.addEventListener('click', confirmNoIntroImport);

  // ── Klickbara stat-rutor — visa detaljlista ──
  dom.niStatCleanedBtn?.addEventListener('click', () => openNiDetailModal('cleaned'));
  dom.niStatDupesBtn?.addEventListener('click', () => openNiDetailModal('filtered'));
  dom.niDetailCloseBtn?.addEventListener('click', closeNiDetailModal);
  dom.niDetailExportBtn?.addEventListener('click', exportNiDetailAsTxt);
  dom.chExportTxtBtn?.addEventListener('click', exportActiveConsoleListAsTxt);
  dom.niDetailBackdrop?.addEventListener('click', e => {
    if (e.target === dom.niDetailBackdrop) closeNiDetailModal();
  });
  dom.nointroBackdrop.addEventListener('click', e => {
    if (e.target === dom.nointroBackdrop) closeNoIntroModal();
  });

  // ── Radial menu — stäng vid backdrop-tap ──
  dom.radialOverlay.addEventListener('pointerdown', e => {
    if (e.target === dom.radialOverlay || e.target.classList.contains('radial-backdrop')) {
      closeRadialMenu();
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && radialActive) closeRadialMenu(); });

  // ── Welcome action grid ──
  document.getElementById('wag-sidebar').addEventListener('click', openSidebar);
  document.getElementById('wag-backup').addEventListener('click', saveBackup);
  document.getElementById('wag-restore').addEventListener('click', () => dom.restoreFileInput.click());

  // ── Plattformsikoner — djuplänk till egen profil ──
  if (dom.welcomePlatforms) {
    dom.welcomePlatforms.querySelectorAll('.wp-item').forEach(btn => {
      btn.addEventListener('click', () => openPlatformProfile(btn.dataset.platform));
      let pressTimer;
      btn.addEventListener('pointerdown', () => { pressTimer = setTimeout(openProfileModal, 500); });
      btn.addEventListener('pointerup',    () => clearTimeout(pressTimer));
      btn.addEventListener('pointerleave', () => clearTimeout(pressTimer));
    });
  }
  updateWpHint();

  dom.profileCancelBtn?.addEventListener('click', closeProfileModal);
  dom.profileSaveBtn?.addEventListener('click', saveProfilesFromModal);
  dom.profileBackdrop?.addEventListener('click', e => {
    if (e.target === dom.profileBackdrop) closeProfileModal();
  });

  dom.uploadBtn.addEventListener('click',()=>{ if(!state.activeConsole){showToast('Välj en konsol i menyn först.','info');openSidebar();return;} dom.txtFileInput.click(); });
  dom.welcomeUploadBtn.addEventListener('click',()=>{showToast('Välj en konsol i menyn först.','info');openSidebar();});
  dom.fileInput.addEventListener('change',e=>{ if(!e.target.files.length)return; const f=e.target.files[0]; e.target.value=''; if(f.name.toLowerCase().endsWith('.txt'))handleTxtFileSelected(f); else processFile(f); });
  dom.welcomeBrowseBtn.addEventListener('click',openSidebar);
  dom.txtUploadBtn.addEventListener('click',()=>dom.txtFileInput.click());
  dom.txtFileInput.addEventListener('change',e=>{ if(e.target.files.length){handleTxtFileSelected(e.target.files[0]);e.target.value='';} });
  dom.exportBtn.addEventListener('click',exportData);
  dom.backupBtn.addEventListener('click',saveBackup);
  dom.welcomeRestoreBtn.addEventListener('click',()=>dom.restoreFileInput.click());
  dom.restoreBtn.addEventListener('click',()=>dom.restoreFileInput.click());
  dom.restoreFileInput.addEventListener('change',e=>{ if(e.target.files.length){handleRestoreFileSelected(e.target.files[0]);e.target.value='';} });
  dom.restoreCancelBtn.addEventListener('click',()=>{pendingRestorePayload=null;dom.restoreModalBackdrop.hidden=true;});
  dom.restoreConfirmBtn.addEventListener('click',executeRestore);
  dom.restoreModalBackdrop.addEventListener('click',e=>{if(e.target===dom.restoreModalBackdrop){pendingRestorePayload=null;dom.restoreModalBackdrop.hidden=true;}});
  setupDragDrop();
  // sort och filter borttagna från sidebar
  dom.vsContainer.addEventListener('scroll',updateVirtualScroll,{passive:true});
  const ro=new ResizeObserver(()=>{if(state.activeConsole)updateVirtualScroll();}); ro.observe(dom.vsContainer); window.addEventListener('beforeunload',()=>ro.disconnect());
  dom.homeBtn.addEventListener('click',goHome);
  dom.pasteBtn.addEventListener('click',async()=>{
    if(!state.activeConsole){showToast('Välj en konsol först, sedan klistra in spellistan','info');return;}
    try {
      const text=await navigator.clipboard.readText(); if(!text.trim()){showToast('Urklipp är tomt','info');return;}
      const lines=text.split('\n').map(l=>l.trim()).filter(Boolean); if(!lines.length){showToast('Inga speltitlar hittades i urklipp','info');return;}
      const existing=new Set((state.consoles[state.activeConsole]?.games||[]).map(g=>g.title.toLowerCase()));
      let added=0,dupes=0;
      lines.forEach(title=>{ if(existing.has(title.toLowerCase())){dupes++;return;} existing.add(title.toLowerCase()); state.consoles[state.activeConsole].games.push({title,date:new Date().toISOString().split('T')[0]}); added++; });
      await saveConsoles(); computeVisibleGames(); updateProgressUI(); updateSidebarConsoleStat(state.activeConsole); dom.vsContainer.scrollTop=0; updateVirtualScroll();
      let msg=`Klistrade in ${added} spel`; if(dupes>0) msg+=` · ${dupes} duplikat hoppades över`; showToast(msg,'success');
    } catch { showToast('Kunde inte läsa urklipp — prova Importera fil istället','error'); }
  });
  dom.sidebarToggle.addEventListener('click',toggleSidebar);
  dom.sidebarClose.addEventListener('click',closeSidebar);
  dom.sidebarOverlay.addEventListener('click',closeSidebar);

  // ── Swipe-to-close sidebar ──
  if (dom.sidebar) {
    let swipeStartX = 0, swipeStartY = 0, isSwiping = false;

    dom.sidebar.addEventListener('touchstart', e => {
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
      isSwiping   = true;
    }, { passive: true });

    dom.sidebar.addEventListener('touchmove', e => {
      if (!isSwiping || !state.sidebarOpen) return;
      const dx = e.touches[0].clientX - swipeStartX;
      const dy = Math.abs(e.touches[0].clientY - swipeStartY);
      if (dx < -12 && dy < 60) {
        const clamped = Math.max(dx, -dom.sidebar.offsetWidth);
        dom.sidebar.style.transform = `translateX(${clamped}px)`;
        const progress = Math.min(1, Math.abs(dx) / 200);
        dom.sidebarOverlay.style.opacity = (1 - progress * 0.8).toString();
      }
    }, { passive: true });

    dom.sidebar.addEventListener('touchend', e => {
      if (!isSwiping) return;
      isSwiping = false;
      const dx = e.changedTouches[0].clientX - swipeStartX;
      dom.sidebar.style.transform = '';
      dom.sidebarOverlay.style.opacity = '';
      if (dx < -80) {
        closeSidebar();
        if (navigator.vibrate) navigator.vibrate(8);
      }
    }, { passive: true });
  }
  dom.resetConsoleBtn.addEventListener('click',openResetModal);
  dom.resetCancelBtn.addEventListener('click',()=>{dom.resetModalBackdrop.hidden=true;});
  dom.resetConfirmBtn.addEventListener('click',executeReset);
  dom.resetModalBackdrop.addEventListener('click',e=>{if(e.target===dom.resetModalBackdrop)dom.resetModalBackdrop.hidden=true;});
  dom.saveAllBtn.addEventListener('click',()=>showToast('All data sparas automatiskt i realtid ✓','success'));
  dom.urlModalSaveBtn.addEventListener('click',saveUrlFromModal);
  dom.urlModalCancelBtn.addEventListener('click',closeUrlModal);
  dom.urlModalDelete.addEventListener('click',deleteUrlFromModal);
  dom.urlModalBackdrop.addEventListener('click',e=>{if(e.target===dom.urlModalBackdrop)closeUrlModal();});
  dom.urlModalInput.addEventListener('keydown',e=>{if(e.key==='Enter')saveUrlFromModal();if(e.key==='Escape')closeUrlModal();});

  // ── Sökning ──
  let searchDebounce;
  dom.searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    const q = dom.searchInput.value;
    dom.searchClear.hidden = !q;
    searchDebounce = setTimeout(() => {
      state.searchQuery = q;
      computeVisibleGames();
      updateVirtualScroll();
      dom.vsContainer.scrollTop = 0;
      if (q) {
        dom.searchCount.textContent = `${state.visibleGames.length} träffar`;
        dom.searchCount.hidden = false;
      } else {
        dom.searchCount.hidden = true;
      }
    }, 100);
  });
  dom.searchClear.addEventListener('click', () => {
    dom.searchInput.value = '';
    dom.searchClear.hidden = true;
    dom.searchCount.hidden = true;
    state.searchQuery = '';
    computeVisibleGames();
    updateVirtualScroll();
    dom.vsContainer.scrollTop = 0;
  });

  // ── Sort-dropdown ──
  if (dom.sortBtn) {
    dom.sortBtn.addEventListener('click', e => {
      e.stopPropagation();
      dom.filterDropdown.hidden = true;
      dom.sortDropdown.hidden = !dom.sortDropdown.hidden;
    });
    dom.sortDropdown.addEventListener('click', e => {
      const item = e.target.closest('[data-sort]');
      if (!item) return;
      state.sortMode = item.dataset.sort;
      dom.sortDropdown.hidden = true;
      dom.sortBtn.classList.toggle('active', state.sortMode !== 'title-asc');
      computeVisibleGames();
      updateVirtualScroll();
      dom.vsContainer.scrollTop = 0;
      // Markera aktiv
      dom.sortDropdown.querySelectorAll('.ch-dropdown-item').forEach(b => b.classList.toggle('active', b.dataset.sort === state.sortMode));
    });
  }

  // ── Filter-dropdown ──
  if (dom.filterBtn) {
    dom.filterBtn.addEventListener('click', e => {
      e.stopPropagation();
      dom.sortDropdown.hidden = true;
      dom.filterDropdown.hidden = !dom.filterDropdown.hidden;
    });
    dom.filterDropdown.addEventListener('click', e => {
      const item = e.target.closest('[data-filter]');
      if (!item) return;
      state.filterMode = item.dataset.filter;
      dom.filterDropdown.hidden = true;
      dom.filterBtn.classList.toggle('active', state.filterMode !== 'all');
      computeVisibleGames();
      updateVirtualScroll();
      dom.vsContainer.scrollTop = 0;
      dom.filterDropdown.querySelectorAll('.ch-dropdown-item').forEach(b => b.classList.toggle('active', b.dataset.filter === state.filterMode));
    });
  }

  // Stäng dropdowns vid klick utanför
  document.addEventListener('pointerdown', e => {
    if (!dom.sortDropdown.hidden && !dom.sortDropdown.contains(e.target) && e.target !== dom.sortBtn) dom.sortDropdown.hidden = true;
    if (!dom.filterDropdown.hidden && !dom.filterDropdown.contains(e.target) && e.target !== dom.filterBtn) dom.filterDropdown.hidden = true;
  });

  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(!dom.urlModalBackdrop.hidden){closeUrlModal();return;}
      if(dom.nointroBackdrop && !dom.nointroBackdrop.hidden){closeNoIntroModal();return;}
      if(dom.niDetailBackdrop && !dom.niDetailBackdrop.hidden){closeNiDetailModal();return;}
      if(dom.profileBackdrop && !dom.profileBackdrop.hidden){closeProfileModal();return;}
      if(!dom.restoreModalBackdrop.hidden){pendingRestorePayload=null;dom.restoreModalBackdrop.hidden=true;return;}
      if(!dom.resetModalBackdrop.hidden){dom.resetModalBackdrop.hidden=true;return;}
      if(!dom.sortDropdown.hidden){dom.sortDropdown.hidden=true;return;}
      if(!dom.filterDropdown.hidden){dom.filterDropdown.hidden=true;return;}
      if(radialActive){closeRadialMenu();return;}
      if(state.sidebarOpen)closeSidebar();
    }
  });
}

// ══════════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════════

async function init() {
  // 0. Bygg DOM-referenser FÖRST — allt annat förutsätter att dom.xxx finns
  dom = initDOM();

  // 1. Begär persistent lagring — Safari ska ALDRIG radera datan
  await requestPersistentStorage();

  // 2. Ladda sparad konsolstruktur från IndexedDB
  await loadPersistedMetadata();

  // 3. Seed inbyggda konsoler
  seedBuiltinConsoles();

  // 4. Koppla events
  try {
    setupEventListeners();
  } catch(err) {
    console.error('[CCC] setupEventListeners fel:', err);
  }

  // 5. Rendera sidebar
  renderSidebar();

  // 6. Visa välkomstskärmen
  dom.gamesView.hidden        = true;
  dom.appFooter.hidden        = true;
  dom.consoleHeaderBar.hidden = true;
  dom.vsContainer.hidden      = true;
  dom.welcomeState.style.display = '';
  document.body.classList.add('welcome-visible');
  dom.homeBtn.style.display = 'none';
  updateWelcomeStats();

  // 7. Visa senaste backup-datum
  await updateLastBackupLabel();
}

document.addEventListener('DOMContentLoaded', init);
