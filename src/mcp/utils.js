'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { loadConfig, ensureDirSync } = require('../config');
const { NotesService, extractTags, extractImageFilenames } = require('../notesService');

const ALL_SCOPES = ['inbox', 'topics', 'meetings', 'context', 'archive'];

function getWorkspaceContext() {
  const config = loadConfig();
  const inboxDir = config.notesDir;
  const vaultDir = config.isObsidianIntegration && config.obsidianVaultDir
    ? config.obsidianVaultDir
    : path.dirname(inboxDir);

  const topicsFolder = config.obsidianProjectsFolder || 'topics';
  const meetingsFolder = config.obsidianMeetingsFolder || 'meetings';
  const contextFolder = config.obsidianContextFolder || 'context';
  const artifactsFolder = config.obsidianArtifactsFolder || 'artefacts';
  const archiveFolder = config.obsidianArchivesFolder || 'archive';

  const topicsDir = path.join(vaultDir, topicsFolder);
  const meetingsDir = path.join(vaultDir, meetingsFolder);
  const contextDir = path.join(vaultDir, contextFolder);
  const artifactsDir = path.join(vaultDir, artifactsFolder);
  const archiveDir = path.join(vaultDir, archiveFolder);
  const trashDir = path.join(vaultDir, '.nvoke-trash');

  return {
    config,
    inboxDir,
    vaultDir,
    topicsDir,
    meetingsDir,
    contextDir,
    artifactsDir,
    archiveDir,
    trashDir,
    notesService: new NotesService(inboxDir)
  };
}

function getScopeDir(ctx, scope) {
  if (scope === 'inbox') return ctx.inboxDir;
  if (scope === 'topics') return ctx.topicsDir;
  if (scope === 'meetings') return ctx.meetingsDir;
  if (scope === 'context') return ctx.contextDir;
  if (scope === 'archive') return ctx.archiveDir;
  if (scope === 'artefacts') return ctx.artifactsDir;
  throw new Error(`Scope invalide: ${scope}`);
}

