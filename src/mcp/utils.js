'use strict';

const fs = require('fs');
const path = require('path');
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

function createUnifiedDiff(label, beforeText, afterText) {
  const beforeLines = String(beforeText || '').replace(/\r\n/g, '\n').split('\n');
  const afterLines = String(afterText || '').replace(/\r\n/g, '\n').split('\n');
  if (beforeText === afterText) {
    return `--- a/${label}\n+++ b/${label}\n(aucune modification)`;
  }

  // Find common prefix and suffix for compact diff
  let start = 0;
  while (start < beforeLines.length && start < afterLines.length && beforeLines[start] === afterLines[start]) {
    start++;
  }
  let endBefore = beforeLines.length - 1;
  let endAfter = afterLines.length - 1;
  while (endBefore >= start && endAfter >= start && beforeLines[endBefore] === afterLines[endAfter]) {
    endBefore--;
    endAfter--;
  }

  const ctxStart = Math.max(0, start - 2);
  const ctxEndBefore = Math.min(beforeLines.length - 1, endBefore + 2);
  const ctxEndAfter = Math.min(afterLines.length - 1, endAfter + 2);

  const out = [
    `--- a/${label}`,
    `+++ b/${label}`,
    `@@ -${ctxStart + 1},${Math.max(0, ctxEndBefore - ctxStart + 1)} +${ctxStart + 1},${Math.max(0, ctxEndAfter - ctxStart + 1)} @@`
  ];

  for (let i = ctxStart; i < start; i++) out.push(` ${beforeLines[i]}`);
  for (let i = start; i <= endBefore; i++) out.push(`-${beforeLines[i]}`);
  for (let i = start; i <= endAfter; i++) out.push(`+${afterLines[i]}`);
  for (let i = endBefore + 1; i <= ctxEndBefore; i++) out.push(` ${beforeLines[i]}`);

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

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      return;
    }
    if (inCodeBlock) return;

    if (/^(@agent|\/agent)\b/i.test(trimmed)) {
      agentDirectives.push({ line: idx + 1, text: trimmed });
    }
    const openMatch = trimmed.match(/^[-*]\s+\[\s\]\s+(.+)$/);
    if (openMatch) {
      const nextLine = idx + 1 < lines.length ? lines[idx + 1] : '';
      const tagLine = idx + 2 < lines.length && lines[idx + 1].trim().startsWith('>')
        ? lines[idx + 2]
        : (nextLine.trim().startsWith('#') ? nextLine : '');
      const taskTags = extractCleanTags(`${openMatch[1]} ${tagLine}`);
      openTodos.push({ line: idx + 1, text: openMatch[1].trim(), tags: taskTags });
    }
    const doneMatch = trimmed.match(/^[-*]\s+\[[xX]\]\s+(.+)$/);
    if (doneMatch) {
      const nextLine = idx + 1 < lines.length ? lines[idx + 1] : '';
      const tagLine = idx + 2 < lines.length && lines[idx + 1].trim().startsWith('>')
        ? lines[idx + 2]
        : (nextLine.trim().startsWith('#') ? nextLine : '');
      const taskTags = extractCleanTags(`${doneMatch[1]} ${tagLine}`);
      doneTodos.push({ line: idx + 1, text: doneMatch[1].trim(), tags: taskTags });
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
