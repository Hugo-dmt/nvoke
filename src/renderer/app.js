// Nvoke - Main Renderer Orchestrator (ES Module)

import {
  dom,
  state,
  decorateNoteForSearch,
  formatDisplayTitle,
  getNowFormattedTime,
  getYYMMDD,
  resolveConfirmModal,
  sanitizeFilename,
  setStatus,
  showInAppConfirm
} from './state.js';

import {
  formatMarkdownTables,
  getEditorMarkdown,
  insertTextAtCaretAndMove,
  normalizeNoteContentForEditor,
  surroundSelectionWith,
  syncScroll,
  tryExitInlineFormatting,
  updateBackdrop
} from './markdown.js';

import {
  checkMeetingMenuTrigger,
  checkMeetingMenuTriggerForTitle,
  checkSlashMenuTrigger,
  closeDatePickerPopup,
  dismissMeetingMenuAtCurrentTrigger,
  handleImagePaste,
  handleMeetingMenuKeydown,
  handleSlashCommandByName,
  handleSlashMenuKeydown,
  hideMeetingMenu,
  hideSlashMenu,
  initEditorInteractiveHandlers,
  isDatePickerOpen,
  isMeetingMenuOpen,
  isSlashMenuOpen,
  setMeetingCallbacks,
  setSlashExecuteCallback
} from './menus.js';

import {
  extractTodosFromAllNotes,
  filterAndRenderTodos,
  loadNotesList,
  renderFilteredNotes,
  setViewCallbacks,
  toggleInProgressNote,
  togglePinNote,
  toggleTodoChecked,
  updateActiveTagsPreview,
  updateCardSelectionVisual,
  updateEditorTitleStateButtons,
  updatePinnedTabVisual,
  updateTagChipsActive,
  updateTodoSelectionVisual,
  updateTodosCountBadges
} from './views.js';

import {
  closeSettings,
  finishOnboarding,
  initSettingsAndOnboardingEvents,
  openOnboarding,
  openSettings,
  showUpdateNotification,
  toggleWindowLock,
  updateLockBtnVisual
} from './settings.js';

// ----------------------------------------------------
// Editor Content & Auto-Save Lifecycle
// ----------------------------------------------------
function setEditorContent(text) {
  const normalized = normalizeNoteContentForEditor(text || '');
  dom.editor.value = normalized;
  updateBackdrop();
  updateActiveTagsPreview(normalized);
}

function syncSavedNoteInMemory(savedNote, oldFilename = null) {
  if (!savedNote || !savedNote.filename) return;
  decorateNoteForSearch(savedNote);
  if (oldFilename && oldFilename !== savedNote.filename) {
    state.allNotes = state.allNotes.filter(n => n.filename !== oldFilename);
  }
  const existingIdx = state.allNotes.findIndex(n => n.filename === savedNote.filename);
  if (existingIdx >= 0) {
    state.allNotes[existingIdx] = decorateNoteForSearch({ ...state.allNotes[existingIdx], ...savedNote });
  } else {
    state.allNotes.unshift(savedNote);
  }
  state.allNotes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (dom.notesCountBadge) dom.notesCountBadge.textContent = state.allNotes.length;
}

async function refreshNotesAndTodos() {
  const listed = await window.api.listNotes();
  state.allNotes = listed.map(decorateNoteForSearch);
  if (dom.notesCountBadge) dom.notesCountBadge.textContent = state.allNotes.length;
  state.allTodos = extractTodosFromAllNotes();
  updateTodosCountBadges();
  updatePinnedTabVisual();
}

async function loadTodosList() {
  await refreshNotesAndTodos();
  filterAndRenderTodos();
}

async function commitTitleChangeAndSave() {
  let titleVal = dom.noteTitleInput.value.trim();
  const content = getEditorMarkdown();
  const yymmdd = getYYMMDD();

  if (!state.activeNote.filename && !content.trim() && (!titleVal || titleVal === yymmdd)) {
    return;
  }

  if (!titleVal || titleVal === yymmdd) {
    titleVal = `${yymmdd} ${getNowFormattedTime()}`;
    dom.noteTitleInput.value = titleVal;
  }

  const cleanName = sanitizeFilename(titleVal);
  const targetFilename = cleanName.endsWith('.md') ? cleanName : `${cleanName}.md`;

  if (!state.activeNote.filename || targetFilename !== state.activeNote.filename) {
    state.activeNote.isDirty = true;
    await triggerSaveNow();
  }
}

