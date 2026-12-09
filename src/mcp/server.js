#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');

const pkg = require('../../package.json');
const { loadConfig, ensureDirSync } = require('../config');
const { NotesService, extractTags, extractImageFilenames, formatDateId } = require('../notesService');
const { getMeetings } = require('../calendarService');
const { SETUP_NVOKE_PROMPT } = require('./mcpService');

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

  return {
    config,
    inboxDir,
    vaultDir,
    topicsDir,
    meetingsDir,
    contextDir,
    artifactsDir,
    archiveDir,
    notesService: new NotesService(inboxDir)
  };
}

function getScopeDir(ctx, scope) {
  if (scope === 'inbox') return ctx.inboxDir;
  if (scope === 'topics') return ctx.topicsDir;
  if (scope === 'meetings') return ctx.meetingsDir;
  if (scope === 'context') return ctx.contextDir;
  if (scope === 'archive') return ctx.archiveDir;
  throw new Error(`Scope invalide: ${scope}`);
}

function resolveSafePath(rootDir, relativePath) {
  const cleaned = String(relativePath || '').trim().replace(/\\/g, '/');
  if (!cleaned) {
    throw new Error('Chemin de fichier vide.');
  }
  const withExt = cleaned.endsWith('.md') ? cleaned : `${cleaned}.md`;
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, withExt);

  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Chemin hors du répertoire autorisé: ${relativePath}`);
  }
  return { fullPath: resolvedTarget, relativePath: rel.replace(/\\/g, '/') };
}

function resolveSafeArtifactPath(rootDir, relativePath) {
  const cleaned = String(relativePath || '').trim().replace(/\\/g, '/');
  if (!cleaned) {
    throw new Error('Nom de fichier artefact vide.');
  }
  const hasExt = path.extname(cleaned).length > 0;
  const withExt = hasExt ? cleaned : `${cleaned}.html`;
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, withExt);

  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Chemin artefact hors du répertoire autorisé: ${relativePath}`);
  }
  return { fullPath: resolvedTarget, relativePath: rel.replace(/\\/g, '/') };
}

function parseNoteMetadata(content) {
  const lines = String(content || '').split(/\r?\n/);
  const agentDirectives = [];
  const openTodos = [];
  const doneTodos = [];

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (/^(@agent|\/agent)\b/i.test(trimmed)) {
      agentDirectives.push({
        line: idx + 1,
        text: trimmed
      });
    }
    const openMatch = trimmed.match(/^[-*]\s+\[\s\]\s+(.+)$/);
    if (openMatch) {
      openTodos.push({ line: idx + 1, text: openMatch[1].trim() });
    }
    const doneMatch = trimmed.match(/^[-*]\s+\[[xX]\]\s+(.+)$/);
    if (doneMatch) {
      doneTodos.push({ line: idx + 1, text: doneMatch[1].trim() });
    }
  });

  return {
    tags: extractTags(content),
    images: extractImageFilenames(content),
    agentDirectives,
    openTodos,
    doneTodos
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
        updatedAt: stat.mtimeMs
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
    content: [
      {
        type: 'text',
        text: JSON.stringify(data, null, 2)
      }
    ]
  };
}

function errorResult(err) {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: `Erreur Nvoke MCP: ${err instanceof Error ? err.message : String(err)}`
      }
    ]
  };
}

