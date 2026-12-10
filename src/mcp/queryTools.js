'use strict';

const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const {
  ALL_SCOPES,
  getWorkspaceContext,
  getScopeDir,
  stripCodeAndUrlsForTags,
  extractCleanTags,
  parseNoteMetadata,
  walkMarkdownFiles,
  jsonResult,
  errorResult
} = require('./utils');

const KNOWN_WHITELIST_TRIGRAMS = new Set(['@JJT']);
const IGNORE_AT_MENTIONS = new Set(['@agent']);
const DEFAULT_NON_TRIGRAM_WHITELIST = new Set(['cx', 'crm', 'selligent', 'rossel', 'moveit']);
const DEFAULT_UPPERCASE_SUFFIXES = ['IT', 'VDN'];

function removeAccents(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeScopeSuffix(scope) {
  if (!scope || !String(scope).trim()) return '';
  const raw = removeAccents(String(scope).trim()).replace(/^_/, '');
  const upper = raw.toUpperCase();
  if (['CX', 'CRM', 'ROSSEL', 'SQUAD'].includes(upper)) return '';
  if (upper === 'IT') return '_IT';
  return `_${raw.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

function buildBaseTrigram(fullName, extraLetters = 0) {
  const clean = removeAccents(fullName).trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length < 2) {
    throw new Error(`Nom complet insuffisant pour générer un trigramme: "${fullName}"`);
  }

  const firstName = parts[0];
  const lastParts = parts.slice(1);
  // Keep particle (e.g. "De Langhe" -> "De") or compact last name for extension
  const lastMain = lastParts.join('');
  const firstLastWord = lastParts[0];

  if (firstName.includes('-')) {
    const subFirsts = firstName.split('-').filter(Boolean);
    if (subFirsts.length >= 2) {
      const base = subFirsts.map((p) => p[0].toUpperCase()).join('') + firstLastWord[0].toUpperCase();
      if (extraLetters > 0) {
        return base + lastMain.slice(1, 1 + extraLetters).toLowerCase();
      }
      return base;
    }
  }

  const len = 2 + extraLetters;
  const lastSlice = lastMain.slice(0, len);
  const formattedLast = lastSlice.charAt(0).toUpperCase() + lastSlice.slice(1).toLowerCase();
  return `${firstName.charAt(0).toUpperCase()}${formattedLast}`;
}

function parsePeopleEntries(peopleContent) {
  const lines = String(peopleContent || '').split(/\r?\n/);
  const entries = [];
  let currentSection = '';

  lines.forEach((line, idx) => {
    const headerMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headerMatch) {
      currentSection = headerMatch[1].trim();
      return;
    }

    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || /^\|[\s:-]+\|/.test(trimmed)) return;
    const cells = trimmed.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 2) return;

    // Skip table header row
    if (/trigramme/i.test(cells[0]) && /nom/i.test(cells[1])) return;

    const rawTrig = cells[0].replace(/\*\*/g, '').replace(/`/g, '').trim();
    const trigMatch = rawTrig.match(/@[A-Za-z0-9_]+/);
    const trigram = trigMatch ? trigMatch[0] : '';
    const fullName = cells[1].replace(/\*\*/g, '').trim();
    const role = cells[3] || '';
    const entity = cells[4] || '';

    if (fullName) {
      entries.push({
        line: idx + 1,
        trigram,
        fullName,
        role,
        entity,
        section: currentSection
      });
    }
  });

  return entries;
}

function inferExpectedSuffixFromSection(section, entity) {
  const combined = `${section} ${entity}`.toLowerCase();
  if (/\bdirection\s*it\b|\b_it\b|\béquipe it\b|\bdsi\b/i.test(combined)) return '_IT';
  if (/\bipm\b/.test(combined)) return '_ipm';
  if (/\bréférences\b|\breferences\b/.test(combined)) return '_ref';
  if (/\brnp\b/.test(combined)) return '_rnp';
  if (/\bairship\b/.test(combined)) return '_airship';
  if (/\bqiota\b/.test(combined)) return '_qiota';
  if (/\bselligent\b/.test(combined)) return '_selligent';
  return null;
}