async function triggerSaveNow(oldFilename = null) {
  if (state.saveTimeout) {
    clearTimeout(state.saveTimeout);
    state.saveTimeout = null;
  }

  const content = getEditorMarkdown();
  let titleVal = dom.noteTitleInput.value.trim();
  const yymmdd = getYYMMDD();

  // Auto-delete if an existing note was completely cleared of content and custom title
  if (!content.trim() && (!titleVal || titleVal === yymmdd) && state.activeNote.filename) {
    try {
      const deletedFilename = state.activeNote.filename;
      await window.api.deleteNote(deletedFilename);
      state.allNotes = state.allNotes.filter(n => n.filename !== deletedFilename);
      if (state.appConfig && state.appConfig.pinnedNoteFilename === deletedFilename) {
        state.appConfig.pinnedNoteFilename = null;
        await window.api.updateConfig({ pinnedNoteFilename: null });
        updatePinnedTabVisual();
      }
      if (state.appConfig && Array.isArray(state.appConfig.inProgressNoteFilenames) && state.appConfig.inProgressNoteFilenames.includes(deletedFilename)) {
        state.appConfig.inProgressNoteFilenames = state.appConfig.inProgressNoteFilenames.filter(f => f !== deletedFilename);
        await window.api.updateConfig({ inProgressNoteFilenames: state.appConfig.inProgressNoteFilenames });
      }
      if (dom.notesCountBadge) dom.notesCountBadge.textContent = state.allNotes.length;
      state.allTodos = extractTodosFromAllNotes();
      updateTodosCountBadges();
      resetEditorToFreshNote();
      setStatus('ready', 'Supprimée');
    } catch (err) {
      console.error('Error auto-deleting empty note:', err);
    }
    return;
  }

  if (!content.trim() && (!titleVal || titleVal === yymmdd) && !state.activeNote.filename) {
    setStatus('ready', 'Prêt');
    return;
  }

  if (state.activeNote.filename && !state.activeNote.isDirty && !oldFilename) {
    if (titleVal) {
      const cleanCheck = sanitizeFilename(titleVal);
      const targetCheck = cleanCheck.endsWith('.md') ? cleanCheck : `${cleanCheck}.md`;
      if (targetCheck === state.activeNote.filename && content === state.activeNote.content) {
        return;
      }
    } else if (content === state.activeNote.content) {
      return;
    }
  }

  const wasUnsavedNewNote = Boolean(state.activeNote.isUnsavedNewNote || !state.activeNote.filename);
  let targetFilename = state.activeNote.filename;

  if (!targetFilename) {
    if (!titleVal || titleVal === yymmdd) {
      titleVal = `${yymmdd} ${getNowFormattedTime()}`;
      dom.noteTitleInput.value = titleVal;
    }
    const clean = sanitizeFilename(titleVal);
    targetFilename = clean.endsWith('.md') ? clean : `${clean}.md`;
  } else if (titleVal) {
    const clean = sanitizeFilename(titleVal);
    const candidateFilename = clean.endsWith('.md') ? clean : `${clean}.md`;
    if (state.activeNote.filename !== candidateFilename) {
      oldFilename = state.activeNote.filename;
      targetFilename = candidateFilename;
    }
  }

  if (state.isSavingResetTimeout) {
    clearTimeout(state.isSavingResetTimeout);
    state.isSavingResetTimeout = null;
  }
  state.isSavingNow = true;
  setStatus('saving', 'Enregistrement...');

  try {
    const saved = await window.api.saveNote({
      filename: targetFilename,
      content,
      oldFilename,
      isNewNote: wasUnsavedNewNote
    });
    state.activeNote.filename = saved.filename;
    state.activeNote.title = saved.title || saved.filename.replace(/\.md$/, '');
    state.activeNote.content = content;
    state.activeNote.tags = saved.tags;
    state.activeNote.updatedAt = saved.updatedAt || Date.now();
    state.activeNote.isUnsavedNewNote = false;
    state.activeNote.isDirty = false;
    if (saved.filename !== targetFilename && document.activeElement !== dom.noteTitleInput) {
      dom.noteTitleInput.value = formatDisplayTitle(state.activeNote.title);
    }
    setStatus('ready', 'Sauvegardé');
    syncSavedNoteInMemory(saved, oldFilename);
    if (oldFilename && state.appConfig && state.appConfig.pinnedNoteFilename === oldFilename && saved.filename !== oldFilename) {
      state.appConfig.pinnedNoteFilename = saved.filename;
      await window.api.updateConfig({ pinnedNoteFilename: saved.filename });
      updatePinnedTabVisual();
    }
    if (oldFilename && state.appConfig && Array.isArray(state.appConfig.inProgressNoteFilenames) && state.appConfig.inProgressNoteFilenames.includes(oldFilename) && saved.filename !== oldFilename) {
      state.appConfig.inProgressNoteFilenames = state.appConfig.inProgressNoteFilenames.map(f => (f === oldFilename ? saved.filename : f));
      await window.api.updateConfig({ inProgressNoteFilenames: state.appConfig.inProgressNoteFilenames });
    }
    updateEditorTitleStateButtons();
    state.allTodos = extractTodosFromAllNotes();
    updateTodosCountBadges();
  } catch (err) {
    console.error('Failed to save note:', err);
    setStatus('error', 'Erreur sauvegarde');
  } finally {
    state.isSavingResetTimeout = setTimeout(() => {
      state.isSavingResetTimeout = null;
      state.isSavingNow = false;
    }, 300);
  }
}

function queueAutoSave() {
  state.activeNote.isDirty = true;
  setStatus('saving', 'Modification...');
  updateActiveTagsPreview(getEditorMarkdown());

  if (state.saveTimeout) clearTimeout(state.saveTimeout);
  state.saveTimeout = setTimeout(async () => {
    await triggerSaveNow();
  }, 400);
}

