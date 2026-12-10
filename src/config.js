const fs = require('fs');
const path = require('path');
const os = require('os');

// Config directory in user's home (~/.nvoke) with smooth fallback/migration from ~/.quick_notes
const OLD_USER_DATA_DIR = path.join(os.homedir(), '.quick_notes');
const USER_DATA_DIR = path.join(os.homedir(), '.nvoke');
const CONFIG_FILE = path.join(USER_DATA_DIR, 'config.json');

const DEFAULT_CONFIG = {
  shortcut: 'CommandOrControl+Alt+N',
  notesDir: path.join(USER_DATA_DIR, 'notes'),
  theme: 'dark', // 'dark' | 'light'
  windowWidth: 760,
  windowHeight: 520,
  alwaysOnTop: true,
  hideOnBlur: false,
  calendarIcsUrl: '',
  calendarExcludedTerms: 'NOTO2A',
  isObsidianIntegration: false,
  obsidianVaultDir: '',
  obsidianProjectsFolder: 'topics',
  obsidianMeetingsFolder: 'meetings',
  obsidianContextFolder: 'context',
  obsidianArtifactsFolder: 'artefacts',
  obsidianArchivesFolder: 'archive',
  autoCheckUpdates: true,
  launchAtStartup: true,
  pinnedNoteFilename: null,
  inProgressNoteFilenames: [],
  hasCompletedOnboarding: false,
  aiFoldersConfigured: false
};

function ensureDirSync(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function migrateOldConfigIfNeeded() {
  if (!fs.existsSync(USER_DATA_DIR) && fs.existsSync(OLD_USER_DATA_DIR)) {
    try {
      fs.renameSync(OLD_USER_DATA_DIR, USER_DATA_DIR);
      const cfgPath = path.join(USER_DATA_DIR, 'config.json');
      if (fs.existsSync(cfgPath)) {
        const raw = fs.readFileSync(cfgPath, 'utf-8');
        const updated = raw.replace(/\.quick_notes/g, '.nvoke');
        fs.writeFileSync(cfgPath, updated, 'utf-8');
      }
    } catch (err) {
      console.warn('Migration from .quick_notes failed:', err);
    }
  }
}

function loadConfig() {
  migrateOldConfigIfNeeded();
  ensureDirSync(USER_DATA_DIR);
  if (!fs.existsSync(CONFIG_FILE)) {
    saveConfig(DEFAULT_CONFIG);
    ensureDirSync(DEFAULT_CONFIG.notesDir);
    return { ...DEFAULT_CONFIG };
  }

  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    const config = { ...DEFAULT_CONFIG, ...parsed };
    // Existing users with an already-configured config.json skip onboarding automatically
    if (parsed.hasCompletedOnboarding === undefined) {
      config.hasCompletedOnboarding = true;
    }
    if (parsed.isObsidianIntegration && parsed.aiFoldersConfigured === undefined) {
      config.aiFoldersConfigured = true;
    }
    if (!Array.isArray(config.inProgressNoteFilenames)) {
      config.inProgressNoteFilenames = [];
    }
    if (config.isObsidianIntegration && config.obsidianVaultDir) {
      config.notesDir = path.join(config.obsidianVaultDir, 'nvoke');
      ensureDirSync(config.notesDir);
      ensureDirSync(path.join(config.notesDir, 'images'));
    } else {
      ensureDirSync(config.notesDir);
    }
    return config;
  } catch (err) {
    console.error('Error reading config file, falling back to defaults:', err);
    return { ...DEFAULT_CONFIG };
  }
}

function saveConfig(newConfig) {
  ensureDirSync(USER_DATA_DIR);
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(newConfig, null, 2), 'utf-8');
}

module.exports = {
  USER_DATA_DIR,
  CONFIG_FILE,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  ensureDirSync
};
