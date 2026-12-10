'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const pkg = require(path.join(ROOT, 'package.json'));

async function buildMcpb() {
  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nvoke-mcpb-'));
  const serverDir = path.join(stageDir, 'server');
  fs.mkdirSync(serverDir, { recursive: true });

  console.log('[build:mcpb] Bundling src/mcp/server.js...');
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'mcp', 'server.js')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    outfile: path.join(serverDir, 'index.js'),
    logLevel: 'info'
  });

  const manifest = {
    manifest_version: '0.3',
    name: 'nvoke',
    display_name: 'Nvoke Second Brain',
    version: pkg.version || '1.0.0',
    description: 'Connecte Claude à ton espace Nvoke (inbox, topics, meetings, context, artefacts, archive) et à ton agenda Outlook.',
    author: {
      name: pkg.author || 'Hugo'
    },
    server: {
      type: 'node',
      entry_point: 'server/index.js',
      mcp_config: {
        command: 'node',
        args: ['${__dirname}/server/index.js']
      }
    },
    tools: [
      { name: 'nvoke_get_workspace_info', description: 'Configuration active de Nvoke, note épinglée et compteurs par dossier' },
      { name: 'nvoke_get_context', description: 'Lit profile.md, people.md, glossary.md et les fichiers de context/' },
      { name: 'nvoke_update_context', description: 'Met à jour context/ (append, patch, replace)' },
      { name: 'nvoke_list_inbox', description: 'Liste les notes du sas (tags, tâches, @agent, pinned)' },
      { name: 'nvoke_list_notes', description: 'Liste topics, meetings, archive ou context (filtres prefix, modifiedSince, onlyPinned)' },
      { name: 'nvoke_read_note', description: 'Lit une note complète, une section précise ou son outline' },
      { name: 'nvoke_search', description: 'Recherche par mot-clé/#tag (filtres modifiedSince et inSection)' },
      { name: 'nvoke_get_agenda', description: 'Réunions du jour/semaine ou plage from/to avec participants (.ics)' },
      { name: 'nvoke_create_note', description: 'Crée une note dans le sas Nvoke (protège les notes épinglées)' },
      { name: 'nvoke_update_note', description: 'Modifie une note du sas (patch, append, prepend, replace, dryRun)' },
      { name: 'nvoke_rename_note', description: 'Renomme une note du sas et met à jour les [[wikilinks]]' },
      { name: 'nvoke_delete_note', description: 'Déplace une note du sas dans la corbeille .nvoke-trash/' },
      { name: 'nvoke_restore_note', description: 'Restaure une note depuis .nvoke-trash/' },
      { name: 'nvoke_archive_notes', description: 'Archive le sas avec dryRun par défaut, protection notes épinglées/keep/directives @agent et vérification' },
      { name: 'nvoke_resolve_directive', description: 'Supprime une directive @agent traitée dans le sas (y compris note épinglée) et journalise dans .nvoke-trash/directives.md' },
      { name: 'nvoke_planning_rollover', description: 'Rollover quotidien de la note Planning du jour (blocs complets, H1, pin, pendingDirectives, diff minimal)' },
      { name: 'nvoke_upsert_topic', description: 'Crée/modifie un topic (patch, insert_after/before, replace_section, dryRun, diff)' },
      { name: 'nvoke_append_enrichment', description: 'Enrichit un topic avec déduplication des sources/surveillances et front-matter' },
      { name: 'nvoke_get_enrichment_state', description: 'État d\'enrichissement de tous les topics par ancienneté' },
      { name: 'nvoke_get_watches', description: 'Agrège les surveillances en cours (owner, since, waitingDays)' },
      { name: 'nvoke_upsert_meeting', description: 'Ajoute/modifie une entrée datée de réunion (idempotent, patch, dryRun)' },
      { name: 'nvoke_list_meeting_entries', description: 'Liste les entrées datées d\'un journal de réunion' },
      { name: 'nvoke_list_tags', description: 'Référentiel des #tags du vault (excludeNumeric par défaut)' },
      { name: 'nvoke_suggest_tags', description: 'Suggère jusqu\'à 3 #tags existants pertinents' },
      { name: 'nvoke_resolve_trigram', description: 'Résout un trigramme selon people.md et détecte les collisions' },
      { name: 'nvoke_lint_people', description: 'Audite context/people.md (doublons, casse, manquants)' },
      { name: 'nvoke_lint_trigrams_in_notes', description: 'Audite les @trigrammes dans les notes (filtre le bruit)' },
      { name: 'nvoke_pin_note', description: 'Épingle/désépingle une note (front-matter + synchro Nvoke)' },
      { name: 'nvoke_get_dashboard_template', description: 'Renvoie le gabarit HTML paramétré du dashboard quotidien' },
      { name: 'nvoke_set_dashboard_template', description: 'Met à jour le gabarit du dashboard avec backup et validation' },
      { name: 'nvoke_save_artifact', description: 'Enregistre un artefact dans artefacts/ avec keepHistory pour daily_dashboard.html' }
    ]
  };

  fs.writeFileSync(path.join(stageDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');

  const assetsOut = path.join(ROOT, 'assets', 'nvoke.mcpb');
  const distDir = path.join(ROOT, 'dist');
  const distOut = path.join(distDir, 'nvoke.mcpb');

  fs.mkdirSync(path.dirname(assetsOut), { recursive: true });
  fs.mkdirSync(distDir, { recursive: true });

  if (fs.existsSync(assetsOut)) fs.unlinkSync(assetsOut);
  if (fs.existsSync(distOut)) fs.unlinkSync(distOut);

  // Use .NET ZipFile with POSIX '/' separators (required by Claude Desktop / Linux)
  const psScript = [
    'Add-Type -AssemblyName System.IO.Compression',
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `$src = '${stageDir.replace(/'/g, "''")}'`,
    `$dst = '${assetsOut.replace(/'/g, "''")}'`,
    '$zip = [System.IO.Compression.ZipFile]::Open($dst, [System.IO.Compression.ZipArchiveMode]::Create)',
    'Get-ChildItem -Path $src -Recurse -File | ForEach-Object {',
    "  $rel = $_.FullName.Substring($src.Length + 1).Replace('\\', '/')",
    '  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null',
    '}',
    '$zip.Dispose()'
  ].join('; ');

  execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
  fs.copyFileSync(assetsOut, distOut);

  fs.rmSync(stageDir, { recursive: true, force: true });
  console.log(`[build:mcpb] Generated:\n  - ${assetsOut}\n  - ${distOut}`);
}

buildMcpb().catch((err) => {
  console.error('[build:mcpb] Failed:', err);
  process.exit(1);
});