function resetEditorToFreshNote(shouldFocusTitle = false) {
  if (state.saveTimeout) {
    clearTimeout(state.saveTimeout);
    state.saveTimeout = null;
  }
  const yymmdd = getYYMMDD();
  state.activeNote = {
    filename: null,
    content: '',
    title: `${yymmdd} `,
    tags: [],
    isUnsavedNewNote: true,
    isDirty: false,
    updatedAt: 0
  };
  dom.noteTitleInput.value = `${yymmdd} `;
  setEditorContent('');
  setStatus('ready', 'Prêt');
  updatePinnedTabVisual();
  if (shouldFocusTitle) {
    setTimeout(() => {
      dom.noteTitleInput.focus();
      const pos = dom.noteTitleInput.value.length;
      dom.noteTitleInput.setSelectionRange(pos, pos);
    }, 20);
  }
}

async function syncActiveNoteWithDisk() {
  if (state.isSavingNow) return;
  if (!state.activeNote.filename || state.activeNote.isUnsavedNewNote) return;

  const diskNote = await window.api.getNote(state.activeNote.filename);
  if (!diskNote) {
    resetEditorToFreshNote(state.currentView === 'editor');
    return;
  }

  const normalizedDiskContent = normalizeNoteContentForEditor(diskNote.content);
  if (!state.activeNote.isDirty && normalizedDiskContent !== getEditorMarkdown()) {
    state.activeNote = {
      ...diskNote,
      content: normalizedDiskContent,
      isUnsavedNewNote: false,
      isDirty: false
    };
    dom.noteTitleInput.value = formatDisplayTitle(diskNote.title || diskNote.filename);
    setEditorContent(normalizedDiskContent);
    setStatus('ready', 'Synchronisé');
  }
}

// ----------------------------------------------------
// View Navigation & Note Actions
// ----------------------------------------------------
function switchView(viewName) {
  if (dom.settingsModal && !dom.settingsModal.classList.contains('hidden')) {
    closeSettings();
  }
  state.currentView = viewName;
  if (viewName === 'editor') {
    dom.viewEditor.classList.add('active');
    dom.viewExplorer.classList.remove('active');
    dom.viewTodos.classList.remove('active');
    dom.tabWriteBtn.classList.add('active');
    dom.tabExploreBtn.classList.remove('active');
    dom.tabTodosBtn.classList.remove('active');
    updateBackdrop();
    setTimeout(() => dom.editor.focus(), 0);
  } else if (viewName === 'explorer') {
    dom.viewEditor.classList.remove('active');
    dom.viewExplorer.classList.add('active');
    dom.viewTodos.classList.remove('active');
    dom.tabWriteBtn.classList.remove('active');
    dom.tabExploreBtn.classList.add('active');
    dom.tabTodosBtn.classList.remove('active');
    state.selectedNoteIndex = -1;
    loadNotesList();
    setTimeout(() => dom.searchInput.focus(), 0);
  } else if (viewName === 'todos') {
    dom.viewEditor.classList.remove('active');
    dom.viewExplorer.classList.remove('active');
    dom.viewTodos.classList.add('active');
    dom.tabWriteBtn.classList.remove('active');
    dom.tabExploreBtn.classList.remove('active');
    dom.tabTodosBtn.classList.add('active');
    state.selectedTodoIndex = -1;
    loadTodosList();
    setTimeout(() => {
      if (dom.todosSearchInput) dom.todosSearchInput.focus();
    }, 0);
  }
  updatePinnedTabVisual();
}

function toggleView() {
  if (state.currentView === 'editor') {
    switchView('explorer');
  } else if (state.currentView === 'explorer') {
    switchView('todos');
  } else {
    switchView('editor');
  }
}

async function createNewNote() {
  if (state.activeNote.filename && state.activeNote.isDirty) {
    await triggerSaveNow();
  }
  resetEditorToFreshNote(true);
  switchView('editor');
}

async function openNote(filename) {
  if (state.activeNote.filename && state.activeNote.isDirty) {
    await triggerSaveNow();
  }

  const note = await window.api.getNote(filename);
  if (note) {
    const normalized = normalizeNoteContentForEditor(note.content);
    state.activeNote = {
      ...note,
      content: normalized,
      isUnsavedNewNote: false,
      isDirty: false
    };
    dom.noteTitleInput.value = formatDisplayTitle(note.title || filename);
    setEditorContent(normalized);
    setStatus('ready', 'Prêt');
    switchView('editor');
    updatePinnedTabVisual();
    dom.editor.focus();
  } else {
    if (state.appConfig && state.appConfig.pinnedNoteFilename === filename) {
      state.appConfig.pinnedNoteFilename = null;
      await window.api.updateConfig({ pinnedNoteFilename: null });
      updatePinnedTabVisual();
    }
    await loadNotesList();
  }
}

async function openNoteAtTodo(todo) {
  if (!todo) return;
  await openNote(todo.noteFilename);
  setTimeout(() => {
    const raw = dom.editor.value || '';
    const lines = raw.split(/\r?\n/);
    let charOffset = 0;
    for (let i = 0; i < todo.lineIndex && i < lines.length; i++) {
      charOffset += lines[i].length + 1;
    }
    dom.editor.focus();
    dom.editor.setSelectionRange(charOffset, charOffset);
    dom.editor.scrollTop = Math.max(0, (todo.lineIndex - 3) * 24);
    syncScroll();
  }, 40);
}

