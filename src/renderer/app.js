// Nvoke - Renderer Application Logic

let activeNote = {
  filename: null,
  content: '',
  title: '',
  tags: [],
  isUnsavedNewNote: true,
  isDirty: false,
  updatedAt: 0
};
let isSavingNow = false;

let allNotes = [];
let currentFilteredNotes = [];
let selectedNoteIndex = -1;
let selectedTag = '';

// View 3 Todos State
let allTodos = [];
let currentFilteredTodos = [];
let selectedTodoIndex = -1;
let activeTodoFilter = 'pending'; // 'pending' | 'all' | 'done'
let todosSearchQuery = '';

let currentView = 'editor'; // 'editor' | 'explorer' | 'todos'
let saveTimeout = null;
let appConfig = null;
let pendingConfirmResolve = null;

// DOM Elements
const editor = document.getElementById('editor');
const editorBackdrop = document.getElementById('editorBackdrop');
const viewEditor = document.getElementById('viewEditor');
const viewExplorer = document.getElementById('viewExplorer');
const viewTodos = document.getElementById('viewTodos');
const tabWriteBtn = document.getElementById('tabWriteBtn');
const tabExploreBtn = document.getElementById('tabExploreBtn');
const tabTodosBtn = document.getElementById('tabTodosBtn');
const tabPinnedBtn = document.getElementById('tabPinnedBtn');
const tabPinnedLabel = document.getElementById('tabPinnedLabel');
const newNoteBtn = document.getElementById('newNoteBtn');
const companionModeBtn = document.getElementById('companionModeBtn');
const lockBtn = document.getElementById('lockBtn');
const lockIconClosed = document.getElementById('lockIconClosed');
const lockIconOpen = document.getElementById('lockIconOpen');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeIconDark = document.getElementById('themeIconDark');
const themeIconLight = document.getElementById('themeIconLight');
const headerOpenFolderBtn = document.getElementById('headerOpenFolderBtn');
const settingsBtn = document.getElementById('settingsBtn');
const hideBtn = document.getElementById('hideBtn');
const notesCountBadge = document.getElementById('notesCountBadge');
const todosCountBadge = document.getElementById('todosCountBadge');
const saveStatusIndicator = document.getElementById('saveStatusIndicator');
const activeTagsContainer = document.getElementById('activeTagsContainer');

// View 3: Todos Split DOM Elements
const todosSearchInput = document.getElementById('todosSearchInput');
const clearTodosSearchBtn = document.getElementById('clearTodosSearchBtn');
const todosFilterPending = document.getElementById('todosFilterPending');
const todosFilterAll = document.getElementById('todosFilterAll');
const todosFilterDone = document.getElementById('todosFilterDone');
const todosPendingBadge = document.getElementById('todosPendingBadge');
const todosTotalBadge = document.getElementById('todosTotalBadge');
const todosDoneBadge = document.getElementById('todosDoneBadge');
const todosListContainer = document.getElementById('todosListContainer');
const contextNoteTitle = document.getElementById('contextNoteTitle');
const contextNoteDate = document.getElementById('contextNoteDate');
const contextPinNoteBtn = document.getElementById('contextPinNoteBtn');
const openTodoInEditorBtn = document.getElementById('openTodoInEditorBtn');
const todosContextContent = document.getElementById('todosContextContent');

// Title DOM
const noteTitleInput = document.getElementById('noteTitleInput');

// Slash Commands Autocomplete Menu DOM
const slashMenu = document.getElementById('slashMenu');
const slashMenuList = document.getElementById('slashMenuList');

// Meeting Autocomplete Menu ($) DOM
const meetingMenu = document.getElementById('meetingMenu');
const meetingMenuList = document.getElementById('meetingMenuList');
const meetingMenuSubtitle = document.getElementById('meetingMenuSubtitle');

// Explorer DOM
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const tagsFilterList = document.getElementById('tagsFilterList');
const notesList = document.getElementById('notesList');
const backToWriteBtn = document.getElementById('backToWriteBtn');

// Settings DOM
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const cancelSettingsBtn = document.getElementById('cancelSettingsBtn');
const settingsSectionTitle = document.getElementById('settingsSectionTitle');
const settingsSectionDesc = document.getElementById('settingsSectionDesc');
const aiIntegrationDisabledHint = document.getElementById('aiIntegrationDisabledHint');
const shortcutInput = document.getElementById('shortcutInput');
const notesDirInput = document.getElementById('notesDirInput');
const browseNotesDirBtn = document.getElementById('browseNotesDirBtn');
const openNotesDirBtn = document.getElementById('openNotesDirBtn');
const alwaysOnTopCheckbox = document.getElementById('alwaysOnTopCheckbox');
const hideOnBlurCheckbox = document.getElementById('hideOnBlurCheckbox');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const calendarIcsUrlInput = document.getElementById('calendarIcsUrlInput');
const calendarExcludedTermsInput = document.getElementById('calendarExcludedTermsInput');
const testCalendarBtn = document.getElementById('testCalendarBtn');
const testCalendarStatus = document.getElementById('testCalendarStatus');

// Obsidian & AI Integration DOM
const obsidianIntegrationCheckbox = document.getElementById('obsidianIntegrationCheckbox');
const normalStorageContainer = document.getElementById('normalStorageContainer');
const obsidianStorageContainer = document.getElementById('obsidianStorageContainer');
const obsidianVaultInput = document.getElementById('obsidianVaultInput');
const browseObsidianVaultBtn = document.getElementById('browseObsidianVaultBtn');
const openObsidianVaultBtn = document.getElementById('openObsidianVaultBtn');
const obsidianSasPathPreview = document.getElementById('obsidianSasPathPreview');
const obsidianProjectsInput = document.getElementById('obsidianProjectsInput');
const obsidianArchivesInput = document.getElementById('obsidianArchivesInput');
const aiIntegrationSection = document.getElementById('aiIntegrationSection');
const aiSetupChoiceBox = document.getElementById('aiSetupChoiceBox');
const createAiFoldersBtn = document.getElementById('createAiFoldersBtn');
const chooseAiFoldersBtn = document.getElementById('chooseAiFoldersBtn');
const aiFoldersGrid = document.getElementById('aiFoldersGrid');
const aiLearnMoreBtn = document.getElementById('aiLearnMoreBtn');
const aiInfoModal = document.getElementById('aiInfoModal');
const closeAiInfoBtn = document.getElementById('closeAiInfoBtn');
const okAiInfoBtn = document.getElementById('okAiInfoBtn');
const consultSkillPreview = document.getElementById('consultSkillPreview');
const reviewSkillPreview = document.getElementById('reviewSkillPreview');
const copyConsultSkillBtn = document.getElementById('copyConsultSkillBtn');
const copyReviewSkillBtn = document.getElementById('copyReviewSkillBtn');

// Onboarding DOM
const onboardingModal = document.getElementById('onboardingModal');
const onbStepIndicator = document.getElementById('onbStepIndicator');
const onbSkipAllBtn = document.getElementById('onbSkipAllBtn');
const onbStep1 = document.getElementById('onbStep1');
const onbStep2 = document.getElementById('onbStep2');
const onbNotesDirInput = document.getElementById('onbNotesDirInput');
const onbBrowseDirBtn = document.getElementById('onbBrowseDirBtn');
const onbShortcutInput = document.getElementById('onbShortcutInput');
const onbAiInitialChoices = document.getElementById('onbAiInitialChoices');
const onbEnableAiBtn = document.getElementById('onbEnableAiBtn');
const onbSkipAiBtn = document.getElementById('onbSkipAiBtn');
const onbAiSetupFlow = document.getElementById('onbAiSetupFlow');
const onbFoldersChoice = document.getElementById('onbFoldersChoice');
const onbRootPreview = document.getElementById('onbRootPreview');
const onbCreateAiFoldersBtn = document.getElementById('onbCreateAiFoldersBtn');
const onbChooseAiFoldersBtn = document.getElementById('onbChooseAiFoldersBtn');
const onbCustomFoldersRow = document.getElementById('onbCustomFoldersRow');
const onbTopicsInput = document.getElementById('onbTopicsInput');
const onbArchiveInput = document.getElementById('onbArchiveInput');
const onbPromptsReadyBox = document.getElementById('onbPromptsReadyBox');
const onbCopyConsultBtn = document.getElementById('onbCopyConsultBtn');
const onbCopyReviewBtn = document.getElementById('onbCopyReviewBtn');
const onbBackBtn = document.getElementById('onbBackBtn');
const onbNextBtn = document.getElementById('onbNextBtn');
const onbFinishBtn = document.getElementById('onbFinishBtn');

// Updater DOM
const updateBanner = document.getElementById('updateBanner');
const updateVersionTag = document.getElementById('updateVersionTag');
const updateDownloadBtn = document.getElementById('updateDownloadBtn');
const updateDismissBtn = document.getElementById('updateDismissBtn');
const autoCheckUpdatesCheckbox = document.getElementById('autoCheckUpdatesCheckbox');
const manualCheckUpdateBtn = document.getElementById('manualCheckUpdateBtn');
const updateCheckStatus = document.getElementById('updateCheckStatus');
const currentAppVersionLabel = document.getElementById('currentAppVersionLabel');

// Shortcuts Modal DOM
const shortcutsBtn = document.getElementById('shortcutsBtn');
const shortcutsModal = document.getElementById('shortcutsModal');
const closeShortcutsBtn = document.getElementById('closeShortcutsBtn');

// Confirm Dialog DOM
const confirmModal = document.getElementById('confirmModal');
const confirmModalTitle = document.getElementById('confirmModalTitle');
const confirmModalMessage = document.getElementById('confirmModalMessage');
const confirmCancelBtn = document.getElementById('confirmCancelBtn');
const confirmOkBtn = document.getElementById('confirmOkBtn');

// ----------------------------------------------------
// Tag Colors & Palette (Persistent, Harmonious & High-Contrast)
// ----------------------------------------------------
const TAG_PALETTE_DARK = [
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

const TAG_PALETTE_LIGHT = [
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

function isCurrentThemeLight() {
  return Boolean(document.body && document.body.classList.contains('theme-light'));
}

function getTagColorIndex(tag) {
  if (!tag) return 0;
  const clean = tag.toLowerCase().trim();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = ((hash << 5) - hash) + clean.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % TAG_PALETTE_DARK.length;
}

function getTagColors(tag) {
  const index = getTagColorIndex(tag);
  const palette = isCurrentThemeLight() ? TAG_PALETTE_LIGHT : TAG_PALETTE_DARK;
  return palette[index];
}

function formatYYMMDDToHuman(yymmdd) {
  if (!yymmdd || yymmdd.length !== 6) return yymmdd;
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = parseInt(yymmdd.slice(2, 4), 10) - 1;
  const dd = parseInt(yymmdd.slice(4, 6), 10);
  const year = 2000 + yy;
  const monthNames = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
  return `${dd} ${monthNames[mm] || ''} ${year}`;
}

// ----------------------------------------------------
// Formatting & Tag Extraction Helpers
// ----------------------------------------------------
const TAG_REGEX = /(?:^|\s)#([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;

function extractTagsFromText(text) {
  if (!text) return [];
  const tags = new Set();
  let match;
  while ((match = TAG_REGEX.exec(text)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  return Array.from(tags).sort();
}

function getYYMMDD() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function sanitizeFilename(name) {
  return (name || '').replace(/[\\/:*?"<>|]/g, '-').trim();
}

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(timestamp) {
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

// ----------------------------------------------------
// Custom In-App Confirm Dialog (Won't trigger OS blur)
// ----------------------------------------------------
function showInAppConfirm(title, message) {
  return new Promise((resolve) => {
    confirmModalTitle.textContent = title;
    confirmModalMessage.textContent = message;
    confirmModal.classList.remove('hidden');
    pendingConfirmResolve = resolve;
  });
}

confirmCancelBtn.addEventListener('click', () => {
  confirmModal.classList.add('hidden');
  if (pendingConfirmResolve) {
    pendingConfirmResolve(false);
    pendingConfirmResolve = null;
  }
});

confirmOkBtn.addEventListener('click', () => {
  confirmModal.classList.add('hidden');
  if (pendingConfirmResolve) {
    pendingConfirmResolve(true);
    pendingConfirmResolve = null;
  }
});

// ----------------------------------------------------
// Markdown & Tags HTML Formatter (Unified Single Parser)
// ----------------------------------------------------
function formatInlineElements(text) {
  let safe = escapeHtml(text);

  // Markdown image: ![alt](images/img_xxx.png)
  safe = safe.replace(/!\[(.*?)\]\((.*?)\)/g, (_match, alt) => {
    const label = alt || 'image';
    return `<span class="md-image-tag">🖼️ ![${label}]</span>`;
  });

  // Markdown bold + italic: ***text*** or ___text___
  safe = safe.replace(/\*\*\*(.*?)\*\*\*/g, '<strong class="md-bold md-bold-italic"><em class="md-italic">***$1***</em></strong>');
  safe = safe.replace(/___(.*?)___/g, '<strong class="md-bold md-bold-italic"><em class="md-italic">___$1___</em></strong>');

  // Markdown bold: **text**
  safe = safe.replace(/\*\*(.*?)\*\*/g, '<strong class="md-bold">**$1**</strong>');

  // Markdown italic: *text* (excluding bold)
  safe = safe.replace(/(^|[^*])\*([^*]+)\*([^*]|$)/g, '$1<em class="md-italic">*$2*</em>$3');

  // Markdown underline: <u>text</u> or __text__
  safe = safe.replace(/&lt;u&gt;(.*?)&lt;\/u&gt;/g, '<span class="md-underline">&lt;u&gt;$1&lt;/u&gt;</span>');
  safe = safe.replace(/__(.*?)__/g, '<span class="md-underline">__$1__</span>');

  // Markdown inline code: `code`
  safe = safe.replace(/`([^`]+)`/g, '<code class="md-code">`$1`</code>');

  // Tags with colorful pills: #tag
  safe = safe.replace(/(^|\s)#([a-zA-Z0-9_\-\u00C0-\u017F]+)/g, (_match, prefix, tagName) => {
    const colorIdx = getTagColorIndex(tagName);
    const colors = getTagColors(tagName);
    return `${prefix}<span class="tag-highlight tag-color-${colorIdx}" contenteditable="false" style="background:${colors.bg}; color:${colors.text}; border-color:${colors.border};">#${tagName}</span>`;
  });

  // Mentions with colorful underline: @person
  safe = safe.replace(/(^|\s)@([a-zA-Z0-9_\-\u00C0-\u017F]+)/g, (_match, prefix, mentionName) => {
    const colorIdx = getTagColorIndex(mentionName);
    return `${prefix}<span class="mention-highlight mention-color-${colorIdx}" contenteditable="false">@${mentionName}</span>`;
  });

  // Meeting tags with stylish pill: $MeetingName
  safe = safe.replace(/(^|\s)\$([a-zA-Z0-9_\-\u00C0-\u017F]+)/g, (_match, prefix, meetingName) => {
    return `${prefix}<span class="meeting-tag-highlight" contenteditable="false">$${meetingName}</span>`;
  });

  return safe;
}

// ----------------------------------------------------
// Markdown Table Helpers
// ----------------------------------------------------
function isTableSeparatorLine(str) {
  if (!str) return false;
  const trimmed = str.trim();
  return /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$/.test(trimmed);
}

function isTableRowLine(str) {
  if (!str) return false;
  const trimmed = str.trim();
  if (!trimmed.includes('|')) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('```') || trimmed.startsWith('>')) return false;
  return true;
}

function formatTableRowContent(line, isHeader, isSeparator) {
  const leadIndent = (line.match(/^(\s*)/) || [''])[0];
  const trailIndent = (line.match(/(\s*)$/) || [''])[0];
  const trimmed = line.trim();
  const hasLeadingPipe = trimmed.startsWith('|');
  const hasTrailingPipe = trimmed.endsWith('|');
  const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const cells = inner.split(/(?<!\\)\|/);

  let formattedCells;
  if (isSeparator) {
    formattedCells = cells.map((cell) => {
      const match = cell.match(/^(\s*)(.*?)(\s*)$/);
      const lead = match ? match[1] : '';
      const core = match ? match[2] : cell;
      const trail = match ? match[3] : '';
      return `${lead}<span class="md-table-sep-segment">${escapeHtml(core)}</span>${trail}`;
    });
  } else {
    formattedCells = cells.map((cell) => {
      const match = cell.match(/^(\s*)(.*?)(\s*)$/);
      const lead = match ? match[1] : '';
      const core = match ? match[2] : cell;
      const trail = match ? match[3] : '';
      const cellClass = isHeader ? 'md-table-cell md-table-header-cell' : 'md-table-cell md-table-data-cell';
      return `${lead}<span class="${cellClass}">${formatInlineElements(core)}</span>${trail}`;
    });
  }

  const prefix = hasLeadingPipe ? '<span class="md-table-pipe">|</span>' : '';
  const suffix = hasTrailingPipe ? '<span class="md-table-pipe">|</span>' : '';
  return leadIndent + prefix + formattedCells.join('<span class="md-table-pipe">|</span>') + suffix + trailIndent;
}

function padMarkdownTable(tableLines) {
  if (!tableLines || tableLines.length < 2) return tableLines;

  const parsedRows = tableLines.map((line, idx) => {
    const trimmed = line.trim();
    const hasLeadingPipe = trimmed.startsWith('|');
    const hasTrailingPipe = trimmed.endsWith('|');
    const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '');
    const rawCells = inner.split(/(?<!\\)\|/).map(c => c.trim());
    return {
      raw: line,
      isSep: idx === 1,
      cells: rawCells,
      hasLeadingPipe,
      hasTrailingPipe
    };
  });

  const colCount = Math.max(...parsedRows.map(r => r.cells.length));
  if (colCount <= 0) return tableLines;

  const alignments = [];
  const sepRow = parsedRows[1];
  for (let c = 0; c < colCount; c++) {
    const sepCell = (sepRow && sepRow.cells[c]) || '';
    const startColon = sepCell.startsWith(':');
    const endColon = sepCell.endsWith(':');
    if (startColon && endColon) alignments.push('center');
    else if (endColon) alignments.push('right');
    else alignments.push('left');
  }

  const colWidths = new Array(colCount).fill(3);
  parsedRows.forEach((row) => {
    row.cells.forEach((cell, colIdx) => {
      if (row.isSep) {
        const clean = cell.replace(/:/g, '');
        colWidths[colIdx] = Math.max(colWidths[colIdx], clean.length, 3);
      } else {
        colWidths[colIdx] = Math.max(colWidths[colIdx], cell.length);
      }
    });
  });

  return parsedRows.map((row) => {
    const formattedCells = [];
    for (let c = 0; c < colCount; c++) {
      const cell = row.cells[c] || '';
      const targetWidth = colWidths[c];
      const align = alignments[c] || 'left';

      if (row.isSep) {
        const startColon = align === 'center' || (align === 'left' && cell.startsWith(':'));
        const endColon = align === 'center' || align === 'right';
        let dashesCount = targetWidth - (startColon ? 1 : 0) - (endColon ? 1 : 0);
        if (dashesCount < 1) dashesCount = 1;
        const dashes = '-'.repeat(dashesCount);
        const sepStr = (startColon ? ':' : '') + dashes + (endColon ? ':' : '');
        formattedCells.push(` ${sepStr} `);
      } else {
        const diff = Math.max(0, targetWidth - cell.length);
        let padded = cell;
        if (align === 'right') {
          padded = ' '.repeat(diff) + cell;
        } else if (align === 'center') {
          const left = Math.floor(diff / 2);
          const right = diff - left;
          padded = ' '.repeat(left) + cell + ' '.repeat(right);
        } else {
          padded = cell + ' '.repeat(diff);
        }
        formattedCells.push(` ${padded} `);
      }
    }

    return `|${formattedCells.join('|')}|`;
  });
}

function formatMarkdownTables(text) {
  if (!text || !text.includes('|')) return text;
  const lines = text.split(/\r?\n/);
  const resultLines = [];
  let i = 0;
  let inCode = false;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      resultLines.push(line);
      i++;
      continue;
    }

    if (inCode) {
      resultLines.push(line);
      i++;
      continue;
    }

    if (isTableRowLine(line) && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headerIdx = i;
      const sepIdx = i + 1;
      let endIdx = sepIdx;
      while (endIdx + 1 < lines.length && isTableRowLine(lines[endIdx + 1])) {
        endIdx++;
      }

      const tableLines = lines.slice(headerIdx, endIdx + 1);
      const padded = padMarkdownTable(tableLines);
      resultLines.push(...padded);
      i = endIdx + 1;
      continue;
    }

    resultLines.push(line);
    i++;
  }

  return resultLines.join('\n');
}

