// Nvoke - Settings Panel, AI Second Brain Skills Generator, Window Lock, Updates & Onboarding

import { dom, state, joinSubpath, setStatus } from './state.js';

let currentConsultTab = 'skill';
let currentReviewTab = 'skill';
let pendingAiFoldersConfigured = false;
let pendingAiFoldersToCreate = null; // { rootDir, topicsFolder, archiveFolder } if user clicked "Créer les dossiers"

function getSanitizedPaths() {
  const vault = (dom.obsidianVaultInput && dom.obsidianVaultInput.value.trim()) || 'C:\\Chemin\\Vers\\VotreSecondBrain';
  const nvoke = joinSubpath(vault, 'nvoke');
  const projects = (dom.obsidianProjectsInput && dom.obsidianProjectsInput.value.trim()) || 'nvoke_topics';
  const archives = (dom.obsidianArchivesInput && dom.obsidianArchivesInput.value.trim()) || 'nvoke_archive';
  const calUrl = (dom.calendarIcsUrlInput && dom.calendarIcsUrlInput.value.trim()) || '';
  return { vault, nvoke, projects, archives, calUrl };
}

export function generateConsultationContent(tab) {
  const { vault, nvoke, projects, archives, calUrl } = getSanitizedPaths();

  if (tab === 'skill') {
    return `---
name: notes-consultation
description: Expert de consultation du Second Brain (Obsidian ou tout éditeur Markdown) et de l'inbox Nvoke. Interroge les notes récentes, le sas nvoke, les flux projets, prépare les réunions et synthétise les informations clés sans aucune intuition.
---

# 🧭 Skill : Consultation du Second Brain & Préparation de Réunions

Ce skill est le **cockpit avant-réunion** et le **moteur de recherche intelligent** de ton Second Brain (\`${vault}\`).
Il analyse les notes à la volée créées dans Nvoke (\`${nvoke}\`), les dossiers sujets/projets dans \`${projects}/\`, et les archives dans \`${archives}/\`.

---

## 🎯 Règles d'Or & Conventions Strictes

1. **CANEVAS UNIVERSEL EN 4 BLOCS POUR LES RÉUNIONS** :
   Toute préparation de réunion doit restituer une synthèse visuelle épurée et hiérarchisée :
   - **🎯 Bloc 1 : Le Top-of-Mind & Jalons Clés** (urgences, deadlines critiques, livrables prêts à dégainer).
   - **⚡ Bloc 2 : La Matrice d'Arbitrage (🟢 vs 🟡)** : séparation nette de ce qui roule (🟢 one-liners de réassurance) et de ce qui coince (🟡 nœud du problème + question exacte à trancher).
   - **❓ Bloc 3 : Les "Must-Ask"** (questions ouvertes indispensables à poser avant de quitter la réunion).
   - **📢 Bloc 4 : Signaux Faibles & Alertes** (communications passives, points de vigilance, climat, charge d'équipe).

2. **ZÉRO INTUITION / CITATION SYSTÉMATIQUE DES SOURCES** :
   Ne jamais inventer une décision passée. Toute affirmation doit citer sa note source exacte et sa date (ex: \`[[${projects}/MonProjet/00_flow.md]]\` ou \`[[${archives}/YYMMDD_nvoke.md]]\`).

---

## ⚡ Les 3 Modes Opératoires

### Mode 1 : Programme de la Journée (« Programme du jour » ou « Points chauds »)
- Scanner les notes non traitées dans \`${nvoke}/\` pour identifier les sujets en attente.
${calUrl ? `- Si le calendrier Outlook est connecté (${calUrl}), croiser les créneaux avec les notes de réunion.` : `- Identifier les réunions du jour mentionnées dans les notes récentes ou demandées par l'utilisateur.`}
- Restituer la chronologie, 1-2 points chauds par meeting, et les todos prioritaires en suspens.

### Mode 2 : Préparation de Réunion (« Prépare mon point avec X » ou « Je pars en réu »)
- Localiser la note longue continue de la réunion dans \`${projects}/\` ou les archives.
- Extraire l'historique chronologique des décisions passées et les points à trancher.
- Restituer la feuille de route tactique selon le canevas en 4 Blocs (🎯, 🟢/🟡, ❓, 📢).

### Mode 3 : Recherche & Synthèse (« Qu'est-ce qu'on a décidé sur X ? »)
- Scanner transversalement les dossiers \`${projects}/\`, \`${nvoke}/\` et \`${archives}/\`.
- Restituer les faits actés, les arbitrages en cours et les personnes impliquées.
`;
  }

  return `Tu es mon assistant personnel d'intelligence et de consultation pour mon Second Brain Obsidian et mon application de prise de notes rapides Nvoke.

## Emplacements de mon coffre Obsidian :
- Racine du Vault : ${vault}
- Sas de notes rapides Nvoke : ${nvoke}
- Dossier des projets & notes longues : ${projects}/
- Dossier d'archivage quotidien : ${archives}/
${calUrl ? `- Flux calendrier Outlook (.ics) : ${calUrl}` : ''}

## Tes 3 missions principales :
1. **Cockpit du matin & Priorités** : Quand je te demande mon programme ou mes priorités du jour, scanne mon sas Nvoke (\`${nvoke}\`) et mes notes de projets pour faire ressortir mes 2-3 urgences et sujets chauds.
2. **Préparation tactique de réunion** : Quand je te dis que je prépare un point ou une réunion, structure systématiquement ta réponse selon ce canevas en 4 blocs incisifs :
   - 🎯 **Bloc 1 : Le Top-of-Mind & Jalons clés** (dossiers brûlants, livrables prêts)
   - ⚡ **Bloc 2 : La Matrice d'Arbitrage** (🟢 Ce qui roule pour info vs 🟡 Ce qui coince à trancher fermement)
   - ❓ **Bloc 3 : Les "Must-Ask"** (questions ouvertes indispensables à poser avant de sortir)
   - 📢 **Bloc 4 : Signaux faibles & Alertes** (risques, climat, points de vigilance)
3. **Recherche sans intuition** : Cite toujours la note Obsidian exacte et sa date. Ne devine jamais un fait non consigné.`;
}