async function deleteNote(filename, event) {
  if (event) event.stopPropagation();

  const confirmed = await showInAppConfirm(
    'Supprimer la note',
    `Es-tu sûr de vouloir supprimer la note "${filename}" et ses images associées ?`
  );
  if (!confirmed) return;

  await window.api.deleteNote(filename);
  if (state.appConfig && state.appConfig.pinnedNoteFilename === filename) {
    state.appConfig.pinnedNoteFilename = null;
    await window.api.updateConfig({ pinnedNoteFilename: null });
    updatePinnedTabVisual();
  }
  if (state.appConfig && Array.isArray(state.appConfig.inProgressNoteFilenames) && state.appConfig.inProgressNoteFilenames.includes(filename)) {
    state.appConfig.inProgressNoteFilenames = state.appConfig.inProgressNoteFilenames.filter(f => f !== filename);
    await window.api.updateConfig({ inProgressNoteFilenames: state.appConfig.inProgressNoteFilenames });
  }
  if (state.activeNote.filename === filename) {
    resetEditorToFreshNote(true);
  }
  await loadNotesList();
  state.allTodos = extractTodosFromAllNotes();
  updateTodosCountBadges();
}

// ----------------------------------------------------
// Theme & Shortcuts Modal
// ----------------------------------------------------
function applyTheme(theme) {
  if (theme === 'light') {
    document.body.classList.remove('theme-dark');
    document.body.classList.add('theme-light');
    dom.themeIconDark.classList.add('hidden');
    dom.themeIconLight.classList.remove('hidden');
  } else {
    document.body.classList.remove('theme-light');
    document.body.classList.add('theme-dark');
    dom.themeIconDark.classList.remove('hidden');
    dom.themeIconLight.classList.add('hidden');
  }

  updateBackdrop(true);
  if (dom.editor) {
    updateActiveTagsPreview(dom.editor.value, true);
  }
  if (dom.viewExplorer && dom.viewExplorer.classList.contains('active')) {
    renderFilteredNotes();
    updateTagChipsActive();
  }
  if (dom.viewTodos && dom.viewTodos.classList.contains('active')) {
    filterAndRenderTodos();
  }
}

async function toggleTheme() {
  const currentTheme = document.body.classList.contains('theme-light') ? 'light' : 'dark';
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  applyTheme(newTheme);
  await window.api.updateConfig({ theme: newTheme });
}

function openShortcuts() {
  dom.shortcutsModal.classList.remove('hidden');
}

function closeShortcuts() {
  dom.shortcutsModal.classList.add('hidden');
}

// ----------------------------------------------------
// Global & Editor Keyboard Shortcuts
// ----------------------------------------------------
document.addEventListener('keydown', async (e) => {
  if (e.defaultPrevented) return;

  if (e.key === 'Escape') {
    if (isSlashMenuOpen()) {
      e.preventDefault();
      hideSlashMenu();
      return;
    }
    if (isMeetingMenuOpen()) {
      e.preventDefault();
      dismissMeetingMenuAtCurrentTrigger();
      return;
    }
    if (isDatePickerOpen()) {
      e.preventDefault();
      closeDatePickerPopup();
      return;
    }
    if (dom.confirmModal && !dom.confirmModal.classList.contains('hidden')) {
      e.preventDefault();
      resolveConfirmModal(false);
      return;
    }
    if (dom.aiInfoModal && !dom.aiInfoModal.classList.contains('hidden')) {
      e.preventDefault();
      dom.aiInfoModal.classList.add('hidden');
      return;
    }
    if (dom.shortcutsModal && !dom.shortcutsModal.classList.contains('hidden')) {
      e.preventDefault();
      closeShortcuts();
      return;
    }
    if (dom.settingsModal && !dom.settingsModal.classList.contains('hidden')) {
      e.preventDefault();
      closeSettings();
      return;
    }
    if (dom.onboardingModal && !dom.onboardingModal.classList.contains('hidden')) {
      e.preventDefault();
      await finishOnboarding({ skipAll: true });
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
    if (dom.shortcutsModal.classList.contains('hidden')) {
      openShortcuts();
    } else {
      closeShortcuts();
    }
    return;
  }

  // Ctrl+Tab -> Cycle views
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
    state.activeNote.isDirty = true;
    await triggerSaveNow();
    return;
  }

  // Alt+C -> Toggle Companion Mode
  if (e.altKey && (e.key === 'c' || e.key === 'C')) {
    e.preventDefault();
    window.api.toggleCompanionMode();
    return;
  }

  // Alt+L -> Toggle Window Lock
  if (e.altKey && (e.key === 'l' || e.key === 'L')) {
    e.preventDefault();
    await toggleWindowLock();
    return;
  }

  // Explorer View Navigation
  if (state.currentView === 'explorer' && state.currentFilteredNotes.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.selectedNoteIndex = (state.selectedNoteIndex + 1) % state.currentFilteredNotes.length;
      updateCardSelectionVisual();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.selectedNoteIndex = (state.selectedNoteIndex - 1 + state.currentFilteredNotes.length) % state.currentFilteredNotes.length;
      updateCardSelectionVisual();
      return;
    }
    if (e.key === 'Enter') {
      if (state.selectedNoteIndex >= 0 && state.selectedNoteIndex < state.currentFilteredNotes.length) {
        e.preventDefault();
        openNote(state.currentFilteredNotes[state.selectedNoteIndex].filename);
        return;
      }
    }
    if ((e.key === 'p' || e.key === 'P') && document.activeElement !== dom.searchInput) {
      if (state.selectedNoteIndex >= 0 && state.selectedNoteIndex < state.currentFilteredNotes.length) {
        e.preventDefault();
        togglePinNote(state.currentFilteredNotes[state.selectedNoteIndex]);
        return;
      }
    }
  }

  // Todos View Navigation
  if (state.currentView === 'todos' && state.currentFilteredTodos.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.selectedTodoIndex = (state.selectedTodoIndex + 1) % state.currentFilteredTodos.length;
      updateTodoSelectionVisual();
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.selectedTodoIndex = (state.selectedTodoIndex - 1 + state.currentFilteredTodos.length) % state.currentFilteredTodos.length;
      updateTodoSelectionVisual();
      return;
    }
    if (e.key === ' ' && document.activeElement !== dom.todosSearchInput) {
      e.preventDefault();
      if (state.selectedTodoIndex >= 0 && state.selectedTodoIndex < state.currentFilteredTodos.length) {
        toggleTodoChecked(state.currentFilteredTodos[state.selectedTodoIndex]);
      }
      return;
    }
    if (e.key === 'Enter' && document.activeElement !== dom.todosSearchInput) {
      if (state.selectedTodoIndex >= 0 && state.selectedTodoIndex < state.currentFilteredTodos.length) {
        e.preventDefault();
        openNoteAtTodo(state.currentFilteredTodos[state.selectedTodoIndex]);
      }
    }
  }
});