// Unified line-by-line Markdown parser used for both Editor Backdrop and Todo Context Preview
function parseNoteMarkdownLines(text, { forBackdrop = false } = {}) {
  if (!text) return [];
  const lines = text.split(/\r?\n/);
  const result = [];
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check code fence ```
    if (line.trim().startsWith('```')) {
      const fenceHtml = `<span class="md-code-fence">${escapeHtml(line)}</span>`;
      const cls = !inCodeBlock
        ? 'md-code-block-line md-code-block-start'
        : 'md-code-block-line md-code-block-end';
      inCodeBlock = !inCodeBlock;
      result.push({
        lineIndex: i,
        raw: line,
        html: fenceHtml,
        className: cls,
        backdropHtml: `<div class="${cls}">${fenceHtml}</div>`
      });
      continue;
    }

    if (inCodeBlock) {
      const innerContent = line ? escapeHtml(line) : (forBackdrop ? '<br>' : '&nbsp;');
      const codeHtml = `<span class="md-code-text">${innerContent}</span>`;
      const cls = 'md-code-block-line md-code-block-content';
      result.push({
        lineIndex: i,
        raw: line,
        html: codeHtml,
        className: cls,
        backdropHtml: `<div class="${cls}">${codeHtml}</div>`
      });
      continue;
    }

    // Image on its own line: ![alt](images/img_xxx.png)
    const imgBlockMatch = line.trim().match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgBlockMatch) {
      const alt = imgBlockMatch[1] || 'image';
      const src = imgBlockMatch[2];
      let resolvedSrc = src;
      if (!src.startsWith('http') && !src.startsWith('data:') && !src.startsWith('safe-notes:')) {
        const cleanRel = src.replace(/^\/+/, '');
        resolvedSrc = `safe-notes://note/${cleanRel}`;
      }

      // Count consecutive empty lines reserved for this image
      let emptyCount = 0;
      const startLine = i;
      while (i + 1 < lines.length && lines[i + 1].trim() === '') {
        emptyCount++;
        i++;
      }

      const lineCount = 1 + emptyCount;
      const heightPx = lineCount * 24;
      const safeAlt = escapeHtml(alt);
      const previewWrapperHtml = `<div class="md-image-preview-wrapper"><img src="${resolvedSrc}" alt="${safeAlt}" class="md-image-thumb" /><span class="md-image-caption">🖼️ ${safeAlt}</span></div>`;

      result.push({
        lineIndex: startLine,
        lineCount,
        raw: line,
        html: `<div class="md-image-box">${previewWrapperHtml}</div>`,
        className: 'md-image-line',
        backdropHtml: `<div style="height: ${heightPx}px; min-height: ${heightPx}px; line-height: 0; box-sizing: border-box; margin: 0; padding: 0;"><div class="md-image-box" style="height: ${heightPx}px;" data-line-start="${startLine}" data-empty-count="${emptyCount}" data-line-count="${lineCount}">${previewWrapperHtml}<div class="md-image-resize-handle" title="Glisser pour redimensionner (${lineCount} lignes)"><span class="resize-handle-bar"></span></div></div></div>`
      });
      continue;
    }

    // Markdown Table (Header followed by separator row)
    if (!inCodeBlock && isTableRowLine(line) && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headerIdx = i;
      const sepIdx = i + 1;
      let endIdx = sepIdx;
      while (endIdx + 1 < lines.length && isTableRowLine(lines[endIdx + 1])) {
        endIdx++;
      }

      for (let k = headerIdx; k <= endIdx; k++) {
        const curLine = lines[k];
        const isHeader = k === headerIdx;
        const isSep = k === sepIdx;
        const isData = !isHeader && !isSep;
        const isFirst = k === headerIdx;
        const isLast = k === endIdx;
        const dataRowIdx = isData ? k - sepIdx - 1 : 0;
        const isEven = isData && (dataRowIdx % 2 === 0);

        let rowCls = 'md-table-line';
        if (isHeader) rowCls += ' md-table-header';
        else if (isSep) rowCls += ' md-table-separator';
        else if (isData) rowCls += ` md-table-data ${isEven ? 'md-table-row-even' : 'md-table-row-odd'}`;
        if (isFirst) rowCls += ' md-table-first';
        if (isLast) rowCls += ' md-table-last';

        const rowHtml = formatTableRowContent(curLine, isHeader, isSep);

        result.push({
          lineIndex: k,
          raw: curLine,
          html: rowHtml,
          className: rowCls,
          backdropHtml: `<div class="${rowCls}">${rowHtml}</div>`
        });
      }

      i = endIdx;
      continue;
    }

    // Headings H1 - H4
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const hashes = headingMatch[1];
      const level = hashes.length;
      const cls = `md-h${level}`;
      const inner = `${hashes} ${formatInlineElements(headingMatch[2])}`;
      result.push({
        lineIndex: i,
        raw: line,
        html: inner,
        className: cls,
        backdropHtml: `<div class="${cls}">${inner}</div>`
      });
      continue;
    }

    // Todo / Task item: - [ ] or * [ ] with round checkbox and optional YYMMDD date pill
    const todoMatch = line.match(/^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/);
    if (todoMatch) {
      const indentSpaces = todoMatch[1].replace(/\t/g, '  ').length;
      const level = Math.min(4, Math.max(1, Math.floor(indentSpaces / 2) + 1));
      const isChecked = todoMatch[4].toLowerCase() === 'x';
      const rest = todoMatch[5];

      // Check if task starts with a YYMMDD date (e.g. 261014)
      const dateMatch = rest.match(/^(\d{6})(\s+)(.*)$/) || rest.match(/^(\d{6})$/);
      let hasValidDate = false;
      let dateStr = '';
      let taskBody = rest;
      let datePrefixLen = 0;

      if (dateMatch) {
        const mm = parseInt(dateMatch[1].slice(2, 4), 10);
        const dd = parseInt(dateMatch[1].slice(4, 6), 10);
        if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
          hasValidDate = true;
          dateStr = dateMatch[1];
          taskBody = dateMatch[3] !== undefined ? dateMatch[3] : '';
          datePrefixLen = dateMatch[1].length + (dateMatch[2] ? dateMatch[2].length : 0);
        }
      }

      const indentText = escapeHtml(todoMatch[1]);
      const checkBtn = `<span class="md-todo-checkbox ${isChecked ? 'checked' : ''}" data-line-index="${i}" title="${isChecked ? 'Marquer comme non terminé' : 'Marquer comme terminé'}"><span class="todo-circle">${isChecked ? '✓' : ''}</span></span>`;

      let dateHtml = '';
      if (hasValidDate) {
        const humanDate = formatYYMMDDToHuman(dateStr);
        const pillTitle = forBackdrop ? `Échéance : ${humanDate} (cliquer pour modifier)` : `Échéance : ${humanDate}`;
        dateHtml = `<span class="md-todo-date-pill" data-line-index="${i}" data-date="${dateStr}" title="${pillTitle}">📅 ${humanDate}</span>`;
      } else {
        const calTitle = forBackdrop ? "Ajouter une date d'échéance (YYMMDD)" : 'Date';
        dateHtml = `<span class="md-todo-cal-trigger" data-line-index="${i}" title="${calTitle}">📅</span>`;
      }

      const prefixChars = (todoMatch[2] + todoMatch[3]).length + datePrefixLen;
      const widthStyle = forBackdrop
        ? `width: ${prefixChars}ch; min-width: ${prefixChars}ch; max-width: ${prefixChars}ch;`
        : `width: ${prefixChars}ch;`;
      const prefixWrap = `<span class="md-todo-prefix-wrap" style="${widthStyle}">${checkBtn}${dateHtml}</span>`;
      const contentHtml = `<span class="md-todo-text ${isChecked ? 'is-done' : ''}">${formatInlineElements(taskBody)}</span>`;
      const cls = `md-list-item md-todo-line md-list-level-${level} ${isChecked ? 'md-task-done' : ''}`;
      const inner = `${indentText}${prefixWrap}${contentHtml}`;

      result.push({
        lineIndex: i,
        raw: line,
        html: inner,
        className: cls,
        backdropHtml: `<div class="${cls}">${inner}</div>`
      });
      continue;
    }

    // Bullet list: - or * or + with native spaces indentation
    const bulletMatch = line.match(/^(\s*)([-*+]+)(\s+)(.*)$/);
    if (bulletMatch) {
      const indentSpaces = bulletMatch[1].replace(/\t/g, '  ').length;
      const extraDashes = Math.max(0, bulletMatch[2].length - 1);
      const level = Math.min(4, Math.max(1, Math.floor(indentSpaces / 2) + extraDashes + 1));
      const bulletText = escapeHtml(bulletMatch[1] + bulletMatch[2] + bulletMatch[3]);
      const cls = `md-list-item md-list-level-${level}`;
      const inner = `<span class="md-bullet">${bulletText}</span>${formatInlineElements(bulletMatch[4])}`;
      result.push({
        lineIndex: i,
        raw: line,
        html: inner,
        className: cls,
        backdropHtml: `<div class="${cls}">${inner}</div>`
      });
      continue;
    }

    // Numbered list: 1. text
    const numMatch = line.match(/^(\s*)(\d+\.)(\s+)(.*)$/);
    if (numMatch) {
      const indentSpaces = numMatch[1].replace(/\t/g, '  ').length;
      const level = Math.min(4, Math.max(1, Math.floor(indentSpaces / 2) + 1));
      const numText = escapeHtml(numMatch[1] + numMatch[2] + numMatch[3]);
      const cls = `md-list-item md-list-level-${level}`;
      const inner = `<span class="md-bullet">${numText}</span>${formatInlineElements(numMatch[4])}`;
      result.push({
        lineIndex: i,
        raw: line,
        html: inner,
        className: cls,
        backdropHtml: `<div class="${cls}">${inner}</div>`
      });
      continue;
    }

    // Agent instruction: @agent text
    const agentMatch = line.match(/^(\s*)(@agent\b)(\s*)(.*)$/i);
    if (agentMatch) {
      const prefixText = escapeHtml(agentMatch[1] + agentMatch[2] + agentMatch[3]);
      const cls = 'md-agent-line';
      const inner = `<span class="md-agent-prefix">${prefixText}</span><span class="md-agent-text">${formatInlineElements(agentMatch[4])}</span>`;
      result.push({
        lineIndex: i,
        raw: line,
        html: inner,
        className: cls,
        backdropHtml: `<div class="${cls}">${inner}</div>`
      });
      continue;
    }

    // Blockquote: > text
    const quoteMatch = line.match(/^(\s*)(>+)(\s*)(.*)$/);
    if (quoteMatch) {
      const prefixText = escapeHtml(quoteMatch[1] + quoteMatch[2] + quoteMatch[3]);
      const cls = 'md-quote-line';
      const inner = `<span class="md-quote-prefix">${prefixText}</span><span class="md-quote-text">${formatInlineElements(quoteMatch[4])}</span>`;
      result.push({
        lineIndex: i,
        raw: line,
        html: inner,
        className: cls,
        backdropHtml: `<div class="${cls}">${inner}</div>`
      });
      continue;
    }

    // Empty line
    if (!line) {
      result.push({
        lineIndex: i,
        raw: line,
        html: '&nbsp;',
        className: 'md-empty-line',
        backdropHtml: '<div class="md-empty-line"><br></div>'
      });
      continue;
    }

    // Regular line
    const regularHtml = formatInlineElements(line);
    result.push({
      lineIndex: i,
      raw: line,
      html: regularHtml,
      className: '',
      backdropHtml: `<div>${regularHtml}</div>`
    });
  }

  return result;
}

function formatMarkdownToHtml(markdownText) {
  if (!markdownText) return '';
  const parsed = parseNoteMarkdownLines(markdownText, { forBackdrop: true });
  return parsed.map(item => item.backdropHtml).join('');
}

// ----------------------------------------------------
// Markdown Textarea & Backdrop Helpers
// ----------------------------------------------------
function getEditorMarkdown() {
  return editor.value || '';
}

function updateBackdrop() {
  if (!editorBackdrop) return;
  const raw = editor.value || '';
  const html = formatMarkdownToHtml(raw);
  editorBackdrop.innerHTML = html;
  syncScroll();
}

function syncScroll() {
  if (!editorBackdrop) return;
  editorBackdrop.scrollTop = editor.scrollTop;
  editorBackdrop.scrollLeft = editor.scrollLeft;
}

function ensureImageReservedLines(text) {
  if (!text) return '';
  const lines = text.split(/\r?\n/);
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    result.push(lines[i]);
    const isImg = lines[i].trim().match(/^!\[(.*?)\]\((.*?)\)$/);
    if (isImg) {
      let emptyCount = 0;
      while (i + 1 < lines.length && lines[i + 1].trim() === '') {
        emptyCount++;
        result.push(lines[i + 1]);
        i++;
      }
      if (emptyCount === 0) {
        // Reserve 3 empty lines for default 4-line height miniature
        result.push('', '', '');
      }
    }
  }
  return result.join('\n');
}

function setEditorContent(text) {
  let normalized = ensureImageReservedLines(text || '');
  normalized = formatMarkdownTables(normalized);
  editor.value = normalized;
  updateBackdrop();
  updateActiveTagsPreview(normalized);
}

// Surround selection with markdown tokens (e.g. ** for bold, * for italic)
function surroundSelectionWith(tokenBefore, tokenAfter = tokenBefore) {
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const val = editor.value;
  const selectedText = val.substring(start, end);

  if (selectedText) {
    const replacement = `${tokenBefore}${selectedText}${tokenAfter}`;
    editor.setRangeText(replacement, start, end, 'select');
  } else {
    editor.setRangeText(`${tokenBefore}${tokenAfter}`, start, end, 'end');
    const newPos = start + tokenBefore.length;
    editor.setSelectionRange(newPos, newPos);
  }
  updateBackdrop();
  queueAutoSave();
}

// Insert text and place caret exactly inside target offset
function insertTextAtCaretAndMove(textToInsert, moveCursorBackwardChars = 0) {
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  editor.setRangeText(textToInsert, start, end, 'end');
  const newCaretPos = editor.selectionEnd - moveCursorBackwardChars;
  editor.setSelectionRange(newCaretPos, newCaretPos);
  updateBackdrop();
  queueAutoSave();
}

// ----------------------------------------------------
// Slash Commands Autocomplete Menu
// ----------------------------------------------------
const SLASH_COMMANDS = [
  { id: '/todo', label: '/todo', desc: 'Case à cocher interactive', icon: '☑️', insert: "\n- [ ] ", backChars: 0 },
  { id: '/quote', label: '/quote', desc: 'Citation / Bloc de texte', icon: '❝', insert: "\n> ", backChars: 0 },
  { id: '/agent', label: '/agent', desc: 'Instruction ou question pour ton agent I.A.', icon: '🤖', insert: "\n@agent ", backChars: 0 }
];

let slashMenuIndex = 0;
let isSlashMenuOpen = false;
let slashQuery = '';
let slashTriggerPos = -1;
let currentSlashMatches = [];

function checkSlashMenuTrigger() {
  const val = editor.value;
  const caret = editor.selectionStart;
  const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
  const lineBefore = val.slice(lineStart, caret);
  const match = lineBefore.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
  if (match) {
    slashQuery = match[1].toLowerCase();
    slashTriggerPos = caret - slashQuery.length - 1;
    renderSlashMenu();
  } else {
    hideSlashMenu();
  }
}

