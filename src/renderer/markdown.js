// Nvoke - Unified Markdown Parser, Table Formatter & Line-Diffed Backdrop Renderer

import {
  dom,
  escapeHtml,
  formatYYMMDDToHuman,
  getTagColorIndex,
  getTagColors,
  isCurrentThemeLight
} from './state.js';

// Precompiled inline & block regexes
const INLINE_IMG_RE = /!\[(.*?)\]\((.*?)\)/g;
const BOLD_ITALIC_STAR_RE = /\*\*\*(.*?)\*\*\*/g;
const BOLD_ITALIC_UNDER_RE = /___(.*?)___/g;
const BOLD_RE = /\*\*(.*?)\*\*/g;
const ITALIC_RE = /(^|[^*])\*([^*]+)\*([^*]|$)/g;
const UNDERLINE_TAG_RE = /&lt;u&gt;(.*?)&lt;\/u&gt;/g;
const UNDERLINE_UNDER_RE = /__(.*?)__/g;
const INLINE_CODE_RE = /`([^`]+)`/g;
const INLINE_TAG_RE = /(^|\s)#([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;
const INLINE_MENTION_RE = /(^|\s)@([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;
const INLINE_MEETING_RE = /(^|\s)\$([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;

const TABLE_SEP_RE = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$/;
const TABLE_CELL_SPLIT_RE = /(?<!\\)\|/;
const CELL_PAD_RE = /^(\s*)(.*?)(\s*)$/;

const BLOCK_IMG_RE = /^!\[(.*?)\]\((.*?)\)$/;
const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const TODO_LINE_RE = /^(\s*)([-*+]|\d+\.)(\s+\[([ xX])\]\s*)(.*)$/;
const TODO_DATE_WITH_TEXT_RE = /^(\d{6})(\s+)(.*)$/;
const TODO_DATE_ONLY_RE = /^(\d{6})$/;
const BULLET_LINE_RE = /^(\s*)([-*+]+)(\s+)(.*)$/;
const NUM_LINE_RE = /^(\s*)(\d+\.)(\s+)(.*)$/;
const AGENT_LINE_RE = /^(\s*)(@agent\b)(\s*)(.*)$/i;
const QUOTE_LINE_RE = /^(\s*)(>+)(\s*)(.*)$/;

export function formatInlineElements(text) {
  let safe = escapeHtml(text);

  safe = safe.replace(INLINE_IMG_RE, (_match, alt) => {
    const label = alt || 'image';
    return `<span class="md-image-tag">🖼️ ![${label}]</span>`;
  });

  safe = safe.replace(BOLD_ITALIC_STAR_RE, '<strong class="md-bold md-bold-italic"><em class="md-italic">***$1***</em></strong>');
  safe = safe.replace(BOLD_ITALIC_UNDER_RE, '<strong class="md-bold md-bold-italic"><em class="md-italic">___$1___</em></strong>');
  safe = safe.replace(BOLD_RE, '<strong class="md-bold">**$1**</strong>');
  safe = safe.replace(ITALIC_RE, '$1<em class="md-italic">*$2*</em>$3');
  safe = safe.replace(UNDERLINE_TAG_RE, '<span class="md-underline">&lt;u&gt;$1&lt;/u&gt;</span>');
  safe = safe.replace(UNDERLINE_UNDER_RE, '<span class="md-underline">__$1__</span>');
  safe = safe.replace(INLINE_CODE_RE, '<code class="md-code">`$1`</code>');

  safe = safe.replace(INLINE_TAG_RE, (_match, prefix, tagName) => {
    const colorIdx = getTagColorIndex(tagName);
    const colors = getTagColors(tagName);
    return `${prefix}<span class="tag-highlight tag-color-${colorIdx}" contenteditable="false" style="background:${colors.bg}; color:${colors.text}; border-color:${colors.border};">#${tagName}</span>`;
  });

  safe = safe.replace(INLINE_MENTION_RE, (_match, prefix, mentionName) => {
    const colorIdx = getTagColorIndex(mentionName);
    return `${prefix}<span class="mention-highlight mention-color-${colorIdx}" contenteditable="false">@${mentionName}</span>`;
  });

  safe = safe.replace(INLINE_MEETING_RE, (_match, prefix, meetingName) => {
    return `${prefix}<span class="meeting-tag-highlight" contenteditable="false">$${meetingName}</span>`;
  });

  return safe;
}