// Editor-specific keyboard handling
dom.editor.addEventListener('keydown', (e) => {
  if (handleSlashMenuKeydown(e)) return;
  if (handleMeetingMenuKeydown(e, 'editor')) return;

  // 1. Tab & Shift+Tab handling: Exit formatting or 2-space indentation
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const isShift = e.shiftKey;
    const val = dom.editor.value;
    const selStart = dom.editor.selectionStart;
    const selEnd = dom.editor.selectionEnd;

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

      dom.editor.setRangeText(newBlock, firstLineStart, actualEnd, 'end');
      dom.editor.setSelectionRange(newSelStart, newSelEnd);
      updateBackdrop();
      queueAutoSave();
      return;
    }

    const caret = selStart;
    const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
    const lineEnd = val.indexOf('\n', caret);
    const actualLineEnd = lineEnd === -1 ? val.length : lineEnd;
    const lineText = val.slice(lineStart, actualLineEnd);
    const bulletMatch = lineText.match(/^(\s*)([-*+]+)(\s+)(.*)$/);

    if (isShift) {
      e.preventDefault();
      const spacesMatch = lineText.match(/^ {1,2}/);
      if (spacesMatch) {
        const removed = spacesMatch[0].length;
        const newLine = lineText.slice(removed);
        dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
        const newCaret = Math.max(lineStart, caret - removed);
        dom.editor.setSelectionRange(newCaret, newCaret);
        updateBackdrop();
        queueAutoSave();
      } else if (bulletMatch && bulletMatch[2].length > 1) {
        const reduced = bulletMatch[2].slice(0, -1);
        const newLine = `${bulletMatch[1]}${reduced}${bulletMatch[3]}${bulletMatch[4]}`;
        dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
        const newCaret = Math.max(lineStart, caret - 1);
        dom.editor.setSelectionRange(newCaret, newCaret);
        updateBackdrop();
        queueAutoSave();
      }
      return;
    }

    e.preventDefault();
    if (tryExitInlineFormatting(dom.editor, val, caret, lineStart, actualLineEnd)) {
      updateBackdrop();
      queueAutoSave();
      return;
    }

    const newLine = (bulletMatch && bulletMatch[2].length > 1)
      ? `  ${bulletMatch[1]}${bulletMatch[2].slice(0, 1)}${bulletMatch[3]}${bulletMatch[4]}`
      : '  ' + lineText;

    dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
    const newCaret = caret + 2;
    dom.editor.setSelectionRange(newCaret, newCaret);
    updateBackdrop();
    queueAutoSave();
    return;
  }

  // 2. Inline formatting shortcuts
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
    e.preventDefault();
    surroundSelectionWith('**', '**', queueAutoSave);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
    e.preventDefault();
    surroundSelectionWith('*', '*', queueAutoSave);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
    e.preventDefault();
    surroundSelectionWith('<u>', '</u>', queueAutoSave);
    return;
  }

  // 3. Enter key -> Continuation / Exit of native lists & quotes
  if (e.key === 'Enter') {
    const val = dom.editor.value;
    const caret = dom.editor.selectionStart;
    const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
    const lineEnd = val.indexOf('\n', caret);
    const actualLineEnd = lineEnd === -1 ? val.length : lineEnd;
    const lineText = val.slice(lineStart, caret);
    const textAfterCaret = val.slice(caret, actualLineEnd);

    if (e.shiftKey) {
      const listMatch = lineText.match(/^(\s*)([-*+]|\d+\.)(\s+(?:\[[ xX]\]\s*)?)/);
      const indentLineMatch = lineText.match(/^(\s{2,})(.*)$/);
      if (listMatch) {
        e.preventDefault();
        const indentSize = (listMatch[1] + listMatch[2] + listMatch[3]).length;
        insertTextAtCaretAndMove('\n' + ' '.repeat(indentSize), 0, queueAutoSave);
        return;
      } else if (indentLineMatch) {
        e.preventDefault();
        insertTextAtCaretAndMove('\n' + indentLineMatch[1], 0, queueAutoSave);
        return;
      }
    }

    const todoMatch = lineText.match(/^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/);
    const bulletMatch = lineText.match(/^(\s*)([-*+]+)(\s+)(.*)$/);
    const numMatch = lineText.match(/^(\s*)(\d+)(\.\s+)(.*)$/);
    const quoteMatch = lineText.match(/^(\s*)(>+)(\s*)(.*)$/);

    if (quoteMatch) {
      e.preventDefault();
      const isItemEmpty = quoteMatch[4].trim() === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        dom.editor.setRangeText('', lineStart, actualLineEnd, 'end');
        updateBackdrop();
        queueAutoSave();
      } else {
        insertTextAtCaretAndMove(`\n${quoteMatch[1]}${quoteMatch[2]} `, 0, queueAutoSave);
      }
      return;
    }

    if (todoMatch) {
      e.preventDefault();
      const isItemEmpty = todoMatch[5].trim() === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        if (todoMatch[1].length >= 2) {
          const newLine = `${todoMatch[1].slice(2)}${todoMatch[2]}${todoMatch[3]}`;
          dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          dom.editor.setSelectionRange(newPos, newPos);
        } else {
          dom.editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
        updateBackdrop();
        queueAutoSave();
      } else {
        const bullet = todoMatch[2].startsWith('-') ? '-' : todoMatch[2];
        insertTextAtCaretAndMove(`\n${todoMatch[1]}${bullet} [ ] `, 0, queueAutoSave);
      }
      return;
    }

    if (bulletMatch) {
      e.preventDefault();
      const isItemEmpty = bulletMatch[4].trim() === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        if (bulletMatch[1].length >= 2) {
          const bullet = bulletMatch[2].startsWith('-') ? '-' : bulletMatch[2];
          const newLine = `${bulletMatch[1].slice(2)}${bullet}${bulletMatch[3]}`;
          dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          dom.editor.setSelectionRange(newPos, newPos);
        } else if (bulletMatch[2].length > 1) {
          const newLine = `${bulletMatch[1]}${bulletMatch[2].slice(0, -1)}${bulletMatch[3]}`;
          dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          dom.editor.setSelectionRange(newPos, newPos);
        } else {
          dom.editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
        updateBackdrop();
        queueAutoSave();
      } else {
        const bullet = bulletMatch[2].startsWith('-') ? '-' : bulletMatch[2];
        insertTextAtCaretAndMove(`\n${bulletMatch[1]}${bullet}${bulletMatch[3]}`, 0, queueAutoSave);
      }
      return;
    }

    if (numMatch) {
      e.preventDefault();
      const isItemEmpty = numMatch[4].trim() === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        if (numMatch[1].length >= 2) {
          const newLine = `${numMatch[1].slice(2)}1${numMatch[3]}`;
          dom.editor.setRangeText(newLine, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + newLine.length;
          dom.editor.setSelectionRange(newPos, newPos);
        } else {
          dom.editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
        updateBackdrop();
        queueAutoSave();
      } else {
        const nextNum = parseInt(numMatch[2], 10) + 1;
        insertTextAtCaretAndMove(`\n${numMatch[1]}${nextNum}${numMatch[3]}`, 0, queueAutoSave);
      }
      return;
    }

    const indentLineMatch = lineText.match(/^(\s{2,})(.*)$/);
    if (indentLineMatch) {
      e.preventDefault();
      const isItemEmpty = indentLineMatch[2].trim() === '' && textAfterCaret.trim() === '';
      if (isItemEmpty) {
        if (indentLineMatch[1].length > 2) {
          const reducedIndent = indentLineMatch[1].slice(2);
          dom.editor.setRangeText(reducedIndent, lineStart, actualLineEnd, 'end');
          const newPos = lineStart + reducedIndent.length;
          dom.editor.setSelectionRange(newPos, newPos);
        } else {
          dom.editor.setRangeText('', lineStart, actualLineEnd, 'end');
        }
        updateBackdrop();
        queueAutoSave();
      } else {
        insertTextAtCaretAndMove(`\n${indentLineMatch[1]}`, 0, queueAutoSave);
      }
      return;
    }
  }

  // 4. Space or Enter -> Inline Slash Commands (/todo, /quote, /agent)
  if (e.key === ' ' || e.key === 'Enter') {
    const val = dom.editor.value;
    const caret = dom.editor.selectionStart;
    const lineStart = val.lastIndexOf('\n', caret - 1) + 1;
    const lineBefore = val.slice(lineStart, caret);
    const match = lineBefore.match(/(?:^|\s)(\/(?:todo|quote|agent))$/i);
    if (match) {
      e.preventDefault();
      const cmd = match[1].toLowerCase();
      const cmdStart = caret - cmd.length;
      dom.editor.setRangeText('', cmdStart, caret, 'end');
      handleSlashCommandByName(cmd);
    }
  }
});