function resolveSafePath(rootDir, relativePath, { defaultExt = '.md' } = {}) {
  const cleaned = String(relativePath || '').trim().replace(/\\/g, '/');
  if (!cleaned) {
    throw new Error('Chemin de fichier vide.');
  }
  const hasExt = path.extname(cleaned).length > 0;
  const withExt = (!defaultExt || hasExt) ? cleaned : `${cleaned}${defaultExt}`;
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, withExt);

  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Chemin hors du répertoire autorisé: ${relativePath}`);
  }
  return { fullPath: resolvedTarget, relativePath: rel.replace(/\\/g, '/') };
}

function resolveSafeArtifactPath(rootDir, relativePath) {
  return resolveSafePath(rootDir, relativePath, { defaultExt: '.html' });
}

function detectLineEnding(text) {
  if (!text) return '\n';
  return text.includes('\r\n') ? '\r\n' : '\n';
}

function normalizeLineEndings(text, eol = '\n') {
  return String(text || '').replace(/\r?\n/g, eol);
}

function computeDirectiveId(text) {
  const norm = String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return 'dir_' + crypto.createHash('sha256').update(norm, 'utf-8').digest('hex').slice(0, 8);
}

function createUnifiedDiff(label, beforeText, afterText) {
  const beforeNorm = String(beforeText || '').replace(/\r\n/g, '\n');
  const afterNorm = String(afterText || '').replace(/\r\n/g, '\n');
  if (beforeNorm === afterNorm) {
    return `--- a/${label}\n+++ b/${label}\n(aucune modification)`;
  }

  const a = beforeNorm.split('\n');
  const b = afterNorm.split('\n');
  const n = a.length;
  const m = b.length;

  let ops;
  if (n * m <= 250000) {
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }
    ops = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        ops.push({ type: ' ', line: a[i], aIdx: i + 1, bIdx: j + 1 });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: '-', line: a[i], aIdx: i + 1, bIdx: j + 1 });
        i++;
      } else {
        ops.push({ type: '+', line: b[j], aIdx: i + 1, bIdx: j + 1 });
        j++;
      }
    }
    while (i < n) {
      ops.push({ type: '-', line: a[i], aIdx: i + 1, bIdx: j + 1 });
      i++;
    }
    while (j < m) {
      ops.push({ type: '+', line: b[j], aIdx: i + 1, bIdx: j + 1 });
      j++;
    }
  } else {
    let start = 0;
    while (start < n && start < m && a[start] === b[start]) start++;
    let endA = n - 1;
    let endB = m - 1;
    while (endA >= start && endB >= start && a[endA] === b[endB]) {
      endA--;
      endB--;
    }
    ops = [];
    for (let k = 0; k < start; k++) ops.push({ type: ' ', line: a[k], aIdx: k + 1, bIdx: k + 1 });
    for (let k = start; k <= endA; k++) ops.push({ type: '-', line: a[k], aIdx: k + 1, bIdx: start + 1 });
    for (let k = start; k <= endB; k++) ops.push({ type: '+', line: b[k], aIdx: start + 1, bIdx: k + 1 });
    for (let k = endA + 1, kb = endB + 1; k < n; k++, kb++) ops.push({ type: ' ', line: a[k], aIdx: k + 1, bIdx: kb + 1 });
  }

  const CONTEXT = 2;
  const changedIndices = [];
  ops.forEach((op, idx) => {
    if (op.type !== ' ') changedIndices.push(idx);
  });
  if (changedIndices.length === 0) {
    return `--- a/${label}\n+++ b/${label}\n(aucune modification)`;
  }

  const hunks = [];
  let hStart = Math.max(0, changedIndices[0] - CONTEXT);
  let hEnd = Math.min(ops.length - 1, changedIndices[0] + CONTEXT);

  for (let k = 1; k < changedIndices.length; k++) {
    const nextStart = Math.max(0, changedIndices[k] - CONTEXT);
    const nextEnd = Math.min(ops.length - 1, changedIndices[k] + CONTEXT);
    if (nextStart <= hEnd + 1) {
      hEnd = nextEnd;
    } else {
      hunks.push([hStart, hEnd]);
      hStart = nextStart;
      hEnd = nextEnd;
    }
  }
  hunks.push([hStart, hEnd]);

  const out = [`--- a/${label}`, `+++ b/${label}`];
  for (const [s, e] of hunks) {
    const slice = ops.slice(s, e + 1);
    const aStart = slice[0].aIdx;
    const bStart = slice[0].bIdx;
    const aCount = slice.filter((o) => o.type !== '+').length;
    const bCount = slice.filter((o) => o.type !== '-').length;
    out.push(`@@ -${aStart},${aCount} +${bStart},${bCount} @@`);
    slice.forEach((o) => out.push(`${o.type}${o.line}`));
  }

  return out.join('\n');
}

function parseFrontmatter(content) {
  const text = String(content || '');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return { hasFrontmatter: false, data: {}, body: text, rawBlock: '' };
  }
  const rawYaml = match[1];
  const data = {};
  const lines = rawYaml.split(/\r?\n/);
  let currentArrayKey = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (currentArrayKey && trimmed.startsWith('- ')) {
      data[currentArrayKey].push(trimmed.slice(2).trim().replace(/^["']|["']$/g, ''));
      continue;
    }
    currentArrayKey = null;
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if (val === '') {
      data[key] = [];
      currentArrayKey = key;
    } else if (val.startsWith('[') && val.endsWith(']')) {
      const inner = val.slice(1, -1).trim();
      data[key] = inner
        ? inner.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
        : [];
    } else if (val === 'true') {
      data[key] = true;
    } else if (val === 'false') {
      data[key] = false;
    } else {
      data[key] = val.replace(/^["']|["']$/g, '');
    }
  }

  return {
    hasFrontmatter: true,
    data,
    body: text.slice(match[0].length),
    rawBlock: match[0]
  };
}

function serializeFrontmatter(data, eol = '\n') {
  const lines = ['---'];
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      lines.push(`${k}: [${v.map((item) => JSON.stringify(String(item))).join(', ')}]`);
    } else if (typeof v === 'boolean' || typeof v === 'number') {
      lines.push(`${k}: ${v}`);
    } else {
      lines.push(`${k}: ${String(v)}`);
    }
  }
  lines.push('---');
  return lines.join(eol) + eol;
}

function setFrontmatterFields(content, updates) {
  const eol = detectLineEnding(content);
  const parsed = parseFrontmatter(content);
  const nextData = { ...parsed.data };
  for (const [k, v] of Object.entries(updates)) {
    if (v === undefined || v === null) {
      delete nextData[k];
    } else {
      nextData[k] = v;
    }
  }
  if (Object.keys(nextData).length === 0) {
    return parsed.body.replace(/^\r?\n/, '');
  }
  const fmBlock = serializeFrontmatter(nextData, eol);
  const body = parsed.body.replace(/^\r?\n/, '');
  return body ? `${fmBlock}${eol}${body}` : fmBlock;
}

function stripCodeAndUrlsForTags(content) {
  let cleaned = String(content || '');
  // Remove fenced code blocks
  cleaned = cleaned.replace(/```[\s\S]*?```/g, ' ');
  // Remove inline code
  cleaned = cleaned.replace(/`[^`\r\n]+`/g, ' ');
  // Remove URLs with #anchors
  cleaned = cleaned.replace(/https?:\/\/[^\s)]+/g, ' ');
  return cleaned;
}

