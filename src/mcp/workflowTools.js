'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { z } = require('zod');
const { loadConfig, saveConfig } = require('../config');
const {
  getWorkspaceContext,
  getScopeDir,
  resolveSafePath,
  resolveSafeArtifactPath,
  detectLineEnding,
  normalizeLineEndings,
  createUnifiedDiff,
  parseFrontmatter,
  setFrontmatterFields,
  walkMarkdownFiles,
  formatYYMMDD,
  formatYYYYMMDD,
  slugifyMeetingFilename,
  jsonResult,
  errorResult,
  ensureDirSync
} = require('./utils');
const { applyContentEdit } = require('./editTools');

const DEFAULT_DASHBOARD_TEMPLATE = `<!DOCTYPE html>
<html lang="fr" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Nvoke Daily Dashboard — {{DATE}}</title>
  <style>
    :root { --bg:#0f172a; --surface:#1e293b; --border:rgba(148,163,184,0.2); --text:#f1f5f9; --muted:#94a3b8; --accent:#14b8a6; }
    [data-theme="light"] { --bg:#f8fafc; --surface:#ffffff; --border:#e2e8f0; --text:#0f172a; --muted:#64748b; --accent:#0d9488; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; background:var(--bg); color:var(--text); display:grid; grid-template-columns:240px 1fr; min-height:100vh; }
    aside { border-right:1px solid var(--border); padding:20px; background:var(--surface); }
    main { padding:24px; display:grid; grid-template-columns:1fr 1fr; gap:20px; align-items:start; }
    .live-banner { grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border:1px solid var(--border); border-radius:10px; background:var(--surface); }
    .panel { display:flex; flex-direction:column; gap:12px; }
    details.card { border:1px solid var(--border); border-radius:10px; background:var(--surface); padding:12px 14px; }
    summary { cursor:pointer; font-weight:700; display:flex; justify-content:space-between; }
    @media (max-width:960px) { body { grid-template-columns:1fr; } main { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <aside>
    <h3>⚡ Nvoke</h3>
    <p>{{DATE}}</p>
    <button onclick="document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'">Thème clair/sombre</button>
    <nav>{{SIDEBAR_LINKS}}</nav>
  </aside>
  <main>
    <div class="live-banner">
      <strong>Dashboard du jour — {{DATE}}</strong>
      <span>{{LIVE_STATUS}}</span>
    </div>
    <section class="panel" aria-label="Réunions">
      <h2>Réunions</h2>
      {{MEETINGS_TODAY_ACCORDIONS}}
      <h3>Demain</h3>
      {{MEETINGS_TOMORROW_ROW}}
    </section>
    <section class="panel" aria-label="En ce moment">
      <h2>En ce moment</h2>
      <details class="card" open><summary>📢 Signaux faibles <span>{{WEAK_SIGNALS_COUNT}}</span></summary>{{WEAK_SIGNALS_ITEMS}}</details>
      <details class="card" open><summary>⚡ Quick shots <span>{{QUICK_SHOTS_COUNT}}</span></summary>{{QUICK_SHOTS_ITEMS}}</details>
      <details class="card" open><summary>👀 Surveillance <span>{{WATCHES_COUNT}}</span></summary>{{WATCHES_ITEMS}}</details>
      <!-- ASANA_CARD_OPTIONAL -->
    </section>
  </main>
</body>
</html>
`;

function prefixMeetingTags(text) {
  return String(text || '').replace(/(?<!au meeting )(?<!meeting )(\$[A-Za-z0-9_]+)/g, 'au meeting $1');
}

