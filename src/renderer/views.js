// Nvoke - Active Tags Footer, Pinned Note Bar, Notes Explorer & Todos Split-View

import {
  dom,
  state,
  decorateNoteForSearch,
  escapeHtml,
  extractTagsFromText,
  formatDate,
  formatDisplayTitle,
  formatYYMMDDToHuman,
  getTagColorIndex,
  getTagColors,
  getYYMMDD
} from './state.js';
import {
  normalizeNoteContentForEditor,
  parseNoteMarkdownLines,
  updateBackdrop
} from './markdown.js';

let viewCallbacks = {
  openNote: null,
  openNoteAtTodo: null,
  deleteNote: null
};

export function setViewCallbacks(cbs) {
  viewCallbacks = { ...viewCallbacks, ...cbs };
}

// ----------------------------------------------------
// Footer Active Tags Preview
// ----------------------------------------------------
export function updateActiveTagsPreview(text, force = false) {
  if (!dom.activeTagsContainer) return;
  const tags = extractTagsFromText(text);
  const tagsKey = tags.join('\x00');
  if (!force && tagsKey === state.lastActiveTagsKey) return;
  state.lastActiveTagsKey = tagsKey;

  dom.activeTagsContainer.innerHTML = '';
  if (tags.length === 0) return;

  const frag = document.createDocumentFragment();
  tags.forEach(t => {
    const colorIdx = getTagColorIndex(t);
    const colors = getTagColors(t);
    const chip = document.createElement('span');
    chip.className = `tag-pill tag-color-${colorIdx}`;
    chip.style.backgroundColor = colors.bg;
    chip.style.color = colors.text;
    chip.style.borderColor = colors.border;
    chip.textContent = `#${t}`;
    frag.appendChild(chip);
  });
  dom.activeTagsContainer.appendChild(frag);
}

// ----------------------------------------------------
// Pinned Note Tab & Action
// ----------------------------------------------------
const PIN_SVG = '<svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg>';
const HOURGLASS_SVG = '<svg viewBox="0 0 24 24" width="12" height="12"><path fill="currentColor" d="M6 2v6h.01L6 8.01 10 12l-4 4 .01.01H6V22h12v-5.99h-.01L18 16l-4-4 4-3.99-.01-.01H18V2H6zm10 14.5V20H8v-3.5l4-4 4 4zm-4-5l-4-4V4h8v3.5l-4 4z"/></svg>';

export function isNoteInProgress(filename) {
  if (!filename || !state.appConfig || !Array.isArray(state.appConfig.inProgressNoteFilenames)) {
    return false;
  }
  return state.appConfig.inProgressNoteFilenames.includes(filename);
}

export function updateEditorTitleStateButtons() {
  const filename = state.activeNote && state.activeNote.filename;
  const hasFile = Boolean(filename);
  const isPinned = hasFile && Boolean(state.appConfig && state.appConfig.pinnedNoteFilename === filename);
  const inProgress = hasFile && isNoteInProgress(filename);

  if (dom.noteTitleProgressBtn) {
    dom.noteTitleProgressBtn.classList.toggle('is-active', inProgress);
    dom.noteTitleProgressBtn.classList.toggle('is-disabled', !hasFile);
    dom.noteTitleProgressBtn.title = inProgress
      ? "En cours (archivage en pause) — Cliquer pour réactiver l'archivage"
      : "Mettre l'archivage en pause";
  }

  if (dom.noteTitlePinBtn) {
    dom.noteTitlePinBtn.classList.toggle('is-active', isPinned);
    dom.noteTitlePinBtn.classList.toggle('is-disabled', !hasFile);
    dom.noteTitlePinBtn.title = isPinned
      ? 'Note épinglée — Cliquer pour désépingler'
      : 'Épingler cette note dans la barre supérieure';
  }
}