function extractCleanTags(content) {
  return extractTags(stripCodeAndUrlsForTags(content));
}

function parseNoteMetadata(content) {
  const lines = String(content || '').split(/\r?\n/);
  const agentDirectives = [];
  const openTodos = [];
  const doneTodos = [];
  let inCodeBlock = false;
  let currentSection = null;
  let currentParentTask = null;

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      return;
    }
    if (inCodeBlock) return;

    if (trimmed === '' || trimmed === '---') {
      currentParentTask = null;
      return;
    }

    const headerMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      currentSection = trimmed;
      currentParentTask = null;
      return;
    }

    const taskMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (taskMatch) {
      const rest = taskMatch[2].trim();
      const boldMatch = rest.match(/\*\*(.+?)\*\*/);
      currentParentTask = (boldMatch ? boldMatch[1] : rest).trim();

      let blockText = rest;
      for (let j = idx + 1; j < lines.length; j++) {
        const t = lines[j].trim();
        if (t === '' || t === '---' || /^#{1,6}\s+/.test(t) || /^[-*]\s+\[[ xX]\]/.test(t)) break;
        blockText += ' ' + t;
      }
      const taskTags = extractCleanTags(blockText);
      if (taskMatch[1] === ' ') {
        openTodos.push({ line: idx + 1, text: rest, tags: taskTags });
      } else {
        doneTodos.push({ line: idx + 1, text: rest, tags: taskTags });
      }
      return;
    }

    if (/^(@agent|\/agent)\b/i.test(trimmed)) {
      agentDirectives.push({
        id: computeDirectiveId(trimmed),
        line: idx + 1,
        text: trimmed,
        parentTask: currentParentTask,
        section: currentSection
      });
    }
  });

  const fm = parseFrontmatter(content);
  return {
    tags: extractCleanTags(content),
    images: extractImageFilenames(content),
    agentDirectives,
    openTodos,
    doneTodos,
    pinned: Boolean(fm.data && fm.data.pinned === true),
    inProgress: Boolean(fm.data && (fm.data.in_progress === true || fm.data.inProgress === true || fm.data.status === 'in_progress')),
    frontmatter: fm.data
  };
}

function walkMarkdownFiles(dirPath, rootDir = dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'images' || entry.name.startsWith('.')) continue;
      results.push(...walkMarkdownFiles(fullPath, rootDir));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const stat = fs.statSync(fullPath);
      results.push({
        relativePath: path.relative(rootDir, fullPath).replace(/\\/g, '/'),
        fullPath,
        updatedAt: stat.mtimeMs,
        size: stat.size
      });
    }
  }

  results.sort((a, b) => b.updatedAt - a.updatedAt);
  return results;
}

function formatYYMMDD(date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function formatYYYYMMDD(date = new Date()) {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function slugifyMeetingFilename(name) {
  const clean = String(name || '')
    .replace(/^\$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9/_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return clean || `reunion-${formatYYMMDD()}`;
}

function jsonResult(data) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
  };
}

function errorResult(err) {
  return {
    isError: true,
    content: [{ type: 'text', text: `Erreur Nvoke MCP: ${err instanceof Error ? err.message : String(err)}` }]
  };
}

module.exports = {
  ALL_SCOPES,
  getWorkspaceContext,
  getScopeDir,
  resolveSafePath,
  resolveSafeArtifactPath,
  detectLineEnding,
  normalizeLineEndings,
  computeDirectiveId,
  createUnifiedDiff,
  parseFrontmatter,
  setFrontmatterFields,
  stripCodeAndUrlsForTags,
  extractCleanTags,
  parseNoteMetadata,
  walkMarkdownFiles,
  formatYYMMDD,
  formatYYYYMMDD,
  slugifyMeetingFilename,
  jsonResult,
  errorResult,
  ensureDirSync
};