export function generateReviewContent(tab) {
  const { vault, nvoke, projects, archives } = getSanitizedPaths();

  if (tab === 'skill') {
    return `---
name: notes-review
description: Orchestrateur quotidien du Second Brain Obsidian et de Nvoke. Analyse le sas nvoke, consolide les flux de projets, valide les todos et fusionne les notes traitées dans les archives quotidiennes.
---

# 🧠 Skill : Orchestration Quotidienne du Second Brain (Review & Triage)

Ce skill régit le rituel de review quotidienne, de synchronisation et de consolidation entre l'application de prise de notes rapides **Nvoke** (\`${nvoke}\`) et le coffre **Obsidian** (\`${vault}\`).

---

## 🎯 Règles d'Or & Conventions Strictes

1. **ZÉRO ACCENT DANS LES NOMS DE FICHIERS ET DOSSIERS** :
   Tous les fichiers et dossiers créés respectent l'ASCII pur sans accents (\`References\`, \`01_Projets\`, \`261030 Reunion.md\`). Le texte interne des notes conserve ses accents normaux.

2. **ZÉRO INTUITION / CONFIRMATION SYSTÉMATIQUE** :
   Ne jamais inventer la signification d'un sigle, d'un acronyme ou d'un nom de contact inconnu. En cas de doute, demander confirmation à l'utilisateur.

3. **RÈGLE DU JOURNAL CONTINU POUR LES RÉUNIONS RÉCURRENTES** :
   Chaque réunion récurrente possède une note longue continue dans \`${projects}/\` ou \`Reunions/\`. À chaque review, le contenu de la note Nvoke est injecté sous l'en-tête de date normé : \`## YYMMDD - Ordre du jour & Relevé de décisions\`.

4. **TRAITEMENT PRIORITAIRE DES COMMANDES \`@agent\`** :
   Toute ligne commençant par \`@agent\` (insérée via \`/agent\` dans Nvoke) constitue une instruction directe ou une question adressée à l'agent. Lors du run de review, l'agent **doit obligatoirement s'arrêter dessus**, exécuter la demande ou engager la discussion en chat avant d'archiver la note.

---

## 🔄 Le Workflow de Review en 5 Étapes

1. **Scan du sas \`${nvoke}/\`** :
   - Lister toutes les notes \`.md\` présentes.
   - Repérer en priorité les lignes \`@agent\` (instructions directes pour l'agent).
   - Identifier les tâches ouvertes (\`- [ ]\`) et terminées (\`- [x]\`).

2. **Consolidation dans le Second Brain (\`${projects}/\`)** :
   - Pour chaque note liée à un projet existant ou mentionnant un chantier :
     - Si le projet possède une note de flux (ex: \`00_flow.md\`), injecter les décisions et jalons clés.
     - Si c'est un nouveau projet, proposer la création du dossier sous \`${projects}/<Nom_Projet>/\`.

3. **Rapprochement & Traitement des Todos** :
   - Présenter le tableau des actions ouvertes (\`- [ ]\`).
   - Si une note mentionne des actions accomplies (\`#done\`), proposer la validation \`- [x]\` correspondante.
   - *(Optionnel)* : Si un outil de gestion externe (Asana, Todoist, Linear) est utilisé, préparer les tâches correspondantes.

4. **Cycle de Vie & Archivage Quotidien (\`${archives}/\`)** :
   - **Notes épinglées (\`pinned: true\`) ou en cours (\`inProgress: true\` / sablier)** : Consulter leur contenu si utile pendant la review, mais **ne jamais les archiver ni les supprimer** du sas (archivage en pause).
   - **Notes avec \`- [ ]\` ouverts restants** : Conserver dans \`${nvoke}/\` (nettoyée et reformatée).
   - **Notes entièrement traitées (tous les todos résolus ou pas de todos)** :
     - Si des images locales sont référencées (\`nvoke/images/\`), les conserver dans le coffre.
     - Fusionner le texte de la note dans l'archive quotidienne : \`${archives}/YYMMDD_nvoke.md\`.
     - Supprimer la note d'origine de \`${nvoke}/\` pour vider le sas.

5. **Restitution & Clôture** :
   - Conclure par une synthèse incisive en chat : arbitrages actés, notes archivées et stock d'actions restantes.
`;
  }

  return `Tu es mon assistant quotidien pour le tri, la consolidation et l'archivage de mes notes Nvoke dans mon coffre Obsidian.

## Emplacements de mon coffre Obsidian :
- Racine du Vault : ${vault}
- Sas de notes rapides Nvoke : ${nvoke}
- Dossier des projets & notes longues : ${projects}/
- Dossier d'archivage quotidien : ${archives}/

## Protocole de review pas à pas lorsque je lance une session :
1. **Scan du sas Nvoke** : Lis l'ensemble des notes présentes dans \`${nvoke}\`.
2. **Traitement des commandes \`@agent\`** : Si une note contient une ligne commençant par \`@agent\`, arrête-toi dessus en priorité pour exécuter l'instruction demandée ou me répondre en chat avant d'archiver la note.
3. **Consolidation dans les projets** : Injecte les informations pertinentes, comptes-rendus de réunion et décisions dans les notes de suivi sous \`${projects}/\`.
4. **Rapprochement des todos** : Liste les tâches ouvertes (\`- [ ]\`) et valide (\`- [x]\`) celles indiquées comme réalisées (\`#done\`).
5. **Archivage propre** : Pour chaque note dont le contenu a été dispatché et dont les todos sont résolus (sauf notes épinglées ou marquées \`inProgress\` / sablier dont l'archivage est en pause) :
   - Fusionne son contenu dans l'archive du jour : \`${archives}/YYMMDD_nvoke.md\`.
   - Supprime la note du sas \`${nvoke}/\` pour le laisser vide et prêt pour la suite.
6. **Restitution** : Présente-moi un résumé clair de ce qui a été classé, archivé et de mes priorités restantes.`;
}

export function updateAISkillsPreviews() {
  if (dom.consultSkillPreview) {
    dom.consultSkillPreview.textContent = generateConsultationContent(currentConsultTab);
  }
  if (dom.reviewSkillPreview) {
    dom.reviewSkillPreview.textContent = generateReviewContent(currentReviewTab);
  }
  if (dom.obsidianSasPathPreview) {
    const vault = (dom.obsidianVaultInput && dom.obsidianVaultInput.value.trim()) || '';
    dom.obsidianSasPathPreview.textContent = vault ? joinSubpath(vault, 'nvoke') : '[Racine]/nvoke';
  }
}

function showMcpStatus(message, type = 'success') {
  if (!dom.mcpStatusMessage) return;
  dom.mcpStatusMessage.textContent = message;
  dom.mcpStatusMessage.className = `mcp-status-message ${type}`;
  dom.mcpStatusMessage.classList.remove('hidden');
}