function updateSlashMenuSelection() {
  const items = slashMenuList.querySelectorAll('.slash-menu-item');
  items.forEach((item, idx) => {
    const isActive = idx === slashMenuIndex;
    item.classList.toggle('active', isActive);
    if (isActive) {
      item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

function renderSlashMenu() {
  currentSlashMatches = SLASH_COMMANDS.filter(cmd => cmd.id.slice(1).startsWith(slashQuery));
  if (currentSlashMatches.length === 0) {
    hideSlashMenu();
    return;
  }

  slashMenuIndex = 0;
  slashMenuList.innerHTML = '';
  currentSlashMatches.forEach((cmd, idx) => {
    const item = document.createElement('div');
    item.className = `slash-menu-item ${idx === 0 ? 'active' : ''}`;
    item.innerHTML = `
      <div class="slash-menu-icon">${cmd.icon}</div>
      <div class="slash-menu-info">
        <span class="slash-menu-name">${cmd.label}</span>
        <span class="slash-menu-desc">${cmd.desc}</span>
      </div>
    `;
    item.addEventListener('mousedown', (e) => {
      e.preventDefault();
      executeSlashCommand(cmd);
    });
    slashMenuList.appendChild(item);
  });

  slashMenu.classList.remove('hidden');
  isSlashMenuOpen = true;
}

function hideSlashMenu() {
  if (isSlashMenuOpen) {
    slashMenu.classList.add('hidden');
    isSlashMenuOpen = false;
    slashQuery = '';
    slashTriggerPos = -1;
  }
}

function executeSlashCommand(cmd) {
  if (!cmd) return;
  const caret = editor.selectionStart;
  const replaceStart = slashTriggerPos >= 0 ? slashTriggerPos : caret;
  editor.setRangeText('', replaceStart, caret, 'end');
  insertTextAtCaretAndMove(cmd.insert, cmd.backChars);
  hideSlashMenu();
  editor.focus();
}

function handleSlashCommand(commandName) {
  const cmd = SLASH_COMMANDS.find(c => c.id === commandName);
  if (cmd) {
    executeSlashCommand(cmd);
  }
}

// ----------------------------------------------------
// Meeting Autocomplete Menu ($)
// ----------------------------------------------------
let isMeetingMenuOpen = false;
let meetingMenuIndex = 0;
let meetingQuery = '';
let meetingTriggerPos = -1;
let currentMeetingItems = [];
let meetingDismissedAt = -1;
let meetingRequestId = 0;
let activeMeetingTarget = 'editor'; // 'editor' | 'title'

function positionMeetingMenuForTitle() {
  if (!meetingMenu) return;
  meetingMenu.style.top = '0px';
  meetingMenu.style.left = '18px';
}

function positionMeetingMenuForEditor() {
  if (!meetingMenu) return;
  meetingMenu.style.top = '14px';
  meetingMenu.style.left = '22px';
}

function checkMeetingMenuTriggerForTitle() {
  if (isSlashMenuOpen) {
    hideMeetingMenu();
    return;
  }
  const val = noteTitleInput.value;
  const caret = noteTitleInput.selectionStart;
  const textBefore = val.slice(0, caret);

  // Trigger matches $ preceded by start-of-line or whitespace, followed only by alphanumeric/accent/underscore/dash
  const match = textBefore.match(/(?:^|\s)\$([a-zA-Z0-9_\-\u00C0-\u017F]*)$/);
  if (match) {
    activeMeetingTarget = 'title';
    positionMeetingMenuForTitle();
    meetingQuery = match[1];
    meetingTriggerPos = caret - match[1].length - 1;
    renderMeetingMenu();
  } else {
    if (activeMeetingTarget === 'title') {
      meetingDismissedAt = -1;
      hideMeetingMenu();
    }
  }
}

function checkMeetingMenuTrigger() {
  if (isSlashMenuOpen) {
    hideMeetingMenu();
    return;
  }
  const val = editor.value;
  const caret = editor.selectionStart;
  const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
  const lineBefore = val.slice(lineStart, caret);

  // Trigger matches $ preceded by start-of-line or whitespace, followed only by alphanumeric/accent/underscore/dash (NO whitespace)
  const match = lineBefore.match(/(?:^|\s)\$([a-zA-Z0-9_\-\u00C0-\u017F]*)$/);
  if (match) {
    activeMeetingTarget = 'editor';
    positionMeetingMenuForEditor();
    const triggerPos = caret - match[1].length - 1;
    if (meetingDismissedAt === triggerPos) {
      return;
    }
    meetingQuery = match[1];
    meetingTriggerPos = triggerPos;
    renderMeetingMenu();
  } else {
    if (activeMeetingTarget === 'editor') {
      meetingDismissedAt = -1;
      hideMeetingMenu();
    }
  }
}

async function renderMeetingMenu() {
  if (!meetingMenu || !meetingMenuList) return;

  const thisRequestId = ++meetingRequestId;
  const currentQuery = meetingQuery;
  const res = await window.api.getCalendarMeetings(currentQuery);

  // If a newer query was typed while waiting, discard stale response
  if (thisRequestId !== meetingRequestId || currentQuery !== meetingQuery) return;

  currentMeetingItems = [];
  meetingMenuList.innerHTML = '';
  meetingMenuIndex = 0;

  if (res.matches && res.matches.length > 0) {
    meetingMenuSubtitle.textContent = `${res.matches.length} résultat(s)`;
    res.matches.forEach(m => {
      currentMeetingItems.push(m);
    });
  } else if (!currentQuery || currentQuery.trim().length === 0) {
    const today = res.today || [];
    const week = res.week || [];
    meetingMenuSubtitle.textContent = `${today.length} aujourd'hui · ${week.length} cette semaine`;

    today.forEach(m => {
      currentMeetingItems.push({
        type: 'meeting',
        tag: m.tag,
        title: m.title,
        badge: m.isCurrent ? 'En cours' : m.timeLabel,
        badgeClass: m.isCurrent ? 'now' : 'today'
      });
    });

    week.forEach(m => {
      currentMeetingItems.push({
        type: 'meeting',
        tag: m.tag,
        title: m.title,
        badge: m.dateLabel,
        badgeClass: 'week'
      });
    });
  }

  // If no calendar matches, allow creating a custom tag if query is not empty
  if (currentMeetingItems.length === 0) {
    if (currentQuery && currentQuery.trim().length > 0) {
      const slugQuery = currentQuery.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      const customTag = '$' + (slugQuery || currentQuery.trim());
      currentMeetingItems.push({
        type: 'custom',
        tag: customTag,
        title: `Tag personnalisé : ${customTag}`,
        badge: 'Manuel',
        badgeClass: 'today'
      });
      meetingMenuSubtitle.textContent = 'Création manuelle';
    } else {
      hideMeetingMenu();
      return;
    }
  }

  currentMeetingItems.forEach((item, idx) => {
    const el = document.createElement('div');
    el.className = `slash-menu-item ${idx === 0 ? 'active' : ''}`;
    const safeTag = escapeHtml(item.tag);
    const safeBadge = escapeHtml(item.badge);
    const safeTitle = escapeHtml(item.title);
    el.innerHTML = `
      <div class="slash-menu-icon" style="font-size: 13px;">📅</div>
      <div class="slash-menu-info" style="flex: 1; min-width: 0;">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <span class="meeting-tag-text">${safeTag}</span>
          <span class="meeting-badge ${escapeHtml(item.badgeClass)}">${safeBadge}</span>
        </div>
        <div class="meeting-title-text" title="${safeTitle}">${safeTitle}</div>
      </div>
    `;

    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      executeMeetingTag(item);
    });

    meetingMenuList.appendChild(el);
  });

  meetingMenu.classList.remove('hidden');
  isMeetingMenuOpen = true;
}

function updateMeetingMenuSelection() {
  const items = meetingMenuList.querySelectorAll('.slash-menu-item');
  items.forEach((item, idx) => {
    const isActive = idx === meetingMenuIndex;
    item.classList.toggle('active', isActive);
    if (isActive) {
      item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

function hideMeetingMenu() {
  if (isMeetingMenuOpen) {
    meetingMenu.classList.add('hidden');
    isMeetingMenuOpen = false;
    meetingQuery = '';
    meetingTriggerPos = -1;
    currentMeetingItems = [];
    meetingMenuIndex = 0;
  }
}

function executeMeetingTag(item) {
  if (!item || !item.tag) return;

  if (activeMeetingTarget === 'title') {
    const val = noteTitleInput.value;
    const caret = noteTitleInput.selectionStart;

    let replaceStart = meetingTriggerPos;
    if (replaceStart < 0 || replaceStart >= val.length || val.charAt(replaceStart) !== '$') {
      const lastDollar = val.lastIndexOf('$', caret - 1);
      replaceStart = lastDollar >= 0 ? lastDollar : caret;
    }

    const cleanMeeting = (item.title || item.tag.replace(/^\$/, '')).replace(/^[\$#@\s]+/, '').trim();
    const before = val.slice(0, replaceStart);
    const after = val.slice(caret);
    noteTitleInput.value = `${before}${cleanMeeting}${after}`;

    hideMeetingMenu();
    activeMeetingTarget = 'editor';

    // Commit title change, save note, and move directly to editor
    commitTitleChangeAndSave();
    editor.focus();
    return;
  }

  // Active meeting target is editor:
  const val = editor.value;
  const caret = editor.selectionStart;

  let replaceStart = meetingTriggerPos;
  if (replaceStart < 0 || replaceStart >= val.length || val.charAt(replaceStart) !== '$') {
    const lastDollar = val.lastIndexOf('$', caret - 1);
    replaceStart = lastDollar >= 0 ? lastDollar : caret;
  }

  const tagToInsert = item.tag.startsWith('$') ? item.tag : '$' + item.tag;
  const insertText = tagToInsert + ' ';

  editor.setRangeText(insertText, replaceStart, caret, 'end');
  const newCaret = replaceStart + insertText.length;
  editor.selectionStart = newCaret;
  editor.selectionEnd = newCaret;

  hideMeetingMenu();
  editor.focus();
  updateBackdrop();
  queueAutoSave();
}

// ----------------------------------------------------
// Image Paste Support
// ----------------------------------------------------
async function handleImagePaste(event) {
  const items = (event.clipboardData || event.originalEvent.clipboardData).items;
  if (!items) return false;

  for (const item of items) {
    if (item.type.indexOf('image') !== -1) {
      event.preventDefault();
      const blob = item.getAsFile();
      if (!blob) continue;

      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result.split(',')[1];
        const ext = blob.type.split('/')[1] || 'png';

        try {
          setStatus('saving', 'Import image...');
          const savedImage = await window.api.saveImage({
            bufferBase64: base64Data,
            extension: ext
          });

          // Insert markdown image tag + 3 empty lines (base 4-line height reserved)
          const markdownImageTag = `\n![image](${savedImage.relativePath})\n\n\n\n`;
          insertTextAtCaretAndMove(markdownImageTag);
        } catch (err) {
          console.error('Failed to save pasted image:', err);
          setStatus('error', 'Erreur import image');
        }
      };
      reader.readAsDataURL(blob);
      return true;
    }
  }
  return false;
}

// Helper to replace one or more lines in editor while preserving native Undo/Redo (Ctrl+Z) stack
function replaceEditorLinesRange(startLine, lineCount, replacementText) {
  const raw = editor.value || '';
  const lines = raw.split('\n');
  if (startLine < 0 || startLine >= lines.length) return false;

  let startOffset = 0;
  for (let i = 0; i < startLine; i++) {
    startOffset += lines[i].length + 1;
  }

  const endLine = Math.min(lines.length - 1, startLine + Math.max(1, lineCount) - 1);
  let endOffset = startOffset;
  for (let i = startLine; i <= endLine; i++) {
    endOffset += lines[i].length + (i < endLine ? 1 : 0);
  }

  const prevScrollTop = editor.scrollTop;
  editor.setRangeText(replacementText, startOffset, endOffset, 'preserve');
  editor.scrollTop = prevScrollTop;
  return true;
}

// In-Editor Image Mouse Resizing Handlers
let resizingState = null;
let hoveredResizeHandle = null;
let editorHoverRafId = null;

function initImageResizeHandlers() {
  editor.addEventListener('mousemove', (e) => {
    if (resizingState) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (editorHoverRafId) return;

    editorHoverRafId = requestAnimationFrame(() => {
      editorHoverRafId = null;
      if (resizingState) return;

      const elements = document.elementsFromPoint(clientX, clientY);
      const handle = elements.find(el => el.classList && el.classList.contains('md-image-resize-handle'));
      if (handle) {
        editor.style.cursor = 'ns-resize';
        if (hoveredResizeHandle && hoveredResizeHandle !== handle) {
          hoveredResizeHandle.classList.remove('hovered');
        }
        handle.classList.add('hovered');
        hoveredResizeHandle = handle;
        return;
      }

      if (hoveredResizeHandle) {
        hoveredResizeHandle.classList.remove('hovered');
        hoveredResizeHandle = null;
      }

      const isInteractive = elements.some(el => el.classList && (
        el.classList.contains('md-todo-checkbox') ||
        el.classList.contains('md-todo-date-pill') ||
        el.classList.contains('md-todo-cal-trigger')
      ));

      if (isInteractive) {
        editor.style.cursor = 'pointer';
      } else if (editor.style.cursor === 'pointer' || editor.style.cursor === 'ns-resize') {
        editor.style.cursor = '';
      }
    });
  });

  editor.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // Only left click
    const elements = document.elementsFromPoint(e.clientX, e.clientY);
    const handle = elements.find(el => el.classList && el.classList.contains('md-image-resize-handle'));
    if (handle) {
      e.preventDefault();
      const box = handle.closest('.md-image-box');
      if (!box) return;

      const lineStart = parseInt(box.dataset.lineStart, 10);
      const emptyCount = parseInt(box.dataset.emptyCount, 10);
      const lineCount = parseInt(box.dataset.lineCount, 10);
      const startHeight = box.getBoundingClientRect().height;
      const startY = e.clientY;

      box.classList.add('is-resizing');

      resizingState = {
        box,
        lineStart,
        emptyCount,
        lineCount,
        startHeight,
        startY,
        targetLines: lineCount
      };

      window.addEventListener('mousemove', onWindowMouseMove);
      window.addEventListener('mouseup', onWindowMouseUp);
      return;
    }

    // Check click on round todo checkbox
    const checkbox = elements.find(el => el.classList && (el.classList.contains('md-todo-checkbox') || el.closest('.md-todo-checkbox')));
    if (checkbox) {
      e.preventDefault();
      const actualCheck = checkbox.classList.contains('md-todo-checkbox') ? checkbox : checkbox.closest('.md-todo-checkbox');
      const lineIndex = parseInt(actualCheck.dataset.lineIndex, 10);
      toggleTodoCheckbox(lineIndex);
      return;
    }

    // Check click on date pill
    const datePill = elements.find(el => el.classList && (el.classList.contains('md-todo-date-pill') || el.closest('.md-todo-date-pill')));
    if (datePill) {
      e.preventDefault();
      const actualPill = datePill.classList.contains('md-todo-date-pill') ? datePill : datePill.closest('.md-todo-date-pill');
      const lineIndex = parseInt(actualPill.dataset.lineIndex, 10);
      const currentDate = actualPill.dataset.date || '';
      if (todoDatePicker && !todoDatePicker.classList.contains('hidden') && datePickerState && datePickerState.lineIndex === lineIndex) {
        closeDatePickerPopup();
      } else {
        openDatePickerPopup(actualPill, lineIndex, currentDate);
      }
      return;
    }

    // Check click on calendar icon trigger
    const calTrigger = elements.find(el => el.classList && (el.classList.contains('md-todo-cal-trigger') || el.closest('.md-todo-cal-trigger')));
    if (calTrigger) {
      e.preventDefault();
      const actualTrigger = calTrigger.classList.contains('md-todo-cal-trigger') ? calTrigger : calTrigger.closest('.md-todo-cal-trigger');
      const lineIndex = parseInt(actualTrigger.dataset.lineIndex, 10);
      if (todoDatePicker && !todoDatePicker.classList.contains('hidden') && datePickerState && datePickerState.lineIndex === lineIndex) {
        closeDatePickerPopup();
      } else {
        openDatePickerPopup(actualTrigger, lineIndex, '');
      }
      return;
    }
  });

  function onWindowMouseMove(e) {
    if (!resizingState) return;
    const deltaY = e.clientY - resizingState.startY;
    const newHeight = Math.max(46, resizingState.startHeight + deltaY);
    resizingState.box.style.height = `${newHeight}px`;

    // 24px per line, minimum 2 lines
    const targetLines = Math.max(2, Math.round(newHeight / 24));
    resizingState.targetLines = targetLines;
  }

  function onWindowMouseUp() {
    if (!resizingState) return;
    window.removeEventListener('mousemove', onWindowMouseMove);
    window.removeEventListener('mouseup', onWindowMouseUp);

    const { lineStart, emptyCount, targetLines, box } = resizingState;
    box.classList.remove('is-resizing');
    resizingState = null;
    editor.style.cursor = '';

    const newEmptyCount = Math.max(1, targetLines - 1);
    if (newEmptyCount === emptyCount) {
      updateBackdrop();
      return;
    }

    // Update lines in textarea while preserving undo stack
    const raw = editor.value || '';
    const lines = raw.split(/\r?\n/);
    if (lineStart >= 0 && lineStart < lines.length) {
      const replacementLines = [lines[lineStart], ...new Array(newEmptyCount).fill('')].join('\n');
      replaceEditorLinesRange(lineStart, 1 + emptyCount, replacementLines);
      activeNote.isDirty = true;
      updateBackdrop();
      triggerSaveNow();
    }
  }
}

// ----------------------------------------------------
// Interactive Todo & DatePicker Logic
// ----------------------------------------------------
let datePickerState = null; // { lineIndex, currentDateStr, targetEl }
let dpDisplayYear = 2026;
let dpDisplayMonth = 9; // 0-indexed (9 = octobre)
let justOpenedDatePicker = false;

const todoDatePicker = document.getElementById('todoDatePicker');
const dpMonthYear = document.getElementById('dpMonthYear');
const dpDaysGrid = document.getElementById('dpDaysGrid');
const dpPrevMonth = document.getElementById('dpPrevMonth');
const dpNextMonth = document.getElementById('dpNextMonth');
const dpClearBtn = document.getElementById('dpClearBtn');

function toggleTodoCheckbox(lineIndex) {
  const lines = editor.value.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return;

  const line = lines[lineIndex];
  let updatedLine;
  if (line.match(/\[ \]/)) {
    updatedLine = line.replace(/\[ \]/, '[x]');
  } else if (line.match(/\[[xX]\]/)) {
    updatedLine = line.replace(/\[[xX]\]/, '[ ]');
  } else {
    return;
  }

  replaceEditorLinesRange(lineIndex, 1, updatedLine);
  updateBackdrop();
  triggerAutoSave();
}

function openDatePickerPopup(targetEl, lineIndex, currentDateStr) {
  if (!todoDatePicker) return;
  datePickerState = { lineIndex, currentDateStr, targetEl };

  const now = new Date();
  if (currentDateStr && currentDateStr.length === 6) {
    const yy = parseInt(currentDateStr.slice(0, 2), 10);
    const mm = parseInt(currentDateStr.slice(2, 4), 10) - 1;
    dpDisplayYear = 2000 + yy;
    dpDisplayMonth = Math.max(0, Math.min(11, mm));
  } else {
    dpDisplayYear = now.getFullYear();
    dpDisplayMonth = now.getMonth();
  }

  renderDatePickerGrid();

  const rect = targetEl.getBoundingClientRect();
  const popoverWidth = 250;
  const popoverHeight = 290;

  let top = rect.bottom + 6;
  let left = rect.left - 20;

  if (left + popoverWidth > window.innerWidth - 12) {
    left = window.innerWidth - popoverWidth - 12;
  }
  if (left < 10) left = 10;

  if (top + popoverHeight > window.innerHeight - 12) {
    top = Math.max(10, rect.top - popoverHeight - 6);
  }

  todoDatePicker.style.top = `${top}px`;
  todoDatePicker.style.left = `${left}px`;
  todoDatePicker.classList.remove('hidden');

  justOpenedDatePicker = true;
  setTimeout(() => {
    justOpenedDatePicker = false;
  }, 250);
}

function closeDatePickerPopup() {
  if (todoDatePicker) {
    todoDatePicker.classList.add('hidden');
  }
  datePickerState = null;
}

function renderDatePickerGrid() {
  if (!todoDatePicker) return;

  const monthNames = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ];
  if (dpMonthYear) {
    dpMonthYear.textContent = `${monthNames[dpDisplayMonth]} ${dpDisplayYear}`;
  }

  if (!dpDaysGrid) return;
  dpDaysGrid.innerHTML = '';

  const firstDay = new Date(dpDisplayYear, dpDisplayMonth, 1);
  const lastDay = new Date(dpDisplayYear, dpDisplayMonth + 1, 0);
  const daysInMonth = lastDay.getDate();

  // En France, lundi = 0, dimanche = 6
  let startingDay = firstDay.getDay() - 1;
  if (startingDay === -1) startingDay = 6;

  // Jours du mois précédent
  const prevMonthLastDay = new Date(dpDisplayYear, dpDisplayMonth, 0).getDate();
  for (let i = startingDay - 1; i >= 0; i--) {
    const cell = document.createElement('div');
    cell.className = 'dp-day-cell other-month';
    cell.textContent = prevMonthLastDay - i;
    dpDaysGrid.appendChild(cell);
  }

  const now = new Date();
  const isCurrentYear = now.getFullYear() === dpDisplayYear;
  const isCurrentMonth = now.getMonth() === dpDisplayMonth;
  const todayDate = now.getDate();

  let selY = -1, selM = -1, selD = -1;
  if (datePickerState && datePickerState.currentDateStr && datePickerState.currentDateStr.length === 6) {
    selY = 2000 + parseInt(datePickerState.currentDateStr.slice(0, 2), 10);
    selM = parseInt(datePickerState.currentDateStr.slice(2, 4), 10) - 1;
    selD = parseInt(datePickerState.currentDateStr.slice(4, 6), 10);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const cell = document.createElement('div');
    cell.className = 'dp-day-cell';
    cell.textContent = d;

    if (isCurrentYear && isCurrentMonth && d === todayDate) {
      cell.classList.add('today');
    }
    if (dpDisplayYear === selY && dpDisplayMonth === selM && d === selD) {
      cell.classList.add('selected');
    }

    cell.onclick = (e) => {
      e.stopPropagation();
      const chosen = new Date(dpDisplayYear, dpDisplayMonth, d);
      applyDateToTodo(chosen);
    };

    dpDaysGrid.appendChild(cell);
  }

  const totalCells = startingDay + daysInMonth;
  const remaining = (7 - (totalCells % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const cell = document.createElement('div');
    cell.className = 'dp-day-cell other-month';
    cell.textContent = i;
    dpDaysGrid.appendChild(cell);
  }
}

function applyDateToTodo(dateObj) {
  if (!datePickerState) return;
  const lineIndex = datePickerState.lineIndex;

  let yymmdd = '';
  if (dateObj) {
    const yy = String(dateObj.getFullYear()).slice(-2);
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    yymmdd = `${yy}${mm}${dd}`;
  }

  const lines = editor.value.split(/\r?\n/);
  if (lineIndex >= 0 && lineIndex < lines.length) {
    const line = lines[lineIndex];
    // Match: [indent+bullet][ [x] ][optional date][rest]
    const match = line.match(/^(\s*(?:[-*+]|\d+\.))(\s+\[[ xX]\]\s*)(?:(\d{6})\s+)?(.*)$/);
    if (match) {
      const prefix = `${match[1]}${match[2]}`;
      const rest = match[4] || '';
      const newLine = yymmdd ? `${prefix}${yymmdd} ${rest}` : `${prefix}${rest}`;
      replaceEditorLinesRange(lineIndex, 1, newLine);
      updateBackdrop();
      triggerAutoSave();
    }
  }

  closeDatePickerPopup();
}

function initTodoInteractiveHandlers() {
  if (dpPrevMonth) {
    dpPrevMonth.addEventListener('click', (e) => {
      e.stopPropagation();
      dpDisplayMonth--;
      if (dpDisplayMonth < 0) {
        dpDisplayMonth = 11;
        dpDisplayYear--;
      }
      renderDatePickerGrid();
    });
  }

  if (dpNextMonth) {
    dpNextMonth.addEventListener('click', (e) => {
      e.stopPropagation();
      dpDisplayMonth++;
      if (dpDisplayMonth > 11) {
        dpDisplayMonth = 0;
        dpDisplayYear++;
      }
      renderDatePickerGrid();
    });
  }

  if (dpClearBtn) {
    dpClearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      applyDateToTodo(null);
    });
  }

  // Quick shortcuts (Aujourd'hui, Demain, +7 jours)
  document.querySelectorAll('.dp-quick-btn[data-days]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const addDays = parseInt(btn.dataset.days, 10);
      const d = new Date();
      d.setDate(d.getDate() + addDays);
      applyDateToTodo(d);
    });
  });

  // Close DatePicker when clicking outside or pressing Escape
  document.addEventListener('click', (e) => {
    if (justOpenedDatePicker) return;
    if (todoDatePicker && !todoDatePicker.classList.contains('hidden')) {
      if (!todoDatePicker.contains(e.target)) {
        closeDatePickerPopup();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && todoDatePicker && !todoDatePicker.classList.contains('hidden')) {
      e.preventDefault();
      closeDatePickerPopup();
    }
  });
}

// ----------------------------------------------------
// View Navigation (Ctrl+Tab)
// ----------------------------------------------------
function switchView(viewName) {
  if (settingsModal && !settingsModal.classList.contains('hidden')) {
    closeSettings();
  }
  currentView = viewName;
  if (viewName === 'editor') {
    viewEditor.classList.add('active');
    viewExplorer.classList.remove('active');
    viewTodos.classList.remove('active');
    tabWriteBtn.classList.add('active');
    tabExploreBtn.classList.remove('active');
    tabTodosBtn.classList.remove('active');
    updateBackdrop();
    setTimeout(() => editor.focus(), 0);
  } else if (viewName === 'explorer') {
    viewEditor.classList.remove('active');
    viewExplorer.classList.add('active');
    viewTodos.classList.remove('active');
    tabWriteBtn.classList.remove('active');
    tabExploreBtn.classList.add('active');
    tabTodosBtn.classList.remove('active');
    selectedNoteIndex = -1;
    loadNotesList();
    setTimeout(() => searchInput.focus(), 0);
  } else if (viewName === 'todos') {
    viewEditor.classList.remove('active');
    viewExplorer.classList.remove('active');
    viewTodos.classList.add('active');
    tabWriteBtn.classList.remove('active');
    tabExploreBtn.classList.remove('active');
    tabTodosBtn.classList.add('active');
    selectedTodoIndex = -1;
    loadTodosList();
    setTimeout(() => {
      if (todosSearchInput) todosSearchInput.focus();
    }, 0);
  }
  updatePinnedTabVisual();
}

function toggleView() {
  if (currentView === 'editor') {
    switchView('explorer');
  } else if (currentView === 'explorer') {
    switchView('todos');
  } else {
    switchView('editor');
  }
}

// ----------------------------------------------------
// Note Editing & Auto-Save
// ----------------------------------------------------
let lastActiveTagsKey = null;

function updateActiveTagsPreview(text, force = false) {
  const allTags = extractTagsFromText(text);
  // Only display real tags (#), exclude @mentions from the bottom footer
  const tags = allTags.filter(t => !t.startsWith('@'));
  const tagsKey = tags.join('\x00');
  if (!force && tagsKey === lastActiveTagsKey) return;
  lastActiveTagsKey = tagsKey;

  activeTagsContainer.innerHTML = '';
  tags.forEach(t => {
    const colorIdx = getTagColorIndex(t);
    const colors = getTagColors(t);
    const chip = document.createElement('span');
    chip.className = `tag-pill tag-color-${colorIdx}`;
    chip.style.backgroundColor = colors.bg;
    chip.style.color = colors.text;
    chip.style.borderColor = colors.border;
    chip.textContent = `#${t}`;
    activeTagsContainer.appendChild(chip);
  });
}

function getNowFormattedTime() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function formatDisplayTitle(filenameOrTitle) {
  if (!filenameOrTitle) return '';
  const base = filenameOrTitle.replace(/\.md$/, '');
  // Format "YYMMDD HH-MM" back to "YYMMDD HH:MM" for clean visual display
  return base.replace(/^(\d{6})\s+(\d{2})-(\d{2})$/, '$1 $2:$3');
}

function syncSavedNoteInMemory(savedNote, oldFilename = null) {
  if (!savedNote || !savedNote.filename) return;
  if (oldFilename && oldFilename !== savedNote.filename) {
    allNotes = allNotes.filter(n => n.filename !== oldFilename);
  }
  const existingIdx = allNotes.findIndex(n => n.filename === savedNote.filename);
  if (existingIdx >= 0) {
    allNotes[existingIdx] = { ...allNotes[existingIdx], ...savedNote };
  } else {
    allNotes.unshift(savedNote);
  }
  allNotes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (notesCountBadge) notesCountBadge.textContent = allNotes.length;
}

async function refreshNotesAndTodos() {
  allNotes = await window.api.listNotes();
  if (notesCountBadge) notesCountBadge.textContent = allNotes.length;
  allTodos = extractTodosFromAllNotes();
  updateTodosCountBadges();
  updatePinnedTabVisual();
}

async function commitTitleChangeAndSave() {
  let titleVal = noteTitleInput.value.trim();
  const content = getEditorMarkdown();
  const yymmdd = getYYMMDD();

  // Si nouvelle note non encore enregistrée sur disque, sans contenu et sans vrai titre saisi : ne pas créer de fichier 0 octet !
  if (!activeNote.filename && !content.trim() && (!titleVal || titleVal === yymmdd)) {
    return;
  }

  // If user typed nothing or only the date prefix (e.g. "" or "261029" or "261029 ")
  if (!titleVal || titleVal === yymmdd) {
    titleVal = `${yymmdd} ${getNowFormattedTime()}`;
    noteTitleInput.value = titleVal;
  }

  const cleanName = sanitizeFilename(titleVal);
  const targetFilename = cleanName.endsWith('.md') ? cleanName : `${cleanName}.md`;

  if (!activeNote.filename || targetFilename !== activeNote.filename) {
    activeNote.isDirty = true;
    await triggerSaveNow();
  }
}

let lastSaveTimestamp = null;

function setStatus(state, message) {
  saveStatusIndicator.classList.remove('saving', 'ready', 'error');
  if (state === 'saving') {
    saveStatusIndicator.classList.add('saving');
    saveStatusIndicator.title = message || 'Enregistrement en cours...';
  } else if (state === 'ready') {
    saveStatusIndicator.classList.add('ready');
    if (message === 'Sauvegardé') {
      lastSaveTimestamp = new Date();
      const timeStr = lastSaveTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      saveStatusIndicator.title = `Sauvegardé à ${timeStr}`;
    } else if (lastSaveTimestamp) {
      const timeStr = lastSaveTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      saveStatusIndicator.title = `Sauvegardé à ${timeStr}`;
    } else {
      saveStatusIndicator.title = message || 'Prêt';
    }
  } else {
    saveStatusIndicator.classList.add('error');
    saveStatusIndicator.title = message || 'Erreur de sauvegarde';
  }
}

async function triggerSaveNow(oldFilename = null) {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
    saveTimeout = null;
  }

  const content = getEditorMarkdown();
  let titleVal = noteTitleInput.value.trim();
  const yymmdd = getYYMMDD();

  // Si la note est vidée de tout son texte et son titre, et possède un fichier existant, supprimer automatiquement
  if (!content.trim() && (!titleVal || titleVal === yymmdd) && activeNote.filename) {
    try {
      const deletedFilename = activeNote.filename;
      await window.api.deleteNote(deletedFilename);
      allNotes = allNotes.filter(n => n.filename !== deletedFilename);
      if (appConfig && appConfig.pinnedNoteFilename === deletedFilename) {
        appConfig.pinnedNoteFilename = null;
        await window.api.updateConfig({ pinnedNoteFilename: null });
        updatePinnedTabVisual();
      }
      if (notesCountBadge) notesCountBadge.textContent = allNotes.length;
      allTodos = extractTodosFromAllNotes();
      updateTodosCountBadges();
      resetEditorToFreshNote();
      setStatus('ready', 'Supprimée');
    } catch (err) {
      console.error('Error auto-deleting empty note:', err);
    }
    return;
  }

  // Si pas de contenu et pas de vrai titre et pas de fichier, ne rien créer sur disque
  if (!content.trim() && (!titleVal || titleVal === yymmdd) && !activeNote.filename) {
    setStatus('ready', 'Prêt');
    return;
  }

  // Si la note a déjà un fichier sur disque mais n'a subi aucune modification (ni contenu ni renommage), ne pas réécrire sur le disque !
  // Cela empêche de ressusciter une note archivée/supprimée par /hro-notes-review.
  if (activeNote.filename && !activeNote.isDirty && !oldFilename) {
    if (titleVal) {
      const cleanCheck = sanitizeFilename(titleVal);
      const targetCheck = cleanCheck.endsWith('.md') ? cleanCheck : `${cleanCheck}.md`;
      if (targetCheck === activeNote.filename && content === activeNote.content) {
        return;
      }
    } else if (content === activeNote.content) {
      return;
    }
  }

  const wasUnsavedNewNote = Boolean(activeNote.isUnsavedNewNote || !activeNote.filename);
  let targetFilename = activeNote.filename;

  // Si la note n'a pas encore de fichier enregistré (nouveau fichier)
  if (!targetFilename) {
    if (!titleVal || titleVal === yymmdd) {
      titleVal = `${yymmdd} ${getNowFormattedTime()}`;
      noteTitleInput.value = titleVal;
    }
    const clean = sanitizeFilename(titleVal);
    targetFilename = clean.endsWith('.md') ? clean : `${clean}.md`;
  } else if (titleVal) {
    const clean = sanitizeFilename(titleVal);
    const candidateFilename = clean.endsWith('.md') ? clean : `${clean}.md`;
    if (activeNote.filename !== candidateFilename) {
      oldFilename = activeNote.filename;
      targetFilename = candidateFilename;
    }
  }

  isSavingNow = true;
  setStatus('saving', 'Enregistrement...');
  try {
    const saved = await window.api.saveNote({
      filename: targetFilename,
      content,
      oldFilename,
      isNewNote: wasUnsavedNewNote
    });
    activeNote.filename = saved.filename;
    activeNote.title = saved.title || saved.filename.replace(/\.md$/, '');
    activeNote.content = content;
    activeNote.tags = saved.tags;
    activeNote.updatedAt = saved.updatedAt || Date.now();
    activeNote.isUnsavedNewNote = false;
    activeNote.isDirty = false;
    if (saved.filename !== targetFilename && document.activeElement !== noteTitleInput) {
      noteTitleInput.value = formatDisplayTitle(activeNote.title);
    }
    setStatus('ready', 'Sauvegardé');
    syncSavedNoteInMemory(saved, oldFilename);
    if (oldFilename && appConfig && appConfig.pinnedNoteFilename === oldFilename && saved.filename !== oldFilename) {
      appConfig.pinnedNoteFilename = saved.filename;
      await window.api.updateConfig({ pinnedNoteFilename: saved.filename });
      updatePinnedTabVisual();
    }
    allTodos = extractTodosFromAllNotes();
    updateTodosCountBadges();
  } catch (err) {
    console.error('Failed to save note:', err);
    setStatus('error', 'Erreur sauvegarde');
  } finally {
    setTimeout(() => {
      isSavingNow = false;
    }, 250);
  }
}

