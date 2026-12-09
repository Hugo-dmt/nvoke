const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  listNotes: () => ipcRenderer.invoke('notes:list'),
  getNote: (filename) => ipcRenderer.invoke('notes:get', filename),
  saveNote: (noteData) => ipcRenderer.invoke('notes:save', noteData),
  deleteNote: (filename) => ipcRenderer.invoke('notes:delete', filename),
  saveImage: (imageData) => ipcRenderer.invoke('notes:saveImage', imageData),

  getConfig: () => ipcRenderer.invoke('config:get'),
  updateConfig: (newConfig) => ipcRenderer.invoke('config:update', newConfig),

  getCalendarMeetings: (query, forceRefresh) => ipcRenderer.invoke('calendar:getMeetings', { query, forceRefresh }),
  testCalendarUrl: (url, excludedTerms) => ipcRenderer.invoke('calendar:testUrl', { url, excludedTerms }),

  hideApp: (options) => ipcRenderer.invoke('app:hide', options),
  openNotesFolder: () => ipcRenderer.invoke('app:openNotesFolder'),
  openFolder: (dirPath) => ipcRenderer.invoke('app:openFolder', dirPath),
  selectNotesFolder: (defaultPath) => ipcRenderer.invoke('app:selectNotesFolder', defaultPath),
  selectObsidianVault: () => ipcRenderer.invoke('app:selectObsidianVault'),
  createAiFolders: (opts) => ipcRenderer.invoke('app:createAiFolders', opts),
  createWelcomeNote: () => ipcRenderer.invoke('app:createWelcomeNote'),

  // MCP Server & 1-Click AI Client Integration
  getMcpStatus: () => ipcRenderer.invoke('mcp:getStatus'),
  installMcpClient: (payload) => ipcRenderer.invoke('mcp:install', payload),
  uninstallMcpClient: (payload) => ipcRenderer.invoke('mcp:uninstall', payload),
  openMcpbBundle: () => ipcRenderer.invoke('mcp:openMcpb'),
  openAiGuide: () => ipcRenderer.invoke('mcp:openAiGuide'),

  toggleCompanionMode: () => ipcRenderer.invoke('window:toggleCompanion'),
  onCompanionModeChanged: (callback) => {
    ipcRenderer.removeAllListeners('companion-mode-changed');
    ipcRenderer.on('companion-mode-changed', (_e, isCompanion) => callback(isCompanion));
  },

  onWindowShown: (callback) => {
    ipcRenderer.removeAllListeners('window-shown');
    ipcRenderer.on('window-shown', () => callback());
  },
  onWindowWillHide: (callback) => {
    ipcRenderer.removeAllListeners('window-will-hide');
    ipcRenderer.on('window-will-hide', () => callback());
  },
  onTriggerNewNote: (callback) => {
    ipcRenderer.removeAllListeners('trigger-new-note');
    ipcRenderer.on('trigger-new-note', () => callback());
  },
  onNotesDirChanged: (callback) => {
    ipcRenderer.removeAllListeners('notes-dir-changed');
    ipcRenderer.on('notes-dir-changed', () => callback());
  },

  // Updates & Versioning
  getAppVersion: () => ipcRenderer.invoke('app:getVersion'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  openRelease: (url) => ipcRenderer.invoke('updater:openRelease', url),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  dismissUpdate: (version) => ipcRenderer.invoke('updater:dismiss', version),
  onUpdateAvailable: (callback) => {
    ipcRenderer.removeAllListeners('update:available');
    ipcRenderer.on('update:available', (_e, info) => callback(info));
  }
});