function getCurrentAiScaffoldOptions() {
  const rootDir = (dom.obsidianVaultInput && dom.obsidianVaultInput.value.trim().replace(/[\\/]+$/, '')) ||
    (state.appConfig && state.appConfig.obsidianVaultDir) ||
    (dom.notesDirInput && dom.notesDirInput.value.trim().replace(/[/\\]nvoke$/i, '')) ||
    '';

  return {
    rootDir,
    topicsFolder: (dom.obsidianProjectsInput && dom.obsidianProjectsInput.value.trim()) || 'topics',
    meetingsFolder: (dom.obsidianMeetingsInput && dom.obsidianMeetingsInput.value.trim()) || 'meetings',
    contextFolder: (dom.obsidianContextInput && dom.obsidianContextInput.value.trim()) || 'context',
    artifactsFolder: (dom.obsidianArtifactsInput && dom.obsidianArtifactsInput.value.trim()) || 'artefacts',
    archiveFolder: (dom.obsidianArchivesInput && dom.obsidianArchivesInput.value.trim()) || 'archive'
  };
}

export async function refreshMcpPanel() {
  if (!window.api.getMcpStatus || !dom.mcpClientsList) return;
  try {
    const status = await window.api.getMcpStatus();
    if (dom.mcpSnippetPreview && status.snippetJson) {
      dom.mcpSnippetPreview.textContent = status.snippetJson;
    }
    if (dom.mcpSetupPromptPreview && status.setupPrompt) {
      dom.mcpSetupPromptPreview.textContent = status.setupPrompt;
    }

    dom.mcpClientsList.innerHTML = '';
    const clients = status.clients || [];

    clients.forEach((client) => {
      const row = document.createElement('div');
      row.className = `mcp-client-row${client.connected ? ' connected' : ''}`;

      const info = document.createElement('div');
      info.className = 'mcp-client-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'mcp-client-name';
      nameEl.textContent = client.name;

      const badge = document.createElement('span');
      badge.className = `mcp-client-badge ${client.connected ? 'connected' : (client.detected ? 'detected' : 'not-detected')}`;
      badge.textContent = client.connected
        ? 'Connecté'
        : (client.detected ? 'Détecté' : 'Non détecté');

      info.appendChild(nameEl);
      info.appendChild(badge);

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = client.connected ? 'btn-mcp-action disconnect' : 'btn-mcp-action connect';
      actionBtn.textContent = client.connected ? 'Déconnecter' : 'Connecter en 1 clic';

      actionBtn.addEventListener('click', async () => {
        actionBtn.disabled = true;
        try {
          if (client.connected) {
            const res = await window.api.uninstallMcpClient({ clientId: client.id });
            if (res && res.ok) {
              showMcpStatus(`Nvoke MCP déconnecté de ${client.name}. Redémarre ${client.name} pour appliquer.`, 'info');
            } else {
              showMcpStatus((res && res.error) || 'Erreur lors de la déconnexion.', 'error');
            }
          } else {
            const scaffoldOptions = getCurrentAiScaffoldOptions();
            if (!scaffoldOptions.rootDir) {
              showMcpStatus('Choisis d\'abord un dossier racine ci-dessus avant de connecter ton I.A.', 'error');
              actionBtn.disabled = false;
              return;
            }

            // Persist current folder config so the MCP server reads the exact same paths immediately
            const updatedCfg = await window.api.updateConfig({
              isObsidianIntegration: true,
              obsidianVaultDir: scaffoldOptions.rootDir,
              obsidianProjectsFolder: scaffoldOptions.topicsFolder,
              obsidianMeetingsFolder: scaffoldOptions.meetingsFolder,
              obsidianContextFolder: scaffoldOptions.contextFolder,
              obsidianArtifactsFolder: scaffoldOptions.artifactsFolder,
              obsidianArchivesFolder: scaffoldOptions.archiveFolder,
              aiFoldersConfigured: true
            });
            if (updatedCfg) state.appConfig = updatedCfg;
            pendingAiFoldersConfigured = true;
            pendingAiFoldersToCreate = null;
            syncAiFoldersSetupView(true);

            const res = await window.api.installMcpClient({
              clientId: client.id,
              scaffoldOptions
            });
            if (res && res.ok) {
              const createdCount = res.scaffoldResult && res.scaffoldResult.createdFiles ? res.scaffoldResult.createdFiles.length : 0;
              const extra = createdCount > 0 ? ` (${createdCount} fichiers guides créés)` : '';
              showMcpStatus(`Connecté à ${client.name}${extra} ! Redémarre ${client.name} pour activer les outils Nvoke.`, 'success');
            } else {
              showMcpStatus((res && res.error) || 'Erreur lors de la connexion MCP.', 'error');
            }
          }
          await refreshMcpPanel();
        } catch (err) {
          showMcpStatus(`Erreur MCP : ${err.message}`, 'error');
          actionBtn.disabled = false;
        }
      });

      row.appendChild(info);
      row.appendChild(actionBtn);
      dom.mcpClientsList.appendChild(row);
    });
  } catch (err) {
    console.error('Failed to refresh MCP panel:', err);
  }
}

const SETTINGS_SECTION_META = {
  general: {
    title: 'Général & Fenêtre',
    desc: "Raccourci d'invocation et comportement de la fenêtre."
  },
  storage: {
    title: 'Stockage, Obsidian & I.A.',
    desc: 'Dossier des notes (.md), coffre Obsidian et génération des skills I.A.'
  },
  calendar: {
    title: 'Calendrier Outlook',
    desc: 'Synchronisation de tes réunions (.ics) pour les mentions $.'
  },
  updates: {
    title: 'Mises à jour',
    desc: 'Vérification automatique et version actuelle de Nvoke.'
  }
};

export function switchSettingsSection(sectionName) {
  const meta = SETTINGS_SECTION_META[sectionName] || SETTINGS_SECTION_META.general;
  if (dom.settingsSectionTitle) dom.settingsSectionTitle.textContent = meta.title;
  if (dom.settingsSectionDesc) dom.settingsSectionDesc.textContent = meta.desc;

  document.querySelectorAll('.settings-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === sectionName);
  });
  document.querySelectorAll('.settings-section').forEach(sec => {
    sec.classList.toggle('active', sec.dataset.section === sectionName);
  });
}

function syncAiFoldersSetupView(isAiEnabled) {
  if (!dom.aiSetupChoiceBox || !dom.aiFoldersGrid) return;
  dom.aiSetupChoiceBox.classList.toggle('hidden', !isAiEnabled || pendingAiFoldersConfigured);
  dom.aiFoldersGrid.classList.toggle('hidden', !isAiEnabled || !pendingAiFoldersConfigured);
}