export function updatePinnedTabVisual() {
  if (dom.tabPinnedBtn && dom.tabPinnedLabel) {
    const pinnedFilename = state.appConfig && state.appConfig.pinnedNoteFilename;
    if (!pinnedFilename) {
      dom.tabPinnedBtn.classList.add('hidden');
      dom.tabPinnedBtn.classList.remove('is-active-pinned');
    } else {
      const pinnedNote = state.allNotes.find(n => n.filename === pinnedFilename);
      if (!pinnedNote) {
        state.appConfig.pinnedNoteFilename = null;
        window.api.updateConfig({ pinnedNoteFilename: null });
        dom.tabPinnedBtn.classList.add('hidden');
        dom.tabPinnedBtn.classList.remove('is-active-pinned');
      } else {
        const displayTitle = formatDisplayTitle(pinnedNote.title || pinnedNote.filename);
        dom.tabPinnedLabel.textContent = displayTitle;
        dom.tabPinnedBtn.title = `Ouvrir la note épinglée : ${displayTitle}`;
        dom.tabPinnedBtn.classList.remove('hidden');

        const isCurrentlyOpen = state.currentView === 'editor' && state.activeNote.filename === pinnedFilename;
        dom.tabPinnedBtn.classList.toggle('is-active-pinned', isCurrentlyOpen);
      }
    }
  }

  // Prune any in-progress filenames that no longer exist on disk
  if (state.appConfig && Array.isArray(state.appConfig.inProgressNoteFilenames) && state.allNotes.length >= 0) {
    const existingSet = new Set(state.allNotes.map(n => n.filename));
    const pruned = state.appConfig.inProgressNoteFilenames.filter(f => existingSet.has(f));
    if (pruned.length !== state.appConfig.inProgressNoteFilenames.length) {
      state.appConfig.inProgressNoteFilenames = pruned;
      window.api.updateConfig({ inProgressNoteFilenames: pruned });
    }
  }

  updateEditorTitleStateButtons();
}

export async function toggleInProgressNote(note, event) {
  if (event) event.stopPropagation();
  if (!note || !note.filename || !state.appConfig) return;

  const list = Array.isArray(state.appConfig.inProgressNoteFilenames)
    ? [...state.appConfig.inProgressNoteFilenames]
    : [];
  const exists = list.includes(note.filename);
  const nextList = exists
    ? list.filter(f => f !== note.filename)
    : [...list, note.filename];

  state.appConfig.inProgressNoteFilenames = nextList;
  await window.api.updateConfig({ inProgressNoteFilenames: nextList });

  updateEditorTitleStateButtons();
  if (state.currentView === 'explorer') {
    renderFilteredNotes();
  }
}

export async function togglePinNote(note, event) {
  if (event) event.stopPropagation();
  if (!note || !note.filename || !state.appConfig) return;

  const isCurrentlyPinned = state.appConfig.pinnedNoteFilename === note.filename;
  const nextPinned = isCurrentlyPinned ? null : note.filename;

  state.appConfig.pinnedNoteFilename = nextPinned;
  await window.api.updateConfig({ pinnedNoteFilename: nextPinned });

  updatePinnedTabVisual();
  if (state.currentView === 'explorer') {
    renderFilteredNotes();
  }
  if (
    state.currentView === 'todos' &&
    state.selectedTodoIndex >= 0 &&
    state.currentFilteredTodos[state.selectedTodoIndex]
  ) {
    showTodoContext(state.currentFilteredTodos[state.selectedTodoIndex]);
  }
}