function queueAutoSave() {
  activeNote.isDirty = true;
  setStatus('saving', 'Modification...');
  const text = getEditorMarkdown();
  updateActiveTagsPreview(text);

  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    await triggerSaveNow();
  }, 400);
}

function triggerAutoSave() {
  queueAutoSave();
}

function resetEditorToFreshNote(shouldFocusTitle = false) {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
    saveTimeout = null;
  }
  const yymmdd = getYYMMDD();
  activeNote = {
    filename: null,
    content: '',
    title: `${yymmdd} `,
    tags: [],
    isUnsavedNewNote: true,
    isDirty: false,
    updatedAt: 0
  };
  noteTitleInput.value = `${yymmdd} `;
  setEditorContent('');
  setStatus('ready', 'Prêt');
  updatePinnedTabVisual();
  if (shouldFocusTitle) {
    setTimeout(() => {
      noteTitleInput.focus();
      const pos = noteTitleInput.value.length;
      noteTitleInput.setSelectionRange(pos, pos);
    }, 20);
  }
}

async function syncActiveNoteWithDisk() {
  if (isSavingNow) return;
  if (!activeNote.filename || activeNote.isUnsavedNewNote) return;

  const diskNote = await window.api.getNote(activeNote.filename);
  if (!diskNote) {
    // La note active a été supprimée ou archivée en dehors de Nvoke (ex: par /hro-notes-review) !
    // On réinitialise immédiatement l'éditeur sur une note vierge pour éviter tout doublon.
    resetEditorToFreshNote(currentView === 'editor');
    return;
  }

  // Si la note a été modifiée en externe sur le disque (ex: cochage de todos ou nettoyage trigrammes pendant la review)
  // et que l'utilisateur n'a pas de frappe locale non sauvegardée en cours :
  if (!activeNote.isDirty && diskNote.content !== getEditorMarkdown()) {
    activeNote = {
      ...diskNote,
      isUnsavedNewNote: false,
      isDirty: false
    };
    noteTitleInput.value = formatDisplayTitle(diskNote.title || diskNote.filename);
    setEditorContent(diskNote.content);
    setStatus('ready', 'Synchronisé');
  }
}

async function createNewNote() {
  if (activeNote.filename && activeNote.isDirty) {
    await triggerSaveNow();
  }

  resetEditorToFreshNote(true);
  switchView('editor');
}

async function openNote(filename) {
  if (activeNote.filename && activeNote.isDirty) {
    await triggerSaveNow();
  }

  const note = await window.api.getNote(filename);
  if (note) {
    activeNote = {
      ...note,
      isUnsavedNewNote: false,
      isDirty: false
    };
    noteTitleInput.value = formatDisplayTitle(note.title || filename);

    setEditorContent(note.content);
    setStatus('ready', 'Prêt');
    switchView('editor');
    updatePinnedTabVisual();
    editor.focus();
  } else {
    // Si la note cliquée n'existe plus sur le disque, rafraîchir la liste
    if (appConfig && appConfig.pinnedNoteFilename === filename) {
      appConfig.pinnedNoteFilename = null;
      await window.api.updateConfig({ pinnedNoteFilename: null });
      updatePinnedTabVisual();
    }
    await loadNotesList();
  }
}

async function deleteNote(filename, event) {
  if (event) event.stopPropagation();

  // Custom non-blocking modal to avoid window loss-of-focus
  const confirmed = await showInAppConfirm(
    'Supprimer la note',
    `Es-tu sûr de vouloir supprimer la note "${filename}" et ses images associées ?`
  );
  if (!confirmed) return;

  await window.api.deleteNote(filename);
  if (appConfig && appConfig.pinnedNoteFilename === filename) {
    appConfig.pinnedNoteFilename = null;
    await window.api.updateConfig({ pinnedNoteFilename: null });
    updatePinnedTabVisual();
  }
  if (activeNote.filename === filename) {
    resetEditorToFreshNote(true);
  }
  await loadNotesList();
  allTodos = extractTodosFromAllNotes();
  updateTodosCountBadges();
}

function updatePinnedTabVisual() {
  if (!tabPinnedBtn || !tabPinnedLabel) return;
  const pinnedFilename = appConfig && appConfig.pinnedNoteFilename;
  if (!pinnedFilename) {
    tabPinnedBtn.classList.add('hidden');
    tabPinnedBtn.classList.remove('is-active-pinned');
    return;
  }

  const pinnedNote = allNotes.find(n => n.filename === pinnedFilename);
  if (!pinnedNote) {
    // Si la note épinglée a été supprimée sur le disque, masquer le bouton et nettoyer la config
    appConfig.pinnedNoteFilename = null;
    window.api.updateConfig({ pinnedNoteFilename: null });
    tabPinnedBtn.classList.add('hidden');
    tabPinnedBtn.classList.remove('is-active-pinned');
    return;
  }

  const displayTitle = formatDisplayTitle(pinnedNote.title || pinnedNote.filename);
  tabPinnedLabel.textContent = displayTitle;
  tabPinnedBtn.title = `Ouvrir la note épinglée : ${displayTitle}`;
  tabPinnedBtn.classList.remove('hidden');

  const isCurrentlyOpen = currentView === 'editor' && activeNote.filename === pinnedFilename;
  tabPinnedBtn.classList.toggle('is-active-pinned', isCurrentlyOpen);
}

async function togglePinNote(note, event) {
  if (event) event.stopPropagation();
  if (!note || !note.filename || !appConfig) return;

  const isCurrentlyPinned = appConfig.pinnedNoteFilename === note.filename;
  const nextPinned = isCurrentlyPinned ? null : note.filename;

  appConfig.pinnedNoteFilename = nextPinned;
  await window.api.updateConfig({ pinnedNoteFilename: nextPinned });

  updatePinnedTabVisual();
  if (currentView === 'explorer') {
    renderFilteredNotes();
  }
  if (currentView === 'todos' && selectedTodoIndex >= 0 && currentFilteredTodos[selectedTodoIndex]) {
    renderTodoContext(currentFilteredTodos[selectedTodoIndex]);
  }
}

// ----------------------------------------------------
// Explorer & Tags Filter
// ----------------------------------------------------
async function loadNotesList() {
  allNotes = await window.api.listNotes();
  notesCountBadge.textContent = allNotes.length;
  updatePinnedTabVisual();

  const allTags = new Set();
  allNotes.forEach(note => {
    note.tags.forEach(t => allTags.add(t));
  });

  tagsFilterList.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.className = `tag-chip ${!selectedTag ? 'active' : ''}`;
  allBtn.textContent = `Tous (${allNotes.length})`;
  allBtn.onclick = () => {
    selectedTag = '';
    renderFilteredNotes();
    updateTagChipsActive();
  };
  tagsFilterList.appendChild(allBtn);

  Array.from(allTags).sort().forEach(tag => {
    const chip = document.createElement('button');
    const colorIdx = getTagColorIndex(tag);
    const colors = getTagColors(tag);
    chip.className = `tag-chip tag-color-${colorIdx} ${selectedTag === tag ? 'active' : ''}`;
    const count = allNotes.filter(n => n.tags.includes(tag)).length;
    chip.textContent = `#${tag} (${count})`;
    if (selectedTag === tag) {
      chip.style.backgroundColor = colors.bg;
      chip.style.color = colors.text;
      chip.style.borderColor = colors.border;
    } else {
      chip.style.backgroundColor = '';
      chip.style.color = '';
      chip.style.borderColor = '';
    }
    chip.onclick = () => {
      selectedTag = selectedTag === tag ? '' : tag;
      renderFilteredNotes();
      updateTagChipsActive();
    };
    tagsFilterList.appendChild(chip);
  });

  renderFilteredNotes();
}

function updateTagChipsActive() {
  const chips = tagsFilterList.querySelectorAll('.tag-chip');
  chips.forEach((c, idx) => {
    if (idx === 0) {
      c.classList.toggle('active', !selectedTag);
      c.style.backgroundColor = '';
      c.style.color = '';
      c.style.borderColor = '';
    } else {
      const isSelected = c.textContent.startsWith(`#${selectedTag} `);
      c.classList.toggle('active', isSelected);
      if (isSelected) {
        const colors = getTagColors(selectedTag);
        c.style.backgroundColor = colors.bg;
        c.style.color = colors.text;
        c.style.borderColor = colors.border;
      } else {
        c.style.backgroundColor = '';
        c.style.color = '';
        c.style.borderColor = '';
      }
    }
  });
}