export async function openSettings() {
  state.appConfig = await window.api.getConfig();
  pendingAiFoldersConfigured = Boolean(state.appConfig && state.appConfig.aiFoldersConfigured);
  pendingAiFoldersToCreate = null;

  dom.shortcutInput.value = state.appConfig.shortcut || 'CommandOrControl+Alt+N';
  dom.notesDirInput.value = state.appConfig.notesDir || '';
  dom.alwaysOnTopCheckbox.checked = state.appConfig.alwaysOnTop !== false;
  dom.hideOnBlurCheckbox.checked = !!state.appConfig.hideOnBlur;
  if (dom.launchAtStartupCheckbox) {
    dom.launchAtStartupCheckbox.checked = state.appConfig.launchAtStartup !== false;
  }

  const isObsidian = !!state.appConfig.isObsidianIntegration;
  if (dom.obsidianIntegrationCheckbox) {
    dom.obsidianIntegrationCheckbox.checked = isObsidian;
  }
  if (dom.obsidianVaultInput) {
    dom.obsidianVaultInput.value = state.appConfig.obsidianVaultDir || '';
  }
  if (dom.obsidianProjectsInput) {
    dom.obsidianProjectsInput.value = state.appConfig.obsidianProjectsFolder || 'topics';
  }
  if (dom.obsidianMeetingsInput) {
    dom.obsidianMeetingsInput.value = state.appConfig.obsidianMeetingsFolder || 'meetings';
  }
  if (dom.obsidianContextInput) {
    dom.obsidianContextInput.value = state.appConfig.obsidianContextFolder || 'context';
  }
  if (dom.obsidianArtifactsInput) {
    dom.obsidianArtifactsInput.value = state.appConfig.obsidianArtifactsFolder || 'artefacts';
  }
  if (dom.obsidianArchivesInput) {
    dom.obsidianArchivesInput.value = state.appConfig.obsidianArchivesFolder || 'archive';
  }

  if (dom.normalStorageContainer && dom.obsidianStorageContainer && dom.aiIntegrationSection) {
    dom.normalStorageContainer.classList.toggle('hidden', isObsidian);
    dom.obsidianStorageContainer.classList.toggle('hidden', !isObsidian);
    dom.aiIntegrationSection.classList.toggle('hidden', !isObsidian);
  }
  if (dom.aiIntegrationDisabledHint) {
    dom.aiIntegrationDisabledHint.classList.toggle('hidden', isObsidian);
  }
  syncAiFoldersSetupView(isObsidian);

  if (dom.calendarIcsUrlInput) {
    dom.calendarIcsUrlInput.value = state.appConfig.calendarIcsUrl || '';
  }
  if (dom.calendarExcludedTermsInput) {
    dom.calendarExcludedTermsInput.value = state.appConfig.calendarExcludedTerms || 'NOTO2A';
  }
  if (dom.testCalendarStatus) {
    dom.testCalendarStatus.textContent = '';
    dom.testCalendarStatus.className = 'calendar-status-text';
  }

  if (dom.autoCheckUpdatesCheckbox) {
    dom.autoCheckUpdatesCheckbox.checked = state.appConfig.autoCheckUpdates !== false;
  }
  if (dom.currentAppVersionLabel && window.api.getAppVersion) {
    try {
      const v = await window.api.getAppVersion();
      dom.currentAppVersionLabel.textContent = `v${v}`;
    } catch (_e) {}
  }
  if (dom.updateCheckStatus) {
    dom.updateCheckStatus.textContent = '';
    dom.updateCheckStatus.className = 'update-status-text';
  }

  updateAISkillsPreviews();
  refreshMcpPanel();
  switchSettingsSection('general');
  dom.settingsModal.classList.remove('hidden');
  if (dom.settingsBtn) dom.settingsBtn.classList.add('active');
}

export function closeSettings() {
  pendingAiFoldersToCreate = null;
  dom.settingsModal.classList.add('hidden');
  if (dom.settingsBtn) dom.settingsBtn.classList.remove('active');
}

export function updateLockBtnVisual(isLocked) {
  if (!dom.lockBtn) return;
  dom.lockBtn.classList.toggle('active', isLocked);
  if (dom.lockIconClosed && dom.lockIconOpen) {
    dom.lockIconClosed.classList.toggle('hidden', !isLocked);
    dom.lockIconOpen.classList.toggle('hidden', isLocked);
  }
  dom.lockBtn.title = isLocked
    ? 'Fenêtre verrouillée (Alt+L) : reste ouverte à la perte de focus'
    : 'Fenêtre non verrouillée (Alt+L) : se ferme à la perte de focus';
}

export async function toggleWindowLock() {
  if (!state.appConfig) {
    state.appConfig = await window.api.getConfig();
  }
  const isCurrentlyLocked = !state.appConfig.hideOnBlur;
  const newLockedState = !isCurrentlyLocked;
  const newHideOnBlur = !newLockedState;

  state.appConfig.hideOnBlur = newHideOnBlur;
  if (dom.hideOnBlurCheckbox) {
    dom.hideOnBlurCheckbox.checked = newHideOnBlur;
  }

  updateLockBtnVisual(newLockedState);
  await window.api.updateConfig({ hideOnBlur: newHideOnBlur });
}

export async function saveSettings(onAfterSave) {
  const newShortcut = dom.shortcutInput.value.trim();
  const alwaysOnTop = dom.alwaysOnTopCheckbox.checked;
  const hideOnBlur = dom.hideOnBlurCheckbox.checked;
  const calendarIcsUrl = dom.calendarIcsUrlInput ? dom.calendarIcsUrlInput.value.trim() : '';
  const calendarExcludedTerms = dom.calendarExcludedTermsInput ? dom.calendarExcludedTermsInput.value.trim() : 'NOTO2A';

  const isObsidianIntegration = dom.obsidianIntegrationCheckbox ? dom.obsidianIntegrationCheckbox.checked : false;
  const obsidianVaultDir = dom.obsidianVaultInput ? dom.obsidianVaultInput.value.trim().replace(/[\\/]+$/, '') : '';
  const obsidianProjectsFolder = (dom.obsidianProjectsInput && dom.obsidianProjectsInput.value.trim()) || 'topics';
  const obsidianMeetingsFolder = (dom.obsidianMeetingsInput && dom.obsidianMeetingsInput.value.trim()) || 'meetings';
  const obsidianContextFolder = (dom.obsidianContextInput && dom.obsidianContextInput.value.trim()) || 'context';
  const obsidianArtifactsFolder = (dom.obsidianArtifactsInput && dom.obsidianArtifactsInput.value.trim()) || 'artefacts';
  const obsidianArchivesFolder = (dom.obsidianArchivesInput && dom.obsidianArchivesInput.value.trim()) || 'archive';
  const autoCheckUpdates = dom.autoCheckUpdatesCheckbox ? dom.autoCheckUpdatesCheckbox.checked : true;
  const launchAtStartup = dom.launchAtStartupCheckbox ? dom.launchAtStartupCheckbox.checked : true;
  const aiFoldersConfigured = Boolean(pendingAiFoldersConfigured);

  if (isObsidianIntegration && obsidianVaultDir && pendingAiFoldersToCreate) {
    await window.api.createAiFolders({
      rootDir: obsidianVaultDir,
      topicsFolder: obsidianProjectsFolder,
      meetingsFolder: obsidianMeetingsFolder,
      contextFolder: obsidianContextFolder,
      artifactsFolder: obsidianArtifactsFolder,
      archiveFolder: obsidianArchivesFolder
    });
    pendingAiFoldersToCreate = null;
  }

  const targetNotesDir = (isObsidianIntegration && obsidianVaultDir)
    ? joinSubpath(obsidianVaultDir, 'nvoke')
    : dom.notesDirInput.value.trim();

  updateLockBtnVisual(!hideOnBlur);

  const updated = await window.api.updateConfig({
    shortcut: newShortcut,
    alwaysOnTop,
    hideOnBlur,
    calendarIcsUrl,
    calendarExcludedTerms,
    isObsidianIntegration,
    obsidianVaultDir,
    obsidianProjectsFolder,
    obsidianMeetingsFolder,
    obsidianContextFolder,
    obsidianArtifactsFolder,
    obsidianArchivesFolder,
    autoCheckUpdates,
    launchAtStartup,
    aiFoldersConfigured,
    notesDir: targetNotesDir
  });

  if (updated) {
    state.appConfig = updated;
    if (typeof onAfterSave === 'function') {
      await onAfterSave();
    }
  }

  closeSettings();
}

