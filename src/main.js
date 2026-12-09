const { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, nativeImage, shell, dialog, protocol, net, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { loadConfig, saveConfig, DEFAULT_CONFIG, ensureDirSync } = require('./config');
const { NotesService } = require('./notesService');
const calendarService = require('./calendarService');
const { UpdateService } = require('./updateService');
const mcpService = require('./mcp/mcpService');

protocol.registerSchemesAsPrivileged([
  { scheme: 'safe-notes', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

let mainWindow = null;
let tray = null;
let config = null;
let notesService = null;
let updateService = null;
let resizeSaveTimeout = null;
let notesWatcher = null;
let notesWatchDebounce = null;
let suppressNotesWatcherUntil = 0;

function markInternalNoteWrite() {
  suppressNotesWatcherUntil = Date.now() + 450;
}

function setupNotesWatcher(dirPath) {
  if (notesWatchDebounce) {
    clearTimeout(notesWatchDebounce);
    notesWatchDebounce = null;
  }
  if (notesWatcher) {
    try {
      notesWatcher.close();
    } catch (_e) {}
    notesWatcher = null;
  }
  if (!dirPath || !fs.existsSync(dirPath)) return;

  try {
    notesWatcher = fs.watch(dirPath, (_eventType, filename) => {
      if (Date.now() < suppressNotesWatcherUntil) return;
      if (filename && !filename.endsWith('.md')) return;
      if (notesWatchDebounce) clearTimeout(notesWatchDebounce);
      notesWatchDebounce = setTimeout(() => {
        if (Date.now() < suppressNotesWatcherUntil) return;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('notes-dir-changed');
        }
      }, 200);
    });
  } catch (err) {
    console.warn('Could not watch notes directory:', err.message);
  }
}

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      showWindow();
    }
  });
}

function createTrayIcon() {
  const iconPath = path.join(__dirname, '..', 'assets', 'tray-icon.png');
  if (fs.existsSync(iconPath)) {
    return nativeImage.createFromPath(iconPath);
  }
  // Fallback programmatic icon
  const size = 16;
  const canvas = `
    <svg width="${size}" height="${size}" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="13" rx="3" fill="#0d9488" />
      <path d="M9.5 4L5 9h3.5l-1 5 5.5-6h-3.5l2-4z" fill="#ff6422"/>
    </svg>
  `;
  return nativeImage.createFromBuffer(Buffer.from(canvas), { width: size, height: size });
}

function applyStartupSetting(enabled) {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath
    });
  } catch (err) {
    console.warn('Could not update Windows startup setting:', err.message);
  }
}

function registerAppShortcut() {
  globalShortcut.unregisterAll();
  const shortcutKey = config.shortcut || DEFAULT_CONFIG.shortcut;

  try {
    const success = globalShortcut.register(shortcutKey, () => {
      toggleWindow();
    });
    if (!success) {
      console.warn(`Failed to register global shortcut: ${shortcutKey}`);
    } else {
      console.log(`Global shortcut registered successfully: ${shortcutKey}`);
    }
  } catch (err) {
    console.error(`Error registering shortcut ${shortcutKey}:`, err);
  }
}

