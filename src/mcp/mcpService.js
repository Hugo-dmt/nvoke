'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { ensureDirSync } = require('../config');

const CONTEXT_TEMPLATES = {
  'profile.md': `# Profil, Outils & Préférences I.A.

> Ce fichier est la mémoire de collaboration entre toi et ton I.A. (rôle, outils connectés, préférences de format et rituels).

## Mon rôle & Priorités
- **Poste / Activité** : *(à compléter via le prompt "Config Nvoke")*
- **Équipe / Organisation** : *(à compléter)*
- **Priorités du moment** : *(Ex : Lancement V2, recrutement, refonte...)*

## Outils & Écosystème connectés
- **Calendrier** : *(Ex : Outlook .ics via Nvoke / Google Calendar)*
- **Gestion de tâches** : *(Ex : Asana, Jira, Linear, Todoist, ou uniquement Nvoke)*
- **Autres outils utiles** : *(Ex : Obsidian, Notion, Slack, Teams, GitHub...)*

## Règles de collaboration I.A.
- **Ton & style** : Direct, structuré, concis.
- **Format du briefing du matin** : Dashboard HTML généré dans \`artefacts/daily_dashboard.html\` (avec lien/chemin à ouvrir dans le navigateur) + résumé incisif dans le chat.
- **Zéro intuition** : Toujours citer la note source exacte et poser des questions de désambiguïsation avant de classer un sigle, nom ou projet inconnu.
- **Validation avant écriture** : Toujours proposer le plan de triage et attendre confirmation avant d'archiver des notes.
`,
  'people.md': `# Annuaire (People)

> Référentiel des personnes mentionnées dans tes notes (rôle, équipe, contexte) pour éviter toute confusion.

| Nom / Prénom | Rôle | Équipe / Organisation | Contexte |
|---|---|---|---|
| *(Ex : Marie Dupont)* | *(Product Manager)* | *(Produit)* | *(Référente roadmap)* |
`,
  'glossary.md': `# Glossaire & Acronymes

> Sigles internes, noms de projets et vocabulaire métier utilisés dans tes notes.

| Terme / Sigle | Signification | Notes |
|---|---|---|
| *(Ex : QBR)* | *(Quarterly Business Review)* | *(Point trimestriel)* |
`
};

const WORKSPACE_GUIDE_TEMPLATE = `# Espace Nvoke (Second Brain)

Cet espace est organisé en 6 dossiers standards en pur Markdown/HTML (lisible dans l'Explorateur, VS Code ou en l'ouvrant comme coffre dans **Obsidian**) :

- \`nvoke/\` : **Inbox (Zone chaude)** — Tes notes rapides et images capturées dans Nvoke (\`Ctrl+Alt+N\`).
- \`topics/\` : **Projets & Sujets** — Fiches durables et suivis de chantiers.
- \`meetings/\` : **Réunions** — Journaux continus de tes réunions récurrentes (liés aux \`$Reunion\`).
- \`context/\` : **Contexte stable** — \`profile.md\`, \`people.md\` et \`glossary.md\` lus par ton I.A. pour éviter les hallucinations.
- \`artefacts/\` : **Artefacts & Dashboards** — Dashboard journalier (\`daily_dashboard.html\`) et livrables visuels générés par ton I.A.
- \`archive/\` : **Archives (Zone froide)** — Notes inbox traitées et consolidées par date (\`YYMMDD_nvoke.md\`).
`;

const SETUP_NVOKE_PROMPT = `Config Nvoke — Initialise ma collaboration avec mon espace Nvoke via le serveur MCP \`nvoke\`.

1. **Vérifie la connexion MCP** : appelle \`nvoke_get_workspace_info\` et \`nvoke_get_context\` pour confirmer que tu accèdes bien à mes dossiers (\`nvoke\`, \`topics\`, \`meetings\`, \`context\`, \`artefacts\`, \`archive\`) et à mon agenda si configuré.
2. **Analyse ce qui existe déjà (important)** : si \`profile.md\`, \`people.md\` ou \`glossary.md\` contiennent déjà des informations, **ne me ré-interroge pas sur ce qui y figure déjà**. Pose uniquement des questions sur ce qui manque ou mérite d'être précisé.
3. **Interview de prise de contexte (rapide et guidée)** : pose-moi des questions claires en 2-3 étapes max (sans m'assommer) sur les éléments manquants :
   - Mon rôle, mon équipe et mes 2-3 priorités/projets actuels.
   - Mon écosystème d'outils (Outlook/Google Calendar, Asana/Jira/Linear, Slack/Teams, Obsidian...) et lesquels tu pourrais utiliser ou croiser avec Nvoke.
   - Mes préférences de collaboration (ton, tutoiement/vouvoiement, dashboard visuel le matin, niveau de détail).
   - Quelques personnes clés et sigles/acronymes internes pour amorcer ou compléter mon annuaire et mon glossaire.
4. **Mémorise durablement dans mes fichiers Markdown** : mets à jour \`context/profile.md\`, \`context/people.md\` et \`context/glossary.md\` via \`nvoke_update_context\` (utilise \`mode: "patch"\` ou \`"append"\` si le fichier est déjà rempli pour ne rien écraser).
5. **Guide-moi sur les bonnes pratiques** : termine en me proposant 3 à 4 habitudes concrètes adaptées à mon contexte :
   - **\`@agent\`** : instruction directe pour toi (ex: \`@agent résume cette réu\`), distincte d'une mention personne \`@Trigramme\`.
   - **\`$Reunion\`** : tag calendrier pour rattacher une note à sa réunion (\`meetings/\`).
   - **\`#tags\`** par priorité/sujet (\`topics/\`) et \`#done\` pour solder des tâches.
   - Rituel du matin (\`briefing\` → \`artefacts/daily_dashboard.html\`) et review de fin de journée (\`daily_review\`).`;