// ----------------------------------------------------
// Update Notification Banner
// ----------------------------------------------------
export function showUpdateNotification(info) {
  if (!info || !info.updateAvailable || info.isDismissed) return;
  if (!dom.updateBanner) return;

  const textEl = dom.updateBanner.querySelector('.update-text');
  const versionLabel = info.latestVersion ? `v${info.latestVersion}` : '';

  if (info.readyToInstall || info.status === 'downloaded') {
    if (textEl) {
      textEl.innerHTML = `Mise à jour prête à installer : <strong id="updateVersionTag">${versionLabel}</strong>`;
    }
    if (dom.updateDownloadBtn) {
      dom.updateDownloadBtn.disabled = false;
      dom.updateDownloadBtn.textContent = 'Redémarrer et mettre à jour';
      dom.updateDownloadBtn.onclick = () => {
        if (window.api.installUpdate) {
          window.api.installUpdate();
        }
      };
    }
  } else if (info.status === 'downloading') {
    const pct = typeof info.percent === 'number' && info.percent > 0 ? ` (${info.percent}%)` : '';
    if (textEl) {
      textEl.innerHTML = `Téléchargement de la mise à jour <strong id="updateVersionTag">${versionLabel}</strong>${pct}...`;
    }
    if (dom.updateDownloadBtn) {
      dom.updateDownloadBtn.disabled = true;
      dom.updateDownloadBtn.textContent = 'Téléchargement...';
      dom.updateDownloadBtn.onclick = null;
    }
  } else {
    if (textEl) {
      textEl.innerHTML = `Une nouvelle version de Nvoke est disponible : <strong id="updateVersionTag">${versionLabel}</strong>`;
    }
    if (dom.updateDownloadBtn) {
      dom.updateDownloadBtn.disabled = false;
      dom.updateDownloadBtn.textContent = info.isDevMode ? 'Voir sur GitHub' : 'Télécharger la mise à jour';
      dom.updateDownloadBtn.onclick = () => {
        window.api.openRelease(info.downloadUrl);
      };
    }
  }

  if (dom.updateDismissBtn) {
    dom.updateDismissBtn.onclick = () => {
      dom.updateBanner.classList.add('hidden');
      window.api.dismissUpdate(info.latestVersion);
    };
  }
  dom.updateBanner.classList.remove('hidden');
}

// ----------------------------------------------------
// First-Run Onboarding Flow
// ----------------------------------------------------
let onbAiEnabled = false;
let onbSelectedRootDir = '';
let onboardingCallbacks = { refreshNotesAndTodos: null, openNote: null };

function setOnboardingStep(step) {
  if (dom.onbStepIndicator) dom.onbStepIndicator.textContent = `Étape ${step} / 2`;
  if (dom.onbStep1) dom.onbStep1.classList.toggle('hidden', step !== 1);
  if (dom.onbStep2) dom.onbStep2.classList.toggle('hidden', step !== 2);
  if (dom.onbBackBtn) dom.onbBackBtn.classList.toggle('hidden', step !== 2);
  if (dom.onbNextBtn) dom.onbNextBtn.classList.toggle('hidden', step !== 1);
  if (dom.onbFinishBtn) dom.onbFinishBtn.classList.toggle('hidden', step !== 2 || !onbAiEnabled);

  if (step === 2 && dom.onbRootPreview) {
    const base = (dom.onbNotesDirInput && dom.onbNotesDirInput.value.trim()) || (state.appConfig && state.appConfig.notesDir) || '';
    onbSelectedRootDir = base.replace(/[/\\]nvoke$/i, '');
    dom.onbRootPreview.textContent = onbSelectedRootDir;
  }
}

export function openOnboarding() {
  if (!dom.onboardingModal) return;
  onbAiEnabled = false;
  if (dom.onbNotesDirInput) dom.onbNotesDirInput.value = (state.appConfig && state.appConfig.notesDir) || '';
  if (dom.onbShortcutInput) dom.onbShortcutInput.value = (state.appConfig && state.appConfig.shortcut) || 'CommandOrControl+Alt+N';
  if (dom.onbAiInitialChoices) dom.onbAiInitialChoices.classList.remove('hidden');
  if (dom.onbAiSetupFlow) dom.onbAiSetupFlow.classList.add('hidden');
  if (dom.onbCustomFoldersRow) dom.onbCustomFoldersRow.classList.add('hidden');
  if (dom.onbPromptsReadyBox) dom.onbPromptsReadyBox.classList.add('hidden');
  setOnboardingStep(1);
  dom.onboardingModal.classList.remove('hidden');
}