function createWindow() {
  config = loadConfig();
  notesService = new NotesService(config.notesDir);
  setupNotesWatcher(config.notesDir);

  const primaryDisplay = screen.getPrimaryDisplay();
  const workArea = primaryDisplay.workArea;
  const defaultWidth = Math.round(workArea.width * 0.70);
  const defaultHeight = Math.round(workArea.height * 0.70);

  const appIconPath = path.join(__dirname, '..', 'assets', 'icon.ico');

  // If previous saved width was the old default small size (<= 800x600), upgrade to 70%
  const widthToUse = (config.windowWidth && config.windowWidth > 800) ? config.windowWidth : defaultWidth;
  const heightToUse = (config.windowHeight && config.windowHeight > 600) ? config.windowHeight : defaultHeight;

  mainWindow = new BrowserWindow({
    width: widthToUse,
    height: heightToUse,
    x: workArea.x + Math.round((workArea.width - widthToUse) / 2),
    y: workArea.y + Math.round((workArea.height - heightToUse) / 2),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: true,
    alwaysOnTop: config.alwaysOnTop !== false,
    skipTaskbar: true, // Only show in system tray when hidden
    icon: fs.existsSync(appIconPath) ? appIconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    showWindow();
  });

  // Safety fallback: guarantee window shows even if ready-to-show takes time
  setTimeout(() => {
    if (mainWindow && !mainWindow.isVisible()) {
      showWindow();
    }
  }, 800);

  mainWindow.webContents.on('console-message', (event, legacyLevel, legacyMessage, legacyLine, legacySourceId) => {
    const isModernEvent = event && typeof event === 'object' && ('level' in event || 'message' in event);
    const level = isModernEvent ? event.level : legacyLevel;
    const isError = level === 'error' || (typeof level === 'number' && level >= 2);
    if (isError) {
      const msg = isModernEvent ? event.message : legacyMessage;
      const line = isModernEvent ? event.lineNumber : legacyLine;
      const sourceId = isModernEvent ? event.sourceId : legacySourceId;
      console.error(`[Renderer Error] ${sourceId}:${line} ${msg}`);
    }
  });

  mainWindow.on('blur', () => {
    // In companion mode, NEVER hide on blur
    if (isCompanionMode) return;
    if (config.hideOnBlur) {
      hideWindow();
    }
  });

  // Save resized bounds when in normal mode (debounced to prevent synchronous disk thrashing)
  mainWindow.on('resize', () => {
    if (!isCompanionMode && mainWindow) {
      const bounds = mainWindow.getBounds();
      config.windowWidth = bounds.width;
      config.windowHeight = bounds.height;
      if (resizeSaveTimeout) clearTimeout(resizeSaveTimeout);
      resizeSaveTimeout = setTimeout(() => {
        resizeSaveTimeout = null;
        saveConfig(config);
      }, 250);
    }
  });

  // Handle close to minimize to tray instead
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      hideWindow();
    }
  });
}

function showWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (config && config.alwaysOnTop !== false) {
    mainWindow.setAlwaysOnTop(true);
  }
  mainWindow.webContents.send('window-shown');
}

function hideWindow(skipSaveNotify = false) {
  if (!mainWindow) return;
  if (!skipSaveNotify) {
    mainWindow.webContents.send('window-will-hide');
  }
  mainWindow.hide();
}

function toggleWindow() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) {
    hideWindow();
  } else {
    showWindow();
  }
}

let isCompanionMode = false;
let previousBounds = null;

function toggleCompanionMode() {
  if (!mainWindow) return;
  const currentDisplay = screen.getDisplayMatching(mainWindow.getBounds());
  const workArea = currentDisplay.workArea;

  if (!isCompanionMode) {
    previousBounds = mainWindow.getBounds();
    // 25% of full screen width (large companion column), min 480px for comfortable note taking
    const screenWidth = (currentDisplay.bounds && currentDisplay.bounds.width) || workArea.width;
    const targetWidth = Math.max(480, Math.round(screenWidth * 0.25));
    const targetBounds = {
      x: workArea.x + workArea.width - targetWidth,
      y: workArea.y,
      width: targetWidth,
      height: workArea.height
    };
    isCompanionMode = true;
    mainWindow.setBounds(targetBounds, true);
    mainWindow.webContents.send('companion-mode-changed', true);
  } else {
    isCompanionMode = false;
    const defaultWidth = Math.round(workArea.width * 0.70);
    const defaultHeight = Math.round(workArea.height * 0.70);
    const targetWidth = (previousBounds && previousBounds.width) || (config.windowWidth && config.windowWidth > 800 ? config.windowWidth : defaultWidth);
    const targetHeight = (previousBounds && previousBounds.height) || (config.windowHeight && config.windowHeight > 600 ? config.windowHeight : defaultHeight);
    const defaultBounds = {
      width: targetWidth,
      height: targetHeight,
      x: workArea.x + Math.round((workArea.width - targetWidth) / 2),
      y: workArea.y + Math.round((workArea.height - targetHeight) / 2)
    };
    mainWindow.setBounds(previousBounds || defaultBounds, true);
    mainWindow.webContents.send('companion-mode-changed', false);
  }
}

function setupTray() {
  const icon = createTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('Nvoke (Ctrl+Alt+N)');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Ouvrir Nvoke',
      click: () => showWindow()
    },
    {
      label: 'Nouvelle note (Ctrl+N)',
      click: () => {
        showWindow();
        mainWindow.webContents.send('trigger-new-note');
      }
    },
    { type: 'separator' },
    {
      label: 'Ouvrir le dossier des notes',
      click: () => {
        shell.openPath(config.notesDir);
      }
    },
    { type: 'separator' },
    {
      label: 'Quitter Nvoke',
      click: () => {
        app.isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    toggleWindow();
  });
}