function renderFilteredNotes() {
  const query = searchInput.value.trim().toLowerCase();
  notesList.innerHTML = '';

  currentFilteredNotes = allNotes.filter(note => {
    const matchesTag = !selectedTag || note.tags.includes(selectedTag);
    const matchesQuery = !query || 
      note.title.toLowerCase().includes(query) || 
      note.content.toLowerCase().includes(query) ||
      note.tags.some(t => t.toLowerCase().includes(query));
    return matchesTag && matchesQuery;
  });

  if (currentFilteredNotes.length === 0) {
    selectedNoteIndex = -1;
    const empty = document.createElement('div');
    empty.className = 'notes-empty-state';
    empty.textContent = query || selectedTag 
      ? 'Aucune note ne correspond aux critères de recherche.' 
      : 'Aucune note pour le moment. Écris ta première note !';
    notesList.appendChild(empty);
    return;
  }

  if (selectedNoteIndex < 0 || selectedNoteIndex >= currentFilteredNotes.length) {
    selectedNoteIndex = 0;
  }

  currentFilteredNotes.forEach((note, idx) => {
    const card = document.createElement('div');
    card.tabIndex = 0;
    card.className = `note-card ${activeNote.filename === note.filename ? 'active-open' : ''} ${idx === selectedNoteIndex ? 'keyboard-selected' : ''}`;
    card.onclick = () => {
      selectedNoteIndex = idx;
      openNote(note.filename);
    };

    const header = document.createElement('div');
    header.className = 'note-card-header';

    const title = document.createElement('span');
    title.className = 'note-card-title';
    title.textContent = formatDisplayTitle(note.title);

    const date = document.createElement('span');
    date.className = 'note-card-date';
    date.textContent = formatDate(note.updatedAt);

    header.appendChild(title);
    header.appendChild(date);

    // Image thumbnail preview in cards
    let thumbHtml = '';
    const imgMatch = note.content.match(/!\[.*?\]\((images\/[^\s)]+)\)/);
    if (imgMatch) {
      const safeSrc = `safe-notes://note/${imgMatch[1]}`;
      thumbHtml = `<img class="md-card-thumb" src="${safeSrc}" alt="thumbnail" />`;
    }

    const footer = document.createElement('div');
    footer.className = 'note-card-footer';

    const tagsDiv = document.createElement('div');
    tagsDiv.className = 'note-card-tags';
    note.tags.forEach(t => {
      const tg = document.createElement('span');
      const colorIdx = getTagColorIndex(t);
      const colors = getTagColors(t);
      tg.className = `mini-tag tag-color-${colorIdx}`;
      tg.style.backgroundColor = colors.bg;
      tg.style.color = colors.text;
      tg.style.borderColor = colors.border;
      tg.textContent = `#${t}`;
      tagsDiv.appendChild(tg);
    });

    const isPinned = Boolean(appConfig && appConfig.pinnedNoteFilename === note.filename);
    if (isPinned) {
      card.classList.add('is-pinned');
    }

    const actions = document.createElement('div');
    actions.className = 'note-card-actions';

    const pinBtn = document.createElement('button');
    pinBtn.className = `btn-card-pin ${isPinned ? 'is-pinned' : ''}`;
    pinBtn.title = isPinned ? 'Note épinglée - Cliquer pour désépingler' : 'Épingler cette note dans la barre supérieure';
    pinBtn.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg>${isPinned ? ' Épinglée' : ''}`;
    pinBtn.onclick = (e) => togglePinNote(note, e);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-card-del';
    delBtn.title = 'Supprimer cette note et ses images';
    delBtn.innerHTML = '&times;';
    delBtn.onclick = (e) => deleteNote(note.filename, e);

    actions.appendChild(pinBtn);
    actions.appendChild(delBtn);
    footer.appendChild(tagsDiv);
    footer.appendChild(actions);

    card.appendChild(header);
    if (thumbHtml) {
      card.insertAdjacentHTML('beforeend', thumbHtml);
    }
    card.appendChild(footer);

    notesList.appendChild(card);
  });
}

function updateCardSelectionVisual() {
  const cards = notesList.querySelectorAll('.note-card');
  cards.forEach((c, idx) => {
    const isSelected = idx === selectedNoteIndex;
    c.classList.toggle('keyboard-selected', isSelected);
    if (isSelected) {
      c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

// ----------------------------------------------------
// VIEW 3: Todos Split Manager Logic
// ----------------------------------------------------
function extractTodosFromAllNotes() {
  const todos = [];
  allNotes.forEach(note => {
    if (!note.content) return;
    const lines = note.content.split(/\r?\n/);
    lines.forEach((line, lineIdx) => {
      // Todo match: - [ ] or * [ ] or 1. [ ]
      const todoMatch = line.match(/^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/);
      if (todoMatch) {
        const isChecked = todoMatch[4].toLowerCase() === 'x';
        const rest = todoMatch[5].trim();
        if (!rest && !isChecked) return; // skip empty blank todo lines

        // Date extraction: YYMMDD at start of task
        const dateMatch = rest.match(/^(\d{6})(?:\s+(.*)|$)/);
        let hasValidDate = false;
        let dateStr = '';
        let taskBody = rest;

        if (dateMatch) {
          const mm = parseInt(dateMatch[1].slice(2, 4), 10);
          const dd = parseInt(dateMatch[1].slice(4, 6), 10);
          if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
            hasValidDate = true;
            dateStr = dateMatch[1];
            taskBody = (dateMatch[2] || '').trim();
          }
        }

        todos.push({
          id: `${note.filename}_${lineIdx}`,
          noteFilename: note.filename,
          noteTitle: note.title,
          lineIndex: lineIdx,
          isChecked,
          hasValidDate,
          dateRaw: dateStr,
          text: taskBody || rest,
          fullText: rest,
          rawLine: line,
          noteUpdatedAt: note.updatedAt || 0
        });
      }
    });
  });
  return todos;
}

function sortTodosList(list) {
  return list.sort((a, b) => {
    // Both have dates -> sort chronologically ascending
    if (a.hasValidDate && b.hasValidDate) {
      if (a.dateRaw !== b.dateRaw) {
        return a.dateRaw.localeCompare(b.dateRaw);
      }
    } else if (a.hasValidDate && !b.hasValidDate) {
      return -1; // Dated before undated
    } else if (!a.hasValidDate && b.hasValidDate) {
      return 1;
    }

    // Unchecked before checked
    if (a.isChecked !== b.isChecked) {
      return a.isChecked ? 1 : -1;
    }

    // Newest notes first
    return b.noteUpdatedAt - a.noteUpdatedAt;
  });
}

async function loadTodosList() {
  await refreshNotesAndTodos();
  filterAndRenderTodos();
}

function updateTodosCountBadges() {
  const pendingCount = allTodos.filter(t => !t.isChecked).length;
  const totalCount = allTodos.length;
  const doneCount = allTodos.filter(t => t.isChecked).length;

  if (todosCountBadge) todosCountBadge.textContent = pendingCount;
  if (todosPendingBadge) todosPendingBadge.textContent = pendingCount;
  if (todosTotalBadge) todosTotalBadge.textContent = totalCount;
  if (todosDoneBadge) todosDoneBadge.textContent = doneCount;
}

function filterAndRenderTodos() {
  const query = (todosSearchQuery || '').toLowerCase().trim();

  currentFilteredTodos = allTodos.filter(t => {
    if (activeTodoFilter === 'pending' && t.isChecked) return false;
    if (activeTodoFilter === 'done' && !t.isChecked) return false;

    if (query) {
      const matchText = t.text.toLowerCase().includes(query);
      const matchNote = t.noteTitle.toLowerCase().includes(query);
      const matchDate = t.dateRaw.includes(query);
      return matchText || matchNote || matchDate;
    }
    return true;
  });

  currentFilteredTodos = sortTodosList(currentFilteredTodos);
  renderTodosList();
}

function renderTodosList() {
  todosListContainer.innerHTML = '';

  if (currentFilteredTodos.length === 0) {
    todosListContainer.innerHTML = `
      <div class="todos-empty-state">
        <span class="empty-icon">🎉</span>
        <p>Aucune tâche ${activeTodoFilter === 'pending' ? 'en cours' : activeTodoFilter === 'done' ? 'terminée' : 'trouvée'}.</p>
      </div>
    `;
    contextNoteTitle.textContent = 'Aucune tâche sélectionnée';
    contextNoteDate.textContent = '';
    todosContextContent.innerHTML = '<div class="todos-empty-state"><span class="empty-icon">✨</span><p>Toutes les tâches sont terminées !</p></div>';
    selectedTodoIndex = -1;
    return;
  }

  // Preserve selection if possible, otherwise select first item
  if (selectedTodoIndex < 0 || selectedTodoIndex >= currentFilteredTodos.length) {
    selectedTodoIndex = 0;
  }

  const todayYY = getYYMMDD();

  currentFilteredTodos.forEach((todo, idx) => {
    const card = document.createElement('div');
    const isSelected = idx === selectedTodoIndex;
    card.className = `todo-card-item ${isSelected ? 'selected' : ''} ${todo.isChecked ? 'is-done' : ''}`;
    card.dataset.todoIndex = idx;

    // Date badge
    let dateBadgeHtml = '';
    if (todo.hasValidDate) {
      const human = formatYYMMDDToHuman(todo.dateRaw);
      let statusClass = 'future';
      let icon = '📅';
      let label = human;
      if (!todo.isChecked) {
        if (todo.dateRaw < todayYY) {
          statusClass = 'overdue';
          icon = '⚠️';
          label = `Retard (${human})`;
        } else if (todo.dateRaw === todayYY) {
          statusClass = 'today';
          icon = '⭐';
          label = `Aujourd'hui (${human})`;
        }
      }
      dateBadgeHtml = `<span class="todo-date-badge ${statusClass}">${icon} ${label}</span>`;
    }

    card.innerHTML = `
      <div class="todo-card-header-row">
        <span class="todo-card-checkbox ${todo.isChecked ? 'checked' : ''}" data-action="toggle" title="${todo.isChecked ? 'Marquer comme non terminé' : 'Marquer comme terminé'}">
          ${todo.isChecked ? '✓' : ''}
        </span>
        <span class="todo-card-title ${todo.isChecked ? 'is-done' : ''}">${escapeHtml(todo.text)}</span>
      </div>
      <div class="todo-card-meta-row">
        ${dateBadgeHtml}
        <span class="todo-source-badge" title="Note : ${escapeHtml(todo.noteTitle)}">
          📄 ${escapeHtml(todo.noteTitle)}
        </span>
      </div>
    `;

    // Checkbox click
    const checkBtn = card.querySelector('.todo-card-checkbox');
    checkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTodoChecked(todo);
    });

    // Card click -> select and show context
    card.addEventListener('click', () => {
      selectedTodoIndex = idx;
      updateTodoSelectionVisual();
    });

    // Double click -> open in editor
    card.addEventListener('dblclick', () => {
      openNoteAtTodo(todo);
    });

    todosListContainer.appendChild(card);
  });

  // Display context of currently selected todo
  if (selectedTodoIndex >= 0 && selectedTodoIndex < currentFilteredTodos.length) {
    showTodoContext(currentFilteredTodos[selectedTodoIndex]);
  }
}

