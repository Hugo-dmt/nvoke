// Nvoke - Slash Menu (/), Meeting Menu ($), Image Paste/Resize & Todo DatePicker

import { dom, state, escapeHtml, setStatus } from './state.js';
import {
  insertTextAtCaretAndMove,
  replaceEditorLinesRange,
  updateBackdrop
} from './markdown.js';

// ----------------------------------------------------
// Slash Commands Autocomplete Menu
// ----------------------------------------------------
export const SLASH_COMMANDS = [
  { id: '/todo', label: '/todo', desc: 'Case à cocher interactive', icon: '☑️', insert: '\n- [ ] ', backChars: 0 },
  { id: '/quote', label: '/quote', desc: 'Citation / Bloc de texte', icon: '❝', insert: '\n> ', backChars: 0 },
  { id: '/agent', label: '/agent', desc: 'Instruction ou question pour ton agent I.A.', icon: '🤖', insert: '\n@agent ', backChars: 0 }
];

let slashMenuIndex = 0;
let slashMenuOpen = false;
let slashQuery = '';
let slashTriggerPos = -1;
let currentSlashMatches = [];
let onSlashExecuteCallback = null;

export function setSlashExecuteCallback(fn) {
  onSlashExecuteCallback = fn;
}

export function isSlashMenuOpen() {
  return slashMenuOpen;
}

export function checkSlashMenuTrigger() {
  const val = dom.editor.value;
  const caret = dom.editor.selectionStart;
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
  const items = dom.slashMenuList.querySelectorAll('.slash-menu-item');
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
  dom.slashMenuList.innerHTML = '';
  const frag = document.createDocumentFragment();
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
    frag.appendChild(item);
  });
  dom.slashMenuList.appendChild(frag);

  dom.slashMenu.classList.remove('hidden');
  slashMenuOpen = true;
}

export function hideSlashMenu() {
  if (slashMenuOpen) {
    dom.slashMenu.classList.add('hidden');
    slashMenuOpen = false;
    slashQuery = '';
    slashTriggerPos = -1;
  }
}

export function executeSlashCommand(cmd) {
  if (!cmd) return;
  const caret = dom.editor.selectionStart;
  const replaceStart = slashTriggerPos >= 0 ? slashTriggerPos : caret;
  dom.editor.setRangeText('', replaceStart, caret, 'end');
  insertTextAtCaretAndMove(cmd.insert, cmd.backChars, onSlashExecuteCallback);
  hideSlashMenu();
  dom.editor.focus();
}

export function handleSlashCommandByName(commandName) {
  const cmd = SLASH_COMMANDS.find(c => c.id === commandName);
  if (cmd) {
    executeSlashCommand(cmd);
  }
}

export function handleSlashMenuKeydown(e) {
  if (!slashMenuOpen || currentSlashMatches.length === 0) return false;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    slashMenuIndex = (slashMenuIndex + 1) % currentSlashMatches.length;
    updateSlashMenuSelection();
    return true;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    slashMenuIndex = (slashMenuIndex - 1 + currentSlashMatches.length) % currentSlashMatches.length;
    updateSlashMenuSelection();
    return true;
  }
  if (e.key === 'Enter' || e.key === 'Tab') {
    e.preventDefault();
    executeSlashCommand(currentSlashMatches[slashMenuIndex]);
    return true;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    hideSlashMenu();
    return true;
  }
  return false;
}

// ----------------------------------------------------
// Meeting Autocomplete Menu ($)
// ----------------------------------------------------
let meetingMenuOpen = false;
let meetingMenuIndex = 0;
let meetingQuery = '';
let meetingTriggerPos = -1;
let currentMeetingItems = [];
let meetingDismissedAt = -1;
let meetingRequestId = 0;
let activeMeetingTarget = 'editor'; // 'editor' | 'title'
let meetingCallbacks = { onCommitTitle: null, onQueueSave: null };

export function setMeetingCallbacks(cbs) {
  meetingCallbacks = { ...meetingCallbacks, ...cbs };
}

export function isMeetingMenuOpen() {
  return meetingMenuOpen;
}

export function getActiveMeetingTarget() {
  return activeMeetingTarget;
}