function createServer() {
  const server = new McpServer({
    name: 'nvoke',
    version: pkg.version || '1.0.0'
  });

  // 1. Workspace Info
  server.registerTool(
    'nvoke_get_workspace_info',
    {
      description: 'Retourne la configuration active de Nvoke (dossiers inbox, topics, meetings, context, archive, calendrier) et le nombre de notes par dossier.',
      inputSchema: {}
    },
    async () => {
      try {
        const ctx = getWorkspaceContext();
        const inboxNotes = ctx.notesService.listNotes();
        const topicFiles = walkMarkdownFiles(ctx.topicsDir);
        const meetingFiles = walkMarkdownFiles(ctx.meetingsDir);
        const contextFiles = walkMarkdownFiles(ctx.contextDir);
        const archiveFiles = walkMarkdownFiles(ctx.archiveDir);
        const artifactCount = fs.existsSync(ctx.artifactsDir)
          ? fs.readdirSync(ctx.artifactsDir).filter((f) => !f.startsWith('.')).length
          : 0;

        return jsonResult({
          inboxDir: ctx.inboxDir,
          vaultDir: ctx.vaultDir,
          topicsDir: ctx.topicsDir,
          meetingsDir: ctx.meetingsDir,
          contextDir: ctx.contextDir,
          artifactsDir: ctx.artifactsDir,
          archiveDir: ctx.archiveDir,
          isObsidianIntegration: Boolean(ctx.config.isObsidianIntegration),
          calendarConfigured: Boolean(ctx.config.calendarIcsUrl && ctx.config.calendarIcsUrl.trim()),
          counts: {
            inbox: inboxNotes.length,
            topics: topicFiles.length,
            meetings: meetingFiles.length,
            context: contextFiles.length,
            artifacts: artifactCount,
            archive: archiveFiles.length
          }
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 2. Get Context (profile, people, glossary)
  server.registerTool(
    'nvoke_get_context',
    {
      description: 'Lit les fichiers de contexte stable (profile.md, people.md, glossary.md, etc.) en un seul appel pour éviter toute hallucination sur les personnes, sigles et préférences.',
      inputSchema: {
        files: z.array(z.string()).optional().describe('Liste optionnelle de fichiers précis dans context/ (ex: ["people.md", "glossary.md"]). Par défaut, lit tous les fichiers .md de context/.')
      }
    },
    async ({ files }) => {
      try {
        const ctx = getWorkspaceContext();
        if (!fs.existsSync(ctx.contextDir)) {
          return jsonResult({
            exists: false,
            contextDir: ctx.contextDir,
            files: []
          });
        }

        const available = walkMarkdownFiles(ctx.contextDir);
        const selected = files && files.length > 0
          ? files.map((f) => {
              const { fullPath, relativePath } = resolveSafePath(ctx.contextDir, f);
              return { fullPath, relativePath };
            }).filter((item) => fs.existsSync(item.fullPath))
          : available;

        const payload = selected.map((item) => ({
          relativePath: item.relativePath,
          content: fs.readFileSync(item.fullPath, 'utf-8')
        }));

        return jsonResult({
          exists: true,
          contextDir: ctx.contextDir,
          count: payload.length,
          files: payload
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 3. Update Context
  server.registerTool(
    'nvoke_update_context',
    {
      description: 'Crée ou met à jour un fichier du dossier context/ (profile.md, people.md, glossary.md). Utilise mode="patch" pour remplacer précisément une ligne ou section existante sans réécrire tout le fichier.',
      inputSchema: {
        filename: z.string().describe('Nom du fichier dans context/ (ex: "people.md", "glossary.md", "profile.md").'),
        content: z.string().describe('Contenu Markdown à ajouter, remplacer ou insérer.'),
        mode: z.enum(['append', 'patch', 'replace']).optional().describe('Mode d\'écriture : "append" (défaut), "patch" (remplace `target` par `content`), ou "replace" (écrase tout le fichier).'),
        target: z.string().optional().describe('Requis si mode="patch" : texte exact (ligne ou bloc) à remplacer dans le fichier existant.')
      }
    },
    async ({ filename, content, mode = 'append', target }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.contextDir);
        const { fullPath, relativePath } = resolveSafePath(ctx.contextDir, filename);
        ensureDirSync(path.dirname(fullPath));

        const exists = fs.existsSync(fullPath);
        let nextContent = `${content.trim()}\n`;

        if (mode === 'patch') {
          if (!exists) {
            throw new Error(`Impossible de patcher un fichier inexistant : ${relativePath}`);
          }
          if (!target || !target.trim()) {
            throw new Error('Le paramètre "target" est requis lorsque mode="patch".');
          }
          const prev = fs.readFileSync(fullPath, 'utf-8');
          if (!prev.includes(target)) {
            throw new Error(`Texte cible introuvable dans ${relativePath}. Vérifie la correspondance exacte.`);
          }
          nextContent = prev.replace(target, content);
        } else if (exists && mode === 'append') {
          const prev = fs.readFileSync(fullPath, 'utf-8').trimEnd();
          nextContent = prev ? `${prev}\n${content.trim()}\n` : `${content.trim()}\n`;
        }

        fs.writeFileSync(fullPath, nextContent, 'utf-8');
        return jsonResult({
          success: true,
          relativePath,
          fullPath,
          mode,
          created: !exists
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 4. List Inbox
  server.registerTool(
    'nvoke_list_inbox',
    {
      description: 'Liste les notes du sas Nvoke (inbox) avec leurs #tags, directives @agent, tâches ouvertes/terminées et images liées.',
      inputSchema: {
        includeContent: z.boolean().optional().describe('Inclure le texte Markdown complet de chaque note (défaut: false).'),
        onlyWithAgentDirectives: z.boolean().optional().describe('Filtrer uniquement les notes contenant des directives @agent.'),
        onlyWithOpenTodos: z.boolean().optional().describe('Filtrer uniquement les notes contenant des tâches ouvertes (- [ ]).')
      }
    },
    async ({ includeContent = false, onlyWithAgentDirectives = false, onlyWithOpenTodos = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const rawNotes = ctx.notesService.listNotes();

        const enriched = rawNotes
          .map((note) => {
            const meta = parseNoteMetadata(note.content);
            const item = {
              filename: note.filename,
              title: note.title,
              tags: meta.tags,
              agentDirectives: meta.agentDirectives,
              openTodos: meta.openTodos,
              doneTodos: meta.doneTodos,
              images: meta.images,
              updatedAt: new Date(note.updatedAt).toISOString()
            };
            if (includeContent) {
              item.content = note.content;
            }
            return item;
          })
          .filter((item) => {
            if (onlyWithAgentDirectives && item.agentDirectives.length === 0) return false;
            if (onlyWithOpenTodos && item.openTodos.length === 0) return false;
            return true;
          });

        return jsonResult({
          count: enriched.length,
          notes: enriched
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 5. Read Note
  server.registerTool(
    'nvoke_read_note',
    {
      description: 'Lit le contenu complet et les métadonnées d\'une note dans inbox, topics, meetings, context ou archive.',
      inputSchema: {
        scope: z.enum(ALL_SCOPES).describe('Emplacement de la note.'),
        relativePath: z.string().describe('Nom ou chemin relatif de la note (ex: "20261208_103000.md" ou "refonte/00_flow.md").')
      }
    },
    async ({ scope, relativePath }) => {
      try {
        const ctx = getWorkspaceContext();
        const rootDir = getScopeDir(ctx, scope);
        const { fullPath, relativePath: safeRel } = resolveSafePath(rootDir, relativePath);

        if (!fs.existsSync(fullPath)) {
          throw new Error(`Note introuvable dans ${scope}: ${safeRel}`);
        }

        const content = fs.readFileSync(fullPath, 'utf-8');
        const stat = fs.statSync(fullPath);
        const meta = parseNoteMetadata(content);

        return jsonResult({
          scope,
          relativePath: safeRel,
          fullPath,
          updatedAt: new Date(stat.mtimeMs).toISOString(),
          ...meta,
          content
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 6. Search across Second Brain
  server.registerTool(
    'nvoke_search',
    {
      description: 'Recherche par mot-clé et/ou #tag dans le sas Nvoke, topics, meetings, context et archive.',
      inputSchema: {
        query: z.string().optional().describe('Texte à rechercher (insensible à la casse).'),
        tags: z.array(z.string()).optional().describe('Liste de tags à filtrer (avec ou sans #).'),
        scopes: z.array(z.enum(ALL_SCOPES)).optional().describe('Périmètres à scanner (défaut: inbox, topics, meetings, context). Ajoute "archive" pour la recherche historique.'),
        limit: z.number().int().min(1).max(100).optional().describe('Nombre max de fichiers retournés (défaut: 25).')
      }
    },
    async ({ query = '', tags = [], scopes = ['inbox', 'topics', 'meetings', 'context'], limit = 25 }) => {
      try {
        const ctx = getWorkspaceContext();
        const normalizedQuery = query.trim().toLowerCase();
        const normalizedTags = tags.map((t) => t.replace(/^#/, '').toLowerCase()).filter(Boolean);
        const matches = [];

        for (const scope of scopes) {
          const rootDir = getScopeDir(ctx, scope);
          const files = walkMarkdownFiles(rootDir);

          for (const file of files) {
            const content = fs.readFileSync(file.fullPath, 'utf-8');
            const fileTags = extractTags(content);

            if (normalizedTags.length > 0 && !normalizedTags.every((t) => fileTags.includes(t))) {
              continue;
            }

            const lines = content.split(/\r?\n/);
            const snippets = [];
            if (normalizedQuery) {
              const titleMatches = file.relativePath.toLowerCase().includes(normalizedQuery);
              lines.forEach((line, idx) => {
                if (line.toLowerCase().includes(normalizedQuery) && snippets.length < 5) {
                  snippets.push({ line: idx + 1, text: line.trim() });
                }
              });
              if (!titleMatches && snippets.length === 0) {
                continue;
              }
            }

            matches.push({
              scope,
              relativePath: file.relativePath,
              tags: fileTags,
              updatedAt: new Date(file.updatedAt).toISOString(),
              snippets
            });

            if (matches.length >= limit) break;
          }
          if (matches.length >= limit) break;
        }

        return jsonResult({
          count: matches.length,
          matches
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 7. Get Calendar Agenda
  server.registerTool(
    'nvoke_get_agenda',
    {
      description: 'Récupère les réunions du jour et de la semaine depuis le calendrier Outlook (.ics) configuré dans Nvoke.',
      inputSchema: {
        searchQuery: z.string().optional().describe('Filtre optionnel sur le titre des réunions.')
      }
    },
    async ({ searchQuery = '' }) => {
      try {
        const ctx = getWorkspaceContext();
        const { calendarIcsUrl, calendarExcludedTerms } = ctx.config;

        if (!calendarIcsUrl || !calendarIcsUrl.trim()) {
          return jsonResult({
            configured: false,
            message: 'Aucun calendrier .ics configuré dans Nvoke.',
            today: [],
            week: [],
            matches: []
          });
        }

        const result = await getMeetings({
          url: calendarIcsUrl,
          excludedTerms: calendarExcludedTerms,
          query: searchQuery
        });
        return jsonResult({
          configured: true,
          ...result
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 8. Create Inbox Note
  server.registerTool(
    'nvoke_create_note',
    {
      description: 'Crée une nouvelle note Markdown dans le sas Nvoke (inbox).',
      inputSchema: {
        title: z.string().optional().describe('Nom de fichier souhaité sans extension (défaut: note_YYYYMMDD_HHMMSS).'),
        content: z.string().describe('Contenu Markdown de la note.'),
        tags: z.array(z.string()).optional().describe('Tags à ajouter en bas de note si non présents (ex: ["projet", "todo"]).')
      }
    },
    async ({ title, content, tags = [] }) => {
      try {
        const ctx = getWorkspaceContext();
        const desiredFilename = title && title.trim()
          ? `${title.trim().replace(/[<>:"/\\|?*]/g, '_')}.md`
          : `note_${formatDateId()}.md`;

        let finalContent = content || '';
        const existingTags = new Set(extractTags(finalContent));
        const extraTags = tags
          .map((t) => t.replace(/^#/, '').trim())
          .filter((t) => t && !existingTags.has(t.toLowerCase()))
          .map((t) => `#${t}`);

        if (extraTags.length > 0) {
          finalContent = `${finalContent.trimEnd()}\n\n${extraTags.join(' ')}\n`;
        }

        const saved = ctx.notesService.saveNote(desiredFilename, finalContent, null, true);
        return jsonResult({
          created: true,
          filename: saved.filename,
          tags: saved.tags,
          updatedAt: new Date(saved.updatedAt).toISOString()
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 9. Upsert Topic Note
  server.registerTool(
    'nvoke_upsert_topic',
    {
      description: 'Crée ou enrichit une fiche projet/thématique dans le dossier topics (ex: topics/refonte-site.md).',
      inputSchema: {
        relativePath: z.string().describe('Chemin relatif dans le dossier topics (ex: "refonte-site.md" ou "MonProjet/00_flow.md").'),
        content: z.string().describe('Contenu Markdown à insérer ou écrire.'),
        mode: z.enum(['append', 'prepend', 'create', 'replace']).optional().describe('Mode d\'écriture (défaut: append).'),
        sectionHeader: z.string().optional().describe('En-tête Markdown optionnel ajouté avant le contenu (ex: "## 2026-12-08 - Décisions").')
      }
    },
    async ({ relativePath, content, mode = 'append', sectionHeader }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.topicsDir);
        const { fullPath, relativePath: safeRel } = resolveSafePath(ctx.topicsDir, relativePath);
        ensureDirSync(path.dirname(fullPath));

        const exists = fs.existsSync(fullPath);
        if (mode === 'create' && exists) {
          throw new Error(`La fiche existe déjà (mode=create): ${safeRel}`);
        }

        const block = sectionHeader
          ? `${sectionHeader.trim()}\n\n${content.trim()}\n`
          : `${content.trim()}\n`;

        let nextContent = block;
        if (exists && mode === 'append') {
          const prev = fs.readFileSync(fullPath, 'utf-8').trimEnd();
          nextContent = prev ? `${prev}\n\n${block}` : block;
        } else if (exists && mode === 'prepend') {
          const prev = fs.readFileSync(fullPath, 'utf-8').trimStart();
          nextContent = prev ? `${block}\n${prev}` : block;
        }

        fs.writeFileSync(fullPath, nextContent, 'utf-8');
        return jsonResult({
          success: true,
          relativePath: safeRel,
          fullPath,
          mode,
          created: !exists
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 10. Upsert Meeting Log
  server.registerTool(
    'nvoke_upsert_meeting',
    {
      description: 'Ajoute une entrée datée dans le journal continu d\'une réunion sous meetings/ (idéal pour les tags $Reunion).',
      inputSchema: {
        meetingName: z.string().describe('Nom de la réunion ou tag $Reunion (ex: "$Weekly_Equipe" ou "1on1-marie").'),
        content: z.string().describe('Compte-rendu, décisions et actions de la séance.'),
        date: z.string().optional().describe('Date de la séance au format YYYY-MM-DD (défaut: aujourd\'hui).'),
        position: z.enum(['top', 'bottom']).optional().describe('Insérer la nouvelle séance en haut (top, défaut) ou en bas (bottom) du journal.')
      }
    },
    async ({ meetingName, content, date, position = 'top' }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.meetingsDir);

        const slug = slugifyMeetingFilename(meetingName);
        const { fullPath, relativePath } = resolveSafePath(ctx.meetingsDir, `${slug}.md`);
        ensureDirSync(path.dirname(fullPath));

        const entryDate = (date && date.trim()) || formatYYYYMMDD();
        const entryBlock = `## ${entryDate}\n\n${content.trim()}\n`;
        const cleanTitle = meetingName.replace(/^\$/, '').replace(/_/g, ' ').trim();

        const exists = fs.existsSync(fullPath);
        let nextContent;

        if (!exists) {
          nextContent = `# ${cleanTitle}\n\n${entryBlock}`;
        } else {
          const prev = fs.readFileSync(fullPath, 'utf-8');
          if (position === 'bottom') {
            nextContent = `${prev.trimEnd()}\n\n---\n\n${entryBlock}`;
          } else {
            // Insert right after the H1 title if present
            const h1Match = prev.match(/^(# .+\r?\n\r?\n?)/);
            if (h1Match) {
              const header = h1Match[1].trimEnd();
              const rest = prev.slice(h1Match[1].length).trimStart();
              nextContent = rest
                ? `${header}\n\n${entryBlock}\n---\n\n${rest}`
                : `${header}\n\n${entryBlock}`;
            } else {
              nextContent = `${entryBlock}\n---\n\n${prev.trimStart()}`;
            }
          }
        }

        fs.writeFileSync(fullPath, nextContent, 'utf-8');
        return jsonResult({
          success: true,
          relativePath,
          fullPath,
          date: entryDate,
          created: !exists
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 11. Archive Notes
  server.registerTool(
    'nvoke_archive_notes',
    {
      description: 'Archive une ou plusieurs notes du sas Nvoke en les fusionnant dans le fichier d\'archive quotidien (YYMMDD_nvoke.md) et en les retirant du sas.',
      inputSchema: {
        filenames: z.array(z.string()).min(1).describe('Noms des fichiers du sas à archiver.'),
        targetArchiveFilename: z.string().optional().describe('Nom du fichier d\'archive (défaut: YYMMDD_nvoke.md).')
      }
    },
    async ({ filenames, targetArchiveFilename }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.archiveDir);

        const archiveName = targetArchiveFilename && targetArchiveFilename.trim()
          ? targetArchiveFilename.trim()
          : `${formatYYMMDD()}_nvoke.md`;

        const { fullPath: archivePath, relativePath: safeArchiveRel } = resolveSafePath(ctx.archiveDir, archiveName);
        ensureDirSync(path.dirname(archivePath));

        const chunks = [];
        const archived = [];
        const missing = [];

        for (const filename of filenames) {
          const note = ctx.notesService.getNote(filename);
          if (!note) {
            missing.push(filename);
            continue;
          }

          // Preserve referenced images in archive/images before deleting inbox note
          if (note.content) {
            const imgs = extractImageFilenames(note.content);
            if (imgs.length > 0) {
              const srcImagesDir = ctx.notesService.getImagesDir();
              const dstImagesDir = path.join(path.dirname(archivePath), 'images');
              ensureDirSync(dstImagesDir);
              for (const img of imgs) {
                const srcImg = path.join(srcImagesDir, path.basename(img));
                const dstImg = path.join(dstImagesDir, path.basename(img));
                if (fs.existsSync(srcImg) && !fs.existsSync(dstImg)) {
                  fs.copyFileSync(srcImg, dstImg);
                }
              }
            }
          }

          chunks.push(`### ${note.title}\n\n${(note.content || '').trim()}`);
          archived.push(note.filename);
        }

        if (chunks.length > 0) {
          const existing = fs.existsSync(archivePath)
            ? fs.readFileSync(archivePath, 'utf-8').trimEnd()
            : `# Archives Nvoke - ${formatYYMMDD()}`;

          const merged = `${existing}\n\n---\n\n${chunks.join('\n\n---\n\n')}\n`;
          fs.writeFileSync(archivePath, merged, 'utf-8');

          for (const filename of archived) {
            ctx.notesService.deleteNote(filename);
          }
        }

        return jsonResult({
          archiveFile: safeArchiveRel,
          archived,
          missing
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 12. Save Artifact (HTML dashboard, reports, etc.)
  server.registerTool(
    'nvoke_save_artifact',
    {
      description: 'Enregistre un artefact (dashboard HTML journalier "daily_dashboard.html", rapport, synthèse...) dans le dossier artefacts/ de Nvoke et retourne l\'URL file:/// et le chemin local à ouvrir dans le navigateur.',
      inputSchema: {
        filename: z.string().describe('Nom du fichier dans artefacts/ (ex: "daily_dashboard.html" ou "rapport_q4.html"). Extension .html ajoutée automatiquement si omise.'),
        content: z.string().describe('Contenu complet de l\'artefact (HTML autonome, Markdown, SVG, etc.).'),
        overwrite: z.boolean().optional().describe('Écraser le fichier s\'il existe déjà (défaut: true, idéal pour daily_dashboard.html).')
      }
    },
    async ({ filename, content, overwrite = true }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.artifactsDir);
        const { fullPath, relativePath } = resolveSafeArtifactPath(ctx.artifactsDir, filename);
        ensureDirSync(path.dirname(fullPath));

        if (!overwrite && fs.existsSync(fullPath)) {
          throw new Error(`L'artefact existe déjà (overwrite=false): ${relativePath}`);
        }

        fs.writeFileSync(fullPath, String(content || ''), 'utf-8');
        const fileUrl = pathToFileURL(fullPath).href;

        return jsonResult({
          saved: true,
          relativePath,
          fullPath,
          fileUrl,
          browserHint: `Ouvre cette URL dans ton navigateur : ${fileUrl}`
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Prompts MCP intégrés
  server.registerPrompt(
    'setup_nvoke',
    {
      description: 'Onboarding guidé "Config Nvoke" : vérifie le MCP, interviewe l\'utilisateur (rôle, outils, préférences) et remplit context/profile.md, people.md et glossary.md.',
      argsSchema: {}
    },
    () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: SETUP_NVOKE_PROMPT
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'briefing',
    {
      description: 'Consultation du Second Brain, dashboard journalier & préparation de réunion (canevas tactique en 4 blocs).',
      argsSchema: {
        sujet: z.string().optional().describe('Nom de la réunion, personne ou sujet à préparer (laisser vide pour le programme/dashboard du jour).')
      }
    },
    ({ sujet }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `${sujet ? `Prépare mon point / ma réunion ou recherche l'historique sur : "${sujet}".` : 'Génère mon briefing et mon dashboard de la journée.'}

Protocole d'exécution via les outils MCP Nvoke :
1. **Charge mon contexte** : appelle \`nvoke_get_context\` pour lire \`profile.md\` (mon rôle, mes outils connectés, mes préférences de ton/format), \`people.md\` et \`glossary.md\`. Si \`profile.md\` est encore vide/template, signale-le brièvement en fin de réponse en proposant le prompt \`setup_nvoke\`.
2. **Collecte les données fraîches** :
   - Appelle \`nvoke_get_agenda\` pour les réunions du jour et de la semaine.
   - Appelle \`nvoke_list_inbox\` pour les notes non traitées, directives \`@agent\` et tâches ouvertes (\`- [ ]\`).
   - Appelle \`nvoke_search\` dans \`topics\` et \`meetings\` (et \`archive\` si besoin d'historique) pour recouper les sujets chauds et décisions passées.

Format de restitution selon le mode :
- **Mode Programme / Dashboard du jour** (si aucun sujet précis) :
  - Génère un **dashboard HTML autonome, moderne et lisible** (chronologie des réunions avec 1-2 points chauds par créneau, bloc tâches prioritaires ouvertes, directives \`@agent\` en attente, alertes) et **enregistre-le directement dans \`artefacts/\`** via \`nvoke_save_artifact(filename: "daily_dashboard.html", content: ...)\`.
  - Dans ta réponse en chat : donne un résumé incisif de la journée ET **affiche clairement l'URL \`file:///\` (et le chemin local) retournée par \`nvoke_save_artifact\`** pour que l'utilisateur puisse l'ouvrir directement dans son navigateur.
- **Autres artefacts demandés** : par défaut, tout rapport, dashboard ou livrable HTML/visuel demandé par l'utilisateur doit être enregistré dans le dossier \`artefacts/\` via \`nvoke_save_artifact\` en indiquant l'URL à ouvrir dans le navigateur.
- **Mode Préparation de réunion** (si un sujet/point précis est demandé) :
  - Restitue une feuille de route tactique en **4 blocs** :
    - 🎯 **Bloc 1 : Top-of-Mind & Jalons clés** (urgences, livrables prêts)
    - ⚡ **Bloc 2 : Matrice d'arbitrage** (🟢 Ce qui roule pour réassurance vs 🟡 Ce qui coince + question exacte à trancher)
    - ❓ **Bloc 3 : Les "Must-Ask"** (questions ouvertes indispensables à poser)
    - 📢 **Bloc 4 : Signaux faibles & Alertes** (risques, charge, vigilance)

Règles d'or strictes :
- **Zéro intuition** : ne jamais inventer un fait, une décision ou un acronyme. Cite systématiquement le fichier source exact et sa date.
- **Respecte mes préférences** définies dans \`context/profile.md\`.`
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'daily_review',
    {
      description: 'Review quotidienne complète du sas Nvoke : désambiguïsation stricte, traitement des @agent, ventilation topics/meetings/context, gestion des todos et archivage.',
      argsSchema: {}
    },
    () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Lance ma review quotidienne Nvoke en suivant strictement ce protocole en 6 étapes :

1. **Chargement du contexte** :
   - Appelle \`nvoke_get_context\` (\`profile.md\`, \`people.md\`, \`glossary.md\`) pour connaître mes préférences de collaboration, mes outils connectés, mon annuaire et mon glossaire.
   - Appelle \`nvoke_list_inbox(includeContent: true)\` pour scanner l'intégralité du sas.

2. **Priorité absolue aux directives \`@agent\`** :
   - Toute ligne commençant par \`@agent\` ou \`/agent\` est une instruction directe pour toi.
   - Traite chaque directive \`@agent\` en priorité (réponse, recherche, synthèse ou proposition d'action) avant toute proposition d'archivage.

3. **Protocole strict de désambiguïsation (ZÉRO INTUITION)** :
   - Croise chaque prénom, nom, sigle, acronyme ou nom de projet rencontré dans l'inbox avec \`context/people.md\`, \`context/glossary.md\` et \`topics/\` (via \`nvoke_search\`).
   - **Ne devine jamais** la signification d'un sigle inconnu, le rôle d'une personne inconnue ou le projet cible d'une note ambiguë.
   - Regroupe toutes tes questions de désambiguïsation dans un bloc clair **« ❓ Points à clarifier avant rangement »** et attends mes réponses.
   - Dès que je clarifie une personne ou un sigle, propose de l'enregistrer durablement dans \`context/people.md\` ou \`context/glossary.md\` via \`nvoke_update_context\`.

4. **Plan de ventilation & Gestion des todos (avant toute écriture)** :
   - Présente un plan synthétique de ce que tu proposes de faire :
     - **Réunions (\`$Reunion\`)** → journal continu dans \`meetings/\` via \`nvoke_upsert_meeting\` (entrées datées \`## YYYY-MM-DD\`).
     - **Projets / Sujets** → fiche dans \`topics/\` via \`nvoke_upsert_topic\`.
     - **Conventions de nommage** : noms de fichiers/dossiers en ASCII propre sans accents (le contenu des notes garde ses accents normaux).
     - **Todos (\`- [ ]\`)** : liste le tableau des actions ouvertes et repère celles marquées \`#done\` à passer en \`- [x]\`. Si mes outils dans \`context/profile.md\` incluent un gestionnaire externe (Asana, Jira, etc.), propose les actions correspondantes.
   - **Attends ma validation explicite** avant de modifier \`topics/\`, \`meetings/\`, \`context/\` ou d'archiver.

5. **Cycle de vie & Archivage propre** :
   - **Notes contenant encore des tâches ouvertes (\`- [ ]\`)** : NE PAS les archiver/supprimer du sas ; les conserver dans l'inbox (ou proposer de les nettoyer).
   - **Notes entièrement traitées** (aucun \`- [ ]\` restant, directives \`@agent\` résolues) : appelle \`nvoke_archive_notes\` pour les fusionner dans \`archive/YYMMDD_nvoke.md\` (les images référencées sont préservées automatiquement) et vider le sas.

6. **Synthèse de clôture** :
   - Termine par un récapitulatif court : arbitrages actés, fiches enrichies, mises à jour de \`context/\`, notes archivées et stock d'actions encore ouvertes.`
          }
        }
      ]
    })
  );

  return server;
}

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[Nvoke MCP] Serveur démarré sur stdio');
}

main().catch((err) => {
  console.error('[Nvoke MCP] Erreur fatale:', err);
  process.exit(1);
});