// ----------------------------------------------------
// Explorer & Tags Filter
// ----------------------------------------------------
export async function loadNotesList() {
  const listed = await window.api.listNotes();
  state.allNotes = listed.map(decorateNoteForSearch);
  if (dom.notesCountBadge) dom.notesCountBadge.textContent = state.allNotes.length;
  updatePinnedTabVisual();

  // Single-pass O(N) tag counting
  const tagCounts = new Map();
  for (const note of state.allNotes) {
    if (!Array.isArray(note.tags)) continue;
    for (const t of note.tags) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
  }

  dom.tagsFilterList.innerHTML = '';
  const frag = document.createDocumentFragment();

  const allBtn = document.createElement('button');
  allBtn.className = `tag-chip ${!state.selectedTag ? 'active' : ''}`;
  allBtn.textContent = `Tous (${state.allNotes.length})`;
  allBtn.onclick = () => {
    state.selectedTag = '';
    renderFilteredNotes();
    updateTagChipsActive();
  };
  frag.appendChild(allBtn);

  Array.from(tagCounts.keys()).sort().forEach(tag => {
    const chip = document.createElement('button');
    const colorIdx = getTagColorIndex(tag);
    const colors = getTagColors(tag);
    const isSelected = state.selectedTag === tag;
    chip.className = `tag-chip tag-color-${colorIdx} ${isSelected ? 'active' : ''}`;
    chip.dataset.tag = tag;
    chip.textContent = `#${tag} (${tagCounts.get(tag)})`;
    if (isSelected) {
      chip.style.backgroundColor = colors.bg;
      chip.style.color = colors.text;
      chip.style.borderColor = colors.border;
    }
    chip.onclick = () => {
      state.selectedTag = state.selectedTag === tag ? '' : tag;
      renderFilteredNotes();
      updateTagChipsActive();
    };
    frag.appendChild(chip);
  });

  dom.tagsFilterList.appendChild(frag);
  renderFilteredNotes();
}

