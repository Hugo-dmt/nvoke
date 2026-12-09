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
      { name: 'nvoke_get_workspace_info', description: 'Configuration active de Nvoke et compteurs de notes' },
      { name: 'nvoke_get_context', description: 'Lit profile.md, people.md et glossary.md' },
      { name: 'nvoke_update_context', description: 'Met à jour profile.md, people.md ou glossary.md (append, patch, replace)' },
      { name: 'nvoke_list_inbox', description: 'Liste les notes du sas Nvoke avec tags, @agent et todos' },
      { name: 'nvoke_read_note', description: 'Lit une note dans inbox, topics, meetings, context ou archive' },
      { name: 'nvoke_search', description: 'Recherche par mot-clé et/ou #tag dans l\'espace Nvoke' },
      { name: 'nvoke_get_agenda', description: 'Récupère les réunions du jour et de la semaine (.ics)' },
      { name: 'nvoke_create_note', description: 'Crée une nouvelle note dans le sas Nvoke' },
      { name: 'nvoke_upsert_topic', description: 'Crée ou enrichit une fiche dans topics/' },
      { name: 'nvoke_upsert_meeting', description: 'Ajoute une séance datée dans meetings/' },
      { name: 'nvoke_archive_notes', description: 'Archive les notes traitées dans archive/YYMMDD_nvoke.md' },
      { name: 'nvoke_save_artifact', description: 'Enregistre un artefact (ex: daily_dashboard.html) dans artefacts/' }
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