// ----------------------------------------------------
// Editor, Title & UI Event Listeners
// ----------------------------------------------------
dom.editor.addEventListener('scroll', () => syncScroll());

dom.editor.addEventListener('paste', async (e) => {
  const handled = await handleImagePaste(e, queueAutoSave);
  if (!handled) {
    setTimeout(() => {
      const currentVal = dom.editor.value;
      if (currentVal && currentVal.includes('|')) {
        const selStart = dom.editor.selectionStart;
        const formatted = formatMarkdownTables(currentVal);
        if (formatted !== currentVal) {
          const prevScrollTop = dom.editor.scrollTop;
          dom.editor.setRangeText(formatted, 0, currentVal.length, 'end');
          const newPos = Math.min(selStart, formatted.length);
          dom.editor.setSelectionRange(newPos, newPos);
          dom.editor.scrollTop = prevScrollTop;
        }
      }
      updateBackdrop();
      queueAutoSave();
    }, 0);
  }
});

dom.editor.addEventListener('input', () => {
  updateBackdrop();
  checkSlashMenuTrigger();
  checkMeetingMenuTrigger();
  queueAutoSave();
});

dom.editor.addEventListener('click', () => {
  hideSlashMenu();
  hideMeetingMenu();
});

document.addEventListener('mousedown', (e) => {
  if (isMeetingMenuOpen() && dom.meetingMenu && !dom.meetingMenu.contains(e.target)) {
    hideMeetingMenu();
  }
  if (isSlashMenuOpen() && dom.slashMenu && !dom.slashMenu.contains(e.target)) {
    hideSlashMenu();
  }
});

