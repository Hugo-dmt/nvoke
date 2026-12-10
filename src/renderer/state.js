// Nvoke - Shared Renderer State, DOM References & Core Utilities

export const state = {
  activeNote: {
    filename: null,
    content: '',
    title: '',
    tags: [],
    isUnsavedNewNote: true,
    isDirty: false,
    updatedAt: 0
  },
  isSavingNow: false,
  isSavingResetTimeout: null,
  saveTimeout: null,
  lastSaveTimestamp: null,
  lastActiveTagsKey: null,

  allNotes: [],
  currentFilteredNotes: [],
  selectedNoteIndex: -1,
  selectedTag: '',

  allTodos: [],
  currentFilteredTodos: [],
  selectedTodoIndex: -1,
  activeTodoFilter: 'pending', // 'pending' | 'all' | 'done'
  todosSearchQuery: '',
  contextScrollTimeout: null,

  currentView: 'editor', // 'editor' | 'explorer' | 'todos'
  appConfig: null,
  pendingConfirmResolve: null
};

export const dom = {
  editor: document.getElementById('editor'),
  editorBackdrop: document.getElementById('editorBackdrop'),
  viewEditor: document.getElementById('viewEditor'),
  viewExplorer: document.getElementById('viewExplorer'),
  viewTodos: document.getElementById('viewTodos'),
  tabWriteBtn: document.getElementById('tabWriteBtn'),
  tabExploreBtn: document.getElementById('tabExploreBtn'),
  tabTodosBtn: document.getElementById('tabTodosBtn'),
  tabPinnedBtn: document.getElementById('tabPinnedBtn'),
  tabPinnedLabel: document.getElementById('tabPinnedLabel'),
  tabUnpinBtn: document.getElementById('tabUnpinBtn'),
  newNoteBtn: document.getElementById('newNoteBtn'),
  companionModeBtn: document.getElementById('companionModeBtn'),
  lockBtn: document.getElementById('lockBtn'),
  lockIconClosed: document.getElementById('lockIconClosed'),
  lockIconOpen: document.getElementById('lockIconOpen'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIconDark: document.getElementById('themeIconDark'),
  themeIconLight: document.getElementById('themeIconLight'),
  headerOpenFolderBtn: document.getElementById('headerOpenFolderBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  hideBtn: document.getElementById('hideBtn'),
  notesCountBadge: document.getElementById('notesCountBadge'),
  todosCountBadge: document.getElementById('todosCountBadge'),
  saveStatusIndicator: document.getElementById('saveStatusIndicator'),
  activeTagsContainer: document.getElementById('activeTagsContainer'),

  // View 3: Todos Split DOM
  todosSearchInput: document.getElementById('todosSearchInput'),
  clearTodosSearchBtn: document.getElementById('clearTodosSearchBtn'),
  todosFilterPending: document.getElementById('todosFilterPending'),
  todosFilterAll: document.getElementById('todosFilterAll'),
  todosFilterDone: document.getElementById('todosFilterDone'),
  todosPendingBadge: document.getElementById('todosPendingBadge'),
  todosTotalBadge: document.getElementById('todosTotalBadge'),
  todosDoneBadge: document.getElementById('todosDoneBadge'),
  todosListContainer: document.getElementById('todosListContainer'),
  contextNoteTitle: document.getElementById('contextNoteTitle'),
  contextNoteDate: document.getElementById('contextNoteDate'),
  contextPinNoteBtn: document.getElementById('contextPinNoteBtn'),
  openTodoInEditorBtn: document.getElementById('openTodoInEditorBtn'),
  todosContextContent: document.getElementById('todosContextContent'),

  // Title & Floating Menus DOM
  noteTitleInput: document.getElementById('noteTitleInput'),
  noteTitleProgressBtn: document.getElementById('noteTitleProgressBtn'),
  noteTitlePinBtn: document.getElementById('noteTitlePinBtn'),
  slashMenu: document.getElementById('slashMenu'),
  slashMenuList: document.getElementById('slashMenuList'),
  meetingMenu: document.getElementById('meetingMenu'),
  meetingMenuList: document.getElementById('meetingMenuList'),
  meetingMenuSubtitle: document.getElementById('meetingMenuSubtitle'),

  // DatePicker Popover DOM
  todoDatePicker: document.getElementById('todoDatePicker'),
  dpMonthYear: document.getElementById('dpMonthYear'),
  dpDaysGrid: document.getElementById('dpDaysGrid'),
  dpPrevMonth: document.getElementById('dpPrevMonth'),
  dpNextMonth: document.getElementById('dpNextMonth'),
  dpClearBtn: document.getElementById('dpClearBtn'),

  // Explorer DOM
  searchInput: document.getElementById('searchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  tagsFilterList: document.getElementById('tagsFilterList'),
  notesList: document.getElementById('notesList'),
  backToWriteBtn: document.getElementById('backToWriteBtn'),

  // Settings DOM
  settingsModal: document.getElementById('settingsModal'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  cancelSettingsBtn: document.getElementById('cancelSettingsBtn'),
  settingsSectionTitle: document.getElementById('settingsSectionTitle'),
  settingsSectionDesc: document.getElementById('settingsSectionDesc'),
  aiIntegrationDisabledHint: document.getElementById('aiIntegrationDisabledHint'),
  shortcutInput: document.getElementById('shortcutInput'),
  notesDirInput: document.getElementById('notesDirInput'),
  browseNotesDirBtn: document.getElementById('browseNotesDirBtn'),
  openNotesDirBtn: document.getElementById('openNotesDirBtn'),
  alwaysOnTopCheckbox: document.getElementById('alwaysOnTopCheckbox'),
  hideOnBlurCheckbox: document.getElementById('hideOnBlurCheckbox'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  calendarIcsUrlInput: document.getElementById('calendarIcsUrlInput'),
  calendarExcludedTermsInput: document.getElementById('calendarExcludedTermsInput'),
  testCalendarBtn: document.getElementById('testCalendarBtn'),
  testCalendarStatus: document.getElementById('testCalendarStatus'),

  // Obsidian & AI Integration DOM
  obsidianIntegrationCheckbox: document.getElementById('obsidianIntegrationCheckbox'),
  normalStorageContainer: document.getElementById('normalStorageContainer'),
  obsidianStorageContainer: document.getElementById('obsidianStorageContainer'),
  obsidianVaultInput: document.getElementById('obsidianVaultInput'),
  browseObsidianVaultBtn: document.getElementById('browseObsidianVaultBtn'),
  openObsidianVaultBtn: document.getElementById('openObsidianVaultBtn'),
  obsidianSasPathPreview: document.getElementById('obsidianSasPathPreview'),
  obsidianProjectsInput: document.getElementById('obsidianProjectsInput'),
  obsidianMeetingsInput: document.getElementById('obsidianMeetingsInput'),
  obsidianContextInput: document.getElementById('obsidianContextInput'),
  obsidianArtifactsInput: document.getElementById('obsidianArtifactsInput'),
  obsidianArchivesInput: document.getElementById('obsidianArchivesInput'),
  mcpClientsList: document.getElementById('mcpClientsList'),
  mcpStatusMessage: document.getElementById('mcpStatusMessage'),
  mcpSnippetPreview: document.getElementById('mcpSnippetPreview'),
  copyMcpSnippetBtn: document.getElementById('copyMcpSnippetBtn'),
  openMcpbBundleBtn: document.getElementById('openMcpbBundleBtn'),
  openAiGuideBtn: document.getElementById('openAiGuideBtn'),
  mcpSetupPromptPreview: document.getElementById('mcpSetupPromptPreview'),
  copyMcpSetupPromptBtn: document.getElementById('copyMcpSetupPromptBtn'),
  aiIntegrationSection: document.getElementById('aiIntegrationSection'),
  aiSetupChoiceBox: document.getElementById('aiSetupChoiceBox'),
  createAiFoldersBtn: document.getElementById('createAiFoldersBtn'),
  chooseAiFoldersBtn: document.getElementById('chooseAiFoldersBtn'),
  aiFoldersGrid: document.getElementById('aiFoldersGrid'),
  aiLearnMoreBtn: document.getElementById('aiLearnMoreBtn'),
  aiInfoModal: document.getElementById('aiInfoModal'),
  closeAiInfoBtn: document.getElementById('closeAiInfoBtn'),
  okAiInfoBtn: document.getElementById('okAiInfoBtn'),
  consultSkillPreview: document.getElementById('consultSkillPreview'),
  reviewSkillPreview: document.getElementById('reviewSkillPreview'),
  copyConsultSkillBtn: document.getElementById('copyConsultSkillBtn'),
  copyReviewSkillBtn: document.getElementById('copyReviewSkillBtn'),

  // Onboarding DOM
  onboardingModal: document.getElementById('onboardingModal'),
  onbStepIndicator: document.getElementById('onbStepIndicator'),
  onbSkipAllBtn: document.getElementById('onbSkipAllBtn'),
  onbStep1: document.getElementById('onbStep1'),
  onbStep2: document.getElementById('onbStep2'),
  onbNotesDirInput: document.getElementById('onbNotesDirInput'),
  onbBrowseDirBtn: document.getElementById('onbBrowseDirBtn'),
  onbShortcutInput: document.getElementById('onbShortcutInput'),
  onbAiInitialChoices: document.getElementById('onbAiInitialChoices'),
  onbEnableAiBtn: document.getElementById('onbEnableAiBtn'),
  onbSkipAiBtn: document.getElementById('onbSkipAiBtn'),
  onbAiSetupFlow: document.getElementById('onbAiSetupFlow'),
  onbFoldersChoice: document.getElementById('onbFoldersChoice'),
  onbRootPreview: document.getElementById('onbRootPreview'),
  onbCreateAiFoldersBtn: document.getElementById('onbCreateAiFoldersBtn'),
  onbChooseAiFoldersBtn: document.getElementById('onbChooseAiFoldersBtn'),
  onbCustomFoldersRow: document.getElementById('onbCustomFoldersRow'),
  onbTopicsInput: document.getElementById('onbTopicsInput'),
  onbArchiveInput: document.getElementById('onbArchiveInput'),
  onbPromptsReadyBox: document.getElementById('onbPromptsReadyBox'),
  onbCopyConsultBtn: document.getElementById('onbCopyConsultBtn'),
  onbCopyReviewBtn: document.getElementById('onbCopyReviewBtn'),
  onbBackBtn: document.getElementById('onbBackBtn'),
  onbNextBtn: document.getElementById('onbNextBtn'),
  onbFinishBtn: document.getElementById('onbFinishBtn'),

  // Updater DOM
  updateBanner: document.getElementById('updateBanner'),
  updateVersionTag: document.getElementById('updateVersionTag'),
  updateDownloadBtn: document.getElementById('updateDownloadBtn'),
  updateDismissBtn: document.getElementById('updateDismissBtn'),
  autoCheckUpdatesCheckbox: document.getElementById('autoCheckUpdatesCheckbox'),
  launchAtStartupCheckbox: document.getElementById('launchAtStartupCheckbox'),
  manualCheckUpdateBtn: document.getElementById('manualCheckUpdateBtn'),
  updateCheckStatus: document.getElementById('updateCheckStatus'),
  currentAppVersionLabel: document.getElementById('currentAppVersionLabel'),

  // Shortcuts & Confirm Modals DOM
  shortcutsBtn: document.getElementById('shortcutsBtn'),
  shortcutsModal: document.getElementById('shortcutsModal'),
  closeShortcutsBtn: document.getElementById('closeShortcutsBtn'),
  confirmModal: document.getElementById('confirmModal'),
  confirmModalTitle: document.getElementById('confirmModalTitle'),
  confirmModalMessage: document.getElementById('confirmModalMessage'),
  confirmCancelBtn: document.getElementById('confirmCancelBtn'),
  confirmOkBtn: document.getElementById('confirmOkBtn')
};

// ----------------------------------------------------
// Tag Colors & Palette (Persistent, Harmonious & High-Contrast)
// ----------------------------------------------------
export const TAG_PALETTE_DARK = [
  { bg: 'rgba(13, 148, 136, 0.30)', text: '#5eead4', border: 'rgba(45, 212, 191, 0.75)' }, // Teal
  { bg: 'rgba(249, 115, 22, 0.30)', text: '#fed7aa', border: 'rgba(251, 146, 60, 0.75)' }, // Orange
  { bg: 'rgba(99, 102, 241, 0.30)', text: '#c7d2fe', border: 'rgba(165, 180, 252, 0.75)' }, // Indigo / Iris
  { bg: 'rgba(236, 72, 153, 0.30)', text: '#fbcfe8', border: 'rgba(244, 114, 182, 0.75)' }, // Pink
  { bg: 'rgba(168, 85, 247, 0.30)', text: '#e9d5ff', border: 'rgba(192, 132, 252, 0.75)' }, // Purple
  { bg: 'rgba(14, 165, 233, 0.30)', text: '#bae6fd', border: 'rgba(56, 189, 248, 0.75)' }, // Sky
  { bg: 'rgba(234, 179, 8, 0.30)',  text: '#fef08a', border: 'rgba(253, 224, 71, 0.75)' }, // Amber
  { bg: 'rgba(239, 68, 68, 0.30)',  text: '#fecaca', border: 'rgba(248, 113, 113, 0.75)' }, // Coral Red
  { bg: 'rgba(16, 185, 129, 0.30)', text: '#a7f3d0', border: 'rgba(52, 211, 153, 0.75)' }  // Mint
];

export const TAG_PALETTE_LIGHT = [
  { bg: 'rgba(13, 148, 136, 0.15)', text: '#0f766e', border: 'rgba(13, 148, 136, 0.45)' }, // Teal
  { bg: 'rgba(249, 115, 22, 0.15)', text: '#c2410c', border: 'rgba(249, 115, 22, 0.45)' }, // Orange
  { bg: 'rgba(99, 102, 241, 0.15)', text: '#3730a3', border: 'rgba(99, 102, 241, 0.45)' }, // Indigo / Iris
  { bg: 'rgba(236, 72, 153, 0.15)', text: '#9d174d', border: 'rgba(236, 72, 153, 0.45)' }, // Pink
  { bg: 'rgba(168, 85, 247, 0.15)', text: '#6b21a8', border: 'rgba(168, 85, 247, 0.45)' }, // Purple
  { bg: 'rgba(14, 165, 233, 0.15)', text: '#0369a1', border: 'rgba(14, 165, 233, 0.45)' }, // Sky
  { bg: 'rgba(234, 179, 8, 0.18)',  text: '#854d0e', border: 'rgba(217, 119, 6, 0.45)' }, // Amber
  { bg: 'rgba(239, 68, 68, 0.15)',  text: '#991b1b', border: 'rgba(239, 68, 68, 0.45)' }, // Coral Red
  { bg: 'rgba(16, 185, 129, 0.15)', text: '#065f46', border: 'rgba(16, 185, 129, 0.45)' }  // Mint
];

export function isCurrentThemeLight() {
  return Boolean(document.body && document.body.classList.contains('theme-light'));
}

export function getTagColorIndex(tag) {
  if (!tag) return 0;
  const clean = tag.toLowerCase().trim();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = ((hash << 5) - hash) + clean.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % TAG_PALETTE_DARK.length;
}

export function getTagColors(tag) {
  const index = getTagColorIndex(tag);
  const palette = isCurrentThemeLight() ? TAG_PALETTE_LIGHT : TAG_PALETTE_DARK;
  return palette[index];
}

const MONTH_ABBR_FR = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];

export function formatYYMMDDToHuman(yymmdd) {
  if (!yymmdd || yymmdd.length !== 6) return yymmdd;
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = parseInt(yymmdd.slice(2, 4), 10) - 1;
  const dd = parseInt(yymmdd.slice(4, 6), 10);
  const year = 2000 + yy;
  return `${dd} ${MONTH_ABBR_FR[mm] || ''} ${year}`;
}

const TAG_REGEX = /(?:^|\s)#([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;

export function extractTagsFromText(text) {
  if (!text) return [];
  const tags = new Set();
  TAG_REGEX.lastIndex = 0;
  let match;
  while ((match = TAG_REGEX.exec(text)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  return Array.from(tags).sort();
}

export function getYYMMDD() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

export function getNowFormattedTime() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function sanitizeFilename(name) {
  return (name || '').replace(/[\\/:*?"<>|]/g, '-').trim();
}

export function formatDisplayTitle(filenameOrTitle) {
  if (!filenameOrTitle) return '';
  const base = filenameOrTitle.replace(/\.md$/, '');
  return base.replace(/^(\d{6})\s+(\d{2})-(\d{2})$/, '$1 $2:$3');
}

export function joinSubpath(baseDir, subPath) {
  if (!baseDir) return subPath || '';
  const trimmedBase = baseDir.trim().replace(/[\\/]+$/, '');
  const sep = trimmedBase.includes('/') && !trimmedBase.includes('\\') ? '/' : '\\';
  const trimmedSub = (subPath || '').trim().replace(/^[\\/]+/, '');
  return trimmedSub ? `${trimmedBase}${sep}${trimmedSub}` : trimmedBase;
}

export function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatDate(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();

  const pad = (n) => String(n).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  if (isToday) {
    return `Aujourd'hui à ${time}`;
  }
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} à ${time}`;
}

export function decorateNoteForSearch(note) {
  if (!note) return note;
  note._searchTitle = (note.title || '').toLowerCase();
  note._searchContent = (note.content || '').toLowerCase();
  return note;
}

export function setStatus(statusState, message) {
  if (!dom.saveStatusIndicator) return;
  dom.saveStatusIndicator.classList.remove('saving', 'ready', 'error');
  if (statusState === 'saving') {
    dom.saveStatusIndicator.classList.add('saving');
    dom.saveStatusIndicator.title = message || 'Enregistrement en cours...';
  } else if (statusState === 'ready') {
    dom.saveStatusIndicator.classList.add('ready');
    if (message === 'Sauvegardé') {
      state.lastSaveTimestamp = new Date();
      const timeStr = state.lastSaveTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      dom.saveStatusIndicator.title = `Sauvegardé à ${timeStr}`;
    } else if (state.lastSaveTimestamp && !message) {
      const timeStr = state.lastSaveTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      dom.saveStatusIndicator.title = `Sauvegardé à ${timeStr}`;
    } else {
      dom.saveStatusIndicator.title = message || 'Prêt';
    }
  } else {
    dom.saveStatusIndicator.classList.add('error');
    dom.saveStatusIndicator.title = message || 'Erreur de sauvegarde';
  }
}

export function showInAppConfirm(title, message) {
  return new Promise((resolve) => {
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalMessage.textContent = message;
    dom.confirmModal.classList.remove('hidden');
    state.pendingConfirmResolve = resolve;
  });
}

export function resolveConfirmModal(accepted) {
  if (!dom.confirmModal) return;
  dom.confirmModal.classList.add('hidden');
  if (state.pendingConfirmResolve) {
    const resolve = state.pendingConfirmResolve;
    state.pendingConfirmResolve = null;
    resolve(Boolean(accepted));
  }
}

if (dom.confirmCancelBtn) {
  dom.confirmCancelBtn.addEventListener('click', () => resolveConfirmModal(false));
}
if (dom.confirmOkBtn) {
  dom.confirmOkBtn.addEventListener('click', () => resolveConfirmModal(true));
}