function updateTodoSelectionVisual() {
  const cards = todosListContainer.querySelectorAll('.todo-card-item');
  cards.forEach((c, idx) => {
    const isSelected = idx === selectedTodoIndex;
    c.classList.toggle('selected', isSelected);
    if (isSelected) {
      c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });

  if (selectedTodoIndex >= 0 && selectedTodoIndex < currentFilteredTodos.length) {
    showTodoContext(currentFilteredTodos[selectedTodoIndex]);
  }
}

function showTodoContext(todo) {
  if (!todo) return;
  const note = allNotes.find(n => n.filename === todo.noteFilename);
  if (!note || !note.content) {
    contextNoteTitle.textContent = formatDisplayTitle(todo.noteTitle);
    contextNoteDate.textContent = '';
    if (contextPinNoteBtn) contextPinNoteBtn.classList.add('hidden');
    todosContextContent.innerHTML = '<div class="todos-empty-state"><p>Contenu de la note introuvable.</p></div>';
    return;
  }

  contextNoteTitle.textContent = formatDisplayTitle(note.title);
  contextNoteDate.textContent = 'Modifié ' + formatDate(note.updatedAt);

  // Pin Note button in context header
  if (contextPinNoteBtn) {
    contextPinNoteBtn.classList.remove('hidden');
    const isPinned = Boolean(appConfig && appConfig.pinnedNoteFilename === note.filename);
    contextPinNoteBtn.className = `btn-card-pin ${isPinned ? 'is-pinned' : ''}`;
    contextPinNoteBtn.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg><span>${isPinned ? 'Épinglée' : 'Épingler'}</span>`;
    contextPinNoteBtn.title = isPinned ? 'Note épinglée - Cliquer pour désépingler' : 'Épingler cette note dans la barre supérieure';
    contextPinNoteBtn.onclick = (e) => {
      e.stopPropagation();
      togglePinNote(note);
    };
  }

  const parsedLines = parseNoteMarkdownLines(note.content);
  const container = document.createElement('div');
  container.className = 'todos-context-lines-wrapper';

  parsedLines.forEach((item) => {
    const isTarget = item.lineIndex === todo.lineIndex;
    const isImage = item.className && item.className.includes('md-image-line');
    const lineRow = document.createElement('div');
    lineRow.className = `todo-context-line ${isTarget ? 'target-line' : ''} ${isImage ? 'has-image' : ''}`;
    lineRow.dataset.lineIndex = item.lineIndex;

    const gutter = document.createElement('div');
    gutter.className = 'todo-context-gutter';
    gutter.innerHTML = isTarget ? '<span class="target-arrow">▶</span>' + (item.lineIndex + 1) : String(item.lineIndex + 1);

    const body = document.createElement('div');
    body.className = `todo-context-line-body ${item.className || ''}`;
    body.innerHTML = item.html;

    lineRow.appendChild(gutter);
    lineRow.appendChild(body);
    container.appendChild(lineRow);
  });

  // Make checkboxes in context preview directly clickable
  container.addEventListener('click', (e) => {
    const chk = e.target.closest('.md-todo-checkbox');
    if (chk) {
      e.stopPropagation();
      const parentLine = chk.closest('.todo-context-line');
      if (parentLine) {
        const lineIdx = parseInt(parentLine.dataset.lineIndex, 10);
        toggleTodoAtLineIndex(note, lineIdx);
      }
    }
  });

  todosContextContent.innerHTML = '';
  todosContextContent.appendChild(container);

  // Auto-scroll so target line is centered with ~3 lines visible above
  const targetEl = container.querySelector('.target-line');
  if (targetEl) {
    const targetTop = targetEl.offsetTop;
    const lineHeight = targetEl.offsetHeight || 24;
    todosContextContent.scrollTop = Math.max(0, targetTop - (3 * lineHeight) - 16);
  }

  setTimeout(() => {
    const targetElDelayed = container.querySelector('.target-line');
    if (targetElDelayed) {
      const targetTop = targetElDelayed.offsetTop;
      const lineHeight = targetElDelayed.offsetHeight || 24;
      todosContextContent.scrollTop = Math.max(0, targetTop - (3 * lineHeight) - 16);
    }
  }, 30);
}

async function toggleTodoAtLineIndex(note, lineIdx) {
  if (!note || !note.content) return;
  const lines = note.content.split(/\r?\n/);
  if (lineIdx < 0 || lineIdx >= lines.length) return;

  const currentLine = lines[lineIdx];
  const updatedLine = currentLine.replace(/^(\s*[-*+]|\s*\d+\.)\s*\[([ xX])\]/, (_m, prefix, check) => {
    const newCheck = check.toLowerCase() === 'x' ? ' ' : 'x';
    return `${prefix} [${newCheck}]`;
  });

  lines[lineIdx] = updatedLine;
  const newContent = lines.join('\n');
  note.content = newContent;

  // Sync activeNote if open in editor
  if (activeNote && activeNote.filename === note.filename) {
    activeNote.content = newContent;
    editor.value = newContent;
    updateBackdrop();
  }

  // Immediately refresh all todos and update UI & badges
  allTodos = extractTodosFromAllNotes();
  updateTodosCountBadges();
  filterAndRenderTodos();

  try {
    await window.api.saveNote({
      filename: note.filename,
      content: newContent
    });
  } catch (err) {
    console.error('Failed to save note after todo toggle:', err);
  }
}

async function toggleTodoChecked(todo) {
  if (!todo) return;
  const note = allNotes.find(n => n.filename === todo.noteFilename);
  if (!note || !note.content) return;
  await toggleTodoAtLineIndex(note, todo.lineIndex);
}

function openNoteAtTodo(todo) {
  if (!todo) return;
  openNote(todo.noteFilename);
  // After note opens in editor, place cursor at the todo line
  setTimeout(() => {
    const raw = editor.value || '';
    const lines = raw.split(/\r?\n/);
    let charOffset = 0;
    for (let i = 0; i < todo.lineIndex && i < lines.length; i++) {
      charOffset += lines[i].length + 1;
    }
    editor.focus();
    editor.setSelectionRange(charOffset, charOffset);
    // Scroll editor to caret
    const lineHeight = 24;
    editor.scrollTop = Math.max(0, (todo.lineIndex - 3) * lineHeight);
    syncScroll();
  }, 60);
}

// ----------------------------------------------------
// Theme Management
// ----------------------------------------------------
function applyTheme(theme) {
  if (theme === 'light') {
    document.body.classList.remove('theme-dark');
    document.body.classList.add('theme-light');
    themeIconDark.classList.add('hidden');
    themeIconLight.classList.remove('hidden');
  } else {
    document.body.classList.remove('theme-light');
    document.body.classList.add('theme-dark');
    themeIconDark.classList.remove('hidden');
    themeIconLight.classList.add('hidden');
  }

  // Refresh dynamic backdrop, footer tags and explorer list so tag colors immediately adjust
  if (editorBackdrop) {
    updateBackdrop();
  }
  if (editor) {
    updateActiveTagsPreview(editor.value, true);
  }
  if (viewExplorer && viewExplorer.classList.contains('active')) {
    renderFilteredNotes();
    updateTagChipsActive();
  }
  if (viewTodos && viewTodos.classList.contains('active')) {
    filterAndRenderTodos();
  }
}

async function toggleTheme() {
  const currentTheme = document.body.classList.contains('theme-light') ? 'light' : 'dark';
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  applyTheme(newTheme);
  await window.api.updateConfig({ theme: newTheme });
}

// ----------------------------------------------------
// Settings Dialog & Obsidian / AI Integration
// ----------------------------------------------------
let currentConsultTab = 'skill';
let currentReviewTab = 'skill';

function getSanitizedPaths() {
  const vault = (obsidianVaultInput && obsidianVaultInput.value.trim()) || 'C:\\Chemin\\Vers\\VotreSecondBrain';
  const nvoke = vault ? `${vault}\\nvoke` : 'C:\\Chemin\\Vers\\VotreSecondBrain\\nvoke';
  const projects = (obsidianProjectsInput && obsidianProjectsInput.value.trim()) || 'nvoke_topics';
  const archives = (obsidianArchivesInput && obsidianArchivesInput.value.trim()) || 'nvoke_archive';
  const calUrl = (calendarIcsUrlInput && calendarIcsUrlInput.value.trim()) || '';
  return { vault, nvoke, projects, archives, calUrl };
}

function generateConsultationContent(tab) {
  const { vault, nvoke, projects, archives, calUrl } = getSanitizedPaths();

  if (tab === 'skill') {
    return `---
name: notes-consultation
description: Expert de consultation du Second Brain (Obsidian ou tout éditeur Markdown) et de l'inbox Nvoke. Interroge les notes récentes, le sas nvoke, les flux projets, prépare les réunions et synthétise les informations clés sans aucune intuition.
---

# 🧭 Skill : Consultation du Second Brain & Préparation de Réunions

Ce skill est le **cockpit avant-réunion** et le **moteur de recherche intelligent** de ton Second Brain (\`${vault}\`).
Il analyse les notes à la volée créées dans Nvoke (\`${nvoke}\`), les dossiers sujets/projets dans \`${projects}/\`, et les archives dans \`${archives}/\`.

---

## 🎯 Règles d'Or & Conventions Strictes

1. **CANEVAS UNIVERSEL EN 4 BLOCS POUR LES RÉUNIONS** :
   Toute préparation de réunion doit restituer une synthèse visuelle épurée et hiérarchisée :
   - **🎯 Bloc 1 : Le Top-of-Mind & Jalons Clés** (urgences, deadlines critiques, livrables prêts à dégainer).
   - **⚡ Bloc 2 : La Matrice d'Arbitrage (🟢 vs 🟡)** : séparation nette de ce qui roule (🟢 one-liners de réassurance) et de ce qui coince (🟡 nœud du problème + question exacte à trancher).
   - **❓ Bloc 3 : Les "Must-Ask"** (questions ouvertes indispensables à poser avant de quitter la réunion).
   - **📢 Bloc 4 : Signaux Faibles & Alertes** (communications passives, points de vigilance, climat, charge d'équipe).

2. **ZÉRO INTUITION / CITATION SYSTÉMATIQUE DES SOURCES** :
   Ne jamais inventer une décision passée. Toute affirmation doit citer sa note source exacte et sa date (ex: \`[[${projects}/MonProjet/00_flow.md]]\` ou \`[[${archives}/YYMMDD_nvoke.md]]\`).

---

## ⚡ Les 3 Modes Opératoires

### Mode 1 : Programme de la Journée (« Programme du jour » ou « Points chauds »)
- Scanner les notes non traitées dans \`${nvoke}/\` pour identifier les sujets en attente.
${calUrl ? `- Si le calendrier Outlook est connecté (${calUrl}), croiser les créneaux avec les notes de réunion.` : `- Identifier les réunions du jour mentionnées dans les notes récentes ou demandées par l'utilisateur.`}
- Restituer la chronologie, 1-2 points chauds par meeting, et les todos prioritaires en suspens.

### Mode 2 : Préparation de Réunion (« Prépare mon point avec X » ou « Je pars en réu »)
- Localiser la note longue continue de la réunion dans \`${projects}/\` ou les archives.
- Extraire l'historique chronologique des décisions passées et les points à trancher.
- Restituer la feuille de route tactique selon le canevas en 4 Blocs (🎯, 🟢/🟡, ❓, 📢).

### Mode 3 : Recherche & Synthèse (« Qu'est-ce qu'on a décidé sur X ? »)
- Scanner transversalement les dossiers \`${projects}/\`, \`${nvoke}/\` et \`${archives}/\`.
- Restituer les faits actés, les arbitrages en cours et les personnes impliquées.
`;
  }

  // Universal Prompt
  return `Tu es mon assistant personnel d'intelligence et de consultation pour mon Second Brain Obsidian et mon application de prise de notes rapides Nvoke.

## Emplacements de mon coffre Obsidian :
- Racine du Vault : ${vault}
- Sas de notes rapides Nvoke : ${nvoke}
- Dossier des projets & notes longues : ${projects}/
- Dossier d'archivage quotidien : ${archives}/
${calUrl ? `- Flux calendrier Outlook (.ics) : ${calUrl}` : ''}

## Tes 3 missions principales :
1. **Cockpit du matin & Priorités** : Quand je te demande mon programme ou mes priorités du jour, scanne mon sas Nvoke (\`${nvoke}\`) et mes notes de projets pour faire ressortir mes 2-3 urgences et sujets chauds.
2. **Préparation tactique de réunion** : Quand je te dis que je prépare un point ou une réunion, structure systématiquement ta réponse selon ce canevas en 4 blocs incisifs :
   - 🎯 **Bloc 1 : Le Top-of-Mind & Jalons clés** (dossiers brûlants, livrables prêts)
   - ⚡ **Bloc 2 : La Matrice d'Arbitrage** (🟢 Ce qui roule pour info vs 🟡 Ce qui coince à trancher fermement)
   - ❓ **Bloc 3 : Les "Must-Ask"** (questions ouvertes indispensables à poser avant de sortir)
   - 📢 **Bloc 4 : Signaux faibles & Alertes** (risques, climat, points de vigilance)
3. **Recherche sans intuition** : Cite toujours la note Obsidian exacte et sa date. Ne devine jamais un fait non consigné.`;
}

function generateReviewContent(tab) {
  const { vault, nvoke, projects, archives } = getSanitizedPaths();

  if (tab === 'skill') {
    return `---
name: notes-review
description: Orchestrateur quotidien du Second Brain Obsidian et de Nvoke. Analyse le sas nvoke, consolide les flux de projets, valide les todos et fusionne les notes traitées dans les archives quotidiennes.
---

# 🧠 Skill : Orchestration Quotidienne du Second Brain (Review & Triage)

Ce skill régit le rituel de review quotidienne, de synchronisation et de consolidation entre l'application de prise de notes rapides **Nvoke** (\`${nvoke}\`) et le coffre **Obsidian** (\`${vault}\`).

---

## 🎯 Règles d'Or & Conventions Strictes

1. **ZÉRO ACCENT DANS LES NOMS DE FICHIERS ET DOSSIERS** :
   Tous les fichiers et dossiers créés respectent l'ASCII pur sans accents (\`References\`, \`01_Projets\`, \`261030 Reunion.md\`). Le texte interne des notes conserve ses accents normaux.

2. **ZÉRO INTUITION / CONFIRMATION SYSTÉMATIQUE** :
   Ne jamais inventer la signification d'un sigle, d'un acronyme ou d'un nom de contact inconnu. En cas de doute, demander confirmation à l'utilisateur.

3. **RÈGLE DU JOURNAL CONTINU POUR LES RÉUNIONS RÉCURRENTES** :
   Chaque réunion récurrente possède une note longue continue dans \`${projects}/\` ou \`Reunions/\`. À chaque review, le contenu de la note Nvoke est injecté sous l'en-tête de date normé : \`## YYMMDD - Ordre du jour & Relevé de décisions\`.

4. **TRAITEMENT PRIORITAIRE DES COMMANDES \`@agent\`** :
   Toute ligne commençant par \`@agent\` (insérée via \`/agent\` dans Nvoke) constitue une instruction directe ou une question adressée à l'agent. Lors du run de review, l'agent **doit obligatoirement s'arrêter dessus**, exécuter la demande ou engager la discussion en chat avant d'archiver la note.

---

## 🔄 Le Workflow de Review en 5 Étapes

1. **Scan du sas \`${nvoke}/\`** :
   - Lister toutes les notes \`.md\` présentes.
   - Repérer en priorité les lignes \`@agent\` (instructions directes pour l'agent).
   - Identifier les tâches ouvertes (\`- [ ]\`) et terminées (\`- [x]\`).

2. **Consolidation dans le Second Brain (\`${projects}/\`)** :
   - Pour chaque note liée à un projet existant ou mentionnant un chantier :
     - Si le projet possède une note de flux (ex: \`00_flow.md\`), injecter les décisions et jalons clés.
     - Si c'est un nouveau projet, proposer la création du dossier sous \`${projects}/<Nom_Projet>/\`.

3. **Rapprochement & Traitement des Todos** :
   - Présenter le tableau des actions ouvertes (\`- [ ]\`).
   - Si une note mentionne des actions accomplies (\`#done\`), proposer la validation \`- [x]\` correspondante.
   - *(Optionnel)* : Si un outil de gestion externe (Asana, Todoist, Linear) est utilisé, préparer les tâches correspondantes.

4. **Cycle de Vie & Archivage Quotidien (\`${archives}/\`)** :
   - **Notes avec \`- [ ]\` ouverts restants** : Conserver dans \`${nvoke}/\` (nettoyée et reformatée).
   - **Notes entièrement traitées (tous les todos résolus ou pas de todos)** :
     - Si des images locales sont référencées (\`nvoke/images/\`), les conserver dans le coffre.
     - Fusionner le texte de la note dans l'archive quotidienne : \`${archives}/YYMMDD_nvoke.md\`.
     - Supprimer la note d'origine de \`${nvoke}/\` pour vider le sas.

5. **Restitution & Clôture** :
   - Conclure par une synthèse incisive en chat : arbitrages actés, notes archivées et stock d'actions restantes.
`;
  }

  // Universal Prompt
  return `Tu es mon assistant quotidien pour le tri, la consolidation et l'archivage de mes notes Nvoke dans mon coffre Obsidian.

## Emplacements de mon coffre Obsidian :
- Racine du Vault : ${vault}
- Sas de notes rapides Nvoke : ${nvoke}
- Dossier des projets & notes longues : ${projects}/
- Dossier d'archivage quotidien : ${archives}/

## Protocole de review pas à pas lorsque je lance une session :
1. **Scan du sas Nvoke** : Lis l'ensemble des notes présentes dans \`${nvoke}\`.
2. **Traitement des commandes \`@agent\`** : Si une note contient une ligne commençant par \`@agent\`, arrête-toi dessus en priorité pour exécuter l'instruction demandée ou me répondre en chat avant d'archiver la note.
3. **Consolidation dans les projets** : Injecte les informations pertinentes, comptes-rendus de réunion et décisions dans les notes de suivi sous \`${projects}/\`.
4. **Rapprochement des todos** : Liste les tâches ouvertes (\`- [ ]\`) et valide (\`- [x]\`) celles indiquées comme réalisées (\`#done\`).
5. **Archivage propre** : Pour chaque note dont le contenu a été dispatché et dont les todos sont résolus :
   - Fusionne son contenu dans l'archive du jour : \`${archives}/YYMMDD_nvoke.md\`.
   - Supprime la note du sas \`${nvoke}/\` pour le laisser vide et prêt pour la suite.
6. **Restitution** : Présente-moi un résumé clair de ce qui a été classé, archivé et de mes priorités restantes.`;
}

function updateAISkillsPreviews() {
  if (consultSkillPreview) {
    consultSkillPreview.textContent = generateConsultationContent(currentConsultTab);
  }
  if (reviewSkillPreview) {
    reviewSkillPreview.textContent = generateReviewContent(currentReviewTab);
  }
  if (obsidianSasPathPreview) {
    const vault = (obsidianVaultInput && obsidianVaultInput.value.trim()) || '';
    obsidianSasPathPreview.textContent = vault ? `${vault}\\nvoke` : '[Vault]/nvoke';
  }
}

const SETTINGS_SECTION_META = {
  general: {
    title: 'Général & Fenêtre',
    desc: "Raccourci d'invocation et comportement de la fenêtre."
  },
  storage: {
    title: 'Stockage, Obsidian & I.A.',
    desc: 'Dossier des notes (.md), coffre Obsidian et génération des skills I.A.'
  },
  calendar: {
    title: 'Calendrier Outlook',
    desc: 'Synchronisation de tes réunions (.ics) pour les mentions $.'
  },
  updates: {
    title: 'Mises à jour',
    desc: 'Vérification automatique et version actuelle de Nvoke.'
  }
};

function switchSettingsSection(sectionName) {
  const meta = SETTINGS_SECTION_META[sectionName] || SETTINGS_SECTION_META.general;
  if (settingsSectionTitle) settingsSectionTitle.textContent = meta.title;
  if (settingsSectionDesc) settingsSectionDesc.textContent = meta.desc;

  document.querySelectorAll('.settings-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === sectionName);
  });
  document.querySelectorAll('.settings-section').forEach(sec => {
    sec.classList.toggle('active', sec.dataset.section === sectionName);
  });
}

async function openSettings() {
  appConfig = await window.api.getConfig();
  shortcutInput.value = appConfig.shortcut || 'CommandOrControl+Alt+N';
  notesDirInput.value = appConfig.notesDir || '';
  alwaysOnTopCheckbox.checked = appConfig.alwaysOnTop !== false;
  hideOnBlurCheckbox.checked = !!appConfig.hideOnBlur;

  // Obsidian Integration values
  const isObsidian = !!appConfig.isObsidianIntegration;
  if (obsidianIntegrationCheckbox) {
    obsidianIntegrationCheckbox.checked = isObsidian;
  }
  if (obsidianVaultInput) {
    obsidianVaultInput.value = appConfig.obsidianVaultDir || '';
  }
  if (obsidianProjectsInput) {
    obsidianProjectsInput.value = appConfig.obsidianProjectsFolder || 'nvoke_topics';
  }
  if (obsidianArchivesInput) {
    obsidianArchivesInput.value = appConfig.obsidianArchivesFolder || 'nvoke_archive';
  }

  if (normalStorageContainer && obsidianStorageContainer && aiIntegrationSection) {
    normalStorageContainer.classList.toggle('hidden', isObsidian);
    obsidianStorageContainer.classList.toggle('hidden', !isObsidian);
    aiIntegrationSection.classList.toggle('hidden', !isObsidian);
  }
  if (aiIntegrationDisabledHint) {
    aiIntegrationDisabledHint.classList.toggle('hidden', isObsidian);
  }
  syncAiFoldersSetupView(isObsidian);

  if (calendarIcsUrlInput) {
    calendarIcsUrlInput.value = appConfig.calendarIcsUrl || '';
  }
  if (calendarExcludedTermsInput) {
    calendarExcludedTermsInput.value = appConfig.calendarExcludedTerms || 'NOTO2A';
  }
  if (testCalendarStatus) {
    testCalendarStatus.textContent = '';
    testCalendarStatus.className = 'calendar-status-text';
  }

  // Update Settings values
  if (autoCheckUpdatesCheckbox) {
    autoCheckUpdatesCheckbox.checked = appConfig.autoCheckUpdates !== false;
  }
  if (currentAppVersionLabel && window.api.getAppVersion) {
    try {
      const v = await window.api.getAppVersion();
      currentAppVersionLabel.textContent = `v${v}`;
    } catch (_e) {}
  }
  if (updateCheckStatus) {
    updateCheckStatus.textContent = '';
    updateCheckStatus.className = 'update-status-text';
  }

  updateAISkillsPreviews();
  switchSettingsSection('general');
  settingsModal.classList.remove('hidden');
  if (settingsBtn) settingsBtn.classList.add('active');
}

function syncAiFoldersSetupView(isAiEnabled) {
  if (!aiSetupChoiceBox || !aiFoldersGrid) return;
  const configured = Boolean(appConfig && appConfig.aiFoldersConfigured);
  aiSetupChoiceBox.classList.toggle('hidden', !isAiEnabled || configured);
  aiFoldersGrid.classList.toggle('hidden', !isAiEnabled || !configured);
}

function closeSettings() {
  settingsModal.classList.add('hidden');
  if (settingsBtn) settingsBtn.classList.remove('active');
}

// Update Notification Helper
function showUpdateNotification(info) {
  if (!info || !info.updateAvailable || info.isDismissed) return;
  if (!updateBanner) return;
  if (updateVersionTag) updateVersionTag.textContent = `v${info.latestVersion}`;
  if (updateDownloadBtn) {
    updateDownloadBtn.onclick = () => {
      window.api.openRelease(info.downloadUrl);
    };
  }
  if (updateDismissBtn) {
    updateDismissBtn.onclick = () => {
      updateBanner.classList.add('hidden');
      window.api.dismissUpdate(info.latestVersion);
    };
  }
  updateBanner.classList.remove('hidden');
}

// ----------------------------------------------------
// Shortcuts Modal
// ----------------------------------------------------
function openShortcuts() {
  shortcutsModal.classList.remove('hidden');
}

function closeShortcuts() {
  shortcutsModal.classList.add('hidden');
}

function updateLockBtnVisual(isLocked) {
  if (!lockBtn) return;
  lockBtn.classList.toggle('active', isLocked);
  if (lockIconClosed && lockIconOpen) {
    lockIconClosed.classList.toggle('hidden', !isLocked);
    lockIconOpen.classList.toggle('hidden', isLocked);
  }
  lockBtn.title = isLocked
    ? 'Fenêtre verrouillée (Alt+L) : reste ouverte à la perte de focus'
    : 'Fenêtre non verrouillée (Alt+L) : se ferme à la perte de focus';
}

async function toggleWindowLock() {
  if (!appConfig) {
    appConfig = await window.api.getConfig();
  }
  const isCurrentlyLocked = !appConfig.hideOnBlur;
  const newLockedState = !isCurrentlyLocked;
  const newHideOnBlur = !newLockedState;

  appConfig.hideOnBlur = newHideOnBlur;
  if (hideOnBlurCheckbox) {
    hideOnBlurCheckbox.checked = newHideOnBlur;
  }

  updateLockBtnVisual(newLockedState);
  await window.api.updateConfig({ hideOnBlur: newHideOnBlur });
}

async function saveSettings() {
  const newShortcut = shortcutInput.value.trim();
  const alwaysOnTop = alwaysOnTopCheckbox.checked;
  const hideOnBlur = hideOnBlurCheckbox.checked;
  const calendarIcsUrl = calendarIcsUrlInput ? calendarIcsUrlInput.value.trim() : '';
  const calendarExcludedTerms = calendarExcludedTermsInput ? calendarExcludedTermsInput.value.trim() : 'NOTO2A';

  const isObsidianIntegration = obsidianIntegrationCheckbox ? obsidianIntegrationCheckbox.checked : false;
  const obsidianVaultDir = obsidianVaultInput ? obsidianVaultInput.value.trim() : '';
  const obsidianProjectsFolder = (obsidianProjectsInput && obsidianProjectsInput.value.trim()) || 'nvoke_topics';
  const obsidianArchivesFolder = (obsidianArchivesInput && obsidianArchivesInput.value.trim()) || 'nvoke_archive';
  const autoCheckUpdates = autoCheckUpdatesCheckbox ? autoCheckUpdatesCheckbox.checked : true;
  const aiFoldersConfigured = Boolean(appConfig && appConfig.aiFoldersConfigured);

  const targetNotesDir = (isObsidianIntegration && obsidianVaultDir)
    ? `${obsidianVaultDir}\\nvoke`
    : notesDirInput.value.trim();

  if (appConfig) {
    appConfig.hideOnBlur = hideOnBlur;
    appConfig.alwaysOnTop = alwaysOnTop;
    appConfig.calendarIcsUrl = calendarIcsUrl;
    appConfig.calendarExcludedTerms = calendarExcludedTerms;
    appConfig.isObsidianIntegration = isObsidianIntegration;
    appConfig.obsidianVaultDir = obsidianVaultDir;
    appConfig.obsidianProjectsFolder = obsidianProjectsFolder;
    appConfig.obsidianArchivesFolder = obsidianArchivesFolder;
    appConfig.autoCheckUpdates = autoCheckUpdates;
    appConfig.notesDir = targetNotesDir;
  }
  updateLockBtnVisual(!hideOnBlur);

  const updated = await window.api.updateConfig({
    shortcut: newShortcut,
    alwaysOnTop,
    hideOnBlur,
    calendarIcsUrl,
    calendarExcludedTerms,
    isObsidianIntegration,
    obsidianVaultDir,
    obsidianProjectsFolder,
    obsidianArchivesFolder,
    autoCheckUpdates,
    aiFoldersConfigured,
    notesDir: targetNotesDir
  });

  if (updated) {
    appConfig = updated;
    await loadNotesList();
    allTodos = extractTodosFromAllNotes();
    updateTodosCountBadges();
  }

  closeSettings();
}

// ----------------------------------------------------
// Keyboard Shortcuts & Event Listeners
// ----------------------------------------------------
document.addEventListener('keydown', async (e) => {
  // ESC -> Hide active modal or hide window and reset to a fresh note for next invocation
  if (e.key === 'Escape') {
    if (!confirmModal.classList.contains('hidden')) {
      confirmModal.classList.add('hidden');
      if (pendingConfirmResolve) pendingConfirmResolve(false);
      return;
    }
    if (aiInfoModal && !aiInfoModal.classList.contains('hidden')) {
      aiInfoModal.classList.add('hidden');
      return;
    }
    if (!shortcutsModal.classList.contains('hidden')) {
      closeShortcuts();
      return;
    }
    if (!settingsModal.classList.contains('hidden')) {
      closeSettings();
      return;
    }
    if (onboardingModal && !onboardingModal.classList.contains('hidden')) {
      await finishOnboarding(true);
      return;
    }
    await triggerSaveNow();
    await createNewNote();
    window.api.hideApp({ skipSaveNotify: true });
    return;
  }

  // Ctrl+? or Ctrl+/ -> Toggle Shortcuts Modal
  if ((e.ctrlKey || e.metaKey) && (e.key === '?' || (e.shiftKey && e.key === '/'))) {
    e.preventDefault();
    if (shortcutsModal.classList.contains('hidden')) {
      openShortcuts();
    } else {
      closeShortcuts();
    }
    return;
  }

  // Ctrl+Tab -> Toggle between Editor and Explorer
  if ((e.ctrlKey || e.metaKey) && e.key === 'Tab') {
    e.preventDefault();
    toggleView();
    return;
  }

  // Ctrl+N -> New Note
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    createNewNote();
    return;
  }

  // Ctrl+S -> Force save
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    activeNote.isDirty = true;
    await triggerSaveNow();
    return;
  }

  // Alt+C -> Toggle Companion Mode (colonne 25%, pleine hauteur bord-à-bord)
  if (e.altKey && (e.key === 'c' || e.key === 'C')) {
    e.preventDefault();
    window.api.toggleCompanionMode();
    return;
  }

  // Alt+L -> Toggle Window Lock (maintien de la fenêtre active / anti-fermeture focus)
  if (e.altKey && (e.key === 'l' || e.key === 'L')) {
    e.preventDefault();
    await toggleWindowLock();
    return;
  }

  // Arrow navigation in Explorer View
  if (currentView === 'explorer' && currentFilteredNotes.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedNoteIndex = (selectedNoteIndex + 1) % currentFilteredNotes.length;
      updateCardSelectionVisual();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedNoteIndex = (selectedNoteIndex - 1 + currentFilteredNotes.length) % currentFilteredNotes.length;
      updateCardSelectionVisual();
      return;
    }
    if (e.key === 'Enter') {
      if (selectedNoteIndex >= 0 && selectedNoteIndex < currentFilteredNotes.length) {
        e.preventDefault();
        openNote(currentFilteredNotes[selectedNoteIndex].filename);
        return;
      }
    }
    if ((e.key === 'p' || e.key === 'P') && document.activeElement !== searchInput) {
      if (selectedNoteIndex >= 0 && selectedNoteIndex < currentFilteredNotes.length) {
        e.preventDefault();
        togglePinNote(currentFilteredNotes[selectedNoteIndex]);
        return;
      }
    }
  }

  // Keyboard navigation in Todos View
  if (currentView === 'todos' && currentFilteredTodos.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedTodoIndex = (selectedTodoIndex + 1) % currentFilteredTodos.length;
      updateTodoSelectionVisual();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedTodoIndex = (selectedTodoIndex - 1 + currentFilteredTodos.length) % currentFilteredTodos.length;
      updateTodoSelectionVisual();
      return;
    }
    if (e.key === ' ' && document.activeElement !== todosSearchInput) {
      e.preventDefault();
      if (selectedTodoIndex >= 0 && selectedTodoIndex < currentFilteredTodos.length) {
        toggleTodoChecked(currentFilteredTodos[selectedTodoIndex]);
      }
      return;
    }
    if (e.key === 'Enter' && document.activeElement !== todosSearchInput) {
      if (selectedTodoIndex >= 0 && selectedTodoIndex < currentFilteredTodos.length) {
        e.preventDefault();
        openNoteAtTodo(currentFilteredTodos[selectedTodoIndex]);
        return;
      }
    }
  }
});

