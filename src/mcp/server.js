#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');

const pkg = require('../../package.json');
const { extractTags, formatDateId } = require('../notesService');
const { getMeetings, getMeetingsInRange } = require('../calendarService');
const { SETUP_NVOKE_PROMPT } = require('./mcpService');
const {
  ALL_SCOPES,
  getWorkspaceContext,
  getScopeDir,
  resolveSafePath,
  parseNoteMetadata,
  walkMarkdownFiles,
  jsonResult,
  errorResult,
  ensureDirSync
} = require('./utils');
const { registerEditTools } = require('./editTools');
const { registerQueryTools } = require('./queryTools');
const { registerWorkflowTools } = require('./workflowTools');

function extractMarkdownOutline(content) {
  const lines = String(content || '').split(/\r?\n/);
  const headers = [];
  lines.forEach((line, idx) => {
    const m = line.match(/^(#{1,6})\s+(.+)$/);
    if (m) {
      headers.push({
        level: m[1].length,
        title: m[2].trim(),
        header: line.trim(),
        line: idx + 1
      });
    }
  });
  return headers;
}

function extractMarkdownSection(content, sectionQuery) {
  const lines = String(content || '').split(/\r?\n/);
  const cleanQuery = String(sectionQuery || '').trim().toLowerCase();
  const startIdx = lines.findIndex((line) => {
    const m = line.match(/^(#{1,6})\s+(.+)$/);
    if (!m) return false;
    return line.trim().toLowerCase() === cleanQuery || m[2].trim().toLowerCase() === cleanQuery;
  });
  if (startIdx === -1) {
    throw new Error(`Section "${sectionQuery}" introuvable.`);
  }
  const levelMatch = lines[startIdx].match(/^(#{1,6})\s+/);
  const targetLevel = levelMatch ? levelMatch[1].length : 2;
  let endIdx = lines.length;
  for (let i = startIdx + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+/);
    if (m && m[1].length <= targetLevel) {
      endIdx = i;
      break;
    }
  }
  return lines.slice(startIdx, endIdx).join('\n');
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
      description: 'Retourne la configuration active de Nvoke (dossiers inbox, topics, meetings, context, artefacts, archive, calendrier) et le nombre de notes par dossier.',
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
          pinnedNoteFilename: ctx.config.pinnedNoteFilename || null,
          inProgressNoteFilenames: Array.isArray(ctx.config.inProgressNoteFilenames) ? ctx.config.inProgressNoteFilenames : [],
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

  // 2. Get Context
  server.registerTool(
    'nvoke_get_context',
    {
      description: 'Lit les fichiers de contexte stable (profile.md, people.md, glossary.md, etc.) en un seul appel pour éviter toute hallucination sur les personnes, sigles et préférences.',
      inputSchema: {
        files: z.array(z.string()).optional().describe('Liste optionnelle de fichiers précis dans context/. Par défaut, lit tous les fichiers .md de context/.')
      }
    },
    async ({ files }) => {
      try {
        const ctx = getWorkspaceContext();
        if (!fs.existsSync(ctx.contextDir)) {
          return jsonResult({ exists: false, contextDir: ctx.contextDir, files: [] });
        }

        const available = walkMarkdownFiles(ctx.contextDir);
        const selected = files && files.length > 0
          ? files.map((f) => resolveSafePath(ctx.contextDir, f)).filter((item) => fs.existsSync(item.fullPath))
          : available;

        const payload = selected.map((item) => ({
          relativePath: item.relativePath,
          content: fs.readFileSync(item.fullPath, 'utf-8')
        }));

        return jsonResult({ exists: true, contextDir: ctx.contextDir, count: payload.length, files: payload });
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
          const firstIdx = prev.indexOf(target);
          if (firstIdx === -1) {
            throw new Error(`Texte cible introuvable dans ${relativePath}. Vérifie la correspondance exacte.`);
          }
          if (prev.indexOf(target, firstIdx + target.length) !== -1) {
            throw new Error(`Le texte cible apparaît plusieurs fois dans ${relativePath}. Fournis un bloc plus précis pour éviter toute ambiguïté.`);
          }
          nextContent = prev.slice(0, firstIdx) + content + prev.slice(firstIdx + target.length);
        } else if (exists && mode === 'append') {
          const prev = fs.readFileSync(fullPath, 'utf-8').trimEnd();
          nextContent = prev ? `${prev}\n${content.trim()}\n` : `${content.trim()}\n`;
        }

        fs.writeFileSync(fullPath, nextContent, 'utf-8');
        return jsonResult({ success: true, relativePath, fullPath, mode, created: !exists });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 4. List Inbox
  server.registerTool(
    'nvoke_list_inbox',
    {
      description: 'Liste les notes du sas Nvoke (inbox) avec leurs #tags, directives @agent, tâches ouvertes/terminées (tags par tâche), statuts pinned et inProgress (archivage en pause) et images liées.',
      inputSchema: {
        includeContent: z.boolean().optional().describe('Inclure le texte Markdown complet de chaque note (défaut: false).'),
        onlyWithAgentDirectives: z.boolean().optional().describe('Filtrer uniquement les notes contenant des directives @agent.'),
        onlyWithOpenTodos: z.boolean().optional().describe('Filtrer uniquement les notes contenant des tâches ouvertes (- [ ]).'),
        onlyPinned: z.boolean().optional().describe('Filtrer uniquement les notes épinglées.'),
        onlyInProgress: z.boolean().optional().describe('Filtrer uniquement les notes marquées en cours (in progress / archivage en pause).')
      }
    },
    async ({ includeContent = false, onlyWithAgentDirectives = false, onlyWithOpenTodos = false, onlyPinned = false, onlyInProgress = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const rawNotes = ctx.notesService.listNotes();
        const inProgressList = Array.isArray(ctx.config.inProgressNoteFilenames) ? ctx.config.inProgressNoteFilenames : [];

        const enriched = rawNotes
          .map((note) => {
            const meta = parseNoteMetadata(note.content);
            const isPinned = meta.pinned || ctx.config.pinnedNoteFilename === note.filename;
            const isInProgress = meta.inProgress || inProgressList.includes(note.filename);
            const item = {
              filename: note.filename,
              title: note.title,
              tags: meta.tags,
              pinned: isPinned,
              inProgress: isInProgress,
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
            if (onlyPinned && !item.pinned) return false;
            if (onlyInProgress && !item.inProgress) return false;
            return true;
          });

        return jsonResult({ count: enriched.length, notes: enriched });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 5. Read Note (with outline, section, pinned, inProgress)
  server.registerTool(
    'nvoke_read_note',
    {
      description: 'Lit le contenu complet, une section précise ou le plan (outline) d\'une note dans inbox, topics, meetings, context ou archive.',
      inputSchema: {
        scope: z.enum(ALL_SCOPES).describe('Emplacement de la note.'),
        relativePath: z.string().describe('Nom ou chemin relatif de la note.'),
        section: z.string().optional().describe('En-tête exact ou titre de section à extraire uniquement.'),
        outline: z.boolean().optional().describe('Si true, renvoie uniquement la liste des en-têtes avec numéros de ligne.')
      }
    },
    async ({ scope, relativePath, section, outline = false }) => {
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
        const isPinned = meta.pinned || (scope === 'inbox' && ctx.config.pinnedNoteFilename === safeRel);
        const inProgressList = Array.isArray(ctx.config.inProgressNoteFilenames) ? ctx.config.inProgressNoteFilenames : [];
        const isInProgress = meta.inProgress || (scope === 'inbox' && inProgressList.includes(safeRel));

        if (outline) {
          return jsonResult({
            scope,
            relativePath: safeRel,
            pinned: isPinned,
            inProgress: isInProgress,
            updatedAt: new Date(stat.mtimeMs).toISOString(),
            outline: extractMarkdownOutline(content)
          });
        }

        const returnedContent = section ? extractMarkdownSection(content, section) : content;
        return jsonResult({
          scope,
          relativePath: safeRel,
          fullPath,
          ...meta,
          directives: meta.agentDirectives,
          pinned: isPinned,
          inProgress: isInProgress,
          updatedAt: new Date(stat.mtimeMs).toISOString(),
          section: section || null,
          content: returnedContent
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 6. Search (with modifiedSince, inSection, parent header, task tags)
  server.registerTool(
    'nvoke_search',
    {
      description: 'Recherche par mot-clé et/ou #tag dans inbox, topics, meetings, context et archive (avec filtres modifiedSince et inSection).',
      inputSchema: {
        query: z.string().optional().describe('Texte à rechercher (insensible à la casse).'),
        tags: z.array(z.string()).optional().describe('Liste de tags à filtrer (avec ou sans #).'),
        scopes: z.array(z.enum(ALL_SCOPES)).optional().describe('Périmètres à scanner (défaut: inbox, topics, meetings, context).'),
        modifiedSince: z.string().optional().describe('Filtrer les notes modifiées depuis cette date (ISO ou YYYY-MM-DD).'),
        inSection: z.string().optional().describe('Restreindre la recherche aux lignes sous cette section (ex: "Surveillances en cours").'),
        limit: z.number().int().min(1).max(100).optional().describe('Nombre max de fichiers retournés (défaut: 25).')
      }
    },
    async ({ query = '', tags = [], scopes = ['inbox', 'topics', 'meetings', 'context'], modifiedSince, inSection, limit = 25 }) => {
      try {
        const ctx = getWorkspaceContext();
        const normalizedQuery = query.trim().toLowerCase();
        const normalizedTags = tags.map((t) => t.replace(/^#/, '').toLowerCase()).filter(Boolean);
        const normSectionFilter = inSection ? inSection.trim().toLowerCase() : '';
        const sinceMs = modifiedSince ? new Date(modifiedSince).getTime() : NaN;
        const matches = [];

        for (const scope of scopes) {
          const rootDir = getScopeDir(ctx, scope);
          const files = walkMarkdownFiles(rootDir);

          for (const file of files) {
            if (!Number.isNaN(sinceMs) && file.updatedAt < sinceMs) continue;

            const content = fs.readFileSync(file.fullPath, 'utf-8');
            const meta = parseNoteMetadata(content);
            const fileTags = meta.tags;

            if (normalizedTags.length > 0 && !normalizedTags.every((t) => fileTags.includes(t))) {
              continue;
            }

            const lines = content.split(/\r?\n/);
            const snippets = [];
            let currentHeader = '';
            let currentHeaderLevel = 0;
            let inTargetSection = !normSectionFilter;

            lines.forEach((line, idx) => {
              const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
              if (hMatch) {
                const lvl = hMatch[1].length;
                const title = hMatch[2].trim();
                currentHeader = line.trim();
                currentHeaderLevel = lvl;
                if (normSectionFilter) {
                  if (title.toLowerCase().includes(normSectionFilter)) {
                    inTargetSection = true;
                  } else if (inTargetSection && lvl <= currentHeaderLevel) {
                    inTargetSection = false;
                  }
                }
              }

              if (!inTargetSection) return;
              if (normalizedQuery && line.toLowerCase().includes(normalizedQuery) && snippets.length < 5) {
                snippets.push({
                  line: idx + 1,
                  section: currentHeader || null,
                  text: line.trim()
                });
              }
            });

            if (normalizedQuery) {
              const titleMatches = !normSectionFilter && file.relativePath.toLowerCase().includes(normalizedQuery);
              if (!titleMatches && snippets.length === 0) continue;
            } else if (normSectionFilter && !content.toLowerCase().includes(normSectionFilter)) {
              continue;
            }

            matches.push({
              scope,
              relativePath: file.relativePath,
              tags: fileTags,
              openTodos: meta.openTodos,
              directives: meta.agentDirectives,
              updatedAt: new Date(file.updatedAt).toISOString(),
              snippets
            });

            if (matches.length >= limit) break;
          }
          if (matches.length >= limit) break;
        }

        return jsonResult({ count: matches.length, matches });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 7. Get Calendar Agenda (with from/to range & attendees)
  server.registerTool(
    'nvoke_get_agenda',
    {
      description: 'Récupère les réunions du calendrier Outlook (.ics) configuré dans Nvoke (aujourd\'hui/semaine ou plage personnalisée from/to, avec participants si disponibles).',
      inputSchema: {
        searchQuery: z.string().optional().describe('Filtre optionnel sur le titre des réunions.'),
        from: z.string().optional().describe('Date de début ISO (ex: "2026-12-01") pour récupérer le passé ou une plage précise.'),
        to: z.string().optional().describe('Date de fin ISO (ex: "2026-12-15").')
      }
    },
    async ({ searchQuery = '', from, to }) => {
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

        if (from || to) {
          const events = await getMeetingsInRange({
            url: calendarIcsUrl,
            excludedTerms: calendarExcludedTerms,
            from,
            to,
            query: searchQuery
          });
          return jsonResult({
            configured: true,
            range: { from: from || null, to: to || null },
            count: events.length,
            events
          });
        }

        const result = await getMeetings({
          url: calendarIcsUrl,
          excludedTerms: calendarExcludedTerms,
          query: searchQuery
        });
        return jsonResult({ configured: true, ...result });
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
        tags: z.array(z.string()).optional().describe('Tags à ajouter en bas de note si non présents.'),
        force: z.boolean().optional().describe('Requis si le nom cible correspond à une note épinglée existante (défaut: false).')
      }
    },
    async ({ title, content, tags = [], force = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const desiredFilename = title && title.trim()
          ? `${title.trim().replace(/[<>:"/\\|?*]/g, '_')}.md`
          : `note_${formatDateId()}.md`;

        const existingNote = ctx.notesService.getNote(desiredFilename);
        if (existingNote && !force) {
          const existingMeta = parseNoteMetadata(existingNote.content);
          const isPinned = existingMeta.pinned || ctx.config.pinnedNoteFilename === existingNote.filename;
          if (isPinned) {
            throw new Error(`La note "${existingNote.filename}" est épinglée. Utilise nvoke_update_note ou passe force=true.`);
          }
        }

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

  // Register modular tool groups (Upgrades 1-11)
  registerEditTools(server);
  registerQueryTools(server);
  registerWorkflowTools(server);

  // Prompts MCP intégrés
  server.registerPrompt(
    'setup_nvoke',
    {
      description: 'Onboarding guidé "Config Nvoke" : vérifie le MCP, interviewe l\'utilisateur (rôle, outils, préférences) et remplit context/profile.md, people.md et glossary.md.',
      argsSchema: {}
    },
    () => ({
      messages: [{ role: 'user', content: { type: 'text', text: SETUP_NVOKE_PROMPT } }]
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
1. **Charge mon contexte** : appelle \`nvoke_get_context\` pour lire \`profile.md\`, \`people.md\` et \`glossary.md\`.
2. **Collecte les données fraîches** :
   - Appelle \`nvoke_get_agenda\` pour les réunions du jour et de la semaine.
   - Appelle \`nvoke_list_inbox\` pour les notes non traitées, directives \`@agent\` et tâches ouvertes (\`- [ ]\`).
   - Appelle \`nvoke_get_watches\` pour les surveillances en cours dans les topics.
   - Appelle \`nvoke_search\` dans \`topics\` et \`meetings\` (et \`archive\` si besoin d'historique) pour recouper les sujets chauds et décisions passées.

Format de restitution selon le mode :
- **Mode Programme / Dashboard du jour** (si aucun sujet précis) :
  - Appelle \`nvoke_get_dashboard_template\` pour partir du **gabarit officiel par défaut**.
  - Remplis-le avec la note « Planning du jour », l'agenda, les surveillances (et la carte Asana uniquement si des données Asana sont disponibles dans cette session).
  - Enregistre-le dans \`artefacts/daily_dashboard.html\` via \`nvoke_save_artifact\` et affiche clairement l'URL \`file:///\` à ouvrir dans le navigateur + un résumé incisif dans le chat.
- **Mode Préparation de réunion** (si un sujet/point précis est demandé) :
  - Restitue une feuille de route tactique en **4 blocs** :
    - 🎯 **Bloc 1 : Top-of-Mind & Jalons clés**
    - ⚡ **Bloc 2 : Matrice d'arbitrage** (🟢 Ce qui roule vs 🟡 Ce qui coince + question à trancher)
    - ❓ **Bloc 3 : Les "Must-Ask"**
    - 📢 **Bloc 4 : Signaux faibles & Alertes**

Règles d'or : zéro intuition, cite toujours la source exacte et sa date.`
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'daily_review',
    {
      description: 'Review quotidienne complète du sas Nvoke : rollover planning, désambiguïsation stricte, @agent, ventilation et archivage sécurisé.',
      argsSchema: {}
    },
    () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Lance ma review quotidienne Nvoke en suivant strictement ce protocole :
1. Appelle \`nvoke_get_context\` (\`profile.md\`, \`people.md\`, \`glossary.md\`) et \`nvoke_list_inbox(includeContent: true)\`.
2. **Priorité absolue aux directives \`@agent\`** : traite chaque instruction \`@agent\` avant toute proposition d'archivage.
3. **Désambiguïsation stricte (ZÉRO INTUITION)** : croise prénoms, trigrammes et sigles avec \`people.md\` / \`glossary.md\` (et \`nvoke_resolve_trigram\` pour tout nouveau contact). Regroupe les questions ambiguës dans « ❓ Points à clarifier avant rangement » et attends mes réponses.
4. **Plan de ventilation & Rollover** :
   - Propose \`nvoke_planning_rollover\` pour mettre à jour la note « Planning du jour » (jamais archivée).
   - Propose les mises à jour dans \`meetings/\` (\`nvoke_upsert_meeting\`), \`topics/\` (\`nvoke_upsert_topic\` / \`nvoke_append_enrichment\`) et \`context/\` (\`nvoke_update_context\` mode \`patch\`/\`append\`).
   - Simule l'archivage avec \`nvoke_archive_notes(dryRun: true)\` sur les notes soldées (sans \`- [ ]\` ouvert).
5. **Attends ma validation explicite** avant d'exécuter les écritures et \`nvoke_archive_notes(dryRun: false)\`.`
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