function sanitizeSubfolder(name, fallback) {
  const cleaned = String(name || '').trim().replace(/^[/\\]+|[/\\]+$/g, '');
  return cleaned || fallback;
}

function resolveInsideRoot(resolvedRoot, subPath) {
  const resolved = path.resolve(resolvedRoot, subPath);
  if (!resolved.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Chemin de sous-dossier invalide : ${subPath}`);
  }
  return resolved;
}

/**
 * Crée l'arborescence standardisée 5 dossiers + templates context/ sans jamais écraser l'existant.
 */
function scaffoldSecondBrainWorkspace({
  rootDir,
  topicsFolder = 'topics',
  meetingsFolder = 'meetings',
  contextFolder = 'context',
  artifactsFolder = 'artefacts',
  archiveFolder = 'archive'
} = {}) {
  if (!rootDir || !String(rootDir).trim()) {
    return { ok: false, error: 'Aucun dossier racine spécifié' };
  }

  const resolvedBase = path.resolve(String(rootDir).trim());
  const cleanTopics = sanitizeSubfolder(topicsFolder, 'topics');
  const cleanMeetings = sanitizeSubfolder(meetingsFolder, 'meetings');
  const cleanContext = sanitizeSubfolder(contextFolder, 'context');
  const cleanArtifacts = sanitizeSubfolder(artifactsFolder, 'artefacts');
  const cleanArchive = sanitizeSubfolder(archiveFolder, 'archive');

  let resolvedTopics;
  let resolvedMeetings;
  let resolvedContext;
  let resolvedArtifacts;
  let resolvedArchive;

  try {
    resolvedTopics = resolveInsideRoot(resolvedBase, cleanTopics);
    resolvedMeetings = resolveInsideRoot(resolvedBase, cleanMeetings);
    resolvedContext = resolveInsideRoot(resolvedBase, cleanContext);
    resolvedArtifacts = resolveInsideRoot(resolvedBase, cleanArtifacts);
    resolvedArchive = resolveInsideRoot(resolvedBase, cleanArchive);
  } catch (err) {
    return { ok: false, error: err.message };
  }

  ensureDirSync(resolvedBase);
  ensureDirSync(path.join(resolvedBase, 'nvoke'));
  ensureDirSync(path.join(resolvedBase, 'nvoke', 'images'));
  ensureDirSync(resolvedTopics);
  ensureDirSync(resolvedMeetings);
  ensureDirSync(resolvedContext);
  ensureDirSync(resolvedArtifacts);
  ensureDirSync(resolvedArchive);

  const createdFiles = [];
  for (const [filename, template] of Object.entries(CONTEXT_TEMPLATES)) {
    const targetPath = path.join(resolvedContext, filename);
    if (!fs.existsSync(targetPath)) {
      fs.writeFileSync(targetPath, template, 'utf-8');
      createdFiles.push(path.join(cleanContext, filename));
    }
  }

  const guidePath = path.join(resolvedBase, '_nvoke_guide.md');
  if (!fs.existsSync(guidePath)) {
    fs.writeFileSync(guidePath, WORKSPACE_GUIDE_TEMPLATE, 'utf-8');
    createdFiles.push('_nvoke_guide.md');
  }

  return {
    ok: true,
    rootDir: resolvedBase,
    topicsFolder: cleanTopics,
    meetingsFolder: cleanMeetings,
    contextFolder: cleanContext,
    artifactsFolder: cleanArtifacts,
    archiveFolder: cleanArchive,
    createdFiles
  };
}

/**
 * Construit la commande MCP adaptée au mode dev (node) ou packagé (Electron ELECTRON_RUN_AS_NODE=1).
 */
function getMcpServerEntry({ isPackaged = false, execPath = process.execPath, resourcesPath = process.resourcesPath } = {}) {
  if (isPackaged) {
    const serverScript = path.join(resourcesPath, 'app.asar', 'src', 'mcp', 'server.js');
    return {
      command: execPath,
      args: [serverScript],
      env: {
        ELECTRON_RUN_AS_NODE: '1'
      }
    };
  }

  const devServerScript = path.resolve(__dirname, 'server.js');
  return {
    command: 'node',
    args: [devServerScript]
  };
}

function resolveClaudeDesktopPaths(home, appData) {
  const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const packagesDir = path.join(localAppData, 'Packages');

  // Detect Windows Store / MSIX version of Claude Desktop (Claude_*)
  if (fs.existsSync(packagesDir)) {
    try {
      const claudePkg = fs.readdirSync(packagesDir).find((name) => /^Claude_/i.test(name));
      if (claudePkg) {
        const msixClaudeDir = path.join(packagesDir, claudePkg, 'LocalCache', 'Roaming', 'Claude');
        if (fs.existsSync(msixClaudeDir)) {
          return {
            detectDir: msixClaudeDir,
            configPath: path.join(msixClaudeDir, 'claude_desktop_config.json')
          };
        }
      }
    } catch {
      // Fallback to standard AppData path
    }
  }

  return {
    detectDir: path.join(appData, 'Claude'),
    configPath: path.join(appData, 'Claude', 'claude_desktop_config.json')
  };
}

function getKnownClients() {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const claudePaths = resolveClaudeDesktopPaths(home, appData);

  return [
    {
      id: 'claude-desktop',
      name: 'Claude Desktop',
      detectDir: claudePaths.detectDir,
      configPath: claudePaths.configPath
    },
    {
      id: 'cursor',
      name: 'Cursor',
      detectDir: path.join(home, '.cursor'),
      configPath: path.join(home, '.cursor', 'mcp.json')
    },
    {
      id: 'antigravity',
      name: 'Antigravity',
      detectDir: path.join(home, '.gemini', 'antigravity'),
      configPath: path.join(home, '.gemini', 'antigravity', 'mcp_config.json')
    },
    {
      id: 'windsurf',
      name: 'Windsurf',
      detectDir: path.join(home, '.codeium', 'windsurf'),
      configPath: path.join(home, '.codeium', 'windsurf', 'mcp_config.json')
    }
  ];
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) return {};
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function detectAiClients(runtimeOpts = {}) {
  const entry = getMcpServerEntry(runtimeOpts);
  const clients = getKnownClients().map((client) => {
    const detected = fs.existsSync(client.detectDir);
    const parsed = readJsonSafe(client.configPath);
    const connected = Boolean(parsed && parsed.mcpServers && parsed.mcpServers.nvoke);
    return {
      id: client.id,
      name: client.name,
      configPath: client.configPath,
      detected,
      connected
    };
  });

  return {
    serverEntry: entry,
    snippetJson: JSON.stringify({ mcpServers: { nvoke: entry } }, null, 2),
    setupPrompt: SETUP_NVOKE_PROMPT,
    clients
  };
}

function installMcpForClient(clientId, runtimeOpts = {}) {
  const client = getKnownClients().find((c) => c.id === clientId);
  if (!client) {
    return { ok: false, error: `Client IA inconnu : ${clientId}` };
  }

  try {
    ensureDirSync(path.dirname(client.configPath));

    let data = {};
    if (fs.existsSync(client.configPath)) {
      const raw = fs.readFileSync(client.configPath, 'utf-8');
      if (raw.trim()) {
        data = JSON.parse(raw);
      }
      // Backup before writing
      fs.copyFileSync(client.configPath, `${client.configPath}.nvoke.bak`);
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      data = {};
    }
    if (!data.mcpServers || typeof data.mcpServers !== 'object' || Array.isArray(data.mcpServers)) {
      data.mcpServers = {};
    }

    data.mcpServers.nvoke = getMcpServerEntry(runtimeOpts);
    fs.writeFileSync(client.configPath, JSON.stringify(data, null, 2), 'utf-8');

    return {
      ok: true,
      clientId: client.id,
      clientName: client.name,
      configPath: client.configPath,
      connected: true
    };
  } catch (err) {
    return {
      ok: false,
      error: `Impossible de mettre à jour ${client.name} : ${err.message}`
    };
  }
}

function uninstallMcpForClient(clientId) {
  const client = getKnownClients().find((c) => c.id === clientId);
  if (!client) {
    return { ok: false, error: `Client IA inconnu : ${clientId}` };
  }

  try {
    if (!fs.existsSync(client.configPath)) {
      return { ok: true, clientId: client.id, connected: false };
    }

    const raw = fs.readFileSync(client.configPath, 'utf-8');
    const data = raw.trim() ? JSON.parse(raw) : {};
    if (data && data.mcpServers && data.mcpServers.nvoke) {
      fs.copyFileSync(client.configPath, `${client.configPath}.nvoke.bak`);
      delete data.mcpServers.nvoke;
      fs.writeFileSync(client.configPath, JSON.stringify(data, null, 2), 'utf-8');
    }

    return {
      ok: true,
      clientId: client.id,
      clientName: client.name,
      configPath: client.configPath,
      connected: false
    };
  } catch (err) {
    return {
      ok: false,
      error: `Impossible de déconnecter ${client.name} : ${err.message}`
    };
  }
}

module.exports = {
  SETUP_NVOKE_PROMPT,
  scaffoldSecondBrainWorkspace,
  getMcpServerEntry,
  detectAiClients,
  installMcpForClient,
  uninstallMcpForClient
};