// Helper to exit inline formatting (bold, italic, code, underline, highlight, code block)
function tryExitInlineFormatting(editor, val, caret, lineStart, actualLineEnd) {
  const lineBeforeCaret = val.slice(lineStart, caret);
  const lineAfterCaret = val.slice(caret, actualLineEnd);

  // A. Immediately at a closing token (e.g. **bold|**, *italic|*, `code|`, </u>, ==mark|==)
  const immediateTokens = ['***', '___', '**', '__', '</u>', '*', '_', '`', '=='];
  for (const tok of immediateTokens) {
    if (lineAfterCaret.startsWith(tok)) {
      const nextPos = caret + tok.length;
      editor.setSelectionRange(nextPos, nextPos);
      return true;
    }
  }

  // B. Inside an inline formatting span on this line (e.g. **bo|ld**)
  const formattingPairs = [
    { open: '***', close: '***' },
    { open: '___', close: '___' },
    { open: '**', close: '**' },
    { open: '__', close: '__' },
    { open: '<u>', close: '</u>' },
    { open: '`', close: '`' },
    { open: '==', close: '==' },
    { open: '*', close: '*' },
    { open: '_', close: '_' }
  ];

  for (const pair of formattingPairs) {
    if (pair.open === '<u>') {
      const openIdx = lineBeforeCaret.lastIndexOf('<u>');
      const closeBefore = lineBeforeCaret.lastIndexOf('</u>');
      const closeAfter = lineAfterCaret.indexOf('</u>');
      if (openIdx !== -1 && openIdx > closeBefore && closeAfter !== -1) {
        const nextPos = caret + closeAfter + 4; // '</u>'.length
        editor.setSelectionRange(nextPos, nextPos);
        return true;
      }
    } else {
      const openCount = lineBeforeCaret.split(pair.open).length - 1;
      if (openCount % 2 === 1) {
        const closeIdx = lineAfterCaret.indexOf(pair.close);
        if (closeIdx !== -1) {
          const nextPos = caret + closeIdx + pair.close.length;
          editor.setSelectionRange(nextPos, nextPos);
          return true;
        }
      }
    }
  }

  // C. Multiline code block (``` ... ```)
  const afterCaret = val.slice(caret);
  const codeCloseIndex = afterCaret.indexOf('```');
  if (codeCloseIndex !== -1 && val.slice(0, caret).lastIndexOf('```') !== -1) {
    const jumpPos = caret + codeCloseIndex + 3;
    let nextPos = jumpPos;
    if (val[jumpPos] === '\n') {
      nextPos += 1;
    } else {
      editor.setRangeText('\n', jumpPos, jumpPos, 'end');
    }
    editor.setSelectionRange(nextPos, nextPos);
    return true;
  }

  return false;
}

// Editor-specific keyboard handling (Lists, Tab Jump, Slash Commands, Shortcuts)
editor.addEventListener('keydown', (e) => {
  // Slash Commands Floating Menu Keyboard Navigation
  if (isSlashMenuOpen && currentSlashMatches.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      slashMenuIndex = (slashMenuIndex + 1) % currentSlashMatches.length;
      updateSlashMenuSelection();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      slashMenuIndex = (slashMenuIndex - 1 + currentSlashMatches.length) % currentSlashMatches.length;
      updateSlashMenuSelection();
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      executeSlashCommand(currentSlashMatches[slashMenuIndex]);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideSlashMenu();
      return;
    }
  }

  // Meeting Tags ($) Floating Menu Keyboard Navigation
  if (isMeetingMenuOpen && currentMeetingItems.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      meetingMenuIndex = (meetingMenuIndex + 1) % currentMeetingItems.length;
      updateMeetingMenuSelection();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      meetingMenuIndex = (meetingMenuIndex - 1 + currentMeetingItems.length) % currentMeetingItems.length;
      updateMeetingMenuSelection();
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      executeMeetingTag(currentMeetingItems[meetingMenuIndex]);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      meetingDismissedAt = meetingTriggerPos;
      hideMeetingMenu();
      return;
    }
  }

  // 1. Tab & Shift+Tab handling: Native List Indentation (2 spaces per level)
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const isShift = e.shiftKey;
    const val = editor.value;
    const selStart = editor.selectionStart;
    const selEnd = editor.selectionEnd;

    // Multi-line selection handling
    if (selStart !== selEnd && val.slice(selStart, selEnd).includes('\n')) {
      e.preventDefault();
      const firstLineStart = val.lastIndexOf('\n', selStart - 1) + 1;
      const lastLineEnd = val.indexOf('\n', selEnd);
      const actualEnd = lastLineEnd === -1 ? val.length : lastLineEnd;
      const selectedBlock = val.slice(firstLineStart, actualEnd);
      const lines = selectedBlock.split('\n');

      let newBlock;
      let newSelStart = selStart;
      let newSelEnd = selEnd;

      if (!isShift) {
        newBlock = lines.map(l => '  ' + l).join('\n');
        newSelStart += 2;
        newSelEnd += lines.length * 2;
      } else {
        let removedTotal = 0;
        let firstLineRemoved = 0;
        const unindented = lines.map((l, idx) => {
          const removed = Math.min(2, (l.match(/^ {1,2}/) || [''])[0].length);
          removedTotal += removed;
          if (idx === 0) firstLineRemoved = removed;
          return l.slice(removed);
        });
        newBlock = unindented.join('\n');
        newSelStart = Math.max(firstLineStart, selStart - firstLineRemoved);
        newSelEnd = Math.max(newSelStart, selEnd - removedTotal);
      }

      editor.setRangeText(newBlock, firstLineStart, actualEnd, 'end');
      editor.setSelectionRange(newSelStart, newSelEnd);
      updateBackdrop();
      triggerAutoSave();
      return;
    }

    // Single line handling (with caret or partial inline selection)
    const caret = selStart;
    const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
    const lineEnd = val.indexOf('\n', caret);
    const actualLineEnd = lineEnd === -1 ? val.length : lineEnd;
    const lineText = val.slice(lineStart, actualLineEnd);

    // Check if line is a Todo list, Bullet list, or Numbered list
    const todoMatch = lineText.match(/^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/);
    const bulletMatch = lineText.match(/^(\s*)([-*+]+)(\s+)(.*)$/);
    const numMatch = lineText.match(/^(\s*)(\d+\.)(\s+)(.*)$/);
    const isListLine = Boolean(todoMatch || bulletMatch || numMatch);

    // If Shift+Tab: Unindent list items or leading spaces
    if (isShift) {
      e.preventDefault();
      const spacesMatch = lineText.match(/^ {1,2}/);
      if (spacesMatch) {
        const removed = spacesMatch[0].length;
        const newLine = lineText.slice(removed);
        editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
        const newCaret = Math.max(lineStart, caret - removed);
        editor.setSelectionRange(newCaret, newCaret);
        updateBackdrop();
        triggerAutoSave();
        return;
      } else if (bulletMatch && bulletMatch[2].length > 1) {
        const reduced = bulletMatch[2].slice(0, -1);
        const newLine = `${bulletMatch[1]}${reduced}${bulletMatch[3]}${bulletMatch[4]}`;
        editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
        const newCaret = Math.max(lineStart, caret - 1);
        editor.setSelectionRange(newCaret, newCaret);
        updateBackdrop();
        triggerAutoSave();
        return;
      }
      return;
    }

    // Normal Tab (!isShift):
    e.preventDefault();

    // Priority 1: If cursor is inside or right before inline formatting (**bold**, *italic*, <u>underline</u>, `code`, ==mark==, or ```codeblock```), exit it!
    if (tryExitInlineFormatting(editor, val, caret, lineStart, actualLineEnd)) {
      updateBackdrop();
      triggerAutoSave();
      return;
    }

    // Priority 2: Only when NOT inside formatting, indent line level by 2 spaces
    let newLine;
    if (bulletMatch && bulletMatch[2].length > 1) {
      const normalizedBullet = bulletMatch[2].slice(0, 1);
      newLine = `  ${bulletMatch[1]}${normalizedBullet}${bulletMatch[3]}${bulletMatch[4]}`;
    } else {
      newLine = '  ' + lineText;
    }
    editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
    const newCaret = caret + 2;
    editor.setSelectionRange(newCaret, newCaret);
    updateBackdrop();
    triggerAutoSave();
    return;
  }

  // 2. Ctrl+B -> Insert **bold**
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
    e.preventDefault();
    surroundSelectionWith('**');
    return;
  }

  // 3. Ctrl+I -> Insert *italic*
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
    e.preventDefault();
    surroundSelectionWith('*');
    return;
  }

  // 4. Ctrl+U -> Insert <u>underline</u>
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
    e.preventDefault();
    surroundSelectionWith('<u>', '</u>');
    return;
  }

  // 5. Enter key -> Continuation / Sortie automatique de listes natives
  if (e.key === 'Enter') {
    const val = editor.value;
    const caret = editor.selectionStart;
    const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
    const lineEnd = val.indexOf('\n', caret);
    const actualLineEnd = lineEnd === -1 ? val.length : lineEnd;
    const lineText = val.slice(lineStart, caret);
    const textAfterCaret = val.slice(caret, actualLineEnd);

    // Shift + Enter dans une liste -> saut de ligne indenté sous le texte de la puce
    if (e.shiftKey) {
      const listMatch = lineText.match(/^(\s*)([-*+]|\d+\.)(\s+(?:\[[ xX]\]\s*)?)/);
      const indentLineMatch = lineText.match(/^(\s{2,})(.*)$/);
      if (listMatch) {
        e.preventDefault();
        const indentSize = (listMatch[1] + listMatch[2] + listMatch[3]).length;
        const indentSpaces = ' '.repeat(indentSize);
        insertTextAtCaretAndMove('\n' + indentSpaces);
        return;
      } else if (indentLineMatch) {
        e.preventDefault();
        insertTextAtCaretAndMove('\n' + indentLineMatch[1]);
        return;
      }
    }

    // Check bullet list / todo / numbered list / quote patterns with native indentation
    const todoMatch = lineText.match(/^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/);
    const bulletMatch = lineText.match(/^(\s*)([-*+]+)(\s+)(.*)$/);
    const numMatch = lineText.match(/^(\s*)(\d+)(\.\s+)(.*)$/);
    const quoteMatch = lineText.match(/^(\s*)(>+)(\s*)(.*)$/);

    if (quoteMatch) {
      e.preventDefault();
      const content = quoteMatch[4].trim();
      const isItemEmpty = content === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        // Ligne vide -> sortir de la citation
        editor.setRangeText('', lineStart, actualLineEnd, 'end');
      } else {
        // Continuer la citation sur la nouvelle ligne
        const prefix = `${quoteMatch[1]}${quoteMatch[2]} `;
        insertTextAtCaretAndMove(`\n${prefix}`);
      }
      updateBackdrop();
      triggerAutoSave();
      return;
    }

    if (todoMatch) {
      e.preventDefault();
      const content = todoMatch[5].trim();
      const isItemEmpty = content === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        // Ligne vide -> désindenter d'un niveau ou sortir de la liste
        if (todoMatch[1].length >= 2) {
          const reducedIndent = todoMatch[1].slice(2);
          const newLine = `${reducedIndent}${todoMatch[2]}${todoMatch[3]}`;
          editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          editor.setSelectionRange(newPos, newPos);
        } else {
          editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
      } else {
        const indent = todoMatch[1];
        const bullet = todoMatch[2].startsWith('-') ? '-' : todoMatch[2];
        insertTextAtCaretAndMove(`\n${indent}${bullet} [ ] `);
      }
      updateBackdrop();
      triggerAutoSave();
      return;
    }

    if (bulletMatch) {
      e.preventDefault();
      const content = bulletMatch[4].trim();
      const isItemEmpty = content === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        // Ligne vide -> désindenter d'un niveau ou sortir de la liste
        if (bulletMatch[1].length >= 2) {
          const reducedIndent = bulletMatch[1].slice(2);
          const bullet = bulletMatch[2].startsWith('-') ? '-' : bulletMatch[2];
          const newLine = `${reducedIndent}${bullet}${bulletMatch[3]}`;
          editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          editor.setSelectionRange(newPos, newPos);
        } else if (bulletMatch[2].length > 1) {
          const reduced = bulletMatch[2].slice(0, -1);
          const newLine = `${bulletMatch[1]}${reduced}${bulletMatch[3]}`;
          editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          editor.setSelectionRange(newPos, newPos);
        } else {
          editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
      } else {
        const indent = bulletMatch[1];
        const bullet = bulletMatch[2].startsWith('-') ? '-' : bulletMatch[2];
        insertTextAtCaretAndMove(`\n${indent}${bullet}${bulletMatch[3]}`);
      }
      updateBackdrop();
      triggerAutoSave();
      return;
    }

    if (numMatch) {
      e.preventDefault();
      const content = numMatch[4].trim();
      const isItemEmpty = content === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        if (numMatch[1].length >= 2) {
          const reducedIndent = numMatch[1].slice(2);
          const newLine = `${reducedIndent}1${numMatch[3]}`;
          editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          editor.setSelectionRange(newPos, newPos);
        } else {
          editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
      } else {
        const nextNum = parseInt(numMatch[2], 10) + 1;
        insertTextAtCaretAndMove(`\n${numMatch[1]}${nextNum}${numMatch[3]}`);
      }
      updateBackdrop();
      triggerAutoSave();
      return;
    }

    // Continuation d'une ligne indentée (multi-lignes dans une liste ou bloc indenté)
    const indentLineMatch = lineText.match(/^(\s{2,})(.*)$/);
    if (indentLineMatch) {
      e.preventDefault();
      const content = indentLineMatch[2].trim();
      const isItemEmpty = content === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        // Ligne indentée vide -> désindenter de 2 espaces ou vider la ligne
        if (indentLineMatch[1].length > 2) {
          const reducedIndent = indentLineMatch[1].slice(2);
          editor.setRangeText(reducedIndent, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + reducedIndent.length;
          editor.setSelectionRange(newPos, newPos);
        } else {
          editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
      } else {
        // Poursuivre la même indentation sous la puce / le texte
        insertTextAtCaretAndMove(`\n${indentLineMatch[1]}`);
      }
      updateBackdrop();
      triggerAutoSave();
      return;
    }
  }

  // 6. Space or Enter -> Detection des slash commands (/todo, /quote, /agent)
  if (e.key === ' ' || e.key === 'Enter') {
    const val = editor.value;
    const caret = editor.selectionStart;
    const textBeforeCaret = val.slice(0, caret);
    const match = textBeforeCaret.match(/(\/(?:todo|quote|agent))$/i);
    if (match) {
      e.preventDefault();
      const cmd = match[1].toLowerCase();
      const cmdStart = caret - cmd.length;
      editor.setRangeText('', cmdStart, caret, 'end');
      handleSlashCommand(cmd);
      return;
    }
  }
});

// Scroll sync between textarea and visual backdrop
editor.addEventListener('scroll', () => {
  syncScroll();
});

// Native paste handler for images and formatted tables
editor.addEventListener('paste', async (e) => {
  const handled = await handleImagePaste(e);
  if (!handled) {
    setTimeout(() => {
      const currentVal = editor.value;
      if (currentVal && currentVal.includes('|')) {
        const selStart = editor.selectionStart;
        const formatted = formatMarkdownTables(currentVal);
        if (formatted !== currentVal) {
          editor.value = formatted;
          const newPos = Math.min(selStart, formatted.length);
          editor.setSelectionRange(newPos, newPos);
        }
      }
      updateBackdrop();
      queueAutoSave();
    }, 0);
  }
});

// Editor input listener
editor.addEventListener('input', () => {
  updateBackdrop();
  checkSlashMenuTrigger();
  checkMeetingMenuTrigger();
  queueAutoSave();
});

// Dismiss floating menus on editor click or outside click
editor.addEventListener('click', () => {
  hideSlashMenu();
  hideMeetingMenu();
});

document.addEventListener('mousedown', (e) => {
  if (isMeetingMenuOpen && meetingMenu && !meetingMenu.contains(e.target)) {
    hideMeetingMenu();
  }
  if (isSlashMenuOpen && slashMenu && !slashMenu.contains(e.target)) {
    hideSlashMenu();
  }
});

// Title Input Listeners
noteTitleInput.addEventListener('input', () => {
  checkMeetingMenuTriggerForTitle();
});

noteTitleInput.addEventListener('keydown', (e) => {
  // Navigation in Meeting Menu ($) if open from title
  if (isMeetingMenuOpen && activeMeetingTarget === 'title' && currentMeetingItems.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      meetingMenuIndex = (meetingMenuIndex + 1) % currentMeetingItems.length;
      updateMeetingMenuSelection();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      meetingMenuIndex = (meetingMenuIndex - 1 + currentMeetingItems.length) % currentMeetingItems.length;
      updateMeetingMenuSelection();
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      executeMeetingTag(currentMeetingItems[meetingMenuIndex]);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      hideMeetingMenu();
      return;
    }
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    hideMeetingMenu();
    commitTitleChangeAndSave();
    editor.focus();
    return;
  }

  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    hideMeetingMenu();
    commitTitleChangeAndSave();
    editor.focus();
    return;
  }
});

noteTitleInput.addEventListener('blur', () => {
  setTimeout(() => {
    if (!isMeetingMenuOpen) {
      commitTitleChangeAndSave();
    }
  }, 120);
});

// UI Event Handlers
tabWriteBtn.addEventListener('click', () => switchView('editor'));
tabExploreBtn.addEventListener('click', () => switchView('explorer'));
tabTodosBtn.addEventListener('click', () => switchView('todos'));
if (tabPinnedBtn) {
  tabPinnedBtn.addEventListener('click', () => {
    if (appConfig && appConfig.pinnedNoteFilename) {
      openNote(appConfig.pinnedNoteFilename);
    }
  });
}
newNoteBtn.addEventListener('click', () => createNewNote());
companionModeBtn.addEventListener('click', async () => {
  await window.api.toggleCompanionMode();
});
if (lockBtn) {
  lockBtn.addEventListener('click', async () => {
    await toggleWindowLock();
  });
}

window.api.onCompanionModeChanged((isCompanion) => {
  document.body.classList.toggle('is-companion', isCompanion);
  companionModeBtn.classList.toggle('active', isCompanion);
  companionModeBtn.title = isCompanion
    ? 'Quitter le mode compagnon (Alt+C)'
    : 'Mode compagnon réunion (Alt+C : colonne 25%, pleine hauteur)';
});

themeToggleBtn.addEventListener('click', () => toggleTheme());
if (headerOpenFolderBtn) {
  headerOpenFolderBtn.addEventListener('click', () => {
    window.api.openNotesFolder();
  });
}
settingsBtn.addEventListener('click', () => {
  if (!settingsModal.classList.contains('hidden')) {
    closeSettings();
  } else {
    openSettings();
  }
});
hideBtn.addEventListener('click', async () => {
  await triggerSaveNow();
  await createNewNote();
  window.api.hideApp({ skipSaveNotify: true });
});
backToWriteBtn.addEventListener('click', () => switchView('editor'));

// Search input (Explorer)
searchInput.addEventListener('input', () => {
  clearSearchBtn.classList.toggle('hidden', !searchInput.value);
  selectedNoteIndex = 0;
  renderFilteredNotes();
});

clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearSearchBtn.classList.add('hidden');
  selectedNoteIndex = 0;
  renderFilteredNotes();
});

// View 3: Todos Event Handlers
if (openTodoInEditorBtn) {
  openTodoInEditorBtn.addEventListener('click', () => {
    if (selectedTodoIndex >= 0 && selectedTodoIndex < currentFilteredTodos.length) {
      openNoteAtTodo(currentFilteredTodos[selectedTodoIndex]);
    }
  });
}

if (todosFilterPending) {
  todosFilterPending.addEventListener('click', () => {
    activeTodoFilter = 'pending';
    todosFilterPending.classList.add('active');
    todosFilterAll.classList.remove('active');
    todosFilterDone.classList.remove('active');
    selectedTodoIndex = 0;
    filterAndRenderTodos();
  });
}