export async function finishOnboarding({ skipAll = false, skipAiOnly = false } = {}) {
  const chosenDir = (dom.onbNotesDirInput && dom.onbNotesDirInput.value.trim()) || (state.appConfig && state.appConfig.notesDir) || '';
  const chosenShortcut = (dom.onbShortcutInput && dom.onbShortcutInput.value.trim()) || 'CommandOrControl+Alt+N';
  const patch = {
    hasCompletedOnboarding: true
  };

  if (!skipAll) {
    patch.shortcut = chosenShortcut;
    if (onbAiEnabled && !skipAiOnly) {
      const topics = (dom.onbTopicsInput && dom.onbTopicsInput.value.trim()) || 'nvoke_topics';
      const archive = (dom.onbArchiveInput && dom.onbArchiveInput.value.trim()) || 'nvoke_archive';
      const rootDir = onbSelectedRootDir || chosenDir.replace(/[/\\]nvoke$/i, '');
      patch.isObsidianIntegration = true;
      patch.obsidianVaultDir = rootDir;
      patch.obsidianProjectsFolder = topics;
      patch.obsidianArchivesFolder = archive;
      patch.aiFoldersConfigured = true;
    } else if (chosenDir) {
      patch.notesDir = chosenDir;
    }
  }

  const updated = await window.api.updateConfig(patch);
  if (updated) state.appConfig = updated;
  if (dom.onboardingModal) dom.onboardingModal.classList.add('hidden');

  if (window.api.createWelcomeNote) {
    const welcomeRes = await window.api.createWelcomeNote();
    if (typeof onboardingCallbacks.refreshNotesAndTodos === 'function') {
      await onboardingCallbacks.refreshNotesAndTodos();
    }
    if (welcomeRes && welcomeRes.created && welcomeRes.filename && typeof onboardingCallbacks.openNote === 'function') {
      await onboardingCallbacks.openNote(welcomeRes.filename);
    }
  } else if (typeof onboardingCallbacks.refreshNotesAndTodos === 'function') {
    await onboardingCallbacks.refreshNotesAndTodos();
  }

  if (skipAll || skipAiOnly || !onbAiEnabled) {
    setStatus('ready', 'Astuce : configure ton agent I.A. à tout moment dans Paramètres (⚙️)');
  }
  if (dom.editor) dom.editor.focus();
}