function normalizeWatchText(text) {
  return String(text || '')
    .replace(/\*\*/g, '')
    .replace(/@[A-Za-z0-9_]+/g, '')
    .replace(/[—–-]\s*depuis.*$/i, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveMeetingFile(ctx, meetingName) {
  const cleanInput = String(meetingName || '').trim().replace(/\\/g, '/');
  if (!cleanInput) {
    throw new Error('Nom de réunion vide.');
  }

  // 1. Direct relative path check
  const directCandidate = resolveSafePath(ctx.meetingsDir, cleanInput);
  if (fs.existsSync(directCandidate.fullPath)) {
    return directCandidate;
  }

  // 2. Recursive search in meetingsDir (case-insensitive by basename or slug)
  const slug = slugifyMeetingFilename(cleanInput);
  const targetNoExt = cleanInput.replace(/\.md$/i, '').toLowerCase();
  const allMeetings = walkMarkdownFiles(ctx.meetingsDir);

  const matches = allMeetings.filter((f) => {
    const relNoExt = f.relativePath.replace(/\.md$/i, '').toLowerCase();
    const baseNoExt = path.basename(f.relativePath, '.md').toLowerCase();
    const baseSlug = slugifyMeetingFilename(baseNoExt);
    return relNoExt === targetNoExt || baseNoExt === targetNoExt || baseSlug === slug;
  });

  if (matches.length === 1) {
    return { fullPath: matches[0].fullPath, relativePath: matches[0].relativePath };
  }
  if (matches.length > 1) {
    throw new Error(
      `Plusieurs journaux de réunion correspondent à "${meetingName}" : ${matches.map((m) => m.relativePath).join(', ')}. Précise le chemin relatif.`
    );
  }

  return resolveSafePath(ctx.meetingsDir, `${slug}.md`);
}

function parseSinceDate(text) {
  const isoMatch = text.match(/(?:depuis(?:\s+le)?|since)\s+(\d{4}-\d{2}-\d{2})/i);
  if (isoMatch) {
    return isoMatch[1];
  }
  const frMatch = text.match(/(?:depuis(?:\s+le)?)\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i);
  if (frMatch) {
    const day = frMatch[1].padStart(2, '0');
    const month = frMatch[2].padStart(2, '0');
    let year = frMatch[3] ? frMatch[3] : String(new Date().getFullYear());
    if (year.length === 2) year = `20${year}`;
    return `${year}-${month}-${day}`;
  }
  return null;
}

function sanitizeDashboardHtml(html) {
  return String(html || '').replace(/(<\/html>)\s*\/html>\s*$/i, '$1\n');
}

function findDatedMeetingRange(lines, date) {
  const headerRegex = new RegExp(`^##\\s+${date.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  const startIdx = lines.findIndex((l) => headerRegex.test(l.trim()));
  if (startIdx === -1) return null;

  let endIdx = lines.length;
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) {
      endIdx = i;
      break;
    }
  }
  return { startIdx, endIdx };
}

function parseWatchesFromTopic(content, relativePath) {
  const lines = String(content || '').split(/\r?\n/);
  const watches = [];
  let inWatchSection = false;
  let watchLevel = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const title = headerMatch[2];
      if (/Surveillances?\s+en\s+cours/i.test(title)) {
        inWatchSection = true;
        watchLevel = level;
        continue;
      } else if (inWatchSection && level <= watchLevel) {
        inWatchSection = false;
      }
    }

    if (inWatchSection) {
      const itemMatch = line.trim().match(/^[-*]\s+(?:\[\s\]\s+)?(.+)$/);
      if (itemMatch) {
        const text = itemMatch[1].trim();
        const ownerMatch = text.match(/@[A-Za-z0-9_]+/);
        const since = parseSinceDate(text);
        let waitingDays = null;
        if (since) {
          const ms = Date.now() - new Date(`${since}T12:00:00`).getTime();
          if (!Number.isNaN(ms)) {
            waitingDays = Math.max(0, Math.floor(ms / 86400000));
          }
        }
        watches.push({
          topic: relativePath,
          line: i + 1,
          text,
          owner: ownerMatch ? ownerMatch[0] : null,
          since,
          waitingDays
        });
      }
    }
  }
  return watches;
}

function registerWorkflowTools(server) {
  // Upgrade 7a: nvoke_append_enrichment
  server.registerTool(
    'nvoke_append_enrichment',
    {
      description: 'Ajoute une section d\'enrichissement datée en tête d\'un topic avec déduplication des sources/surveillances et mise à jour du front-matter (last_enriched, enriched_sources).',
      inputSchema: {
        topicPath: z.string().describe('Chemin relatif dans topics/ (ex: "projets/MoveIT/00_flow.md").'),
        date: z.string().optional().describe('Date au format YYYY-MM-DD (défaut: aujourd\'hui).'),
        sources: z.array(z.object({
          type: z.string().optional(),
          date: z.string().optional(),
          from: z.string().optional(),
          subject: z.string().optional(),
          id: z.string().optional()
        })).optional().describe('Liste optionnelle des sources (mail, teams, asana, manuel, etc.).'),
        context: z.string().describe('Synthèse Markdown du contexte appris.'),
        actions: z.array(z.object({
          text: z.string(),
          owner: z.string().optional(),
          due: z.string().optional()
        })).optional().describe('Actions identifiées.'),
        watches: z.array(z.object({
          text: z.string(),
          owner: z.string().optional(),
          expectedFrom: z.string().optional(),
          since: z.string().optional()
        })).optional().describe('Points de surveillance en cours.'),
        autoPrefixMeetingTags: z.boolean().optional().describe('Préfixer les tags $Nom par "au meeting" si absent (défaut: true).'),
        dryRun: z.boolean().optional().describe('Simule et renvoie le diff sans écrire (défaut: false).')
      }
    },
    async ({
      topicPath,
      date,
      sources = [],
      context,
      actions = [],
      watches = [],
      autoPrefixMeetingTags = true,
      dryRun = false
    }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.topicsDir);
        const { fullPath, relativePath } = resolveSafePath(ctx.topicsDir, topicPath);
        const exists = fs.existsSync(fullPath);
        const prevContent = exists ? fs.readFileSync(fullPath, 'utf-8') : '';
        const eol = exists ? detectLineEnding(prevContent) : '\n';
        const enrichDate = (date && date.trim()) || formatYYYYMMDD();

        const fm = parseFrontmatter(prevContent);
        const existingSourceIds = new Set(Array.isArray(fm.data.enriched_sources) ? fm.data.enriched_sources.map(String) : []);
        const existingWatchNorms = parseWatchesFromTopic(prevContent, relativePath).map((w) => normalizeWatchText(w.text));

        const skippedSources = [];
        const newSources = [];
        for (const s of sources) {
          if (s.id && existingSourceIds.has(String(s.id))) {
            skippedSources.push(s.id);
          } else {
            newSources.push(s);
          }
        }

        const skippedWatches = [];
        const newWatches = [];
        for (const w of watches) {
          const norm = normalizeWatchText(w.text);
          const alreadyExists = norm.length > 0 && existingWatchNorms.some((existing) => existing === norm || existing.includes(norm) || norm.includes(existing));
          if (alreadyExists) {
            skippedWatches.push(w.text);
          } else {
            newWatches.push(w);
          }
        }

        if (sources.length > 0 && newSources.length === 0 && actions.length === 0 && newWatches.length === 0) {
          return jsonResult({
            success: true,
            dryRun,
            skipped: true,
            reason: 'Toutes les sources et surveillances fournies sont déjà enregistrées dans ce topic.',
            skippedSources,
            skippedWatches,
            relativePath
          });
        }

        const maybePrefix = (s) => (autoPrefixMeetingTags ? prefixMeetingTags(s) : s);
        const sourceTypes = Array.from(new Set(
          newSources
            .map((s) => (s.type ? String(s.type).trim() : ''))
            .filter((t) => t && t.toLowerCase() !== 'manuel' && t.toLowerCase() !== 'enrichissement')
        ));
        const headerLine = sourceTypes.length > 0
          ? `## ${enrichDate} — Enrichissement ${sourceTypes.join(' / ')}`
          : `## ${enrichDate} — Enrichissement`;
        const lines = [headerLine, ''];

        if (newSources.length > 0) {
          lines.push('**Sources :**');
          for (const s of newSources) {
            const parts = [s.type, s.date, s.from, s.subject].filter(Boolean);
            lines.push(`- ${parts.join(' · ')}${s.id ? ` (\`${s.id}\`)` : ''}`);
          }
          lines.push('');
        }

        lines.push('### Contexte', maybePrefix(context.trim()), '');

        if (actions.length > 0) {
          lines.push('### Actions');
          for (const a of actions) {
            const owner = a.owner ? ` ${a.owner}` : '';
            const due = a.due ? ` *(échéance : ${a.due})*` : '';
            lines.push(`- [ ] ${maybePrefix(a.text.trim())}${owner}${due}`);
          }
          lines.push('');
        }

        if (newWatches.length > 0) {
          lines.push('### 👁️ Surveillances en cours');
          for (const w of newWatches) {
            const rawText = maybePrefix(w.text.trim());
            const owner = (w.owner && !rawText.includes(w.owner)) ? ` ${w.owner}` : '';
            const expected = w.expectedFrom ? ` (attendu de ${w.expectedFrom})` : '';
            const textAlreadyHasSince = Boolean(parseSinceDate(rawText));
            const since = textAlreadyHasSince
              ? ''
              : (w.since ? ` — depuis ${w.since}` : ` — depuis ${enrichDate}`);
            lines.push(`- [ ] ${rawText}${owner}${expected}${since}`);
          }
          lines.push('');
        }

        const sectionBlock = normalizeLineEndings(lines.join('\n'), eol);
        const bodyWithoutFm = fm.body.trimStart();
        const h1Match = bodyWithoutFm.match(/^(# .+\r?\n\r?\n?)/);

        let nextBody;
        if (h1Match) {
          const h1 = h1Match[1].trimEnd();
          const rest = bodyWithoutFm.slice(h1Match[1].length).trimStart();
          nextBody = rest ? `${h1}${eol}${eol}${sectionBlock}${eol}---${eol}${eol}${rest}` : `${h1}${eol}${eol}${sectionBlock}`;
        } else {
          nextBody = bodyWithoutFm ? `${sectionBlock}${eol}---${eol}${eol}${bodyWithoutFm}` : sectionBlock;
        }

        const updatedIds = Array.from(new Set([
          ...existingSourceIds,
          ...newSources.map((s) => s.id).filter(Boolean).map(String)
        ]));
        const withFm = setFrontmatterFields(nextBody, {
          ...fm.data,
          last_enriched: enrichDate,
          enriched_sources: updatedIds
        });

        const diff = createUnifiedDiff(relativePath, prevContent, withFm);
        if (!dryRun) {
          ensureDirSync(path.dirname(fullPath));
          fs.writeFileSync(fullPath, withFm, 'utf-8');
        }

        return jsonResult({
          success: true,
          dryRun,
          relativePath,
          fullPath,
          last_enriched: enrichDate,
          addedSources: newSources.length,
          skippedSources,
          addedWatches: newWatches.length,
          skippedWatches,
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 7b: nvoke_get_enrichment_state
  server.registerTool(
    'nvoke_get_enrichment_state',
    {
      description: 'Retourne l\'état d\'enrichissement (last_enriched, sources citées, surveillances ouvertes) d\'un topic ou de tous les topics triés par ancienneté.',
      inputSchema: {
        topicPath: z.string().optional().describe('Chemin relatif d\'un topic précis.'),
        scope: z.enum(['single', 'all']).optional().describe('Utiliser "all" pour obtenir le tableau complet trié par ancienneté.')
      }
    },
    async ({ topicPath, scope = 'all' }) => {
      try {
        const ctx = getWorkspaceContext();
        const files = (scope === 'single' && topicPath)
          ? [resolveSafePath(ctx.topicsDir, topicPath)].map((r) => ({ relativePath: r.relativePath, fullPath: r.fullPath }))
          : walkMarkdownFiles(ctx.topicsDir);

        const items = [];
        for (const f of files) {
          if (!fs.existsSync(f.fullPath)) continue;
          const content = fs.readFileSync(f.fullPath, 'utf-8');
          const fm = parseFrontmatter(content);
          const watches = parseWatchesFromTopic(content, f.relativePath);
          items.push({
            topicPath: f.relativePath,
            last_enriched: fm.data.last_enriched || null,
            enrichedSourcesCount: Array.isArray(fm.data.enriched_sources) ? fm.data.enriched_sources.length : 0,
            openWatchesCount: watches.length
          });
        }

        items.sort((a, b) => {
          if (!a.last_enriched && !b.last_enriched) return a.topicPath.localeCompare(b.topicPath);
          if (!a.last_enriched) return -1;
          if (!b.last_enriched) return 1;
          return String(a.last_enriched).localeCompare(String(b.last_enriched));
        });

        return jsonResult({ count: items.length, topics: items });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 7c: nvoke_get_watches
  server.registerTool(
    'nvoke_get_watches',
    {
      description: 'Agrège toutes les sections "👁️ Surveillances en cours" de tous les topics (topic, texte, owner, depuis quand, jours d\'attente).',
      inputSchema: {}
    },
    async () => {
      try {
        const ctx = getWorkspaceContext();
        const allWatches = [];
        for (const f of walkMarkdownFiles(ctx.topicsDir)) {
          const content = fs.readFileSync(f.fullPath, 'utf-8');
          allWatches.push(...parseWatchesFromTopic(content, f.relativePath));
        }
        return jsonResult({ count: allWatches.length, watches: allWatches });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 8a: nvoke_upsert_meeting (idempotent + patch)
  server.registerTool(
    'nvoke_upsert_meeting',
    {
      description: 'Ajoute ou met à jour une entrée datée dans le journal d\'une réunion sous meetings/ (idempotent par date, avec onExisting, patch et dryRun).',
      inputSchema: {
        meetingName: z.string().describe('Nom de la réunion ou tag $Reunion.'),
        content: z.string().describe('Compte-rendu, décisions et actions de la séance.'),
        date: z.string().optional().describe('Date de la séance au format YYYY-MM-DD (défaut: aujourd\'hui).'),
        position: z.enum(['top', 'bottom']).optional().describe('Insérer une nouvelle date en haut (top, défaut) ou en bas (bottom).'),
        onExisting: z.enum(['append', 'replace', 'new']).optional().describe('Comportement si l\'entrée de cette date existe déjà (défaut: append).'),
        mode: z.enum(['upsert', 'patch']).optional().describe('Utiliser mode="patch" pour modifier une partie de l\'entrée de cette date.'),
        target: z.string().optional().describe('Texte exact à remplacer (requis si mode="patch").'),
        force: z.boolean().optional().describe('Requis pour remplacer une entrée sur une note de réunion épinglée (défaut: false).'),
        dryRun: z.boolean().optional().describe('Simule la modification et renvoie le diff sans écrire (défaut: false).')
      }
    },
    async ({
      meetingName,
      content,
      date,
      position = 'top',
      onExisting = 'append',
      mode = 'upsert',
      target,
      force = false,
      dryRun = false
    }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.meetingsDir);

        const { fullPath, relativePath } = resolveMeetingFile(ctx, meetingName);
        const entryDate = (date && date.trim()) || formatYYYYMMDD();
        const cleanTitle = meetingName.replace(/^\$/, '').replace(/_/g, ' ').trim();
        const exists = fs.existsSync(fullPath);
        const prevContent = exists ? fs.readFileSync(fullPath, 'utf-8') : '';
        if (exists && onExisting === 'replace' && !force) {
          const fm = parseFrontmatter(prevContent);
          if (fm.data && fm.data.pinned === true) {
            throw new Error(`Le journal de réunion "${relativePath}" est épinglé (pinned: true). Passe force=true pour remplacer une entrée.`);
          }
        }
        const eol = exists ? detectLineEnding(prevContent) : '\n';
        const normContent = normalizeLineEndings(content.trim(), eol);

        let nextContent;
        const lines = prevContent ? prevContent.split(/\r?\n/) : [];
        const existingRange = exists ? findDatedMeetingRange(lines, entryDate) : null;

        if (mode === 'patch') {
          if (!exists || !existingRange) {
            throw new Error(`Entrée du ${entryDate} introuvable dans ${relativePath}.`);
          }
          const entryBlock = lines.slice(existingRange.startIdx, existingRange.endIdx).join(eol);
          const patchedEntry = applyContentEdit({
            exists: true,
            prevContent: entryBlock,
            mode: 'patch',
            target,
            content: normContent,
            fileLabel: `${relativePath}#${entryDate}`
          });
          lines.splice(existingRange.startIdx, existingRange.endIdx - existingRange.startIdx, ...patchedEntry.split(eol));
          nextContent = lines.join(eol);
        } else if (!exists) {
          nextContent = `# ${cleanTitle}${eol}${eol}## ${entryDate}${eol}${eol}${normContent}${eol}`;
        } else if (existingRange && onExisting !== 'new') {
          if (onExisting === 'replace') {
            const replacement = [`## ${entryDate}`, '', normContent, ''];
            lines.splice(existingRange.startIdx, existingRange.endIdx - existingRange.startIdx, ...replacement);
            nextContent = lines.join(eol);
          } else {
            // append inside existing dated entry
            const entryLines = lines.slice(existingRange.startIdx, existingRange.endIdx);
            while (entryLines.length > 0 && entryLines[entryLines.length - 1].trim() === '') {
              entryLines.pop();
            }
            const appended = [...entryLines, '', normContent, ''];
            lines.splice(existingRange.startIdx, existingRange.endIdx - existingRange.startIdx, ...appended);
            nextContent = lines.join(eol);
          }
        } else {
          const entryBlock = `## ${entryDate}${eol}${eol}${normContent}${eol}`;
          if (position === 'bottom') {
            nextContent = `${prevContent.trimEnd()}${eol}${eol}---${eol}${eol}${entryBlock}`;
          } else {
            const h1Match = prevContent.match(/^(# .+\r?\n\r?\n?)/);
            if (h1Match) {
              const header = h1Match[1].trimEnd();
              const rest = prevContent.slice(h1Match[1].length).trimStart();
              nextContent = rest
                ? `${header}${eol}${eol}${entryBlock}${eol}---${eol}${eol}${rest}`
                : `${header}${eol}${eol}${entryBlock}`;
            } else {
              nextContent = `${entryBlock}${eol}---${eol}${eol}${prevContent.trimStart()}`;
            }
          }
        }

        const diff = createUnifiedDiff(relativePath, prevContent, nextContent);
        if (!dryRun) {
          ensureDirSync(path.dirname(fullPath));
          fs.writeFileSync(fullPath, nextContent, 'utf-8');
        }

        return jsonResult({
          success: true,
          dryRun,
          relativePath,
          fullPath,
          date: entryDate,
          created: !exists && !dryRun,
          updatedExistingEntry: Boolean(existingRange && onExisting !== 'new'),
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 8b: nvoke_list_meeting_entries
  server.registerTool(
    'nvoke_list_meeting_entries',
    {
      description: 'Liste les entrées datées d\'un journal de réunion sous meetings/ avec un aperçu des premières lignes.',
      inputSchema: {
        meetingName: z.string().describe('Nom de la réunion, tag $Reunion ou chemin relatif.'),
        limit: z.number().int().min(1).max(100).optional().describe('Nombre max d\'entrées (défaut: 20).')
      }
    },
    async ({ meetingName, limit = 20 }) => {
      try {
        const ctx = getWorkspaceContext();
        const target = resolveMeetingFile(ctx, meetingName);
        if (!fs.existsSync(target.fullPath)) {
          throw new Error(`Journal de réunion introuvable: ${meetingName}`);
        }

        const lines = fs.readFileSync(target.fullPath, 'utf-8').split(/\r?\n/);
        const entries = [];
        for (let i = 0; i < lines.length; i++) {
          const m = lines[i].match(/^##\s+(\d{4}-\d{2}-\d{2}|\d{6})(.*)$/);
          if (m) {
            const previewLines = [];
            for (let j = i + 1; j < lines.length && previewLines.length < 3; j++) {
              if (/^##\s+/.test(lines[j])) break;
              if (lines[j].trim() && lines[j].trim() !== '---') {
                previewLines.push(lines[j].trim());
              }
            }
            entries.push({
              date: m[1],
              header: lines[i].trim(),
              line: i + 1,
              preview: previewLines.join(' | ')
            });
            if (entries.length >= limit) break;
          }
        }

        return jsonResult({
          relativePath: target.relativePath,
          count: entries.length,
          entries
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 10: nvoke_pin_note
  server.registerTool(
    'nvoke_pin_note',
    {
      description: 'Épingle ou désépingle une note (front-matter `pinned: true` + synchronisation du pin natif Nvoke pour inbox).',
      inputSchema: {
        relativePath: z.string().describe('Chemin relatif de la note.'),
        scope: z.enum(['inbox', 'topics', 'meetings']).optional().describe('Dossier de la note (défaut: inbox).'),
        pinned: z.boolean().optional().describe('true pour épingler (défaut), false pour désépingler.'),
        dryRun: z.boolean().optional().describe('Simule la modification sans écrire (défaut: false).')
      }
    },
    async ({ relativePath, scope = 'inbox', pinned = true, dryRun = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const rootDir = getScopeDir(ctx, scope);
        const { fullPath, relativePath: safeRel } = resolveSafePath(rootDir, relativePath);
        if (!fs.existsSync(fullPath)) {
          throw new Error(`Note introuvable dans ${scope}: ${safeRel}`);
        }

        const prevContent = fs.readFileSync(fullPath, 'utf-8');
        const fm = parseFrontmatter(prevContent);
        const hasFrontMatterPin = Boolean(fm.data && fm.data.pinned === true);
        const hasNativePin = scope === 'inbox' && ctx.config.pinnedNoteFilename === safeRel;
        const alreadyPinned = hasFrontMatterPin || hasNativePin;

        if (pinned && alreadyPinned) {
          return jsonResult({
            success: true,
            dryRun,
            scope,
            relativePath: safeRel,
            pinned: true,
            alreadyPinned: true,
            pinMechanism: hasFrontMatterPin && hasNativePin ? 'both' : (hasNativePin ? 'native' : 'frontmatter'),
            message: 'La note est déjà épinglée.'
          });
        }

        const nextContent = setFrontmatterFields(prevContent, {
          pinned: pinned ? true : null
        });
        const diff = createUnifiedDiff(safeRel, prevContent, nextContent);

        if (!dryRun) {
          fs.writeFileSync(fullPath, nextContent, 'utf-8');
          if (scope === 'inbox') {
            const cfg = loadConfig();
            cfg.pinnedNoteFilename = pinned ? safeRel : (cfg.pinnedNoteFilename === safeRel ? null : cfg.pinnedNoteFilename);
            saveConfig(cfg);
          }
        }

        return jsonResult({
          success: true,
          dryRun,
          scope,
          relativePath: safeRel,
          pinned,
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 10b: nvoke_set_in_progress
  server.registerTool(
    'nvoke_set_in_progress',
    {
      description: 'Active ou désactive le statut "in progress" (archivage en pause) sur une note. Une note en cours reste consultable pendant la review mais est protégée contre l\'archivage.',
      inputSchema: {
        relativePath: z.string().describe('Chemin relatif de la note.'),
        scope: z.enum(['inbox', 'topics', 'meetings']).optional().describe('Dossier de la note (défaut: inbox).'),
        inProgress: z.boolean().optional().describe('true pour mettre l\'archivage en pause (défaut), false pour retirer le statut.'),
        dryRun: z.boolean().optional().describe('Simule la modification sans écrire (défaut: false).')
      }
    },
    async ({ relativePath, scope = 'inbox', inProgress = true, dryRun = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const rootDir = getScopeDir(ctx, scope);
        const { fullPath, relativePath: safeRel } = resolveSafePath(rootDir, relativePath);
        if (!fs.existsSync(fullPath)) {
          throw new Error(`Note introuvable dans ${scope}: ${safeRel}`);
        }

        const prevContent = fs.readFileSync(fullPath, 'utf-8');
        const nextContent = scope === 'inbox'
          ? prevContent
          : setFrontmatterFields(prevContent, { in_progress: inProgress ? true : null });
        const diff = scope === 'inbox' ? '' : createUnifiedDiff(safeRel, prevContent, nextContent);

        if (!dryRun) {
          if (scope === 'inbox') {
            const cfg = loadConfig();
            const list = Array.isArray(cfg.inProgressNoteFilenames) ? [...cfg.inProgressNoteFilenames] : [];
            const nextList = inProgress
              ? (list.includes(safeRel) ? list : [...list, safeRel])
              : list.filter((f) => f !== safeRel);
            cfg.inProgressNoteFilenames = nextList;
            saveConfig(cfg);
            // Also clear frontmatter in_progress if turning off and it existed
            if (!inProgress) {
              const fm = parseFrontmatter(prevContent);
              if (fm.data && (fm.data.in_progress !== undefined || fm.data.inProgress !== undefined)) {
                fs.writeFileSync(fullPath, setFrontmatterFields(prevContent, { in_progress: null, inProgress: null }), 'utf-8');
              }
            }
          } else {
            fs.writeFileSync(fullPath, nextContent, 'utf-8');
          }
        }

        return jsonResult({
          success: true,
          dryRun,
          scope,
          relativePath: safeRel,
          inProgress,
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 11a: nvoke_get_dashboard_template
  server.registerTool(
    'nvoke_get_dashboard_template',
    {
      description: 'Retourne le gabarit HTML par défaut du dashboard journalier (artefacts/templates/daily_dashboard.template.html).',
      inputSchema: {}
    },
    async () => {
      try {
        const ctx = getWorkspaceContext();
        const templatePath = path.join(ctx.artifactsDir, 'templates', 'daily_dashboard.template.html');
        const liveDashboardPath = path.join(ctx.artifactsDir, 'daily_dashboard.html');

        if (!fs.existsSync(templatePath)) {
          ensureDirSync(path.dirname(templatePath));
          // Seed from the current reworked daily_dashboard.html if present, else built-in default
          const seed = fs.existsSync(liveDashboardPath)
            ? sanitizeDashboardHtml(fs.readFileSync(liveDashboardPath, 'utf-8'))
            : DEFAULT_DASHBOARD_TEMPLATE;
          fs.writeFileSync(templatePath, seed, 'utf-8');
        }

        const content = sanitizeDashboardHtml(fs.readFileSync(templatePath, 'utf-8'));
        const stat = fs.statSync(templatePath);
        return jsonResult({
          templatePath,
          updatedAt: new Date(stat.mtimeMs).toISOString(),
          content
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 11b: nvoke_set_dashboard_template
  server.registerTool(
    'nvoke_set_dashboard_template',
    {
      description: 'Remplace explicitement le gabarit par défaut du dashboard (archive l\'ancien dans artefacts/history/).',
      inputSchema: {
        content: z.string().describe('Nouveau gabarit HTML complet.'),
        dryRun: z.boolean().optional().describe('Simule la mise à jour sans écrire (défaut: false).')
      }
    },
    async ({ content, dryRun = false }) => {
      try {
        const cleaned = sanitizeDashboardHtml(content);
        if (!/<\/html>\s*$/i.test(cleaned)) {
          throw new Error('Le gabarit doit se terminer proprement par la balise </html>.');
        }

        const expectedMarkers = [
          '<!-- NVOKE:MEETINGS_TODAY -->',
          '<!-- NVOKE:MEETINGS_TOMORROW -->',
          '<!-- NVOKE:SIGNAUX -->',
          '<!-- NVOKE:TODO -->',
          '<!-- NVOKE:SURVEILLANCE -->',
          '{{DATE}}'
        ];
        const missingMarkers = expectedMarkers.filter((m) => !cleaned.includes(m));

        const ctx = getWorkspaceContext();
        const templatePath = path.join(ctx.artifactsDir, 'templates', 'daily_dashboard.template.html');
        const historyPath = path.join(ctx.artifactsDir, 'history', `daily_dashboard.template_${formatYYMMDD()}.html`);
        const exists = fs.existsSync(templatePath);
        const prev = exists ? fs.readFileSync(templatePath, 'utf-8') : '';
        const diff = createUnifiedDiff('templates/daily_dashboard.template.html', prev, cleaned);

        if (!dryRun) {
          ensureDirSync(path.dirname(templatePath));
          if (exists) {
            ensureDirSync(path.dirname(historyPath));
            fs.copyFileSync(templatePath, historyPath);
          }
          fs.writeFileSync(templatePath, cleaned, 'utf-8');
        }

        return jsonResult({
          success: true,
          dryRun,
          templatePath,
          previousBackedUpTo: exists ? historyPath : null,
          warnings: missingMarkers.length > 0 ? [`Marqueurs manquants : ${missingMarkers.join(', ')}`] : [],
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 11c: nvoke_save_artifact (with daily_dashboard history & structure check)
  server.registerTool(
    'nvoke_save_artifact',
    {
      description: 'Enregistre un artefact dans artefacts/ (ex: daily_dashboard.html) avec sauvegarde automatique dans artefacts/history/ et retourne l\'URL file:///.',
      inputSchema: {
        filename: z.string().describe('Nom du fichier dans artefacts/ (ex: "daily_dashboard.html").'),
        content: z.string().describe('Contenu complet de l\'artefact.'),
        overwrite: z.boolean().optional().describe('Écraser le fichier s\'il existe déjà (défaut: true).'),
        keepHistory: z.boolean().optional().describe('Pour daily_dashboard.html, conserver la version précédente dans artefacts/history/ (défaut: true).')
      }
    },
    async ({ filename, content, overwrite = true, keepHistory = true }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.artifactsDir);
        const { fullPath, relativePath } = resolveSafeArtifactPath(ctx.artifactsDir, filename);
        ensureDirSync(path.dirname(fullPath));

        if (!overwrite && fs.existsSync(fullPath)) {
          throw new Error(`L'artefact existe déjà (overwrite=false): ${relativePath}`);
        }

        let historyBackupPath = null;
        const isDailyDashboard = path.basename(relativePath).toLowerCase() === 'daily_dashboard.html';
        if (isDailyDashboard && keepHistory && fs.existsSync(fullPath)) {
          const histDir = path.join(ctx.artifactsDir, 'history');
          ensureDirSync(histDir);
          historyBackupPath = path.join(histDir, `daily_dashboard_${formatYYMMDD()}.html`);
          fs.copyFileSync(fullPath, historyBackupPath);
        }

        const warnings = [];
        if (isDailyDashboard) {
          const lower = String(content || '').toLowerCase();
          if (!lower.includes('réunions') && !lower.includes('reunions')) warnings.push('Section "Réunions" non détectée.');
          if (!lower.includes('signaux faibles')) warnings.push('Carte "Signaux faibles" non détectée.');
          if (!lower.includes('quick shots')) warnings.push('Carte "Quick shots" non détectée.');
          if (!lower.includes('surveillance')) warnings.push('Carte "Surveillance" non détectée.');
        }

        fs.writeFileSync(fullPath, String(content || ''), 'utf-8');
        const fileUrl = pathToFileURL(fullPath).href;

        return jsonResult({
          saved: true,
          relativePath,
          fullPath,
          fileUrl,
          historyBackupPath,
          warnings,
          browserHint: `Ouvre cette URL dans ton navigateur : ${fileUrl}`
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}

module.exports = {
  registerWorkflowTools
};
