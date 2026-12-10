'use strict';

const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const { loadConfig, saveConfig } = require('../config');
const { extractImageFilenames } = require('../notesService');
const {
  getWorkspaceContext,
  resolveSafePath,
  detectLineEnding,
  normalizeLineEndings,
  computeDirectiveId,
  createUnifiedDiff,
  parseFrontmatter,
  setFrontmatterFields,
  parseNoteMetadata,
  walkMarkdownFiles,
  formatYYMMDD,
  formatYYYYMMDD,
  jsonResult,
  errorResult,
  ensureDirSync
} = require('./utils');

const DEFAULT_PROTECTED_PATTERN = /^\d{6} Planning du jour\.md$/i;

function findOccurrencesWithLines(text, needle) {
  const occurrences = [];
  let idx = text.indexOf(needle);
  while (idx !== -1) {
    const lineNum = text.slice(0, idx).split(/\r?\n/).length;
    occurrences.push({ index: idx, line: lineNum });
    idx = text.indexOf(needle, idx + Math.max(1, needle.length));
  }
  return occurrences;
}

function applyContentEdit({
  exists,
  prevContent = '',
  mode,
  content,
  target,
  anchor,
  sectionHeader,
  occurrence,
  replaceAll = false,
  createIfMissing = true,
  fileLabel = 'note.md'
}) {
  const eol = exists ? detectLineEnding(prevContent) : '\n';
  const normContent = normalizeLineEndings(content || '', eol);
  const normTarget = target !== undefined ? normalizeLineEndings(target, eol) : undefined;
  const normAnchor = anchor !== undefined ? normalizeLineEndings(anchor, eol) : undefined;

  if (mode === 'create') {
    if (exists) {
      throw new Error(`Le fichier existe déjà (mode=create): ${fileLabel}`);
    }
    const block = sectionHeader
      ? `${normalizeLineEndings(sectionHeader.trim(), eol)}${eol}${eol}${normContent.trim()}${eol}`
      : `${normContent.trim()}${eol}`;
    return block;
  }

  if (mode === 'replace') {
    const block = sectionHeader
      ? `${normalizeLineEndings(sectionHeader.trim(), eol)}${eol}${eol}${normContent.trim()}${eol}`
      : `${normContent.trimEnd()}${eol}`;
    return block;
  }

  if (mode === 'append') {
    const block = sectionHeader
      ? `${normalizeLineEndings(sectionHeader.trim(), eol)}${eol}${eol}${normContent.trim()}${eol}`
      : `${normContent.trim()}${eol}`;
    if (!exists || !prevContent.trim()) return block;
    return `${prevContent.trimEnd()}${eol}${eol}${block}`;
  }

  if (mode === 'prepend') {
    const block = sectionHeader
      ? `${normalizeLineEndings(sectionHeader.trim(), eol)}${eol}${eol}${normContent.trim()}${eol}`
      : `${normContent.trim()}${eol}`;
    if (!exists || !prevContent.trim()) return block;
    const fm = parseFrontmatter(prevContent);
    if (fm.hasFrontmatter) {
      const body = fm.body.trimStart();
      return body ? `${fm.rawBlock}${eol}${block}${eol}${body}` : `${fm.rawBlock}${eol}${block}`;
    }
    return `${block}${eol}${prevContent.trimStart()}`;
  }

  if (mode === 'patch') {
    if (!exists) {
      throw new Error(`Impossible de patcher un fichier inexistant : ${fileLabel}`);
    }
    if (!normTarget) {
      throw new Error('Le paramètre "target" est requis pour mode="patch".');
    }
    const occs = findOccurrencesWithLines(prevContent, normTarget);
    if (occs.length === 0) {
      throw new Error(`Texte cible introuvable dans ${fileLabel}.`);
    }
    if (replaceAll) {
      return prevContent.split(normTarget).join(normContent);
    }
    if (occurrence !== undefined) {
      if (occurrence < 1 || occurrence > occs.length) {
        throw new Error(`Occurrence ${occurrence} hors limites (${occs.length} trouvée(s) aux lignes ${occs.map((o) => o.line).join(', ')}).`);
      }
      const chosen = occs[occurrence - 1];
      return prevContent.slice(0, chosen.index) + normContent + prevContent.slice(chosen.index + normTarget.length);
    }
    if (occs.length > 1) {
      throw new Error(
        `Texte cible ambigu dans ${fileLabel} (${occs.length} occurrences aux lignes ${occs.map((o) => o.line).join(', ')}). Précise "occurrence" ou un bloc plus large.`
      );
    }
    const chosen = occs[0];
    return prevContent.slice(0, chosen.index) + normContent + prevContent.slice(chosen.index + normTarget.length);
  }

  if (mode === 'insert_after' || mode === 'insert_before') {
    if (!exists) {
      throw new Error(`Impossible d'insérer dans un fichier inexistant : ${fileLabel}`);
    }
    if (!normAnchor) {
      throw new Error(`Le paramètre "anchor" est requis pour mode="${mode}".`);
    }
    const lines = prevContent.split(/\r?\n/);
    const matchingLineIndices = [];
    lines.forEach((line, i) => {
      if (line === normAnchor || line.trim() === normAnchor.trim()) {
        matchingLineIndices.push(i);
      }
    });
    if (matchingLineIndices.length === 0) {
      throw new Error(`Ligne ancre introuvable dans ${fileLabel}: "${anchor}"`);
    }
    if (matchingLineIndices.length > 1 && occurrence === undefined) {
      throw new Error(
        `Ancre ambiguë dans ${fileLabel} (lignes ${matchingLineIndices.map((i) => i + 1).join(', ')}). Précise "occurrence".`
      );
    }
    const targetIdx = occurrence !== undefined
      ? matchingLineIndices[occurrence - 1]
      : matchingLineIndices[0];
    if (targetIdx === undefined) {
      throw new Error(`Occurrence ${occurrence} introuvable pour l'ancre.`);
    }

    const insertLines = normContent.replace(/\r?\n$/, '').split(/\r?\n/);
    const spliceAt = mode === 'insert_after' ? targetIdx + 1 : targetIdx;
    lines.splice(spliceAt, 0, ...insertLines);
    return lines.join(eol);
  }

  if (mode === 'replace_section') {
    if (!sectionHeader || !sectionHeader.trim()) {
      throw new Error('Le paramètre "sectionHeader" est requis pour mode="replace_section".');
    }
    const cleanHeader = sectionHeader.trim();
    const headerMatch = cleanHeader.match(/^(#{1,6})\s+(.+)$/);
    const targetLevel = headerMatch ? headerMatch[1].length : 2;
    const normalizedHeaderLine = headerMatch ? cleanHeader : `${'#'.repeat(targetLevel)} ${cleanHeader}`;

    if (!exists) {
      if (!createIfMissing) {
        throw new Error(`Fichier inexistant pour replace_section: ${fileLabel}`);
      }
      return `${normalizedHeaderLine}${eol}${eol}${normContent.trim()}${eol}`;
    }

    const lines = prevContent.split(/\r?\n/);
    const startIdx = lines.findIndex((l) => l.trim() === normalizedHeaderLine || l.trim() === cleanHeader);
    if (startIdx === -1) {
      if (!createIfMissing) {
        throw new Error(`Section "${normalizedHeaderLine}" introuvable dans ${fileLabel}.`);
      }
      const trimmedPrev = prevContent.trimEnd();
      const addition = `${normalizedHeaderLine}${eol}${eol}${normContent.trim()}${eol}`;
      return trimmedPrev ? `${trimmedPrev}${eol}${eol}${addition}` : addition;
    }

    let endIdx = lines.length;
    for (let i = startIdx + 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        endIdx = i;
        break;
      }
      const m = lines[i].match(/^(#{1,6})\s+/);
      if (m && m[1].length <= targetLevel) {
        endIdx = i;
        break;
      }
    }

    const bodyLines = normContent.trim() ? normContent.trim().split(/\r?\n/) : [];
    const replacement = bodyLines.length > 0 ? [lines[startIdx], ...bodyLines] : [lines[startIdx]];
    if (endIdx < lines.length) {
      replacement.push('');
    }
    lines.splice(startIdx, endIdx - startIdx, ...replacement);
    let joined = lines.join(eol);
    if (!joined.endsWith(eol)) joined += eol;
    return joined;
  }

  throw new Error(`Mode d'édition inconnu: ${mode}`);
}

function appendDirectivesLog(ctx, { relativePath, directiveId, directiveText, outcome }) {
  ensureDirSync(ctx.trashDir);
  const logPath = path.join(ctx.trashDir, 'directives.md');
  const stamp = new Date().toISOString();
  const block = `- **${stamp}** | \`inbox/${relativePath}\` | \`${directiveId}\`\n  - Directive : \`${directiveText}\`\n  - Résultat : ${outcome}\n`;
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(logPath, `# Historique des directives @agent résolues\n\n${block}`, 'utf-8');
  } else {
    fs.appendFileSync(logPath, block, 'utf-8');
  }
}

function appendTrashJournal(ctx, action, details) {
  ensureDirSync(ctx.trashDir);
  const journalPath = path.join(ctx.trashDir, 'journal.md');
  const stamp = new Date().toISOString();
  const line = `- **${stamp}** | \`${action}\` | ${details}\n`;
  if (!fs.existsSync(journalPath)) {
    fs.writeFileSync(journalPath, `# Journal Nvoke (.nvoke-trash)\n\n${line}`, 'utf-8');
  } else {
    fs.appendFileSync(journalPath, line, 'utf-8');
  }
}

function isProtectedFromArchive(ctx, filename, content) {
  const fm = parseFrontmatter(content);
  if (fm.data && (fm.data.nvoke === 'keep' || fm.data.pinned === true)) {
    return fm.data.pinned === true ? 'note épinglée (pinned: true)' : 'front-matter nvoke: keep';
  }
  if (fm.data && (fm.data.in_progress === true || fm.data.inProgress === true || fm.data.status === 'in_progress')) {
    return 'note en cours (in_progress: true — archivage en pause)';
  }
  if (ctx.config && ctx.config.pinnedNoteFilename && ctx.config.pinnedNoteFilename === filename) {
    return 'note épinglée dans Nvoke';
  }
  if (ctx.config && Array.isArray(ctx.config.inProgressNoteFilenames) && ctx.config.inProgressNoteFilenames.includes(filename)) {
    return 'note en cours dans Nvoke (archivage en pause)';
  }
  if (DEFAULT_PROTECTED_PATTERN.test(filename)) {
    return 'note Planning du jour protégée';
  }
  return null;
}

function updateWikilinksInVault(ctx, oldBasenameNoExt, newBasenameNoExt) {
  const updatedFiles = [];
  const scopes = [ctx.inboxDir, ctx.topicsDir, ctx.meetingsDir, ctx.contextDir];
  const escapedOld = oldBasenameNoExt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const linkRegex = new RegExp(`\\[\\[(?:[^\\]|#]+/)?${escapedOld}((?:#[^\\]|]+)?(?:\\|[^\\]]+)?)\\]\\]`, 'g');

  for (const dir of scopes) {
    for (const file of walkMarkdownFiles(dir)) {
      const content = fs.readFileSync(file.fullPath, 'utf-8');
      if (!linkRegex.test(content)) continue;
      linkRegex.lastIndex = 0;
      const next = content.replace(linkRegex, (full, suffix = '') => {
        const prefixMatch = full.match(/^\[\[([^\]|#]+\/)/);
        const prefix = prefixMatch ? prefixMatch[1] : '';
        return `[[${prefix}${newBasenameNoExt}${suffix}]]`;
      });
      if (next !== content) {
        fs.writeFileSync(file.fullPath, next, 'utf-8');
        updatedFiles.push(path.relative(ctx.vaultDir, file.fullPath).replace(/\\/g, '/'));
      }
    }
  }
  return updatedFiles;
}

function registerEditTools(server) {
  // Upgrade 1: nvoke_upsert_topic
  server.registerTool(
    'nvoke_upsert_topic',
    {
      description: 'Crée, enrichit ou modifie précisément une fiche dans topics/ (append, prepend, create, replace, patch, insert_after, insert_before, replace_section) avec dryRun et diff.',
      inputSchema: {
        relativePath: z.string().describe('Chemin relatif dans topics/ (ex: "projets/MoveIT/00_flow.md").'),
        content: z.string().describe('Contenu Markdown à insérer, remplacer ou écrire.'),
        mode: z.enum(['append', 'prepend', 'create', 'replace', 'patch', 'insert_after', 'insert_before', 'replace_section']).optional().describe('Mode d\'écriture (défaut: append).'),
        target: z.string().optional().describe('Texte exact à remplacer (requis pour mode="patch").'),
        anchor: z.string().optional().describe('Ligne ou en-tête ancre (requis pour insert_after / insert_before).'),
        sectionHeader: z.string().optional().describe('En-tête Markdown de section (ex: "## Surveillances en cours").'),
        occurrence: z.number().int().min(1).optional().describe('Numéro d\'occurrence (1-based) si la cible/ancre apparaît plusieurs fois.'),
        replaceAll: z.boolean().optional().describe('Remplacer toutes les occurrences en mode="patch" (défaut: false).'),
        createIfMissing: z.boolean().optional().describe('En mode="replace_section", créer la section en fin de fichier si absente (défaut: true).'),
        force: z.boolean().optional().describe('Requis pour écraser (mode="replace") une note épinglée (défaut: false).'),
        dryRun: z.boolean().optional().describe('Simule la modification et renvoie le diff sans écrire (défaut: false).')
      }
    },
    async ({
      relativePath,
      content,
      mode = 'append',
      target,
      anchor,
      sectionHeader,
      occurrence,
      replaceAll = false,
      createIfMissing = true,
      force = false,
      dryRun = false
    }) => {
      try {
        const ctx = getWorkspaceContext();
        ensureDirSync(ctx.topicsDir);
        const { fullPath, relativePath: safeRel } = resolveSafePath(ctx.topicsDir, relativePath);
        const exists = fs.existsSync(fullPath);
        const prevContent = exists ? fs.readFileSync(fullPath, 'utf-8') : '';

        if (exists && mode === 'replace' && !force) {
          const fm = parseFrontmatter(prevContent);
          if (fm.data && fm.data.pinned === true) {
            throw new Error(`La fiche "${safeRel}" est épinglée (pinned: true). Passe force=true pour la remplacer entièrement.`);
          }
        }

        const nextContent = applyContentEdit({
          exists,
          prevContent,
          mode,
          content,
          target,
          anchor,
          sectionHeader,
          occurrence,
          replaceAll,
          createIfMissing,
          fileLabel: safeRel
        });

        const diff = createUnifiedDiff(safeRel, prevContent, nextContent);
        if (!dryRun) {
          ensureDirSync(path.dirname(fullPath));
          fs.writeFileSync(fullPath, nextContent, 'utf-8');
        }

        return jsonResult({
          success: true,
          dryRun,
          relativePath: safeRel,
          fullPath,
          mode,
          created: !exists && !dryRun,
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 2a: nvoke_update_note (sas / inbox only)
  server.registerTool(
    'nvoke_update_note',
    {
      description: 'Modifie une note existante du sas Nvoke (inbox) en mode patch, append, prepend ou replace avec dryRun et diff.',
      inputSchema: {
        relativePath: z.string().describe('Nom de la note dans le sas (inbox).'),
        mode: z.enum(['patch', 'append', 'prepend', 'replace']).describe('Mode de modification.'),
        content: z.string().describe('Nouveau contenu ou texte de remplacement.'),
        target: z.string().optional().describe('Texte exact à remplacer (requis pour mode="patch").'),
        occurrence: z.number().int().min(1).optional().describe('Numéro d\'occurrence (1-based) si ambigu.'),
        force: z.boolean().optional().describe('Requis pour remplacer (mode="replace") une note épinglée (défaut: false).'),
        dryRun: z.boolean().optional().describe('Simule la modification sans écrire (défaut: false).')
      }
    },
    async ({ relativePath, mode, content, target, occurrence, force = false, dryRun = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const { fullPath, relativePath: safeRel } = resolveSafePath(ctx.inboxDir, relativePath);
        if (!fs.existsSync(fullPath)) {
          throw new Error(`Note introuvable dans le sas: ${safeRel}`);
        }
        const prevContent = fs.readFileSync(fullPath, 'utf-8');
        if (mode === 'replace' && !force) {
          const fm = parseFrontmatter(prevContent);
          const isPinned = (fm.data && fm.data.pinned === true) || ctx.config.pinnedNoteFilename === safeRel;
          if (isPinned) {
            throw new Error(`La note "${safeRel}" est épinglée. Passe force=true pour la remplacer entièrement.`);
          }
        }
        const nextContent = applyContentEdit({
          exists: true,
          prevContent,
          mode,
          content,
          target,
          occurrence,
          fileLabel: safeRel
        });
        const diff = createUnifiedDiff(safeRel, prevContent, nextContent);
        if (!dryRun) {
          fs.writeFileSync(fullPath, nextContent, 'utf-8');
          appendTrashJournal(ctx, 'update_note', `inbox/${safeRel} (${mode})`);
        }
        return jsonResult({ success: true, dryRun, relativePath: safeRel, fullPath, mode, diff });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 2b: nvoke_rename_note (sas / inbox only)
  server.registerTool(
    'nvoke_rename_note',
    {
      description: 'Renomme une note du sas Nvoke (inbox), refuse d\'écraser un fichier existant et met à jour les [[wikilinks]] dans le vault.',
      inputSchema: {
        relativePath: z.string().describe('Nom actuel de la note dans le sas.'),
        newName: z.string().describe('Nouveau nom de fichier (avec ou sans .md).'),
        updateLinks: z.boolean().optional().describe('Mettre à jour les [[wikilinks]] dans le vault (défaut: true).'),
        force: z.boolean().optional().describe('Requis pour renommer une note épinglée (défaut: false).'),
        dryRun: z.boolean().optional().describe('Simule le renommage sans écrire (défaut: false).')
      }
    },
    async ({ relativePath, newName, updateLinks = true, force = false, dryRun = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const src = resolveSafePath(ctx.inboxDir, relativePath);
        const dst = resolveSafePath(ctx.inboxDir, newName);

        if (!fs.existsSync(src.fullPath)) {
          throw new Error(`Note source introuvable dans le sas: ${src.relativePath}`);
        }
        const srcContent = fs.readFileSync(src.fullPath, 'utf-8');
        const srcFm = parseFrontmatter(srcContent);
        const isPinned = (srcFm.data && srcFm.data.pinned === true) || ctx.config.pinnedNoteFilename === src.relativePath;
        if (isPinned && !force) {
          throw new Error(`La note "${src.relativePath}" est épinglée. Utilise nvoke_planning_rollover ou passe force=true pour la renommer.`);
        }
        if (src.fullPath !== dst.fullPath && fs.existsSync(dst.fullPath)) {
          throw new Error(`Un fichier nommé "${dst.relativePath}" existe déjà dans le sas.`);
        }

        const oldBase = path.basename(src.relativePath, '.md');
        const newBase = path.basename(dst.relativePath, '.md');
        let modifiedLinkFiles = [];

        if (!dryRun) {
          fs.renameSync(src.fullPath, dst.fullPath);
          if (ctx.config.pinnedNoteFilename === src.relativePath) {
            const nextCfg = { ...loadConfig(), pinnedNoteFilename: dst.relativePath };
            saveConfig(nextCfg);
          }
          if (updateLinks && oldBase !== newBase) {
            modifiedLinkFiles = updateWikilinksInVault(ctx, oldBase, newBase);
          }
          appendTrashJournal(ctx, 'rename_note', `inbox/${src.relativePath} -> inbox/${dst.relativePath}`);
        }

        return jsonResult({
          success: true,
          dryRun,
          oldPath: src.relativePath,
          newPath: dst.relativePath,
          updatedLinkFiles: modifiedLinkFiles
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 2c: nvoke_delete_note (soft delete -> .nvoke-trash/)
  server.registerTool(
    'nvoke_delete_note',
    {
      description: 'Supprime une note du sas (inbox) en la déplaçant vers la corbeille récupérable .nvoke-trash/ avec motif obligatoire.',
      inputSchema: {
        relativePath: z.string().describe('Nom de la note dans le sas.'),
        reason: z.string().min(2).describe('Motif obligatoire de la suppression (journalisé).'),
        force: z.boolean().optional().describe('Requis pour supprimer une note épinglée (défaut: false).'),
        dryRun: z.boolean().optional().describe('Simule la suppression sans déplacer le fichier (défaut: false).')
      }
    },
    async ({ relativePath, reason, force = false, dryRun = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const src = resolveSafePath(ctx.inboxDir, relativePath);
        if (!fs.existsSync(src.fullPath)) {
          throw new Error(`Note introuvable dans le sas: ${src.relativePath}`);
        }
        const original = fs.readFileSync(src.fullPath, 'utf-8');
        const fm = parseFrontmatter(original);
        const isPinned = (fm.data && fm.data.pinned === true) || ctx.config.pinnedNoteFilename === src.relativePath;
        if (isPinned && !force) {
          throw new Error(`La note "${src.relativePath}" est épinglée. Passe force=true pour la supprimer.`);
        }
        const stamp = `${formatYYYYMMDD().replace(/-/g, '')}_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}`;
        const trashedName = `${stamp}_${path.basename(src.relativePath)}`;
        const trashedPath = path.join(ctx.trashDir, trashedName);

        if (!dryRun) {
          ensureDirSync(ctx.trashDir);
          const withTrashMeta = setFrontmatterFields(original, {
            nvoke_trashed_at: new Date().toISOString(),
            nvoke_trash_reason: reason.trim(),
            nvoke_original_path: `nvoke/${src.relativePath}`
          });
          fs.writeFileSync(trashedPath, withTrashMeta, 'utf-8');
          fs.unlinkSync(src.fullPath);
          appendTrashJournal(ctx, 'delete_note', `inbox/${src.relativePath} -> .nvoke-trash/${trashedName} (raison: ${reason.trim()})`);
        }

        return jsonResult({
          success: true,
          dryRun,
          deletedFrom: src.relativePath,
          trashedName,
          reason: reason.trim()
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 2d: nvoke_restore_note
  server.registerTool(
    'nvoke_restore_note',
    {
      description: 'Restaure une note précédemment supprimée depuis .nvoke-trash/ vers son emplacement d\'origine dans le sas.',
      inputSchema: {
        trashedName: z.string().describe('Nom du fichier dans .nvoke-trash/ (ex: "20261209_153000_quick shots.md").')
      }
    },
    async ({ trashedName }) => {
      try {
        const ctx = getWorkspaceContext();
        const { fullPath: trashFilePath, relativePath: safeTrashName } = resolveSafePath(ctx.trashDir, trashedName);
        if (!fs.existsSync(trashFilePath)) {
          throw new Error(`Fichier introuvable dans la corbeille: ${safeTrashName}`);
        }
        const raw = fs.readFileSync(trashFilePath, 'utf-8');
        const fm = parseFrontmatter(raw);
        const origRel = fm.data && fm.data.nvoke_original_path
          ? String(fm.data.nvoke_original_path).replace(/^nvoke\//, '')
          : safeTrashName.replace(/^\d{8}_\d{6}_/, '');

        const dst = resolveSafePath(ctx.inboxDir, origRel);
        if (fs.existsSync(dst.fullPath)) {
          throw new Error(`Impossible de restaurer : "${dst.relativePath}" existe déjà dans le sas.`);
        }

        const cleanedContent = setFrontmatterFields(raw, {
          nvoke_trashed_at: null,
          nvoke_trash_reason: null,
          nvoke_original_path: null
        });
        ensureDirSync(path.dirname(dst.fullPath));
        fs.writeFileSync(dst.fullPath, cleanedContent, 'utf-8');
        fs.unlinkSync(trashFilePath);
        appendTrashJournal(ctx, 'restore_note', `.nvoke-trash/${safeTrashName} -> inbox/${dst.relativePath}`);

        return jsonResult({
          restored: true,
          trashedName: safeTrashName,
          restoredTo: dst.relativePath
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrades 3 + 9 + Point 4d: nvoke_archive_notes (dryRun default true, confirm compat, protected notes, pendingDirectives guard, verify write)
  server.registerTool(
    'nvoke_archive_notes',
    {
      description: 'Archive une ou plusieurs notes du sas dans archive/YYMMDD_nvoke.md. Par défaut dryRun=true (simulation) ; refuse les notes protégées/épinglées et celles contenant des directives @agent non traitées (sauf includePendingDirectives=true).',
      inputSchema: {
        filenames: z.array(z.string()).min(1).describe('Noms des fichiers du sas à archiver.'),
        targetArchiveFilename: z.string().optional().describe('Nom du fichier d\'archive (défaut: YYMMDD_nvoke.md).'),
        dryRun: z.boolean().optional().describe('Simulation par défaut (true). Passer false pour archiver réellement.'),
        confirm: z.boolean().optional().describe('Alias de confirmation : confirm=true équivaut à dryRun=false.'),
        includePendingDirectives: z.boolean().optional().describe('Autoriser l\'archivage de notes contenant encore des directives @agent (défaut: false).')
      }
    },
    async ({ filenames, targetArchiveFilename, dryRun, confirm, includePendingDirectives = false }) => {
      try {
        const shouldExecute = confirm === true || dryRun === false;
        const effectiveDryRun = !shouldExecute;

        const ctx = getWorkspaceContext();
        const archiveName = targetArchiveFilename && targetArchiveFilename.trim()
          ? targetArchiveFilename.trim()
          : `${formatYYMMDD()}_nvoke.md`;

        const { fullPath: archivePath, relativePath: safeArchiveRel } = resolveSafePath(ctx.archiveDir, archiveName);

        const toArchive = [];
        const protectedNotes = [];
        const pendingDirectives = [];
        const missing = [];

        for (const filename of filenames) {
          const note = ctx.notesService.getNote(filename);
          if (!note) {
            missing.push(filename);
            continue;
          }
          const protectionReason = isProtectedFromArchive(ctx, note.filename, note.content);
          if (protectionReason) {
            protectedNotes.push({ filename: note.filename, reason: protectionReason });
            continue;
          }
          const meta = parseNoteMetadata(note.content);
          if (meta.agentDirectives.length > 0) {
            pendingDirectives.push({
              filename: note.filename,
              directives: meta.agentDirectives
            });
            if (!includePendingDirectives) {
              protectedNotes.push({
                filename: note.filename,
                reason: `${meta.agentDirectives.length} directive(s) @agent non traitée(s) (passe includePendingDirectives=true pour forcer)`
              });
              continue;
            }
          }
          toArchive.push(note);
        }

        if (effectiveDryRun) {
          return jsonResult({
            dryRun: true,
            archiveFile: safeArchiveRel,
            archiveFullPath: archivePath,
            wouldArchive: toArchive.map((n) => ({
              filename: n.filename,
              sizeBytes: Buffer.byteLength(n.content || '', 'utf-8')
            })),
            protectedIgnored: protectedNotes,
            pendingDirectives,
            missing
          });
        }

        ensureDirSync(ctx.archiveDir);
        ensureDirSync(path.dirname(archivePath));

        const chunks = [];
        for (const note of toArchive) {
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
        }

        if (chunks.length > 0) {
          const existing = fs.existsSync(archivePath)
            ? fs.readFileSync(archivePath, 'utf-8').trimEnd()
            : `# Archives Nvoke - ${formatYYMMDD()}`;
          const merged = `${existing}\n\n---\n\n${chunks.join('\n\n---\n\n')}\n`;
          fs.writeFileSync(archivePath, merged, 'utf-8');

          const written = fs.readFileSync(archivePath, 'utf-8');
          for (const note of toArchive) {
            if (!written.includes(`### ${note.title}`)) {
              throw new Error(`Vérification d'écriture échouée pour ${note.filename} : le sas n'a pas été modifié.`);
            }
          }

          for (const note of toArchive) {
            ctx.notesService.deleteNote(note.filename);
          }
        }

        return jsonResult({
          dryRun: false,
          archiveFile: safeArchiveRel,
          archiveFullPath: archivePath,
          archivedCount: toArchive.length,
          archived: toArchive.map((n) => n.filename),
          protectedIgnored: protectedNotes,
          pendingDirectives,
          missing
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Point 4b: nvoke_resolve_directive
  server.registerTool(
    'nvoke_resolve_directive',
    {
      description: 'Supprime uniquement une ligne de directive @agent traitée dans une note du sas (y compris la note de planning épinglée), sans toucher au reste du bloc, et journalise dans .nvoke-trash/directives.md.',
      inputSchema: {
        relativePath: z.string().describe('Nom de la note dans le sas (inbox).'),
        directiveId: z.string().optional().describe('Identifiant stable de la directive (ex: "dir_a1b2c3d4").'),
        text: z.string().optional().describe('Texte exact de la ligne @agent (alternatif à directiveId).'),
        outcome: z.string().min(2).describe('Résumé court de ce qui a été fait pour résoudre la directive.'),
        dryRun: z.boolean().optional().describe('Simule la suppression et renvoie le diff sans écrire (défaut: false).')
      }
    },
    async ({ relativePath, directiveId, text, outcome, dryRun = false }) => {
      try {
        if (!directiveId && !text) {
          throw new Error('Fournis "directiveId" ou "text" pour cibler la directive à résoudre.');
        }
        const ctx = getWorkspaceContext();
        const { fullPath, relativePath: safeRel } = resolveSafePath(ctx.inboxDir, relativePath);
        if (!fs.existsSync(fullPath)) {
          throw new Error(`Note introuvable dans le sas: ${safeRel}`);
        }

        const prevContent = fs.readFileSync(fullPath, 'utf-8');
        const eol = detectLineEnding(prevContent);
        const meta = parseNoteMetadata(prevContent);

        const match = meta.agentDirectives.find((d) => {
          if (directiveId && d.id === directiveId) return true;
          if (text && d.text.trim() === text.trim()) return true;
          return false;
        });

        if (!match) {
          throw new Error(`Directive introuvable (ou déjà résolue) dans ${safeRel}.`);
        }

        const lines = prevContent.split(/\r?\n/);
        const targetLineIdx = match.line - 1;
        if (!/^(@agent|\/agent)\b/i.test((lines[targetLineIdx] || '').trim())) {
          throw new Error(`Sécurité : la ligne ${match.line} n'est pas une directive @agent.`);
        }

        // Remove ONLY the directive line, never leaving an extra blank line
        lines.splice(targetLineIdx, 1);
        const nextContent = lines.join(eol);
        const diff = createUnifiedDiff(safeRel, prevContent, nextContent);

        if (!dryRun) {
          fs.writeFileSync(fullPath, nextContent, 'utf-8');
          appendDirectivesLog(ctx, {
            relativePath: safeRel,
            directiveId: match.id,
            directiveText: match.text,
            outcome: outcome.trim()
          });
        }

        return jsonResult({
          success: true,
          dryRun,
          relativePath: safeRel,
          resolvedDirective: match,
          outcome: outcome.trim(),
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // Upgrade 3 + Points 1, 2, 3, 4c, 9: nvoke_planning_rollover
  server.registerTool(
    'nvoke_planning_rollover',
    {
      description: 'Maintenance quotidienne de la note "AAMMJJ Planning du jour" : renomme (fichier + H1), déplace les blocs complets [x] (y compris lignes de continuation et @agent) vers "Fermés récemment", purge > 2 jours, applique la règle de pin, renvoie pendingDirectives et un diff minimal.',
      inputSchema: {
        date: z.string().optional().describe('Date cible au format YYYY-MM-DD (défaut: aujourd\'hui).'),
        pinPlanning: z.enum(['auto', 'never']).optional().describe('Politique d\'épinglage : "auto" (défaut) épingle si aucune autre note du sas n\'est épinglée ; "never" désactive.'),
        syncFrontMatter: z.boolean().optional().describe('Synchroniser pinned: true en front-matter même si déjà épinglée via le pin natif (défaut: false).'),
        dryRun: z.boolean().optional().describe('Simule les changements et renvoie le rapport + diff sans écrire (défaut: false).')
      }
    },
    async ({ date, pinPlanning = 'auto', syncFrontMatter = false, dryRun = false }) => {
      try {
        const ctx = getWorkspaceContext();
        const targetDate = date ? new Date(`${date}T12:00:00`) : new Date();
        if (Number.isNaN(targetDate.getTime())) {
          throw new Error(`Date invalide: ${date}`);
        }
        const targetYYMMDD = formatYYMMDD(targetDate);
        const targetISO = formatYYYYMMDD(targetDate);
        const desiredFilename = `${targetYYMMDD} Planning du jour.md`;

        const inboxNotes = ctx.notesService.listNotes();
        const planningNotes = inboxNotes
          .filter((n) => DEFAULT_PROTECTED_PATTERN.test(n.filename))
          .sort((a, b) => b.filename.localeCompare(a.filename));

        const activeNote = planningNotes.length > 0
          ? planningNotes[0]
          : {
              filename: desiredFilename,
              content: `# ${targetYYMMDD} Planning du jour\n\n## 📢 Signaux faibles\n\n## ⚡ Quick shots\n\n## 👀 Surveillance\n\n## ✅ Fermés récemment\n`,
              isNew: true
            };

        const pinnedInInbox = [];
        for (const n of inboxNotes) {
          const nFm = parseFrontmatter(n.content);
          const isPinnedNote = (nFm.data && nFm.data.pinned === true) || ctx.config.pinnedNoteFilename === n.filename;
          if (isPinnedNote) {
            pinnedInInbox.push(n.filename);
          }
        }
        const activeFm = parseFrontmatter(activeNote.content);
        const hasFrontMatterPin = Boolean(activeFm.data && activeFm.data.pinned === true);
        const planningAlreadyPinned = !activeNote.isNew && pinnedInInbox.includes(activeNote.filename);
        const otherPinnedNote = pinnedInInbox.find((f) => f !== activeNote.filename) || null;

        let pinDecision = 'disabled';
        let pinnedNote = null;
        let shouldPinNative = false;
        let shouldWriteFrontMatterPin = false;

        if (planningAlreadyPinned) {
          pinDecision = 'kept';
          pinnedNote = desiredFilename;
          shouldPinNative = true;
          shouldWriteFrontMatterPin = Boolean(syncFrontMatter && !hasFrontMatterPin);
        } else if (otherPinnedNote) {
          pinDecision = 'skipped_other_pinned';
          pinnedNote = otherPinnedNote;
        } else if (pinPlanning !== 'never') {
          pinDecision = 'pinned_default';
          pinnedNote = desiredFilename;
          shouldPinNative = true;
          shouldWriteFrontMatterPin = !hasFrontMatterPin;
        }

        const eol = detectLineEnding(activeNote.content);
        const lines = activeNote.content.split(/\r?\n/);

        // Point 1: Update internal H1 "# AAMMJJ Planning du jour" if present
        let titleUpdated = false;
        for (let i = 0; i < lines.length; i++) {
          if (/^#\s+\d{6}\s+Planning du jour\s*$/i.test(lines[i].trim())) {
            const newH1 = `# ${targetYYMMDD} Planning du jour`;
            if (lines[i] !== newH1) {
              lines[i] = newH1;
              titleUpdated = true;
            }
            break;
          }
        }

        const movedToClosed = [];
        const purgedOldClosed = [];
        const duplicates = [];
        const formatWarnings = [];
        const seenBoldTitles = new Map();
        const closedSectionRegex = /^##\s+.*Ferm[ée]s\s+r[ée]cemment/i;

        let closedHeaderIdx = lines.findIndex((l) => closedSectionRegex.test(l.trim()));
        let closedEndIdx = lines.length;
        if (closedHeaderIdx !== -1) {
          for (let i = closedHeaderIdx + 1; i < lines.length; i++) {
            if (/^##\s+/.test(lines[i])) {
              closedEndIdx = i;
              break;
            }
          }
        }
        const isInsideClosed = (idx) => closedHeaderIdx !== -1 && idx > closedHeaderIdx && idx < closedEndIdx;

        // Track frontmatter line range so it's not flagged as orphan
        let fmEndLine = -1;
        if (lines[0] && lines[0].trim() === '---') {
          for (let k = 1; k < lines.length; k++) {
            if (lines[k].trim() === '---') {
              fmEndLine = k;
              break;
            }
          }
        }

        const linesToRemove = new Set();
        const coveredByTaskBlock = new Set();
        const newClosedBlocks = [];

        for (let i = 0; i < lines.length; i++) {
          if (i <= fmEndLine) continue;
          const line = lines[i];
          const taskMatch = line.match(/^-\s+\[([ xX])\]\s+(.+)$/);
          if (!taskMatch) continue;

          // Collect FULL task block: task line + all consecutive non-empty continuation lines
          let blockEnd = i + 1;
          while (blockEnd < lines.length) {
            const t = lines[blockEnd].trim();
            if (t === '' || t === '---' || /^#{1,6}\s+/.test(t) || /^-\s+\[[ xX]\]/.test(t)) {
              break;
            }
            blockEnd++;
          }
          for (let k = i; k < blockEnd; k++) coveredByTaskBlock.add(k);

          const stateChar = taskMatch[1];
          const rest = taskMatch[2];
          const boldMatch = rest.match(/\*\*(.+?)\*\*/);
          const titleKey = (boldMatch ? boldMatch[1] : rest).trim().toLowerCase();
          const hasQuote = i + 1 < blockEnd && lines[i + 1].trim().startsWith('>');

          if (!isInsideClosed(i)) {
            if (seenBoldTitles.has(titleKey)) {
              duplicates.push({ title: boldMatch ? boldMatch[1] : rest, lines: [seenBoldTitles.get(titleKey), i + 1] });
            } else {
              seenBoldTitles.set(titleKey, i + 1);
            }
            if (!hasQuote) {
              formatWarnings.push({ line: i + 1, title: titleKey, issue: 'Ligne de commentaire `>` manquante sous la tâche.' });
            }
          }

          if (stateChar.toLowerCase() === 'x') {
            if (isInsideClosed(i)) {
              const closedDateMatch = line.match(/\(ferm[ée]\s+le\s+(\d{4}-\d{2}-\d{2})\)/i);
              if (closedDateMatch) {
                const closedMs = new Date(`${closedDateMatch[1]}T12:00:00`).getTime();
                const diffDays = (targetDate.getTime() - closedMs) / (1000 * 60 * 60 * 24);
                if (diffDays > 2) {
                  purgedOldClosed.push({ title: titleKey, closedOn: closedDateMatch[1] });
                  for (let k = i; k < blockEnd; k++) linesToRemove.add(k);
                }
              }
            } else {
              movedToClosed.push({ title: titleKey, line: i + 1 });
              const blockLines = lines.slice(i, blockEnd);
              blockLines[0] = blockLines[0].includes('(fermé le')
                ? blockLines[0]
                : `${blockLines[0]} (fermé le ${targetISO})`;
              newClosedBlocks.push(blockLines.join(eol));
              for (let k = i; k < blockEnd; k++) linesToRemove.add(k);
            }
          }

          i = blockEnd - 1;
        }

        // Flag orphan non-empty lines inside task sections (not headers, not separators, not task blocks)
        let seenAnySection = false;
        for (let i = fmEndLine + 1; i < lines.length; i++) {
          const t = lines[i].trim();
          if (t === '' || t === '---') continue;
          if (/^#{1,6}\s+/.test(t)) {
            seenAnySection = true;
            continue;
          }
          if (seenAnySection && !coveredByTaskBlock.has(i) && !t.startsWith('>')) {
            formatWarnings.push({
              line: i + 1,
              text: t.slice(0, 80),
              issue: 'Ligne non vide hors de tout bloc de tâche.'
            });
          }
        }

        const rebuiltLines = [];
        for (let i = 0; i < lines.length; i++) {
          if (linesToRemove.has(i)) {
            if (i + 1 < lines.length && lines[i + 1].trim() === '' && !linesToRemove.has(i + 1)) {
              linesToRemove.add(i + 1);
            }
            continue;
          }
          rebuiltLines.push(lines[i]);
        }

        let nextContent = rebuiltLines.join(eol);
        if (newClosedBlocks.length > 0) {
          const closedIdxInRebuilt = rebuiltLines.findIndex((l) => closedSectionRegex.test(l.trim()));
          const insertText = newClosedBlocks.join(`${eol}${eol}`);
          if (closedIdxInRebuilt !== -1) {
            rebuiltLines.splice(closedIdxInRebuilt + 1, 0, '', ...insertText.split(eol));
            nextContent = rebuiltLines.join(eol);
          } else {
            nextContent = `${nextContent.trimEnd()}${eol}${eol}## ✅ Fermés récemment${eol}${eol}${insertText}${eol}`;
          }
        }

        let frontMatterSynced = false;
        if (shouldWriteFrontMatterPin) {
          nextContent = setFrontmatterFields(nextContent, { pinned: true });
          frontMatterSynced = true;
        }

        const renamed = !activeNote.isNew && activeNote.filename !== desiredFilename;
        const diff = createUnifiedDiff(desiredFilename, activeNote.isNew ? '' : activeNote.content, nextContent);
        const pendingDirectives = parseNoteMetadata(nextContent).agentDirectives;

        if (!dryRun) {
          const dst = resolveSafePath(ctx.inboxDir, desiredFilename);
          if (renamed && fs.existsSync(dst.fullPath)) {
            throw new Error(`Impossible de renommer : "${desiredFilename}" existe déjà.`);
          }
          fs.writeFileSync(dst.fullPath, nextContent, 'utf-8');
          if (renamed) {
            fs.unlinkSync(path.join(ctx.inboxDir, activeNote.filename));
          }
          if (shouldPinNative) {
            const cfg = loadConfig();
            if (cfg.pinnedNoteFilename !== desiredFilename) {
              cfg.pinnedNoteFilename = desiredFilename;
              saveConfig(cfg);
            }
          }
        }

        return jsonResult({
          success: true,
          dryRun,
          created: Boolean(activeNote.isNew),
          sourceFilename: activeNote.filename,
          targetFilename: desiredFilename,
          renamed,
          titleUpdated,
          pinDecision,
          pinnedNote,
          frontMatterSynced,
          movedToClosed,
          purgedOldClosed,
          duplicates,
          formatWarnings,
          pendingDirectives,
          diff
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}

module.exports = {
  registerEditTools,
  applyContentEdit,
  isProtectedFromArchive
};