function positionMeetingMenuForTitle() {
  if (!dom.meetingMenu) return;
  dom.meetingMenu.style.top = '0px';
  dom.meetingMenu.style.left = '18px';
}

function positionMeetingMenuForEditor() {
  if (!dom.meetingMenu) return;
  dom.meetingMenu.style.top = '14px';
  dom.meetingMenu.style.left = '22px';
}

export function checkMeetingMenuTriggerForTitle() {
  if (slashMenuOpen) {
    hideMeetingMenu();
    return;
  }
  const val = dom.noteTitleInput.value;
  const caret = dom.noteTitleInput.selectionStart;
  const textBefore = val.slice(0, caret);

  const match = textBefore.match(/(?:^|\s)\$([a-zA-Z0-9_\-\u00C0-\u017F]*)$/);
  if (match) {
    activeMeetingTarget = 'title';
    positionMeetingMenuForTitle();
    const triggerPos = caret - match[1].length - 1;
    if (meetingDismissedAt === triggerPos) {
      return;
    }
    meetingQuery = match[1];
    meetingTriggerPos = triggerPos;
    renderMeetingMenu();
  } else if (activeMeetingTarget === 'title') {
    meetingDismissedAt = -1;
    hideMeetingMenu();
  }
}

export function checkMeetingMenuTrigger() {
  if (slashMenuOpen) {
    hideMeetingMenu();
    return;
  }
  const val = dom.editor.value;
  const caret = dom.editor.selectionStart;
  const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
  const lineBefore = val.slice(lineStart, caret);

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
  } else if (activeMeetingTarget === 'editor') {
    meetingDismissedAt = -1;
    hideMeetingMenu();
  }
}

async function renderMeetingMenu() {
  if (!dom.meetingMenu || !dom.meetingMenuList) return;

  const thisRequestId = ++meetingRequestId;
  const currentQuery = meetingQuery;
  const res = await window.api.getCalendarMeetings(currentQuery);

  if (thisRequestId !== meetingRequestId || currentQuery !== meetingQuery) return;

  currentMeetingItems = [];
  dom.meetingMenuList.innerHTML = '';
  meetingMenuIndex = 0;

  if (res.matches && res.matches.length > 0) {
    dom.meetingMenuSubtitle.textContent = `${res.matches.length} résultat(s)`;
    res.matches.forEach(m => currentMeetingItems.push(m));
  } else if (!currentQuery || currentQuery.trim().length === 0) {
    const today = res.today || [];
    const week = res.week || [];
    dom.meetingMenuSubtitle.textContent = `${today.length} aujourd'hui · ${week.length} cette semaine`;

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
      dom.meetingMenuSubtitle.textContent = 'Création manuelle';
    } else {
      hideMeetingMenu();
      return;
    }
  }

  const frag = document.createDocumentFragment();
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
    frag.appendChild(el);
  });
  dom.meetingMenuList.appendChild(frag);

  dom.meetingMenu.classList.remove('hidden');
  meetingMenuOpen = true;
}