export function updateTagChipsActive() {
  const chips = dom.tagsFilterList.querySelectorAll('.tag-chip');
  chips.forEach((c, idx) => {
    if (idx === 0) {
      c.classList.toggle('active', !state.selectedTag);
      c.style.backgroundColor = '';
      c.style.color = '';
      c.style.borderColor = '';
    } else {
      const chipTag = c.dataset.tag || '';
      const isSelected = Boolean(state.selectedTag && chipTag === state.selectedTag);
      c.classList.toggle('active', isSelected);
      if (isSelected) {
        const colors = getTagColors(state.selectedTag);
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

const CARD_THUMB_RE = /!\[.*?\]\((images\/[^\s)]+)\)/;

export function renderFilteredNotes() {
  const query = dom.searchInput.value.trim().toLowerCase();
  dom.notesList.innerHTML = '';

  state.currentFilteredNotes = state.allNotes.filter(note => {
    const matchesTag = !state.selectedTag || note.tags.includes(state.selectedTag);
    if (!matchesTag) return false;
    if (!query) return true;
    const sTitle = note._searchTitle !== undefined ? note._searchTitle : (note.title || '').toLowerCase();
    const sContent = note._searchContent !== undefined ? note._searchContent : (note.content || '').toLowerCase();
    return (
      sTitle.includes(query) ||
      sContent.includes(query) ||
      note.tags.some(t => t.includes(query))
    );
  });

  if (state.currentFilteredNotes.length === 0) {
    state.selectedNoteIndex = -1;
    const empty = document.createElement('div');
    empty.className = 'notes-empty-state';
    empty.textContent = query || state.selectedTag
      ? 'Aucune note ne correspond aux critères de recherche.'
      : 'Aucune note pour le moment. Écris ta première note !';
    dom.notesList.appendChild(empty);
    return;
  }

  if (state.selectedNoteIndex < 0 || state.selectedNoteIndex >= state.currentFilteredNotes.length) {
    state.selectedNoteIndex = 0;
  }

  const frag = document.createDocumentFragment();
  state.currentFilteredNotes.forEach((note, idx) => {
    const card = document.createElement('div');
    card.tabIndex = 0;
    card.className = `note-card ${state.activeNote.filename === note.filename ? 'active-open' : ''} ${idx === state.selectedNoteIndex ? 'keyboard-selected' : ''}`;
    card.onclick = () => {
      state.selectedNoteIndex = idx;
      if (typeof viewCallbacks.openNote === 'function') {
        viewCallbacks.openNote(note.filename);
      }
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

    let thumbEl = null;
    const imgMatch = note.content && note.content.match(CARD_THUMB_RE);
    if (imgMatch) {
      thumbEl = document.createElement('img');
      thumbEl.className = 'md-card-thumb';
      thumbEl.src = `safe-notes://note/${imgMatch[1]}`;
      thumbEl.alt = 'thumbnail';
      thumbEl.loading = 'lazy';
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

    const isPinned = Boolean(state.appConfig && state.appConfig.pinnedNoteFilename === note.filename);
    const isInProgress = isNoteInProgress(note.filename);
    if (isPinned) {
      card.classList.add('is-pinned');
    }
    if (isInProgress) {
      card.classList.add('is-in-progress');
    }

    const actions = document.createElement('div');
    actions.className = 'note-card-actions';

    const progressBtn = document.createElement('button');
    progressBtn.className = `btn-card-progress ${isInProgress ? 'is-in-progress' : ''}`;
    progressBtn.title = isInProgress
      ? "En cours (archivage en pause) — Cliquer pour réactiver l'archivage"
      : "Mettre l'archivage en pause";
    progressBtn.innerHTML = `${HOURGLASS_SVG}${isInProgress ? ' En cours' : ''}`;
    progressBtn.onclick = (e) => toggleInProgressNote(note, e);

    const pinBtn = document.createElement('button');
    pinBtn.className = `btn-card-pin ${isPinned ? 'is-pinned' : ''}`;
    pinBtn.title = isPinned ? 'Note épinglée - Cliquer pour désépingler' : 'Épingler cette note dans la barre supérieure';
    pinBtn.innerHTML = `${PIN_SVG}${isPinned ? ' Épinglée' : ''}`;
    pinBtn.onclick = (e) => togglePinNote(note, e);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-card-del';
    delBtn.title = 'Supprimer cette note et ses images';
    delBtn.innerHTML = '&times;';
    delBtn.onclick = (e) => {
      if (typeof viewCallbacks.deleteNote === 'function') {
        viewCallbacks.deleteNote(note.filename, e);
      }
    };

    actions.appendChild(progressBtn);
    actions.appendChild(pinBtn);
    actions.appendChild(delBtn);
    footer.appendChild(tagsDiv);
    footer.appendChild(actions);

    card.appendChild(header);
    if (thumbEl) {
      card.appendChild(thumbEl);
    }
    card.appendChild(footer);

    frag.appendChild(card);
  });

  dom.notesList.appendChild(frag);
}

export function updateCardSelectionVisual() {
  const cards = dom.notesList.querySelectorAll('.note-card');
  cards.forEach((c, idx) => {
    const isSelected = idx === state.selectedNoteIndex;
    c.classList.toggle('keyboard-selected', isSelected);
    if (isSelected) {
      c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

// ----------------------------------------------------
// VIEW 3: Todos Split Manager Logic
// ----------------------------------------------------
const TODO_EXTRACT_RE = /^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/;
const TODO_DATE_EXTRACT_RE = /^(\d{6})(?:\s+(.*)|$)/;

export function extractTodosFromAllNotes() {
  const todos = [];
  for (const note of state.allNotes) {
    if (!note.content) continue;
    const lines = note.content.split(/\r?\n/);
    const noteTitleLower = note._searchTitle !== undefined ? note._searchTitle : (note.title || '').toLowerCase();

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];
      const todoMatch = line.match(TODO_EXTRACT_RE);
      if (!todoMatch) continue;

      const isChecked = todoMatch[4].toLowerCase() === 'x';
      const rest = todoMatch[5].trim();
      if (!rest && !isChecked) continue;

      const dateMatch = rest.match(TODO_DATE_EXTRACT_RE);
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

      const textVal = taskBody || rest;
      todos.push({
        id: `${note.filename}_${lineIdx}`,
        noteFilename: note.filename,
        noteTitle: note.title,
        lineIndex: lineIdx,
        isChecked,
        hasValidDate,
        dateRaw: dateStr,
        text: textVal,
        _searchText: textVal.toLowerCase(),
        _searchNoteTitle: noteTitleLower,
        fullText: rest,
        rawLine: line,
        noteUpdatedAt: note.updatedAt || 0
      });
    }
  }
  return todos;
}

function sortTodosList(list) {
  return list.sort((a, b) => {
    if (a.hasValidDate && b.hasValidDate) {
      if (a.dateRaw !== b.dateRaw) {
        return a.dateRaw.localeCompare(b.dateRaw);
      }
    } else if (a.hasValidDate && !b.hasValidDate) {
      return -1;
    } else if (!a.hasValidDate && b.hasValidDate) {
      return 1;
    }

    if (a.isChecked !== b.isChecked) {
      return a.isChecked ? 1 : -1;
    }

    return b.noteUpdatedAt - a.noteUpdatedAt;
  });
}

export function updateTodosCountBadges() {
  let pendingCount = 0;
  for (const t of state.allTodos) {
    if (!t.isChecked) pendingCount++;
  }
  const totalCount = state.allTodos.length;
  const doneCount = totalCount - pendingCount;

  if (dom.todosCountBadge) dom.todosCountBadge.textContent = pendingCount;
  if (dom.todosPendingBadge) dom.todosPendingBadge.textContent = pendingCount;
  if (dom.todosTotalBadge) dom.todosTotalBadge.textContent = totalCount;
  if (dom.todosDoneBadge) dom.todosDoneBadge.textContent = doneCount;
}

export function filterAndRenderTodos() {
  const query = (state.todosSearchQuery || '').toLowerCase().trim();

  state.currentFilteredTodos = state.allTodos.filter(t => {
    if (state.activeTodoFilter === 'pending' && t.isChecked) return false;
    if (state.activeTodoFilter === 'done' && !t.isChecked) return false;

    if (query) {
      return (
        t._searchText.includes(query) ||
        t._searchNoteTitle.includes(query) ||
        t.dateRaw.includes(query)
      );
    }
    return true;
  });

  state.currentFilteredTodos = sortTodosList(state.currentFilteredTodos);
  renderTodosList();
}

export function renderTodosList() {
  dom.todosListContainer.innerHTML = '';

  if (state.currentFilteredTodos.length === 0) {
    dom.todosListContainer.innerHTML = `
      <div class="todos-empty-state">
        <span class="empty-icon">🎉</span>
        <p>Aucune tâche ${state.activeTodoFilter === 'pending' ? 'en cours' : state.activeTodoFilter === 'done' ? 'terminée' : 'trouvée'}.</p>
      </div>
    `;
    dom.contextNoteTitle.textContent = 'Aucune tâche sélectionnée';
    dom.contextNoteDate.textContent = '';
    if (dom.contextPinNoteBtn) dom.contextPinNoteBtn.classList.add('hidden');
    dom.todosContextContent.innerHTML = '<div class="todos-empty-state"><span class="empty-icon">✨</span><p>Toutes les tâches sont terminées !</p></div>';
    state.selectedTodoIndex = -1;
    return;
  }

  if (state.selectedTodoIndex < 0 || state.selectedTodoIndex >= state.currentFilteredTodos.length) {
    state.selectedTodoIndex = 0;
  }

  const todayYY = getYYMMDD();
  const frag = document.createDocumentFragment();

  state.currentFilteredTodos.forEach((todo, idx) => {
    const card = document.createElement('div');
    const isSelected = idx === state.selectedTodoIndex;
    card.className = `todo-card-item ${isSelected ? 'selected' : ''} ${todo.isChecked ? 'is-done' : ''}`;
    card.dataset.todoIndex = idx;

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

    const checkBtn = card.querySelector('.todo-card-checkbox');
    checkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTodoChecked(todo);
    });

    card.addEventListener('click', () => {
      state.selectedTodoIndex = idx;
      updateTodoSelectionVisual();
    });

    card.addEventListener('dblclick', () => {
      if (typeof viewCallbacks.openNoteAtTodo === 'function') {
        viewCallbacks.openNoteAtTodo(todo);
      }
    });

    frag.appendChild(card);
  });

  dom.todosListContainer.appendChild(frag);

  if (state.selectedTodoIndex >= 0 && state.selectedTodoIndex < state.currentFilteredTodos.length) {
    showTodoContext(state.currentFilteredTodos[state.selectedTodoIndex]);
  }
}

export function updateTodoSelectionVisual() {
  const cards = dom.todosListContainer.querySelectorAll('.todo-card-item');
  cards.forEach((c, idx) => {
    const isSelected = idx === state.selectedTodoIndex;
    c.classList.toggle('selected', isSelected);
    if (isSelected) {
      c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });

  if (state.selectedTodoIndex >= 0 && state.selectedTodoIndex < state.currentFilteredTodos.length) {
    showTodoContext(state.currentFilteredTodos[state.selectedTodoIndex]);
  }
}

export function showTodoContext(todo) {
  if (!todo) return;
  const note = state.allNotes.find(n => n.filename === todo.noteFilename);
  if (!note || !note.content) {
    dom.contextNoteTitle.textContent = formatDisplayTitle(todo.noteTitle);
    dom.contextNoteDate.textContent = '';
    if (dom.contextPinNoteBtn) dom.contextPinNoteBtn.classList.add('hidden');
    dom.todosContextContent.innerHTML = '<div class="todos-empty-state"><p>Contenu de la note introuvable.</p></div>';
    return;
  }

  dom.contextNoteTitle.textContent = formatDisplayTitle(note.title);
  dom.contextNoteDate.textContent = 'Modifié ' + formatDate(note.updatedAt);

  if (dom.contextPinNoteBtn) {
    dom.contextPinNoteBtn.classList.remove('hidden');
    const isPinned = Boolean(state.appConfig && state.appConfig.pinnedNoteFilename === note.filename);
    dom.contextPinNoteBtn.className = `btn-card-pin ${isPinned ? 'is-pinned' : ''}`;
    dom.contextPinNoteBtn.innerHTML = `${PIN_SVG}<span>${isPinned ? 'Épinglée' : 'Épingler'}</span>`;
    dom.contextPinNoteBtn.title = isPinned ? 'Note épinglée - Cliquer pour désépingler' : 'Épingler cette note dans la barre supérieure';
    dom.contextPinNoteBtn.onclick = (e) => {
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

  dom.todosContextContent.innerHTML = '';
  dom.todosContextContent.appendChild(container);

  const centerOnTarget = () => {
    const targetEl = container.querySelector('.target-line');
    if (targetEl) {
      const targetTop = targetEl.offsetTop;
      const lineHeight = targetEl.offsetHeight || 24;
      dom.todosContextContent.scrollTop = Math.max(0, targetTop - (3 * lineHeight) - 16);
    }
  };

  centerOnTarget();
  if (state.contextScrollTimeout) {
    clearTimeout(state.contextScrollTimeout);
  }
  state.contextScrollTimeout = setTimeout(() => {
    state.contextScrollTimeout = null;
    centerOnTarget();
  }, 30);
}

export async function toggleTodoAtLineIndex(note, lineIdx) {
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
  decorateNoteForSearch(note);

  if (state.activeNote && state.activeNote.filename === note.filename) {
    const normalized = normalizeNoteContentForEditor(newContent);
    state.activeNote.content = normalized;
    dom.editor.value = normalized;
    updateBackdrop();
  }

  state.allTodos = extractTodosFromAllNotes();
  updateTodosCountBadges();
  filterAndRenderTodos();

  try {
    const saved = await window.api.saveNote({
      filename: note.filename,
      content: newContent
    });
    if (saved) {
      note.updatedAt = saved.updatedAt || note.updatedAt;
      note.tags = saved.tags || note.tags;
    }
  } catch (err) {
    console.error('Failed to save note after todo toggle:', err);
  }
}

export async function toggleTodoChecked(todo) {
  if (!todo) return;
  const note = state.allNotes.find(n => n.filename === todo.noteFilename);
  if (!note || !note.content) return;
  await toggleTodoAtLineIndex(note, todo.lineIndex);
}