if (todosFilterAll) {
  todosFilterAll.addEventListener('click', () => {
    activeTodoFilter = 'all';
    todosFilterPending.classList.remove('active');
    todosFilterAll.classList.add('active');
    todosFilterDone.classList.remove('active');
    selectedTodoIndex = 0;
    filterAndRenderTodos();
  });
}

if (todosFilterDone) {
  todosFilterDone.addEventListener('click', () => {
    activeTodoFilter = 'done';
    todosFilterPending.classList.remove('active');
    todosFilterAll.classList.remove('active');
    todosFilterDone.classList.add('active');
    selectedTodoIndex = 0;
    filterAndRenderTodos();
  });
}

if (todosSearchInput) {
  todosSearchInput.addEventListener('input', () => {
    todosSearchQuery = todosSearchInput.value || '';
    if (clearTodosSearchBtn) {
      clearTodosSearchBtn.classList.toggle('hidden', !todosSearchQuery);
    }
    selectedTodoIndex = 0;
    filterAndRenderTodos();
  });
}

if (clearTodosSearchBtn) {
  clearTodosSearchBtn.addEventListener('click', () => {
    todosSearchInput.value = '';
    todosSearchQuery = '';
    clearTodosSearchBtn.classList.add('hidden');
    selectedTodoIndex = 0;
    filterAndRenderTodos();
    todosSearchInput.focus();
  });
}

// Settings Events
closeSettingsBtn.addEventListener('click', () => closeSettings());
if (cancelSettingsBtn) {
  cancelSettingsBtn.addEventListener('click', () => closeSettings());
}
document.querySelectorAll('.settings-nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.section) {
      switchSettingsSection(btn.dataset.section);
    }
  });
});
saveSettingsBtn.addEventListener('click', () => saveSettings());
browseNotesDirBtn.addEventListener('click', async () => {
  const selected = await window.api.selectNotesFolder();
  if (selected) {
    notesDirInput.value = selected;
    await loadNotesList();
    allTodos = extractTodosFromAllNotes();
    updateTodosCountBadges();
  }
});
openNotesDirBtn.addEventListener('click', () => {
  window.api.openNotesFolder();
});

// Obsidian & AI Integration Events
if (obsidianIntegrationCheckbox) {
  obsidianIntegrationCheckbox.addEventListener('change', () => {
    const isObsidian = obsidianIntegrationCheckbox.checked;
    if (isObsidian && obsidianVaultInput && !obsidianVaultInput.value.trim() && notesDirInput && notesDirInput.value.trim()) {
      const curNotes = notesDirInput.value.trim();
      obsidianVaultInput.value = curNotes.replace(/[/\\]nvoke$/i, '');
    }
    if (normalStorageContainer) normalStorageContainer.classList.toggle('hidden', isObsidian);
    if (obsidianStorageContainer) obsidianStorageContainer.classList.toggle('hidden', !isObsidian);
    if (aiIntegrationSection) aiIntegrationSection.classList.toggle('hidden', !isObsidian);
    if (aiIntegrationDisabledHint) aiIntegrationDisabledHint.classList.toggle('hidden', isObsidian);
    syncAiFoldersSetupView(isObsidian);
    updateAISkillsPreviews();
  });
}

if (aiLearnMoreBtn && aiInfoModal) {
  aiLearnMoreBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    aiInfoModal.classList.remove('hidden');
  });
}
if (closeAiInfoBtn && aiInfoModal) {
  closeAiInfoBtn.addEventListener('click', () => aiInfoModal.classList.add('hidden'));
}
if (okAiInfoBtn && aiInfoModal) {
  okAiInfoBtn.addEventListener('click', () => aiInfoModal.classList.add('hidden'));
}

if (createAiFoldersBtn) {
  createAiFoldersBtn.addEventListener('click', async () => {
    const rootDir = (obsidianVaultInput && obsidianVaultInput.value.trim()) || (notesDirInput && notesDirInput.value.trim().replace(/[/\\]nvoke$/i, ''));
    if (!rootDir) return;
    const res = await window.api.createAiFolders({
      rootDir,
      topicsFolder: 'nvoke_topics',
      archiveFolder: 'nvoke_archive'
    });
    if (res && res.ok) {
      if (obsidianVaultInput) obsidianVaultInput.value = res.rootDir;
      if (obsidianProjectsInput) obsidianProjectsInput.value = res.topicsFolder;
      if (obsidianArchivesInput) obsidianArchivesInput.value = res.archiveFolder;
      if (appConfig) {
        appConfig.aiFoldersConfigured = true;
      }
      await window.api.updateConfig({
        isObsidianIntegration: true,
        obsidianVaultDir: res.rootDir,
        obsidianProjectsFolder: res.topicsFolder,
        obsidianArchivesFolder: res.archiveFolder,
        aiFoldersConfigured: true
      });
      syncAiFoldersSetupView(true);
      updateAISkillsPreviews();
    }
  });
}

if (chooseAiFoldersBtn) {
  chooseAiFoldersBtn.addEventListener('click', () => {
    if (appConfig) {
      appConfig.aiFoldersConfigured = true;
    }
    syncAiFoldersSetupView(true);
    if (obsidianProjectsInput) obsidianProjectsInput.focus();
  });
}

if (browseObsidianVaultBtn) {
  browseObsidianVaultBtn.addEventListener('click', async () => {
    const selected = await window.api.selectObsidianVault();
    if (selected) {
      obsidianVaultInput.value = selected;
      updateAISkillsPreviews();
    }
  });
}

if (openObsidianVaultBtn) {
  openObsidianVaultBtn.addEventListener('click', () => {
    window.api.openNotesFolder();
  });
}

if (obsidianProjectsInput) {
  obsidianProjectsInput.addEventListener('input', () => updateAISkillsPreviews());
}

if (obsidianArchivesInput) {
  obsidianArchivesInput.addEventListener('input', () => updateAISkillsPreviews());
}

document.querySelectorAll('.skill-tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const skill = btn.dataset.skill;
    const tab = btn.dataset.tab;
    const parent = btn.closest('.skill-tab-switch');
    if (parent) {
      parent.querySelectorAll('.skill-tab-btn').forEach(b => b.classList.remove('active'));
    }
    btn.classList.add('active');
    if (skill === 'consult') {
      currentConsultTab = tab;
    } else if (skill === 'review') {
      currentReviewTab = tab;
    }
    updateAISkillsPreviews();
  });
});

if (copyConsultSkillBtn) {
  copyConsultSkillBtn.addEventListener('click', async () => {
    const content = generateConsultationContent(currentConsultTab);
    try {
      await navigator.clipboard.writeText(content);
      copyConsultSkillBtn.classList.add('copied');
      const textSpan = copyConsultSkillBtn.querySelector('.copy-text');
      if (textSpan) textSpan.textContent = 'Copié !';
      setTimeout(() => {
        copyConsultSkillBtn.classList.remove('copied');
        if (textSpan) textSpan.textContent = 'Copier';
      }, 2000);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  });
}

if (copyReviewSkillBtn) {
  copyReviewSkillBtn.addEventListener('click', async () => {
    const content = generateReviewContent(currentReviewTab);
    try {
      await navigator.clipboard.writeText(content);
      copyReviewSkillBtn.classList.add('copied');
      const textSpan = copyReviewSkillBtn.querySelector('.copy-text');
      if (textSpan) textSpan.textContent = 'Copié !';
      setTimeout(() => {
        copyReviewSkillBtn.classList.remove('copied');
        if (textSpan) textSpan.textContent = 'Copier';
      }, 2000);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  });
}

if (testCalendarBtn) {
  testCalendarBtn.addEventListener('click', async () => {
    const url = calendarIcsUrlInput.value.trim();
    const excluded = calendarExcludedTermsInput.value.trim();
    if (!url) {
      testCalendarStatus.textContent = 'Veuillez saisir une URL .ics';
      testCalendarStatus.className = 'calendar-status-text error';
      return;
    }
    testCalendarStatus.textContent = 'Test du flux en cours...';
    testCalendarStatus.className = 'calendar-status-text loading';
    
    try {
      const res = await window.api.testCalendarUrl(url, excluded);
      if (res && res.success) {
        testCalendarStatus.textContent = `✅ OK : ${res.totalEvents} réus (${res.excludedCount} exclues), ${res.todayCount} ajd, ${res.weekCount} cette semaine.`;
        testCalendarStatus.className = 'calendar-status-text success';
      } else {
        testCalendarStatus.textContent = `❌ Échec : ${res ? res.error : 'Erreur inconnue'}`;
        testCalendarStatus.className = 'calendar-status-text error';
      }
    } catch (err) {
      testCalendarStatus.textContent = `❌ Erreur : ${err.message}`;
      testCalendarStatus.className = 'calendar-status-text error';
    }
  });
}

// Manual Update Check
if (manualCheckUpdateBtn) {
  manualCheckUpdateBtn.addEventListener('click', async () => {
    if (!updateCheckStatus) return;
    updateCheckStatus.textContent = 'Vérification en cours...';
    updateCheckStatus.className = 'update-status-text';
    try {
      const res = await window.api.checkForUpdates();
      if (res && res.updateAvailable) {
        updateCheckStatus.textContent = `Nouvelle version v${res.latestVersion} disponible !`;
        updateCheckStatus.className = 'update-status-text available';
        showUpdateNotification(res);
      } else if (res && res.error) {
        updateCheckStatus.textContent = `Erreur : ${res.error}`;
        updateCheckStatus.className = 'update-status-text error';
      } else {
        const curVer = res && res.currentVersion ? ` (v${res.currentVersion})` : '';
        updateCheckStatus.textContent = `Tu es à jour${curVer} 👍`;
        updateCheckStatus.className = 'update-status-text success';
      }
    } catch (err) {
      updateCheckStatus.textContent = `Erreur : ${err.message}`;
      updateCheckStatus.className = 'update-status-text error';
    }
  });
}

// Shortcuts Events
shortcutsBtn.addEventListener('click', () => openShortcuts());
closeShortcutsBtn.addEventListener('click', () => closeShortcuts());

// App Lifecycle IPC
window.api.onWindowShown(async () => {
  await syncActiveNoteWithDisk();

  if (currentView === 'editor') {
    updateBackdrop();
    if (!activeNote.filename || activeNote.isUnsavedNewNote) {
      // Mettre à jour le préfixe de date YYMMDD si le jour a changé sur une note vierge
      const yymmdd = getYYMMDD();
      if (!getEditorMarkdown().trim() && (!noteTitleInput.value.trim() || /^\d{6}\s*$/.test(noteTitleInput.value))) {
        noteTitleInput.value = `${yymmdd} `;
      }
      noteTitleInput.focus();
      const pos = noteTitleInput.value.length;
      noteTitleInput.setSelectionRange(pos, pos);
    } else {
      editor.focus();
    }
  }

  if (currentView === 'explorer') {
    await loadNotesList();
    allTodos = extractTodosFromAllNotes();
    updateTodosCountBadges();
  } else if (currentView === 'todos') {
    await loadTodosList();
  } else {
    await refreshNotesAndTodos();
  }
});

// On blur/hide (without explicit ESC): save only if note has unsaved changes
window.api.onWindowWillHide(async () => {
  if (activeNote.isDirty) {
    await triggerSaveNow();
  }
});

window.api.onTriggerNewNote(() => {
  createNewNote();
});

if (window.api.onNotesDirChanged) {
  window.api.onNotesDirChanged(async () => {
    if (isSavingNow) return;
    await syncActiveNoteWithDisk();
    if (currentView === 'explorer') {
      await loadNotesList();
      allTodos = extractTodosFromAllNotes();
      updateTodosCountBadges();
    } else if (currentView === 'todos') {
      await loadTodosList();
    } else {
      await refreshNotesAndTodos();
    }
  });
}

// ----------------------------------------------------
// First-Run Onboarding Flow
// ----------------------------------------------------
let onbCurrentStep = 1;
let onbAiEnabled = false;
let onbSelectedRootDir = '';

function setOnboardingStep(step) {
  onbCurrentStep = step;
  if (onbStepIndicator) onbStepIndicator.textContent = `Étape ${step} / 2`;
  if (onbStep1) onbStep1.classList.toggle('hidden', step !== 1);
  if (onbStep2) onbStep2.classList.toggle('hidden', step !== 2);
  if (onbBackBtn) onbBackBtn.classList.toggle('hidden', step !== 2);
  if (onbNextBtn) onbNextBtn.classList.toggle('hidden', step !== 1);
  if (onbFinishBtn) onbFinishBtn.classList.toggle('hidden', step !== 2 || !onbAiEnabled);

  if (step === 2 && onbRootPreview) {
    const base = (onbNotesDirInput && onbNotesDirInput.value.trim()) || (appConfig && appConfig.notesDir) || '';
    onbSelectedRootDir = base.replace(/[/\\]nvoke$/i, '');
    onbRootPreview.textContent = onbSelectedRootDir;
  }
}

function openOnboarding() {
  if (!onboardingModal) return;
  onbAiEnabled = false;
  if (onbNotesDirInput) onbNotesDirInput.value = (appConfig && appConfig.notesDir) || '';
  if (onbShortcutInput) onbShortcutInput.value = (appConfig && appConfig.shortcut) || 'CommandOrControl+Alt+N';
  if (onbAiInitialChoices) onbAiInitialChoices.classList.remove('hidden');
  if (onbAiSetupFlow) onbAiSetupFlow.classList.add('hidden');
  if (onbCustomFoldersRow) onbCustomFoldersRow.classList.add('hidden');
  if (onbPromptsReadyBox) onbPromptsReadyBox.classList.add('hidden');
  setOnboardingStep(1);
  onboardingModal.classList.remove('hidden');
}

async function finishOnboarding(skipped = false) {
  const chosenDir = (onbNotesDirInput && onbNotesDirInput.value.trim()) || (appConfig && appConfig.notesDir) || '';
  const chosenShortcut = (onbShortcutInput && onbShortcutInput.value.trim()) || 'CommandOrControl+Alt+N';
  const patch = {
    hasCompletedOnboarding: true,
    shortcut: chosenShortcut
  };

  if (onbAiEnabled && !skipped) {
    const topics = (onbTopicsInput && onbTopicsInput.value.trim()) || 'nvoke_topics';
    const archive = (onbArchiveInput && onbArchiveInput.value.trim()) || 'nvoke_archive';
    const rootDir = onbSelectedRootDir || chosenDir.replace(/[/\\]nvoke$/i, '');
    patch.isObsidianIntegration = true;
    patch.obsidianVaultDir = rootDir;
    patch.obsidianProjectsFolder = topics;
    patch.obsidianArchivesFolder = archive;
    patch.aiFoldersConfigured = true;
  } else if (chosenDir) {
    patch.notesDir = chosenDir;
  }

  const updated = await window.api.updateConfig(patch);
  if (updated) appConfig = updated;
  if (onboardingModal) onboardingModal.classList.add('hidden');
  if (window.api.createWelcomeNote) {
    const welcomeRes = await window.api.createWelcomeNote();
    await refreshNotesAndTodos();
    if (welcomeRes && welcomeRes.created && welcomeRes.filename) {
      await openNote(welcomeRes.filename);
    }
  } else {
    await refreshNotesAndTodos();
  }

  if (skipped || !onbAiEnabled) {
    setStatus('ready', 'Astuce : configure ton agent I.A. à tout moment dans Paramètres (⚙️)');
  }
  if (editor) editor.focus();
}

if (onbBrowseDirBtn) {
  onbBrowseDirBtn.addEventListener('click', async () => {
    const selected = await window.api.selectNotesFolder();
    if (selected && onbNotesDirInput) {
      onbNotesDirInput.value = selected;
    }
  });
}
if (onbNextBtn) {
  onbNextBtn.addEventListener('click', () => setOnboardingStep(2));
}
if (onbBackBtn) {
  onbBackBtn.addEventListener('click', () => setOnboardingStep(1));
}
if (onbSkipAllBtn) {
  onbSkipAllBtn.addEventListener('click', () => finishOnboarding(true));
}
if (onbSkipAiBtn) {
  onbSkipAiBtn.addEventListener('click', () => finishOnboarding(true));
}
if (onbEnableAiBtn) {
  onbEnableAiBtn.addEventListener('click', () => {
    onbAiEnabled = true;
    if (onbAiInitialChoices) onbAiInitialChoices.classList.add('hidden');
    if (onbAiSetupFlow) onbAiSetupFlow.classList.remove('hidden');
    if (onbFinishBtn) onbFinishBtn.classList.remove('hidden');
  });
}
if (onbCreateAiFoldersBtn) {
  onbCreateAiFoldersBtn.addEventListener('click', async () => {
    const rootDir = onbSelectedRootDir || (onbNotesDirInput && onbNotesDirInput.value.trim().replace(/[/\\]nvoke$/i, ''));
    if (!rootDir) return;
    await window.api.createAiFolders({
      rootDir,
      topicsFolder: 'nvoke_topics',
      archiveFolder: 'nvoke_archive'
    });
    if (onbTopicsInput) onbTopicsInput.value = 'nvoke_topics';
    if (onbArchiveInput) onbArchiveInput.value = 'nvoke_archive';
    if (obsidianVaultInput) obsidianVaultInput.value = rootDir;
    if (obsidianProjectsInput) obsidianProjectsInput.value = 'nvoke_topics';
    if (obsidianArchivesInput) obsidianArchivesInput.value = 'nvoke_archive';
    if (onbFoldersChoice) onbFoldersChoice.classList.add('hidden');
    if (onbCustomFoldersRow) onbCustomFoldersRow.classList.remove('hidden');
    if (onbPromptsReadyBox) onbPromptsReadyBox.classList.remove('hidden');
  });
}
if (onbChooseAiFoldersBtn) {
  onbChooseAiFoldersBtn.addEventListener('click', () => {
    if (obsidianVaultInput) obsidianVaultInput.value = onbSelectedRootDir;
    if (onbFoldersChoice) onbFoldersChoice.classList.add('hidden');
    if (onbCustomFoldersRow) onbCustomFoldersRow.classList.remove('hidden');
    if (onbPromptsReadyBox) onbPromptsReadyBox.classList.remove('hidden');
    if (onbTopicsInput) onbTopicsInput.focus();
  });
}
if (onbCopyConsultBtn) {
  onbCopyConsultBtn.addEventListener('click', async () => {
    if (obsidianVaultInput) obsidianVaultInput.value = onbSelectedRootDir;
    if (obsidianProjectsInput && onbTopicsInput) obsidianProjectsInput.value = onbTopicsInput.value.trim() || 'nvoke_topics';
    if (obsidianArchivesInput && onbArchiveInput) obsidianArchivesInput.value = onbArchiveInput.value.trim() || 'nvoke_archive';
    await navigator.clipboard.writeText(generateConsultationContent('skill'));
    onbCopyConsultBtn.textContent = '✅ Skill Consultation copié !';
    setTimeout(() => { onbCopyConsultBtn.textContent = '📋 Copier Skill Consultation'; }, 2000);
  });
}
if (onbCopyReviewBtn) {
  onbCopyReviewBtn.addEventListener('click', async () => {
    if (obsidianVaultInput) obsidianVaultInput.value = onbSelectedRootDir;
    if (obsidianProjectsInput && onbTopicsInput) obsidianProjectsInput.value = onbTopicsInput.value.trim() || 'nvoke_topics';
    if (obsidianArchivesInput && onbArchiveInput) obsidianArchivesInput.value = onbArchiveInput.value.trim() || 'nvoke_archive';
    await navigator.clipboard.writeText(generateReviewContent('skill'));
    onbCopyReviewBtn.textContent = '✅ Skill Review copié !';
    setTimeout(() => { onbCopyReviewBtn.textContent = '📋 Copier Skill Review'; }, 2000);
  });
}
if (onbFinishBtn) {
  onbFinishBtn.addEventListener('click', () => finishOnboarding(false));
}

// Init
async function initApp() {
  appConfig = await window.api.getConfig();
  applyTheme(appConfig.theme || 'dark');
  updateLockBtnVisual(!appConfig.hideOnBlur);
  initImageResizeHandlers();
  initTodoInteractiveHandlers();
  if (window.api.onUpdateAvailable) {
    window.api.onUpdateAvailable((info) => showUpdateNotification(info));
  }
  await refreshNotesAndTodos();
  await createNewNote(); // Start fresh on launch
  if (appConfig && appConfig.hasCompletedOnboarding === false) {
    openOnboarding();
  }
}

initApp();