// IPC Handlers
function setupIpc() {
  ipcMain.handle('notes:list', async () => {
    return notesService.listNotes();
  });

  ipcMain.handle('notes:get', async (_event, filename) => {
    return notesService.getNote(filename);
  });

  ipcMain.handle('notes:save', async (_event, { filename, content, oldFilename, isNewNote }) => {
    markInternalNoteWrite();
    return notesService.saveNote(filename, content, oldFilename, isNewNote);
  });

  ipcMain.handle('notes:delete', async (_event, filename) => {
    markInternalNoteWrite();
    return notesService.deleteNote(filename);
  });

  ipcMain.handle('notes:saveImage', async (_event, { bufferBase64, extension }) => {
    const buffer = Buffer.from(bufferBase64, 'base64');
    return notesService.saveImageBuffer(buffer, extension);
  });

  ipcMain.handle('config:get', async () => {
    return config;
  });

  ipcMain.handle('config:update', async (_event, newPartialConfig) => {
    const prevNotesDir = config.notesDir;
    const prevShortcut = config.shortcut;
    const prevAutoCheck = config.autoCheckUpdates;
    const prevCalUrl = config.calendarIcsUrl;
    const prevCalExcluded = config.calendarExcludedTerms;

    config = { ...config, ...newPartialConfig };
    if (config.isObsidianIntegration && config.obsidianVaultDir) {
      const targetNotesDir = path.join(config.obsidianVaultDir, 'nvoke');
      config.notesDir = targetNotesDir;
      ensureDirSync(config.notesDir);
      ensureDirSync(path.join(config.notesDir, 'images'));
      if (targetNotesDir !== prevNotesDir) {
        notesService.setNotesDir(config.notesDir);
        setupNotesWatcher(config.notesDir);
      }
    } else if (newPartialConfig.notesDir && newPartialConfig.notesDir !== prevNotesDir) {
      ensureDirSync(newPartialConfig.notesDir);
      notesService.setNotesDir(newPartialConfig.notesDir);
      setupNotesWatcher(newPartialConfig.notesDir);
    }
    saveConfig(config);
    if (newPartialConfig.shortcut && newPartialConfig.shortcut !== prevShortcut) {
      registerAppShortcut();
    }
    if (newPartialConfig.alwaysOnTop !== undefined && mainWindow) {
      mainWindow.setAlwaysOnTop(newPartialConfig.alwaysOnTop);
    }
    if (newPartialConfig.launchAtStartup !== undefined) {
      applyStartupSetting(newPartialConfig.launchAtStartup);
    }
    const calChanged = (
      (newPartialConfig.calendarIcsUrl !== undefined && newPartialConfig.calendarIcsUrl !== prevCalUrl) ||
      (newPartialConfig.calendarExcludedTerms !== undefined && newPartialConfig.calendarExcludedTerms !== prevCalExcluded)
    );
    if (calChanged && config.calendarIcsUrl) {
      calendarService.getMeetings({
        url: config.calendarIcsUrl,
        excludedTerms: config.calendarExcludedTerms,
        query: '',
        forceRefresh: true
      }).catch(err => console.warn('Calendar refresh on config update failed:', err.message));
    }
    if (
      newPartialConfig.autoCheckUpdates !== undefined &&
      Boolean(newPartialConfig.autoCheckUpdates) !== Boolean(prevAutoCheck) &&
      updateService
    ) {
      if (newPartialConfig.autoCheckUpdates) {
        updateService.startPeriodicChecks(24 * 60 * 60 * 1000, (updateInfo) => {
          if (updateInfo && updateInfo.updateAvailable && !updateInfo.isDismissed && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('update:available', updateInfo);
          }
        });
      } else {
        updateService.stopPeriodicChecks();
      }
    }
    return config;
  });

  ipcMain.handle('app:selectObsidianVault', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Sélectionner le dossier racine (Second Brain / Vault)'
    });
    if (!result.canceled && result.filePaths.length > 0) {
      return result.filePaths[0];
    }
    return null;
  });

  ipcMain.handle('app:createAiFolders', async (_event, opts = {}) => {
    const baseDir = opts.rootDir || config.obsidianVaultDir || path.dirname(config.notesDir);
    return mcpService.scaffoldSecondBrainWorkspace({
      rootDir: baseDir,
      topicsFolder: opts.topicsFolder || config.obsidianProjectsFolder || 'topics',
      meetingsFolder: opts.meetingsFolder || config.obsidianMeetingsFolder || 'meetings',
      contextFolder: opts.contextFolder || config.obsidianContextFolder || 'context',
      artifactsFolder: opts.artifactsFolder || config.obsidianArtifactsFolder || 'artefacts',
      archiveFolder: opts.archiveFolder || config.obsidianArchivesFolder || 'archive'
    });
  });

  ipcMain.handle('mcp:getStatus', async () => {
    return mcpService.detectAiClients({
      isPackaged: app.isPackaged,
      execPath: process.execPath,
      resourcesPath: process.resourcesPath
    });
  });

  ipcMain.handle('mcp:install', async (_event, { clientId, scaffoldOptions } = {}) => {
    let scaffoldResult = null;
    if (scaffoldOptions && scaffoldOptions.rootDir) {
      scaffoldResult = mcpService.scaffoldSecondBrainWorkspace(scaffoldOptions);
      if (!scaffoldResult.ok) {
        return scaffoldResult;
      }
    }
    const installRes = mcpService.installMcpForClient(clientId, {
      isPackaged: app.isPackaged,
      execPath: process.execPath,
      resourcesPath: process.resourcesPath
    });
    return { ...installRes, scaffoldResult };
  });

  ipcMain.handle('mcp:uninstall', async (_event, { clientId } = {}) => {
    return mcpService.uninstallMcpForClient(clientId);
  });

  function resolvePackagedAsset(filename) {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, filename);
    }
    return path.join(__dirname, '..', 'assets', filename);
  }

  ipcMain.handle('mcp:openMcpb', async () => {
    const mcpbPath = resolvePackagedAsset('nvoke.mcpb');
    if (!fs.existsSync(mcpbPath)) {
      return { ok: false, error: 'Fichier nvoke.mcpb introuvable. Lance npm run build:mcpb.' };
    }
    shell.showItemInFolder(mcpbPath);
    return { ok: true, path: mcpbPath };
  });

  ipcMain.handle('mcp:openAiGuide', async () => {
    const guidePath = resolvePackagedAsset('ai-guide.html');
    if (!fs.existsSync(guidePath)) {
      return { ok: false, error: 'Guide ai-guide.html introuvable.' };
    }
    const err = await shell.openPath(guidePath);
    if (err) {
      return { ok: false, error: err };
    }
    return { ok: true, path: guidePath };
  });

  ipcMain.handle('app:createWelcomeNote', async () => {
    const existing = notesService.listNotes();
    if (existing && existing.length > 0) {
      return { created: false };
    }
    const welcomeContent = [
      '#bienvenue #nvoke #guide',
      '',
      'Bienvenue dans **Nvoke** ! Cette note te sert de terrain de jeu pour tester la syntaxe et la mise en forme.',
      '',
      '## ✨ Mise en forme rapide',
      'Tu peux écrire en **gras**, en *italique*, en <u>souligné</u> ou avec du `code inline`.',
      'Les #tags te permettent de retrouver tes notes instantanément dans l\'onglet **Notes**.',
      '',
      '## ☑️ Tâches interactives (/todo)',
      'Tape `/todo` (ou `- [ ] `) pour créer une tâche. Clique sur le rond pour la cocher ou sur 📅 pour fixer une échéance :',
      '- [ ] Tester de cocher cette première tâche',
      '- [ ] Taper `/` à la ligne pour essayer `/todo`, `/quote` et `/agent`',
      '- [ ] Épingler une note importante depuis la liste **Notes** 📌',
      '',
      '## ❝ Citations (/quote)',
      '> Ceci est une citation créée avec `/quote` (ou `> `). Pratique pour mettre en avant une décision ou un extrait.',
      '',
      '## 🤖 Instructions pour ton Agent I.A. (/agent)',
      'Si tu utilises l\'intégration I.A., tape `/agent` pour laisser une consigne que ton assistant traitera en priorité lors de la review :',
      '@agent Résume cette note de bienvenue et propose-moi 2 idées d\'organisation #nvoke',
      '',
      '## 📊 Tableaux & Raccourcis',
      '| Commande / Raccourci | Action                                               |',
      '| -------------------- | ---------------------------------------------------- |',
      '| `/todo`              | Ajouter une case à cocher interactive                |',
      '| `/quote`             | Ajouter un bloc citation                             |',
      '| `/agent`             | Ajouter une instruction `@agent` pour ta review I.A. |',
      '| `$`                  | Lier une réunion de ton agenda Outlook (.ics)        |',
      '| `Ctrl + Tab`         | Basculer entre Écrire, Notes et Tâches               |'
    ].join('\n');

    markInternalNoteWrite();
    const saved = notesService.saveNote('Welcome.md', welcomeContent, null, true);
    return { created: true, filename: saved.filename };
  });

  ipcMain.handle('app:hide', (_event, { skipSaveNotify = false } = {}) => {
    hideWindow(skipSaveNotify);
  });

  ipcMain.handle('app:openNotesFolder', () => {
    shell.openPath(config.notesDir);
  });

  ipcMain.handle('app:openFolder', (_event, dirPath) => {
    if (dirPath && typeof dirPath === 'string') {
      const resolved = path.resolve(dirPath.trim());
      if (fs.existsSync(resolved)) {
        try {
          if (fs.statSync(resolved).isDirectory()) {
            shell.openPath(resolved);
            return true;
          }
        } catch (_e) {}
      }
    }
    shell.openPath(config.notesDir);
    return false;
  });

  ipcMain.handle('app:selectNotesFolder', async (_event, defaultPath) => {
    const startPath = (defaultPath && typeof defaultPath === 'string' && fs.existsSync(defaultPath))
      ? defaultPath
      : config.notesDir;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: startPath
    });
    if (!result.canceled && result.filePaths.length > 0) {
      return result.filePaths[0];
    }
    return null;
  });

  ipcMain.handle('window:toggleCompanion', () => {
    toggleCompanionMode();
    return isCompanionMode;
  });

  ipcMain.handle('calendar:getMeetings', async (_event, { query = '', forceRefresh = false } = {}) => {
    try {
      return await calendarService.getMeetings({
        url: config.calendarIcsUrl,
        excludedTerms: config.calendarExcludedTerms,
        query,
        forceRefresh
      });
    } catch (err) {
      console.error('Error fetching calendar meetings:', err);
      return { today: [], week: [], matches: [], error: err.message };
    }
  });

  ipcMain.handle('calendar:testUrl', async (_event, { url, excludedTerms } = {}) => {
    return await calendarService.testCalendarUrl(url, excludedTerms);
  });

  ipcMain.handle('app:getVersion', () => {
    return app.getVersion();
  });

  ipcMain.handle('updater:check', async () => {
    if (!updateService) updateService = new UpdateService();
    return await updateService.checkForUpdates();
  });

  ipcMain.handle('updater:openRelease', async (_event, url) => {
    if (!updateService) updateService = new UpdateService();
    updateService.openDownload(url);
  });

  ipcMain.handle('updater:install', async () => {
    if (!updateService) updateService = new UpdateService();
    return updateService.installAndRestart();
  });

  ipcMain.handle('updater:dismiss', async (_event, version) => {
    if (!updateService) updateService = new UpdateService();
    updateService.dismissVersion(version);
  });
}