function updateMeetingMenuSelection() {
  const items = dom.meetingMenuList.querySelectorAll('.slash-menu-item');
  items.forEach((item, idx) => {
    const isActive = idx === meetingMenuIndex;
    item.classList.toggle('active', isActive);
    if (isActive) {
      item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

export function dismissMeetingMenuAtCurrentTrigger() {
  meetingDismissedAt = meetingTriggerPos;
  hideMeetingMenu();
}

export function hideMeetingMenu() {
  if (meetingMenuOpen) {
    dom.meetingMenu.classList.add('hidden');
    meetingMenuOpen = false;
    meetingQuery = '';
    meetingTriggerPos = -1;
    currentMeetingItems = [];
    meetingMenuIndex = 0;
  }
}

export function executeMeetingTag(item) {
  if (!item || !item.tag) return;

  if (activeMeetingTarget === 'title') {
    const val = dom.noteTitleInput.value;
    const caret = dom.noteTitleInput.selectionStart;

    let replaceStart = meetingTriggerPos;
    if (replaceStart < 0 || replaceStart >= val.length || val.charAt(replaceStart) !== '$') {
      const lastDollar = val.lastIndexOf('$', caret - 1);
      replaceStart = lastDollar >= 0 ? lastDollar : caret;
    }

    const cleanMeeting = (item.title || item.tag.replace(/^\$/, '')).replace(/^[\$#@\s]+/, '').trim();
    const before = val.slice(0, replaceStart);
    const after = val.slice(caret);
    dom.noteTitleInput.value = `${before}${cleanMeeting}${after}`;

    hideMeetingMenu();
    activeMeetingTarget = 'editor';

    if (typeof meetingCallbacks.onCommitTitle === 'function') {
      meetingCallbacks.onCommitTitle();
    }
    dom.editor.focus();
    return;
  }

  const val = dom.editor.value;
  const caret = dom.editor.selectionStart;

  let replaceStart = meetingTriggerPos;
  if (replaceStart < 0 || replaceStart >= val.length || val.charAt(replaceStart) !== '$') {
    const lastDollar = val.lastIndexOf('$', caret - 1);
    replaceStart = lastDollar >= 0 ? lastDollar : caret;
  }

  const tagToInsert = item.tag.startsWith('$') ? item.tag : '$' + item.tag;
  const insertText = tagToInsert + ' ';

  dom.editor.setRangeText(insertText, replaceStart, caret, 'end');
  const newCaret = replaceStart + insertText.length;
  dom.editor.selectionStart = newCaret;
  dom.editor.selectionEnd = newCaret;

  hideMeetingMenu();
  dom.editor.focus();
  updateBackdrop();
  if (typeof meetingCallbacks.onQueueSave === 'function') {
    meetingCallbacks.onQueueSave();
  }
}

export function handleMeetingMenuKeydown(e, expectedTarget = null) {
  if (!meetingMenuOpen || currentMeetingItems.length === 0) return false;
  if (expectedTarget && activeMeetingTarget !== expectedTarget) return false;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    meetingMenuIndex = (meetingMenuIndex + 1) % currentMeetingItems.length;
    updateMeetingMenuSelection();
    return true;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    meetingMenuIndex = (meetingMenuIndex - 1 + currentMeetingItems.length) % currentMeetingItems.length;
    updateMeetingMenuSelection();
    return true;
  }
  if (e.key === 'Enter' || e.key === 'Tab') {
    e.preventDefault();
    executeMeetingTag(currentMeetingItems[meetingMenuIndex]);
    return true;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    dismissMeetingMenuAtCurrentTrigger();
    return true;
  }
  return false;
}

// ----------------------------------------------------
// Image Paste Support
// ----------------------------------------------------
export async function handleImagePaste(event, onQueueSave) {
  const clipboard = event.clipboardData || (event.originalEvent && event.originalEvent.clipboardData);
  const items = clipboard && clipboard.items;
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

          const markdownImageTag = `\n![image](${savedImage.relativePath})\n\n\n\n`;
          insertTextAtCaretAndMove(markdownImageTag, 0, onQueueSave);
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

// ----------------------------------------------------
// Interactive Todo Checkbox, Image Resize & DatePicker Popover
// ----------------------------------------------------
let resizingState = null;
let hoveredResizeHandle = null;
let editorHoverRafId = null;

const initDate = new Date();
let datePickerState = null; // { lineIndex, currentDateStr, targetEl }
let dpDisplayYear = initDate.getFullYear();
let dpDisplayMonth = initDate.getMonth();
let justOpenedDatePicker = false;
let editorActionCallbacks = { onQueueSave: null, onTriggerSaveNow: null };

export function isDatePickerOpen() {
  return Boolean(dom.todoDatePicker && !dom.todoDatePicker.classList.contains('hidden'));
}

export function closeDatePickerPopup() {
  if (dom.todoDatePicker) {
    dom.todoDatePicker.classList.add('hidden');
  }
  datePickerState = null;
}

function toggleTodoCheckbox(lineIndex) {
  const lines = dom.editor.value.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return;

  const line = lines[lineIndex];
  let updatedLine;
  if (/\[ \]/.test(line)) {
    updatedLine = line.replace(/\[ \]/, '[x]');
  } else if ( /\[[xX]\]/.test(line)) {
    updatedLine = line.replace(/\[[xX]\]/, '[ ]');
  } else {
    return;
  }

  replaceEditorLinesRange(lineIndex, 1, updatedLine);
  updateBackdrop();
  if (typeof editorActionCallbacks.onQueueSave === 'function') {
    editorActionCallbacks.onQueueSave();
  }
}

function openDatePickerPopup(targetEl, lineIndex, currentDateStr) {
  if (!dom.todoDatePicker) return;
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

  dom.todoDatePicker.style.top = `${top}px`;
  dom.todoDatePicker.style.left = `${left}px`;
  dom.todoDatePicker.classList.remove('hidden');

  justOpenedDatePicker = true;
  setTimeout(() => {
    justOpenedDatePicker = false;
  }, 250);
}

const MONTH_NAMES_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

function renderDatePickerGrid() {
  if (!dom.todoDatePicker || !dom.dpDaysGrid) return;

  if (dom.dpMonthYear) {
    dom.dpMonthYear.textContent = `${MONTH_NAMES_FR[dpDisplayMonth]} ${dpDisplayYear}`;
  }

  dom.dpDaysGrid.innerHTML = '';
  const frag = document.createDocumentFragment();

  const firstDay = new Date(dpDisplayYear, dpDisplayMonth, 1);
  const lastDay = new Date(dpDisplayYear, dpDisplayMonth + 1, 0);
  const daysInMonth = lastDay.getDate();

  let startingDay = firstDay.getDay() - 1;
  if (startingDay === -1) startingDay = 6;

  const prevMonthLastDay = new Date(dpDisplayYear, dpDisplayMonth, 0).getDate();
  for (let i = startingDay - 1; i >= 0; i--) {
    const cell = document.createElement('div');
    cell.className = 'dp-day-cell other-month';
    cell.textContent = prevMonthLastDay - i;
    frag.appendChild(cell);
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

    frag.appendChild(cell);
  }

  const totalCells = startingDay + daysInMonth;
  const remaining = (7 - (totalCells % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const cell = document.createElement('div');
    cell.className = 'dp-day-cell other-month';
    cell.textContent = i;
    frag.appendChild(cell);
  }

  dom.dpDaysGrid.appendChild(frag);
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

  const lines = dom.editor.value.split(/\r?\n/);
  if (lineIndex >= 0 && lineIndex < lines.length) {
    const line = lines[lineIndex];
    const match = line.match(/^(\s*(?:[-*+]|\d+\.))(\s+\[[ xX]\]\s*)(?:(\d{6})\s+)?(.*)$/);
    if (match) {
      const prefix = `${match[1]}${match[2]}`;
      const rest = match[4] || '';
      const newLine = yymmdd ? `${prefix}${yymmdd} ${rest}` : `${prefix}${rest}`;
      replaceEditorLinesRange(lineIndex, 1, newLine);
      updateBackdrop();
      if (typeof editorActionCallbacks.onQueueSave === 'function') {
        editorActionCallbacks.onQueueSave();
      }
    }
  }

  closeDatePickerPopup();
}

export function initEditorInteractiveHandlers({ onQueueSave, onTriggerSaveNow }) {
  editorActionCallbacks = { onQueueSave, onTriggerSaveNow };

  dom.editor.addEventListener('mousemove', (e) => {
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
        dom.editor.style.cursor = 'ns-resize';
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
        dom.editor.style.cursor = 'pointer';
      } else if (dom.editor.style.cursor === 'pointer' || dom.editor.style.cursor === 'ns-resize') {
        dom.editor.style.cursor = '';
      }
    });
  });

  dom.editor.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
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

    const checkbox = elements.find(el => el.classList && (el.classList.contains('md-todo-checkbox') || el.closest('.md-todo-checkbox')));
    if (checkbox) {
      e.preventDefault();
      const actualCheck = checkbox.classList.contains('md-todo-checkbox') ? checkbox : checkbox.closest('.md-todo-checkbox');
      const lineIndex = parseInt(actualCheck.dataset.lineIndex, 10);
      toggleTodoCheckbox(lineIndex);
      return;
    }

    const datePill = elements.find(el => el.classList && (el.classList.contains('md-todo-date-pill') || el.closest('.md-todo-date-pill')));
    if (datePill) {
      e.preventDefault();
      const actualPill = datePill.classList.contains('md-todo-date-pill') ? datePill : datePill.closest('.md-todo-date-pill');
      const lineIndex = parseInt(actualPill.dataset.lineIndex, 10);
      const currentDate = actualPill.dataset.date || '';
      if (isDatePickerOpen() && datePickerState && datePickerState.lineIndex === lineIndex) {
        closeDatePickerPopup();
      } else {
        openDatePickerPopup(actualPill, lineIndex, currentDate);
      }
      return;
    }

    const calTrigger = elements.find(el => el.classList && (el.classList.contains('md-todo-cal-trigger') || el.closest('.md-todo-cal-trigger')));
    if (calTrigger) {
      e.preventDefault();
      const actualTrigger = calTrigger.classList.contains('md-todo-cal-trigger') ? calTrigger : calTrigger.closest('.md-todo-cal-trigger');
      const lineIndex = parseInt(actualTrigger.dataset.lineIndex, 10);
      if (isDatePickerOpen() && datePickerState && datePickerState.lineIndex === lineIndex) {
        closeDatePickerPopup();
      } else {
        openDatePickerPopup(actualTrigger, lineIndex, '');
      }
    }
  });

  function onWindowMouseMove(e) {
    if (!resizingState) return;
    const deltaY = e.clientY - resizingState.startY;
    const newHeight = Math.max(46, resizingState.startHeight + deltaY);
    resizingState.box.style.height = `${newHeight}px`;
    resizingState.targetLines = Math.max(2, Math.round(newHeight / 24));
  }

  function onWindowMouseUp() {
    if (!resizingState) return;
    window.removeEventListener('mousemove', onWindowMouseMove);
    window.removeEventListener('mouseup', onWindowMouseUp);

    const { lineStart, emptyCount, targetLines, box } = resizingState;
    box.classList.remove('is-resizing');
    resizingState = null;
    dom.editor.style.cursor = '';

    const newEmptyCount = Math.max(1, targetLines - 1);
    if (newEmptyCount === emptyCount) {
      updateBackdrop(true);
      return;
    }

    const raw = dom.editor.value || '';
    const lines = raw.split(/\r?\n/);
    if (lineStart >= 0 && lineStart < lines.length) {
      const replacementLines = [lines[lineStart], ...new Array(newEmptyCount).fill('')].join('\n');
      replaceEditorLinesRange(lineStart, 1 + emptyCount, replacementLines);
      state.activeNote.isDirty = true;
      updateBackdrop();
      if (typeof editorActionCallbacks.onTriggerSaveNow === 'function') {
        editorActionCallbacks.onTriggerSaveNow();
      }
    }
  }

  if (dom.dpPrevMonth) {
    dom.dpPrevMonth.addEventListener('click', (e) => {
      e.stopPropagation();
      dpDisplayMonth--;
      if (dpDisplayMonth < 0) {
        dpDisplayMonth = 11;
        dpDisplayYear--;
      }
      renderDatePickerGrid();
    });
  }

  if (dom.dpNextMonth) {
    dom.dpNextMonth.addEventListener('click', (e) => {
      e.stopPropagation();
      dpDisplayMonth++;
      if (dpDisplayMonth > 11) {
        dpDisplayMonth = 0;
        dpDisplayYear++;
      }
      renderDatePickerGrid();
    });
  }

  if (dom.dpClearBtn) {
    dom.dpClearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      applyDateToTodo(null);
    });
  }

  document.querySelectorAll('.dp-quick-btn[data-days]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const addDays = parseInt(btn.dataset.days, 10);
      const d = new Date();
      d.setDate(d.getDate() + addDays);
      applyDateToTodo(d);
    });
  });

  document.addEventListener('click', (e) => {
    if (justOpenedDatePicker) return;
    if (isDatePickerOpen() && !dom.todoDatePicker.contains(e.target)) {
      closeDatePickerPopup();
    }
  });
}