// ----------------------------------------------------
// Markdown Table Helpers
// ----------------------------------------------------
export function isTableSeparatorLine(str) {
  if (!str) return false;
  return TABLE_SEP_RE.test(str.trim());
}

export function isTableRowLine(str) {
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
  const cells = inner.split(TABLE_CELL_SPLIT_RE);

  let formattedCells;
  if (isSeparator) {
    formattedCells = cells.map((cell) => {
      const match = cell.match(CELL_PAD_RE);
      const lead = match ? match[1] : '';
      const core = match ? match[2] : cell;
      const trail = match ? match[3] : '';
      return `${lead}<span class="md-table-sep-segment">${escapeHtml(core)}</span>${trail}`;
    });
  } else {
    formattedCells = cells.map((cell) => {
      const match = cell.match(CELL_PAD_RE);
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

export function padMarkdownTable(tableLines) {
  if (!tableLines || tableLines.length < 2) return tableLines;

  const parsedRows = tableLines.map((line, idx) => {
    const trimmed = line.trim();
    const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '');
    const rawCells = inner.split(TABLE_CELL_SPLIT_RE).map(c => c.trim());
    return {
      isSep: idx === 1,
      cells: rawCells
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
        const dashesCount = Math.max(1, targetWidth - (startColon ? 1 : 0) - (endColon ? 1 : 0));
        const sepStr = (startColon ? ':' : '') + '-'.repeat(dashesCount) + (endColon ? ':' : '');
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

export function formatMarkdownTables(text) {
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
export function parseNoteMarkdownLines(text, { forBackdrop = false } = {}) {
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
    const imgBlockMatch = line.trim().match(BLOCK_IMG_RE);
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
      const safeSrc = escapeHtml(resolvedSrc);
      const previewWrapperHtml = `<div class="md-image-preview-wrapper"><img src="${safeSrc}" alt="${safeAlt}" class="md-image-thumb" /><span class="md-image-caption">🖼️ ${safeAlt}</span></div>`;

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
    if (isTableRowLine(line) && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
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
    const headingMatch = line.match(HEADING_RE);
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
    const todoMatch = line.match(TODO_LINE_RE);
    if (todoMatch) {
      const indentSpaces = todoMatch[1].replace(/\t/g, '  ').length;
      const level = Math.min(4, Math.max(1, Math.floor(indentSpaces / 2) + 1));
      const isChecked = todoMatch[4].toLowerCase() === 'x';
      const rest = todoMatch[5];

      const dateMatch = rest.match(TODO_DATE_WITH_TEXT_RE) || rest.match(TODO_DATE_ONLY_RE);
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
    const bulletMatch = line.match(BULLET_LINE_RE);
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
    const numMatch = line.match(NUM_LINE_RE);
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
    const agentMatch = line.match(AGENT_LINE_RE);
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
    const quoteMatch = line.match(QUOTE_LINE_RE);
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

// ----------------------------------------------------
// Incremental Line-by-Line Backdrop Diffing
// ----------------------------------------------------
let lastBackdropRaw = null;
let lastBackdropIsLight = null;
let lastBackdropBlocks = [];
const blockTemplate = document.createElement('template');

function htmlToSingleElement(blockHtml) {
  blockTemplate.innerHTML = blockHtml;
  return blockTemplate.content.firstElementChild;
}

export function syncScroll() {
  if (!dom.editorBackdrop || !dom.editor) return;
  dom.editorBackdrop.scrollTop = dom.editor.scrollTop;
  dom.editorBackdrop.scrollLeft = dom.editor.scrollLeft;
}

export function updateBackdrop(force = false) {
  if (!dom.editorBackdrop || !dom.editor) return;
  const raw = dom.editor.value || '';
  const isLight = isCurrentThemeLight();

  if (!force && raw === lastBackdropRaw && isLight === lastBackdropIsLight) {
    syncScroll();
    return;
  }

  lastBackdropRaw = raw;
  lastBackdropIsLight = isLight;

  if (!raw) {
    if (lastBackdropBlocks.length > 0 || dom.editorBackdrop.childElementCount > 0) {
      dom.editorBackdrop.textContent = '';
      lastBackdropBlocks = [];
    }
    syncScroll();
    return;
  }

  const parsed = parseNoteMarkdownLines(raw, { forBackdrop: true });
  const nextBlocks = parsed.map(item => item.backdropHtml);

  // Fast initial mount if backdrop is currently empty
  if (lastBackdropBlocks.length === 0 || dom.editorBackdrop.childElementCount !== lastBackdropBlocks.length) {
    dom.editorBackdrop.innerHTML = nextBlocks.join('');
    lastBackdropBlocks = nextBlocks;
    syncScroll();
    return;
  }

  const children = dom.editorBackdrop.children;
  const commonLen = Math.min(lastBackdropBlocks.length, nextBlocks.length);

  // 1. Replace ONLY changed block nodes (leaves untouched <img> and unchanged lines intact!)
  for (let i = 0; i < commonLen; i++) {
    if (nextBlocks[i] !== lastBackdropBlocks[i]) {
      const newEl = htmlToSingleElement(nextBlocks[i]);
      if (newEl) {
        dom.editorBackdrop.replaceChild(newEl, children[i]);
      }
    }
  }

  // 2. Append extra blocks via DocumentFragment if note grew
  if (nextBlocks.length > lastBackdropBlocks.length) {
    const frag = document.createDocumentFragment();
    for (let i = lastBackdropBlocks.length; i < nextBlocks.length; i++) {
      const newEl = htmlToSingleElement(nextBlocks[i]);
      if (newEl) frag.appendChild(newEl);
    }
    dom.editorBackdrop.appendChild(frag);
  } else if (nextBlocks.length < lastBackdropBlocks.length) {
    // 3. Prune extra trailing nodes if lines were deleted
    while (dom.editorBackdrop.childElementCount > nextBlocks.length) {
      dom.editorBackdrop.removeChild(dom.editorBackdrop.lastElementChild);
    }
  }

  lastBackdropBlocks = nextBlocks;
  syncScroll();
}

export function getEditorMarkdown() {
  return dom.editor ? (dom.editor.value || '') : '';
}

export function ensureImageReservedLines(text) {
  if (!text) return '';
  const lines = text.split(/\r?\n/);
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    result.push(lines[i]);
    if (BLOCK_IMG_RE.test(lines[i].trim())) {
      let emptyCount = 0;
      while (i + 1 < lines.length && lines[i + 1].trim() === '') {
        emptyCount++;
        result.push(lines[i + 1]);
        i++;
      }
      if (emptyCount === 0) {
        result.push('', '', '');
      }
    }
  }
  return result.join('\n');
}

export function normalizeNoteContentForEditor(text) {
  let normalized = ensureImageReservedLines(text || '');
  normalized = formatMarkdownTables(normalized);
  return normalized;
}

// Helper to replace one or more lines in editor while preserving native Undo/Redo (Ctrl+Z) stack
export function replaceEditorLinesRange(startLine, lineCount, replacementText) {
  const editor = dom.editor;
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

export function surroundSelectionWith(tokenBefore, tokenAfter = tokenBefore, onEdit) {
  const editor = dom.editor;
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
  if (typeof onEdit === 'function') onEdit();
}

export function insertTextAtCaretAndMove(textToInsert, moveCursorBackwardChars = 0, onEdit) {
  const editor = dom.editor;
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  editor.setRangeText(textToInsert, start, end, 'end');
  const newCaretPos = editor.selectionEnd - moveCursorBackwardChars;
  editor.setSelectionRange(newCaretPos, newCaretPos);
  updateBackdrop();
  if (typeof onEdit === 'function') onEdit();
}

// Helper to exit inline formatting (bold, italic, code, underline, highlight, code block)
export function tryExitInlineFormatting(editor, val, caret, lineStart, actualLineEnd) {
  const lineBeforeCaret = val.slice(lineStart, caret);
  const lineAfterCaret = val.slice(caret, actualLineEnd);

  const immediateTokens = ['***', '___', '**', '__', '</u>', '*', '_', '`', '=='];
  for (const tok of immediateTokens) {
    if (lineAfterCaret.startsWith(tok)) {
      const nextPos = caret + tok.length;
      editor.setSelectionRange(nextPos, nextPos);
      return true;
    }
  }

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
        const nextPos = caret + closeAfter + 4;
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