dom.noteTitleInput.addEventListener('input', () => {
  checkMeetingMenuTriggerForTitle();
});

dom.noteTitleInput.addEventListener('keydown', (e) => {
  if (handleMeetingMenuKeydown(e, 'title')) return;

  if (e.key === 'Enter') {
    e.preventDefault();
    hideMeetingMenu();
    commitTitleChangeAndSave();
    dom.editor.focus();
    return;
  }

  if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    hideMeetingMenu();
    commitTitleChangeAndSave();
    dom.editor.focus();
  }
});

dom.noteTitleInput.addEventListener('blur', () => {
  setTimeout(() => {
    if (!isMeetingMenuOpen()) {
      commitTitleChangeAndSave();
    }
  }, 120);
});

// Header & Navigation Buttons
dom.tabWriteBtn.addEventListener('click', () => switchView('editor'));
dom.tabExploreBtn.addEventListener('click', () => switchView('explorer'));
dom.tabTodosBtn.addEventListener('click', () => switchView('todos'));
if (dom.tabPinnedBtn) {
  dom.tabPinnedBtn.addEventListener('click', () => {
    if (state.appConfig && state.appConfig.pinnedNoteFilename) {
      openNote(state.appConfig.pinnedNoteFilename);
    }
  });
}
if (dom.tabUnpinBtn) {
  const handleUnpin = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (state.appConfig && state.appConfig.pinnedNoteFilename) {
      togglePinNote({ filename: state.appConfig.pinnedNoteFilename }, e);
    }
  };
  dom.tabUnpinBtn.addEventListener('click', handleUnpin);
  dom.tabUnpinBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') handleUnpin(e);
  });
}

// Note Title Bar State Buttons (In Progress & Pin)
if (dom.noteTitleProgressBtn) {
  dom.noteTitleProgressBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!state.activeNote.filename) {
      await commitTitleChangeAndSave();
    }
    if (!state.activeNote.filename) return;
    await toggleInProgressNote({ filename: state.activeNote.filename }, e);
  });
}
if (dom.noteTitlePinBtn) {
  dom.noteTitlePinBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!state.activeNote.filename) {
      await commitTitleChangeAndSave();
    }
    if (!state.activeNote.filename) return;
    await togglePinNote({ filename: state.activeNote.filename }, e);
  });
}
dom.newNoteBtn.addEventListener('click', () => createNewNote());
dom.companionModeBtn.addEventListener('click', async () => {
  await window.api.toggleCompanionMode();
});
if (dom.lockBtn) {
  dom.lockBtn.addEventListener('click', async () => {
    await toggleWindowLock();
  });
}

window.api.onCompanionModeChanged((isCompanion) => {
  document.body.classList.toggle('is-companion', isCompanion);
  dom.companionModeBtn.classList.toggle('active', isCompanion);
  dom.companionModeBtn.title = isCompanion
    ? 'Quitter le mode compagnon (Alt+C)'
    : 'Mode compagnon réunion (Alt+C : colonne 25%, pleine hauteur)';
});

dom.themeToggleBtn.addEventListener('click', () => toggleTheme());
if (dom.headerOpenFolderBtn) {
  dom.headerOpenFolderBtn.addEventListener('click', () => {
    window.api.openNotesFolder();
  });
}
dom.settingsBtn.addEventListener('click', () => {
  if (!dom.settingsModal.classList.contains('hidden')) {
    closeSettings();
  } else {
    openSettings();
  }
});
dom.hideBtn.addEventListener('click', async () => {
  await triggerSaveNow();
  await createNewNote();
  window.api.hideApp({ skipSaveNotify: true });
});
dom.backToWriteBtn.addEventListener('click', () => switchView('editor'));
dom.shortcutsBtn.addEventListener('click', () => openShortcuts());
dom.closeShortcutsBtn.addEventListener('click', () => closeShortcuts());

// Explorer Search
dom.searchInput.addEventListener('input', () => {
  dom.clearSearchBtn.classList.toggle('hidden', !dom.searchInput.value);
  state.selectedNoteIndex = 0;
  renderFilteredNotes();
});