function collectVaultTagStats(ctx, scopes = ['inbox', 'topics', 'meetings', 'archive'], { excludeNumeric = true } = {}) {
  const stats = new Map();

  for (const scope of scopes) {
    const dir = getScopeDir(ctx, scope);
    for (const file of walkMarkdownFiles(dir)) {
      const content = fs.readFileSync(file.fullPath, 'utf-8');
      const cleaned = stripCodeAndUrlsForTags(content);
      const regex = /(?:^|\s)#([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;
      let match;
      while ((match = regex.exec(cleaned)) !== null) {
        const tag = match[1].toLowerCase();
        if (excludeNumeric && /^\d+$/.test(tag)) continue;
        const existing = stats.get(tag) || {
          tag,
          count: 0,
          lastUsedAt: 0,
          scopes: new Set()
        };
        existing.count += 1;
        if (file.updatedAt > existing.lastUsedAt) {
          existing.lastUsedAt = file.updatedAt;
        }
        existing.scopes.add(scope);
        stats.set(tag, existing);
      }
    }
  }

  return Array.from(stats.values())
    .map((item) => ({
      tag: item.tag,
      count: item.count,
      lastUsedAt: item.lastUsedAt ? new Date(item.lastUsedAt).toISOString() : null,
      scopes: Array.from(item.scopes)
    }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

function registerQueryTools(server) {
  // Upgrade 4a: nvoke_list_tags
  server.registerTool(
    'nvoke_list_tags',
    {
      description: 'Liste tous les #tags utilisés dans le vault (inbox, topics, meetings, archive) triés par fréquence, hors blocs de code, ancres URL et tags purement numériques.',
      inputSchema: {
        scopes: z.array(z.enum(['inbox', 'topics', 'meetings', 'archive'])).optional().describe('Périmètres à scanner (défaut: inbox, topics, meetings, archive).'),
        excludeNumeric: z.boolean().optional().describe('Exclure les tags purement numériques comme #127 ou #51450 (défaut: true).')
      }
    },
    async ({ scopes = ['inbox', 'topics', 'meetings', 'archive'], excludeNumeric = true }) => {
      try {
        const ctx = getWorkspaceContext();
        const tags = collectVaultTagStats(ctx, scopes, { excludeNumeric });
        return jsonResult({ count: tags.length, tags });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 4b: nvoke_suggest_tags
  server.registerTool(
    'nvoke_suggest_tags',
    {
      description: 'Suggère jusqu\'à 3 #tags déjà existants dans le vault pour un texte donné (n\'invente jamais de nouveau tag).',
      inputSchema: {
        text: z.string().describe('Texte de la note ou de la tâche à tagger.'),
        excludeNumeric: z.boolean().optional().describe('Exclure les tags purement numériques (défaut: true).')
      }
    },
    async ({ text, excludeNumeric = true }) => {
      try {
        const ctx = getWorkspaceContext();
        const existingTags = collectVaultTagStats(ctx, ['inbox', 'topics', 'meetings', 'archive'], { excludeNumeric });
        if (existingTags.length === 0) {
          return jsonResult({ suggestions: [] });
        }

        const normText = removeAccents(text).toLowerCase();
        const topicNames = walkMarkdownFiles(ctx.topicsDir).map((f) => removeAccents(f.relativePath).toLowerCase());
        const meetingNames = walkMarkdownFiles(ctx.meetingsDir).map((f) => removeAccents(f.relativePath).toLowerCase());

        const scored = [];
        for (const item of existingTags) {
          const t = removeAccents(item.tag).toLowerCase();
          let score = 0;
          const reasons = [];

          if (new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(normText)) {
            score += 10;
            reasons.push('mot-clé direct dans le texte');
          } else if (t.length >= 3 && normText.includes(t)) {
            score += 5;
            reasons.push('correspondance partielle');
          }

          if (normText.includes(`_${t}`)) {
            score += 8;
            reasons.push(`suffixe trigramme _${t}`);
          }

          if (topicNames.some((n) => n.includes(t)) && score > 0) {
            score += 2;
            reasons.push('présent dans topics/');
          }
          if (meetingNames.some((n) => n.includes(t)) && score > 0) {
            score += 2;
            reasons.push('présent dans meetings/');
          }

          if (score > 0) {
            scored.push({
              tag: `#${item.tag}`,
              score,
              frequency: item.count,
              reason: reasons.join(', ')
            });
          }
        }

        scored.sort((a, b) => b.score - a.score || b.frequency - a.frequency);
        return jsonResult({
          suggestions: scored.slice(0, 3)
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 5a: nvoke_resolve_trigram
  server.registerTool(
    'nvoke_resolve_trigram',
    {
      description: 'Génère un trigramme normé selon les règles de context/people.md et détecte toute collision avec proposition de désambiguïsation.',
      inputSchema: {
        fullName: z.string().describe('Prénom et nom complet (ex: "Michel Demaret", "Nathan De Langhe").'),
        scope: z.string().optional().describe('Périmètre / suffixe optionnel (ex: "IT", "ipm", "airship", "CX").')
      }
    },
    async ({ fullName, scope = '' }) => {
      try {
        const ctx = getWorkspaceContext();
        const peoplePath = path.join(ctx.contextDir, 'people.md');
        const peopleContent = fs.existsSync(peoplePath) ? fs.readFileSync(peoplePath, 'utf-8') : '';
        const entries = parsePeopleEntries(peopleContent);

        const normInputName = removeAccents(fullName).toLowerCase().trim();
        const existingPerson = entries.find((e) => removeAccents(e.fullName).toLowerCase().trim() === normInputName && e.trigram);
        if (existingPerson) {
          return jsonResult({
            fullName,
            scope: scope || 'CX',
            trigram: existingPerson.trigram,
            alreadyExistsForSamePerson: true,
            collision: false,
            needsValidation: false
          });
        }

        const suffix = normalizeScopeSuffix(scope);
        const base = buildBaseTrigram(fullName, 0);
        const proposed = `@${base}${suffix}`;

        const byTrigram = new Map();
        for (const e of entries) {
          if (!e.trigram) continue;
          const key = e.trigram.toLowerCase();
          if (!byTrigram.has(key)) byTrigram.set(key, []);
          byTrigram.get(key).push(e);
        }

        const existingMatches = byTrigram.get(proposed.toLowerCase()) || [];

        if (existingMatches.length > 0) {
          let candidate = proposed;
          for (let extra = 1; extra <= 4; extra++) {
            const alt = `@${buildBaseTrigram(fullName, extra)}${suffix}`;
            if (!byTrigram.has(alt.toLowerCase())) {
              candidate = alt;
              break;
            }
          }
          return jsonResult({
            fullName,
            scope: scope || 'CX',
            standardTrigram: proposed,
            collision: true,
            collidesWith: existingMatches.map((e) => ({ trigram: e.trigram, fullName: e.fullName, line: e.line })),
            suggestedDisambiguation: candidate,
            needsValidation: true
          });
        }

        return jsonResult({
          fullName,
          scope: scope || 'CX',
          trigram: proposed,
          collision: false,
          needsValidation: false
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 5b: nvoke_lint_people
  server.registerTool(
    'nvoke_lint_people',
    {
      description: 'Audite context/people.md : doublons de trigrammes, casse/suffixes hors norme, personnes sans trigramme et exceptions connues (@JJT).',
      inputSchema: {
        uppercaseSuffixWhitelist: z.array(z.string()).optional().describe('Suffixes autorisés en majuscules (défaut: ["IT", "VDN"]).')
      }
    },
    async ({ uppercaseSuffixWhitelist = DEFAULT_UPPERCASE_SUFFIXES } = {}) => {
      try {
        const ctx = getWorkspaceContext();
        const peoplePath = path.join(ctx.contextDir, 'people.md');
        if (!fs.existsSync(peoplePath)) {
          throw new Error('Fichier context/people.md introuvable.');
        }
        const content = fs.readFileSync(peoplePath, 'utf-8');
        const entries = parsePeopleEntries(content);
        const upperAllowed = new Set(uppercaseSuffixWhitelist.map((s) => s.replace(/^_/, '').toUpperCase()));

        const duplicates = [];
        const invalidFormat = [];
        const missingTrigram = [];
        const exceptions = [];
        const seen = new Map();

        for (const e of entries) {
          if (!e.trigram || e.trigram === '-') {
            missingTrigram.push({ line: e.line, fullName: e.fullName, section: e.section });
            continue;
          }

          if (KNOWN_WHITELIST_TRIGRAMS.has(e.trigram)) {
            exceptions.push({ line: e.line, trigram: e.trigram, fullName: e.fullName });
          } else {
            const hasUnderscore = e.trigram.includes('_');
            const suffixBody = hasUnderscore ? e.trigram.split('_').slice(1).join('_') : '';
            const isAllowedUpper = suffixBody && upperAllowed.has(suffixBody.toUpperCase());

            if (isAllowedUpper && suffixBody !== suffixBody.toUpperCase()) {
              invalidFormat.push({
                line: e.line,
                trigram: e.trigram,
                fullName: e.fullName,
                issue: `Le suffixe _${suffixBody.toUpperCase()} doit être en majuscules.`
              });
            } else if (suffixBody && !isAllowedUpper && suffixBody !== suffixBody.toLowerCase()) {
              invalidFormat.push({
                line: e.line,
                trigram: e.trigram,
                fullName: e.fullName,
                issue: `Le suffixe "_${suffixBody}" doit être en minuscules.`
              });
            } else if (!/^@[A-Z][A-Za-z]{1,4}(?:_[A-Za-z0-9]+)?$/.test(e.trigram)) {
              invalidFormat.push({
                line: e.line,
                trigram: e.trigram,
                fullName: e.fullName,
                issue: 'Format ou casse de trigramme non conforme.'
              });
            }
          }

          const key = e.trigram.toLowerCase();
          if (seen.has(key)) {
            duplicates.push({
              trigram: e.trigram,
              entries: [seen.get(key), { line: e.line, fullName: e.fullName }]
            });
          } else {
            seen.set(key, { line: e.line, fullName: e.fullName });
          }
        }

        return jsonResult({
          totalEntries: entries.length,
          duplicates,
          invalidFormat,
          missingTrigram,
          exceptions
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 5c: nvoke_lint_trigrams_in_notes (read-only)
  server.registerTool(
    'nvoke_lint_trigrams_in_notes',
    {
      description: 'Vérifie en lecture seule les @trigrammes utilisés dans les notes et signale ceux absents de people.md ou mal cassés/suffixés.',
      inputSchema: {
        scope: z.enum(['inbox', 'meetings', 'topics', 'all']).optional().describe('Périmètre à auditer (défaut: all).'),
        whitelist: z.array(z.string()).optional().describe('Mentions @ à ignorer en plus de la liste par défaut (CX, CRM, Selligent, Rossel, MoveIT).'),
        includeNonTrigrams: z.boolean().optional().describe('Inclure la liste séparée des mentions non-trigrammes (défaut: false).')
      }
    },
    async ({ scope = 'all', whitelist = [], includeNonTrigrams = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const peoplePath = path.join(ctx.contextDir, 'people.md');
        const peopleContent = fs.existsSync(peoplePath) ? fs.readFileSync(peoplePath, 'utf-8') : '';
        const entries = parsePeopleEntries(peopleContent);

        const exactTrigrams = new Set();
        const lowerToCanonical = new Map();
        const baseToCanonical = new Map();

        for (const e of entries) {
          if (!e.trigram) continue;
          exactTrigrams.add(e.trigram);
          lowerToCanonical.set(e.trigram.toLowerCase(), e.trigram);
          const base = e.trigram.split('_')[0].toLowerCase();
          if (!baseToCanonical.has(base)) baseToCanonical.set(base, []);
          baseToCanonical.get(base).push(e.trigram);
        }
        KNOWN_WHITELIST_TRIGRAMS.forEach((t) => {
          exactTrigrams.add(t);
          lowerToCanonical.set(t.toLowerCase(), t);
        });

        const customWhitelist = new Set([
          ...DEFAULT_NON_TRIGRAM_WHITELIST,
          ...whitelist.map((w) => w.replace(/^@/, '').toLowerCase())
        ]);

        const scopesToScan = scope === 'all' ? ['inbox', 'meetings', 'topics'] : [scope];
        const issues = [];
        const nonTrigramMentions = [];
        const mentionRegex = /(?:^|[\s(>])(@[A-Za-z][A-Za-z0-9_]{1,20})\b/g;
        const trigramShapeRegex = /^@[A-Z][A-Za-z]{1,3}(?:_[A-Za-z0-9]+)?$/;

        for (const sc of scopesToScan) {
          const dir = getScopeDir(ctx, sc);
          for (const file of walkMarkdownFiles(dir)) {
            const content = fs.readFileSync(file.fullPath, 'utf-8');
            const lines = content.split(/\r?\n/);
            let inCode = false;

            lines.forEach((line, idx) => {
              if (line.trim().startsWith('```')) {
                inCode = !inCode;
                return;
              }
              if (inCode) return;

              const lineNoUrls = line.replace(/https?:\/\/\S+/g, ' ').replace(/`[^`]+`/g, ' ');
              mentionRegex.lastIndex = 0;
              let m;
              while ((m = mentionRegex.exec(lineNoUrls)) !== null) {
                const token = m[1];
                const rawName = token.slice(1).toLowerCase();
                if (IGNORE_AT_MENTIONS.has(token.toLowerCase())) continue;
                if (customWhitelist.has(rawName)) continue;
                if (exactTrigrams.has(token)) continue;

                const isKnownLowercase = lowerToCanonical.has(token.toLowerCase());
                const isKnownBase = !token.includes('_') && baseToCanonical.has(token.toLowerCase());
                const looksLikeTrigram = trigramShapeRegex.test(token) && !/^@[A-Z][a-z]{4,}$/.test(token) && !/^@[A-Z]{2,}$/.test(token);

                if (!isKnownLowercase && !isKnownBase && !looksLikeTrigram) {
                  if (includeNonTrigrams) {
                    nonTrigramMentions.push({ scope: sc, relativePath: file.relativePath, line: idx + 1, found: token });
                  }
                  continue;
                }

                let suggestion = null;
                let reason = 'trigramme absent de people.md';
                if (isKnownLowercase) {
                  suggestion = lowerToCanonical.get(token.toLowerCase());
                  reason = 'casse incorrecte';
                } else if (isKnownBase) {
                  const candidates = baseToCanonical.get(token.toLowerCase());
                  if (candidates.length === 1) {
                    suggestion = candidates[0];
                    reason = 'suffixe manquant';
                  }
                } else {
                  // Try to infer a full name from the same or neighboring line
                  const contextWindow = [
                    idx > 0 ? lines[idx - 1] : '',
                    line,
                    idx + 1 < lines.length ? lines[idx + 1] : ''
                  ].join(' ');
                  const nameRegex = /\b([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ-]+)\s+([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'-]+(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'-]+)?)\b/g;
                  const tokenBase = token.slice(1).split('_')[0];
                  const tokenScope = token.includes('_') ? token.split('_').slice(1).join('_') : '';
                  let nm;
                  while ((nm = nameRegex.exec(contextWindow)) !== null) {
                    const candidateName = `${nm[1]} ${nm[2]}`;
                    try {
                      const derived = buildBaseTrigram(candidateName, 0);
                      if (derived.toLowerCase() === tokenBase.toLowerCase()) {
                        const suf = normalizeScopeSuffix(tokenScope);
                        const proposed = `@${derived}${suf}`;
                        suggestion = lowerToCanonical.has(proposed.toLowerCase())
                          ? `@${buildBaseTrigram(candidateName, 1)}${suf}`
                          : proposed;
                        break;
                      }
                    } catch {
                      // ignore
                    }
                  }
                }

                issues.push({
                  scope: sc,
                  relativePath: file.relativePath,
                  line: idx + 1,
                  found: token,
                  reason,
                  suggestion
                });
              }
            });
          }
        }

        const out = {
          scannedScopes: scopesToScan,
          issuesCount: issues.length,
          issues
        };
        if (includeNonTrigrams) {
          out.nonTrigramMentions = nonTrigramMentions;
        }
        return jsonResult(out);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 6a: nvoke_list_notes
  server.registerTool(
    'nvoke_list_notes',
    {
      description: 'Liste les notes d\'un dossier (topics, meetings, archive, context, inbox) avec titre, date de modification, taille, tags, tâches ouvertes et statuts pinned / inProgress.',
      inputSchema: {
        scope: z.enum(ALL_SCOPES).describe('Dossier à lister.'),
        prefix: z.string().optional().describe('Sous-dossier optionnel (ex: "projets/MoveIT").'),
        modifiedSince: z.string().optional().describe('Filtrer les notes modifiées depuis cette date (ISO ou YYYY-MM-DD).'),
        onlyPinned: z.boolean().optional().describe('Uniquement les notes épinglées.'),
        onlyInProgress: z.boolean().optional().describe('Uniquement les notes en cours (in progress / archivage en pause).'),
        limit: z.number().int().min(1).max(200).optional().describe('Nombre max de notes retournées (défaut: 100).')
      }
    },
    async ({ scope, prefix = '', modifiedSince, onlyPinned = false, onlyInProgress = false, limit = 100 }) => {
      try {
        const ctx = getWorkspaceContext();
        const rootDir = getScopeDir(ctx, scope);
        let files = walkMarkdownFiles(rootDir);
        const inProgressList = Array.isArray(ctx.config.inProgressNoteFilenames) ? ctx.config.inProgressNoteFilenames : [];

        const cleanPrefix = prefix.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
        if (cleanPrefix) {
          files = files.filter((f) => f.relativePath.toLowerCase().startsWith(cleanPrefix.toLowerCase()));
        }
        if (modifiedSince) {
          const sinceMs = new Date(modifiedSince).getTime();
          if (!Number.isNaN(sinceMs)) {
            files = files.filter((f) => f.updatedAt >= sinceMs);
          }
        }

        const results = [];
        for (const file of files) {
          const content = fs.readFileSync(file.fullPath, 'utf-8');
          const meta = parseNoteMetadata(content);
          const isPinned = meta.pinned || (scope === 'inbox' && ctx.config.pinnedNoteFilename === file.relativePath);
          const isInProgress = meta.inProgress || (scope === 'inbox' && inProgressList.includes(file.relativePath));
          if (onlyPinned && !isPinned) continue;
          if (onlyInProgress && !isInProgress) continue;

          // Detect latest dated section header (e.g. ## 2026-12-09 or ## 261209)
          const dateMatches = content.match(/^#{1,3}\s+(\d{4}-\d{2}-\d{2}|\d{6})\b/gm);
          const lastDatedSection = dateMatches && dateMatches.length > 0
            ? dateMatches[0].replace(/^#+\s+/, '').trim()
            : null;

          results.push({
            relativePath: file.relativePath,
            title: path.basename(file.relativePath, '.md'),
            updatedAt: new Date(file.updatedAt).toISOString(),
            sizeBytes: file.size,
            tags: meta.tags,
            openTodosCount: meta.openTodos.length,
            pinned: isPinned,
            inProgress: isInProgress,
            lastDatedSection
          });

          if (results.length >= limit) break;
        }

        return jsonResult({
          scope,
          count: results.length,
          notes: results
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}

module.exports = {
  registerQueryTools,
  parsePeopleEntries,
  buildBaseTrigram,
  normalizeScopeSuffix
};