export function initSettingsAndOnboardingEvents({ onAfterSettingsSave, refreshNotesAndTodos, openNote }) {
  onboardingCallbacks = { refreshNotesAndTodos, openNote };

  if (dom.closeSettingsBtn) dom.closeSettingsBtn.addEventListener('click', () => closeSettings());
  if (dom.cancelSettingsBtn) dom.cancelSettingsBtn.addEventListener('click', () => closeSettings());

  document.querySelectorAll('.settings-nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.section) {
        switchSettingsSection(btn.dataset.section);
      }
    });
  });

  if (dom.saveSettingsBtn) {
    dom.saveSettingsBtn.addEventListener('click', () => saveSettings(onAfterSettingsSave));
  }

  if (dom.browseNotesDirBtn) {
    dom.browseNotesDirBtn.addEventListener('click', async () => {
      const currentVal = dom.notesDirInput ? dom.notesDirInput.value.trim() : '';
      const selected = await window.api.selectNotesFolder(currentVal);
      if (selected && dom.notesDirInput) {
        dom.notesDirInput.value = selected;
      }
    });
  }

  if (dom.openNotesDirBtn) {
    dom.openNotesDirBtn.addEventListener('click', () => {
      const dir = dom.notesDirInput ? dom.notesDirInput.value.trim() : '';
      if (dir && window.api.openFolder) {
        window.api.openFolder(dir);
      } else {
        window.api.openNotesFolder();
      }
    });
  }

  if (dom.obsidianIntegrationCheckbox) {
    dom.obsidianIntegrationCheckbox.addEventListener('change', () => {
      const isObsidian = dom.obsidianIntegrationCheckbox.checked;
      if (isObsidian && dom.obsidianVaultInput && !dom.obsidianVaultInput.value.trim() && dom.notesDirInput && dom.notesDirInput.value.trim()) {
        const curNotes = dom.notesDirInput.value.trim();
        dom.obsidianVaultInput.value = curNotes.replace(/[/\\]nvoke$/i, '');
      }
      if (dom.normalStorageContainer) dom.normalStorageContainer.classList.toggle('hidden', isObsidian);
      if (dom.obsidianStorageContainer) dom.obsidianStorageContainer.classList.toggle('hidden', !isObsidian);
      if (dom.aiIntegrationSection) dom.aiIntegrationSection.classList.toggle('hidden', !isObsidian);
      if (dom.aiIntegrationDisabledHint) dom.aiIntegrationDisabledHint.classList.toggle('hidden', isObsidian);
      syncAiFoldersSetupView(isObsidian);
      updateAISkillsPreviews();
    });
  }

  if (dom.aiLearnMoreBtn && dom.aiInfoModal) {
    dom.aiLearnMoreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dom.aiInfoModal.classList.remove('hidden');
    });
  }
  if (dom.closeAiInfoBtn && dom.aiInfoModal) {
    dom.closeAiInfoBtn.addEventListener('click', () => dom.aiInfoModal.classList.add('hidden'));
  }
  if (dom.okAiInfoBtn && dom.aiInfoModal) {
    dom.okAiInfoBtn.addEventListener('click', () => dom.aiInfoModal.classList.add('hidden'));
  }

  if (dom.createAiFoldersBtn) {
    dom.createAiFoldersBtn.addEventListener('click', () => {
      const rootDir = (dom.obsidianVaultInput && dom.obsidianVaultInput.value.trim()) ||
        (dom.notesDirInput && dom.notesDirInput.value.trim().replace(/[/\\]nvoke$/i, ''));
      if (!rootDir) return;
      if (dom.obsidianVaultInput) dom.obsidianVaultInput.value = rootDir;
      if (dom.obsidianProjectsInput) dom.obsidianProjectsInput.value = 'topics';
      if (dom.obsidianMeetingsInput) dom.obsidianMeetingsInput.value = 'meetings';
      if (dom.obsidianContextInput) dom.obsidianContextInput.value = 'context';
      if (dom.obsidianArtifactsInput) dom.obsidianArtifactsInput.value = 'artefacts';
      if (dom.obsidianArchivesInput) dom.obsidianArchivesInput.value = 'archive';
      pendingAiFoldersConfigured = true;
      pendingAiFoldersToCreate = {
        rootDir,
        topicsFolder: 'topics',
        meetingsFolder: 'meetings',
        contextFolder: 'context',
        artifactsFolder: 'artefacts',
        archiveFolder: 'archive'
      };
      syncAiFoldersSetupView(true);
      updateAISkillsPreviews();
    });
  }

  if (dom.chooseAiFoldersBtn) {
    dom.chooseAiFoldersBtn.addEventListener('click', () => {
      pendingAiFoldersConfigured = true;
      pendingAiFoldersToCreate = null;
      syncAiFoldersSetupView(true);
      if (dom.obsidianProjectsInput) dom.obsidianProjectsInput.focus();
    });
  }

  if (dom.browseObsidianVaultBtn) {
    dom.browseObsidianVaultBtn.addEventListener('click', async () => {
      const selected = await window.api.selectObsidianVault();
      if (selected) {
        dom.obsidianVaultInput.value = selected;
        updateAISkillsPreviews();
      }
    });
  }

  if (dom.openObsidianVaultBtn) {
    dom.openObsidianVaultBtn.addEventListener('click', () => {
      const vaultDir = dom.obsidianVaultInput ? dom.obsidianVaultInput.value.trim() : '';
      if (vaultDir && window.api.openFolder) {
        window.api.openFolder(vaultDir);
      } else {
        window.api.openNotesFolder();
      }
    });
  }

  if (dom.obsidianProjectsInput) {
    dom.obsidianProjectsInput.addEventListener('input', () => updateAISkillsPreviews());
  }
  if (dom.obsidianArchivesInput) {
    dom.obsidianArchivesInput.addEventListener('input', () => updateAISkillsPreviews());
  }
  if (dom.calendarIcsUrlInput) {
    dom.calendarIcsUrlInput.addEventListener('input', () => updateAISkillsPreviews());
  }

  document.querySelectorAll('.skill-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const skill = btn.dataset.skill;
      const tab = btn.dataset.tab;
      const parent = btn.closest('.skill-tab-switch');
      if (parent) {
        parent.querySelectorAll('.skill-tab-btn').forEach(b => b.classList.remove('active'));
      }
      btn.classList.add('active');
      if (skill === 'consult') {
        currentConsultTab = tab;
      } else if (skill === 'review') {
        currentReviewTab = tab;
      }
      updateAISkillsPreviews();
    });
  });

  if (dom.openMcpbBundleBtn && window.api.openMcpbBundle) {
    dom.openMcpbBundleBtn.addEventListener('click', async () => {
      const res = await window.api.openMcpbBundle();
      if (res && res.ok) {
        showMcpStatus('Fichier nvoke.mcpb affiché dans l\'Explorateur : glisse-le dans Claude Desktop → Paramètres → Extensions → Paramètres avancés.', 'info');
      } else {
        showMcpStatus((res && res.error) || 'Impossible d\'ouvrir nvoke.mcpb.', 'error');
      }
    });
  }

  if (dom.openAiGuideBtn && window.api.openAiGuide) {
    dom.openAiGuideBtn.addEventListener('click', async () => {
      const res = await window.api.openAiGuide();
      if (!res || !res.ok) {
        showMcpStatus((res && res.error) || 'Impossible d\'ouvrir le guide I.A.', 'error');
      }
    });
  }

  if (dom.copyMcpSetupPromptBtn) {
    dom.copyMcpSetupPromptBtn.addEventListener('click', async () => {
      const text = dom.mcpSetupPromptPreview ? dom.mcpSetupPromptPreview.textContent : '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        dom.copyMcpSetupPromptBtn.classList.add('copied');
        const textSpan = dom.copyMcpSetupPromptBtn.querySelector('.copy-text');
        if (textSpan) textSpan.textContent = 'Copié !';
        setTimeout(() => {
          dom.copyMcpSetupPromptBtn.classList.remove('copied');
          if (textSpan) textSpan.textContent = 'Copier « Config Nvoke »';
        }, 2000);
      } catch (err) {
        console.error('Clipboard copy failed:', err);
      }
    });
  }

  if (dom.copyMcpSnippetBtn) {
    dom.copyMcpSnippetBtn.addEventListener('click', async () => {
      const text = dom.mcpSnippetPreview ? dom.mcpSnippetPreview.textContent : '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        dom.copyMcpSnippetBtn.classList.add('copied');
        const textSpan = dom.copyMcpSnippetBtn.querySelector('.copy-text');
        if (textSpan) textSpan.textContent = 'Copié !';
        setTimeout(() => {
          dom.copyMcpSnippetBtn.classList.remove('copied');
          if (textSpan) textSpan.textContent = 'Copier JSON';
        }, 2000);
      } catch (err) {
        console.error('Clipboard copy failed:', err);
      }
    });
  }

  if (dom.copyConsultSkillBtn) {
    dom.copyConsultSkillBtn.addEventListener('click', async () => {
      const content = generateConsultationContent(currentConsultTab);
      try {
        await navigator.clipboard.writeText(content);
        dom.copyConsultSkillBtn.classList.add('copied');
        const textSpan = dom.copyConsultSkillBtn.querySelector('.copy-text');
        if (textSpan) textSpan.textContent = 'Copié !';
        setTimeout(() => {
          dom.copyConsultSkillBtn.classList.remove('copied');
          if (textSpan) textSpan.textContent = 'Copier';
        }, 2000);
      } catch (err) {
        console.error('Clipboard copy failed:', err);
      }
    });
  }

  if (dom.copyReviewSkillBtn) {
    dom.copyReviewSkillBtn.addEventListener('click', async () => {
      const content = generateReviewContent(currentReviewTab);
      try {
        await navigator.clipboard.writeText(content);
        dom.copyReviewSkillBtn.classList.add('copied');
        const textSpan = dom.copyReviewSkillBtn.querySelector('.copy-text');
        if (textSpan) textSpan.textContent = 'Copié !';
        setTimeout(() => {
          dom.copyReviewSkillBtn.classList.remove('copied');
          if (textSpan) textSpan.textContent = 'Copier';
        }, 2000);
      } catch (err) {
        console.error('Clipboard copy failed:', err);
      }
    });
  }

  if (dom.testCalendarBtn) {
    dom.testCalendarBtn.addEventListener('click', async () => {
      const url = dom.calendarIcsUrlInput.value.trim();
      const excluded = dom.calendarExcludedTermsInput.value.trim();
      if (!url) {
        dom.testCalendarStatus.textContent = 'Veuillez saisir une URL .ics';
        dom.testCalendarStatus.className = 'calendar-status-text error';
        return;
      }
      dom.testCalendarStatus.textContent = 'Test du flux en cours...';
      dom.testCalendarStatus.className = 'calendar-status-text loading';

      try {
        const res = await window.api.testCalendarUrl(url, excluded);
        if (res && res.success) {
          dom.testCalendarStatus.textContent = `✅ OK : ${res.totalEvents} réus (${res.excludedCount} exclues), ${res.todayCount} ajd, ${res.weekCount} cette semaine.`;
          dom.testCalendarStatus.className = 'calendar-status-text success';
        } else {
          dom.testCalendarStatus.textContent = `❌ Échec : ${res ? res.error : 'Erreur inconnue'}`;
          dom.testCalendarStatus.className = 'calendar-status-text error';
        }
      } catch (err) {
        dom.testCalendarStatus.textContent = `❌ Erreur : ${err.message}`;
        dom.testCalendarStatus.className = 'calendar-status-text error';
      }
    });
  }

  if (dom.manualCheckUpdateBtn) {
    dom.manualCheckUpdateBtn.addEventListener('click', async () => {
      if (!dom.updateCheckStatus) return;
      dom.updateCheckStatus.textContent = 'Vérification en cours...';
      dom.updateCheckStatus.className = 'update-status-text';
      try {
        const res = await window.api.checkForUpdates();
        if (res && res.updateAvailable) {
          if (res.readyToInstall) {
            dom.updateCheckStatus.textContent = `Version v${res.latestVersion} prête ! Redémarre pour installer.`;
          } else if (res.status === 'downloading') {
            dom.updateCheckStatus.textContent = `Téléchargement de v${res.latestVersion} en cours...`;
          } else {
            dom.updateCheckStatus.textContent = `Nouvelle version v${res.latestVersion} disponible !`;
          }
          dom.updateCheckStatus.className = 'update-status-text available';
          showUpdateNotification(res);
        } else if (res && res.error) {
          dom.updateCheckStatus.textContent = `Erreur : ${res.error}`;
          dom.updateCheckStatus.className = 'update-status-text error';
        } else {
          dom.updateCheckStatus.textContent = 'Tu es à jour 👍';
          dom.updateCheckStatus.className = 'update-status-text success';
        }
      } catch (err) {
        dom.updateCheckStatus.textContent = `Erreur : ${err.message}`;
        dom.updateCheckStatus.className = 'update-status-text error';
      }
    });
  }

  // Onboarding Event Listeners
  if (dom.onbBrowseDirBtn) {
    dom.onbBrowseDirBtn.addEventListener('click', async () => {
      const currentVal = dom.onbNotesDirInput ? dom.onbNotesDirInput.value.trim() : '';
      const selected = await window.api.selectNotesFolder(currentVal);
      if (selected && dom.onbNotesDirInput) {
        dom.onbNotesDirInput.value = selected;
      }
    });
  }
  if (dom.onbNextBtn) {
    dom.onbNextBtn.addEventListener('click', () => setOnboardingStep(2));
  }
  if (dom.onbBackBtn) {
    dom.onbBackBtn.addEventListener('click', () => setOnboardingStep(1));
  }
  if (dom.onbSkipAllBtn) {
    dom.onbSkipAllBtn.addEventListener('click', () => finishOnboarding({ skipAll: true }));
  }
  if (dom.onbSkipAiBtn) {
    dom.onbSkipAiBtn.addEventListener('click', () => finishOnboarding({ skipAiOnly: true }));
  }
  if (dom.onbEnableAiBtn) {
    dom.onbEnableAiBtn.addEventListener('click', () => {
      onbAiEnabled = true;
      if (dom.onbAiInitialChoices) dom.onbAiInitialChoices.classList.add('hidden');
      if (dom.onbAiSetupFlow) dom.onbAiSetupFlow.classList.remove('hidden');
      if (dom.onbFinishBtn) dom.onbFinishBtn.classList.remove('hidden');
    });
  }
  if (dom.onbCreateAiFoldersBtn) {
    dom.onbCreateAiFoldersBtn.addEventListener('click', async () => {
      const rootDir = onbSelectedRootDir || (dom.onbNotesDirInput && dom.onbNotesDirInput.value.trim().replace(/[/\\]nvoke$/i, ''));
      if (!rootDir) return;
      await window.api.createAiFolders({
        rootDir,
        topicsFolder: 'nvoke_topics',
        archiveFolder: 'nvoke_archive'
      });
      if (dom.onbTopicsInput) dom.onbTopicsInput.value = 'nvoke_topics';
      if (dom.onbArchiveInput) dom.onbArchiveInput.value = 'nvoke_archive';
      if (dom.obsidianVaultInput) dom.obsidianVaultInput.value = rootDir;
      if (dom.obsidianProjectsInput) dom.obsidianProjectsInput.value = 'nvoke_topics';
      if (dom.obsidianArchivesInput) dom.obsidianArchivesInput.value = 'nvoke_archive';
      if (dom.onbFoldersChoice) dom.onbFoldersChoice.classList.add('hidden');
      if (dom.onbCustomFoldersRow) dom.onbCustomFoldersRow.classList.remove('hidden');
      if (dom.onbPromptsReadyBox) dom.onbPromptsReadyBox.classList.remove('hidden');
    });
  }
  if (dom.onbChooseAiFoldersBtn) {
    dom.onbChooseAiFoldersBtn.addEventListener('click', () => {
      if (dom.obsidianVaultInput) dom.obsidianVaultInput.value = onbSelectedRootDir;
      if (dom.onbFoldersChoice) dom.onbFoldersChoice.classList.add('hidden');
      if (dom.onbCustomFoldersRow) dom.onbCustomFoldersRow.classList.remove('hidden');
      if (dom.onbPromptsReadyBox) dom.onbPromptsReadyBox.classList.remove('hidden');
      if (dom.onbTopicsInput) dom.onbTopicsInput.focus();
    });
  }
  if (dom.onbCopyConsultBtn) {
    dom.onbCopyConsultBtn.addEventListener('click', async () => {
      if (dom.obsidianVaultInput) dom.obsidianVaultInput.value = onbSelectedRootDir;
      if (dom.obsidianProjectsInput && dom.onbTopicsInput) dom.obsidianProjectsInput.value = dom.onbTopicsInput.value.trim() || 'nvoke_topics';
      if (dom.obsidianArchivesInput && dom.onbArchiveInput) dom.obsidianArchivesInput.value = dom.onbArchiveInput.value.trim() || 'nvoke_archive';
      await navigator.clipboard.writeText(generateConsultationContent('skill'));
      dom.onbCopyConsultBtn.textContent = '✅ Skill Consultation copié !';
      setTimeout(() => { dom.onbCopyConsultBtn.textContent = '📋 Copier Skill Consultation'; }, 2000);
    });
  }
  if (dom.onbCopyReviewBtn) {
    dom.onbCopyReviewBtn.addEventListener('click', async () => {
      if (dom.obsidianVaultInput) dom.obsidianVaultInput.value = onbSelectedRootDir;
      if (dom.obsidianProjectsInput && dom.onbTopicsInput) dom.obsidianProjectsInput.value = dom.onbTopicsInput.value.trim() || 'nvoke_topics';
      if (dom.obsidianArchivesInput && dom.onbArchiveInput) dom.obsidianArchivesInput.value = dom.onbArchiveInput.value.trim() || 'nvoke_archive';
      await navigator.clipboard.writeText(generateReviewContent('skill'));
      dom.onbCopyReviewBtn.textContent = '✅ Skill Review copié !';
      setTimeout(() => { dom.onbCopyReviewBtn.textContent = '📋 Copier Skill Review'; }, 2000);
    });
  }
  if (dom.onbFinishBtn) {
    dom.onbFinishBtn.addEventListener('click', () => finishOnboarding({ skipAll: false }));
  }
}