app.whenReady().then(() => {
  protocol.handle('safe-notes', (request) => {
    try {
      const url = new URL(request.url);
      // safe-notes://note/images/img_123.png -> pathname = "/images/img_123.png"
      const decodedPath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      const resolvedBase = path.resolve(config.notesDir);
      const resolvedFile = path.resolve(config.notesDir, decodedPath);

      // Prevent path traversal outside notesDir
      if (!resolvedFile.startsWith(resolvedBase + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }

      return net.fetch(pathToFileURL(resolvedFile).toString());
    } catch (err) {
      console.error('Error handling safe-notes protocol:', err);
      return new Response('Not found', { status: 404 });
    }
  });

  createWindow();
  applyStartupSetting(config.launchAtStartup !== false);
  setupTray();
  registerAppShortcut();
  setupIpc();

  // Initialize Update Service and schedule daily checks if enabled
  updateService = new UpdateService();
  if (config.autoCheckUpdates !== false) {
    updateService.startPeriodicChecks(24 * 60 * 60 * 1000, (updateInfo) => {
      if (updateInfo && updateInfo.updateAvailable && !updateInfo.isDismissed && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update:available', updateInfo);
      }
    });
  }

  // Pre-fetch calendar in background if URL is configured
  if (config.calendarIcsUrl) {
    calendarService.getMeetings({
      url: config.calendarIcsUrl,
      excludedTerms: config.calendarExcludedTerms,
      query: '',
      forceRefresh: false
    }).catch(err => console.warn('Background calendar pre-fetch failed:', err.message));
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      showWindow();
    }
  });
});

app.on('will-quit', () => {
  if (updateService) {
    try {
      updateService.stopPeriodicChecks();
    } catch (_e) {}
    updateService = null;
  }
  if (notesWatchDebounce) {
    clearTimeout(notesWatchDebounce);
    notesWatchDebounce = null;
  }
  if (notesWatcher) {
    try {
      notesWatcher.close();
    } catch (_e) {}
    notesWatcher = null;
  }
  if (resizeSaveTimeout && config) {
    clearTimeout(resizeSaveTimeout);
    resizeSaveTimeout = null;
    saveConfig(config);
  }
  globalShortcut.unregisterAll();
});