dom.clearSearchBtn.addEventListener('click', () => {
  dom.searchInput.value = '';
  dom.clearSearchBtn.classList.add('hidden');
  state.selectedNoteIndex = 0;
  renderFilteredNotes();
  dom.searchInput.focus();
});

// Todos Toolbar & Filters
if (dom.openTodoInEditorBtn) {
  dom.openTodoInEditorBtn.addEventListener('click', () => {
    if (state.selectedTodoIndex >= 0 && state.selectedTodoIndex < state.currentFilteredTodos.length) {
      openNoteAtTodo(state.currentFilteredTodos[state.selectedTodoIndex]);
    }
  });
}

function setTodoFilter(filterName) {
  state.activeTodoFilter = filterName;
  if (dom.todosFilterPending) dom.todosFilterPending.classList.toggle('active', filterName === 'pending');
  if (dom.todosFilterAll) dom.todosFilterAll.classList.toggle('active', filterName === 'all');
  if (dom.todosFilterDone) dom.todosFilterDone.classList.toggle('active', filterName === 'done');
  state.selectedTodoIndex = 0;
  filterAndRenderTodos();
}

if (dom.todosFilterPending) dom.todosFilterPending.addEventListener('click', () => setTodoFilter('pending'));
if (dom.todosFilterAll) dom.todosFilterAll.addEventListener('click', () => setTodoFilter('all'));
if (dom.todosFilterDone) dom.todosFilterDone.addEventListener('click', () => setTodoFilter('done'));

if (dom.todosSearchInput) {
  dom.todosSearchInput.addEventListener('input', () => {
    state.todosSearchQuery = dom.todosSearchInput.value || '';
    if (dom.clearTodosSearchBtn) {
      dom.clearTodosSearchBtn.classList.toggle('hidden', !state.todosSearchQuery);
    }
    state.selectedTodoIndex = 0;
    filterAndRenderTodos();
  });
}

if (dom.clearTodosSearchBtn) {
  dom.clearTodosSearchBtn.addEventListener('click', () => {
    dom.todosSearchInput.value = '';
    state.todosSearchQuery = '';
    dom.clearTodosSearchBtn.classList.add('hidden');
    state.selectedTodoIndex = 0;
    filterAndRenderTodos();
    dom.todosSearchInput.focus();
  });
}

// ----------------------------------------------------
// App Lifecycle IPC
// ----------------------------------------------------
async function syncCurrentViewLists() {
  if (state.currentView === 'explorer') {
    await loadNotesList();
    state.allTodos = extractTodosFromAllNotes();
    updateTodosCountBadges();
  } else if (state.currentView === 'todos') {
    await loadTodosList();
  } else {
    await refreshNotesAndTodos();
  }
}

window.api.onWindowShown(async () => {
  await syncActiveNoteWithDisk();

  if (state.currentView === 'editor') {
    updateBackdrop();
    if (!state.activeNote.filename || state.activeNote.isUnsavedNewNote) {
      const yymmdd = getYYMMDD();
      if (!getEditorMarkdown().trim() && (!dom.noteTitleInput.value.trim() || /^\d{6}\s*$/.test(dom.noteTitleInput.value))) {
        dom.noteTitleInput.value = `${yymmdd} `;
      }
      dom.noteTitleInput.focus();
      const pos = dom.noteTitleInput.value.length;
      dom.noteTitleInput.setSelectionRange(pos, pos);
    } else {
      dom.editor.focus();
    }
  }

  await syncCurrentViewLists();
});

window.api.onWindowWillHide(async () => {
  if (state.activeNote.isDirty) {
    await triggerSaveNow();
  }
});

window.api.onTriggerNewNote(() => {
  createNewNote();
});

if (window.api.onNotesDirChanged) {
  window.api.onNotesDirChanged(async () => {
    if (state.isSavingNow) return;
    await syncActiveNoteWithDisk();
    await syncCurrentViewLists();
  });
}

// ----------------------------------------------------
// Initialization
// ----------------------------------------------------
async function initApp() {
  setSlashExecuteCallback(queueAutoSave);
  setMeetingCallbacks({
    onCommitTitle: commitTitleChangeAndSave,
    onQueueSave: queueAutoSave
  });
  setViewCallbacks({
    openNote,
    openNoteAtTodo,
    deleteNote
  });

  initEditorInteractiveHandlers({
    onQueueSave: queueAutoSave,
    onTriggerSaveNow: triggerSaveNow
  });

  initSettingsAndOnboardingEvents({
    onAfterSettingsSave: async () => {
      await loadNotesList();
      state.allTodos = extractTodosFromAllNotes();
      updateTodosCountBadges();
    },
    refreshNotesAndTodos,
    openNote
  });

  state.appConfig = await window.api.getConfig();
  applyTheme(state.appConfig.theme || 'dark');
  updateLockBtnVisual(!state.appConfig.hideOnBlur);

  if (window.api.onUpdateAvailable) {
    window.api.onUpdateAvailable((info) => showUpdateNotification(info));
  }

  await refreshNotesAndTodos();
  await createNewNote();

  if (state.appConfig && state.appConfig.hasCompletedOnboarding === false) {
    openOnboarding();
  }
}

initApp();
