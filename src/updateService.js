const https = require('https');
const { app, shell } = require('electron');
const { autoUpdater } = require('electron-updater');

const REPO_OWNER = 'Hugo-dmt';
const REPO_NAME = 'nvoke';
const GITHUB_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;

function parseSemver(v) {
  if (!v) return [0, 0, 0];
  const clean = String(v).replace(/^v/i, '').trim();
  const parts = clean.split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  return parts;
}

function isNewerVersion(remote, local) {
  const [rMaj, rMin, rPatch] = parseSemver(remote);
  const [lMaj, lMin, lPatch] = parseSemver(local);
  if (rMaj > lMaj) return true;
  if (rMaj < lMaj) return false;
  if (rMin > lMin) return true;
  if (rMin < lMin) return false;
  return rPatch > lPatch;
}

class UpdateService {
  constructor() {
    this.currentVersion = app.getVersion();
    this.dismissedVersion = null;
    this.lastCheckResult = null;
    this.checkTimer = null;
    this.statusCallback = null;
    this.updateReadyVersion = null;
    this.isChecking = false;

    if (app.isPackaged) {
      this._setupAutoUpdater();
    }
  }

  _emitStatus(payload) {
    if (typeof this.statusCallback === 'function') {
      this.statusCallback(payload);
    }
  }

  _setupAutoUpdater() {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;

    autoUpdater.on('checking-for-update', () => {
      this._emitStatus({
        status: 'checking',
        currentVersion: this.currentVersion
      });
    });

    autoUpdater.on('update-available', (info) => {
      const version = (info && info.version) ? String(info.version).replace(/^v/i, '') : '';
      this.lastCheckResult = {
        status: 'downloading',
        updateAvailable: true,
        readyToInstall: false,
        currentVersion: this.currentVersion,
        latestVersion: version,
        rawTag: `v${version}`,
        releaseUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/tag/v${version}`,
        isDismissed: this.dismissedVersion === version
      };
      this._emitStatus(this.lastCheckResult);
    });

    autoUpdater.on('download-progress', (progress) => {
      const percent = progress && typeof progress.percent === 'number'
        ? Math.max(0, Math.min(100, Math.round(progress.percent)))
        : 0;
      this._emitStatus({
        status: 'downloading',
        updateAvailable: true,
        readyToInstall: false,
        currentVersion: this.currentVersion,
        latestVersion: this.lastCheckResult ? this.lastCheckResult.latestVersion : '',
        percent,
        isDismissed: this.lastCheckResult ? this.lastCheckResult.isDismissed : false
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      const version = (info && info.version) ? String(info.version).replace(/^v/i, '') : '';
      this.updateReadyVersion = version;
      this.lastCheckResult = {
        status: 'downloaded',
        updateAvailable: true,
        readyToInstall: true,
        currentVersion: this.currentVersion,
        latestVersion: version,
        rawTag: `v${version}`,
        releaseUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/tag/v${version}`,
        isDismissed: this.dismissedVersion === version
      };
      this._emitStatus(this.lastCheckResult);
    });

    autoUpdater.on('update-not-available', (info) => {
      const version = (info && info.version) ? String(info.version).replace(/^v/i, '') : this.currentVersion;
      this.lastCheckResult = {
        status: 'up-to-date',
        updateAvailable: false,
        readyToInstall: false,
        currentVersion: this.currentVersion,
        latestVersion: version
      };
      this._emitStatus(this.lastCheckResult);
    });

    autoUpdater.on('error', (err) => {
      console.warn('[UpdateService] AutoUpdater error:', err ? err.message : err);
      this._emitStatus({
        status: 'error',
        updateAvailable: false,
        error: err ? err.message : 'Erreur lors de la mise à jour',
        currentVersion: this.currentVersion
      });
    });
  }

  fetchLatestRelease() {
    return new Promise((resolve, reject) => {
      const options = {
        headers: {
          'User-Agent': `Nvoke-App/${this.currentVersion} (https://github.com/${REPO_OWNER}/${REPO_NAME})`,
          'Accept': 'application/vnd.github.v3+json'
        },
        timeout: 8000
      };

      const req = https.get(GITHUB_API_URL, options, (res) => {
        let rawData = '';
        res.on('data', chunk => { rawData += chunk; });
        res.on('end', () => {
          if (res.statusCode === 404) {
            return resolve(null);
          }
          if (res.statusCode !== 200) {
            return reject(new Error(`GitHub API returned status ${res.statusCode}`));
          }
          try {
            const json = JSON.parse(rawData);
            resolve(json);
          } catch (err) {
            reject(new Error(`Failed to parse GitHub response: ${err.message}`));
          }
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Update check timed out'));
      });

      req.on('error', (err) => {
        reject(err);
      });
    });
  }

  async checkForUpdates() {
    if (this.isChecking) {
      return this.lastCheckResult || { updateAvailable: false, currentVersion: this.currentVersion };
    }

    if (this.updateReadyVersion) {
      return {
        status: 'downloaded',
        updateAvailable: true,
        readyToInstall: true,
        currentVersion: this.currentVersion,
        latestVersion: this.updateReadyVersion,
        isDismissed: false
      };
    }

    this.isChecking = true;
    try {
      if (app.isPackaged) {
        const result = await autoUpdater.checkForUpdates();
        const remoteVersion = result && result.updateInfo && result.updateInfo.version
          ? String(result.updateInfo.version).replace(/^v/i, '')
          : this.currentVersion;
        const updateAvailable = isNewerVersion(remoteVersion, this.currentVersion);
        this.lastCheckResult = {
          status: updateAvailable ? (this.updateReadyVersion ? 'downloaded' : 'downloading') : 'up-to-date',
          updateAvailable,
          readyToInstall: Boolean(this.updateReadyVersion),
          currentVersion: this.currentVersion,
          latestVersion: remoteVersion,
          rawTag: `v${remoteVersion}`,
          releaseUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/tag/v${remoteVersion}`,
          isDismissed: this.dismissedVersion === remoteVersion
        };
        return this.lastCheckResult;
      }

      // Dev mode fallback: check GitHub API without auto-installing over dev Electron
      const release = await this.fetchLatestRelease();
      if (!release || !release.tag_name) {
        this.lastCheckResult = {
          status: 'up-to-date',
          updateAvailable: false,
          readyToInstall: false,
          isDevMode: true,
          currentVersion: this.currentVersion,
          latestVersion: this.currentVersion,
          message: 'Aucune release trouvée sur GitHub'
        };
        return this.lastCheckResult;
      }

      const latestTag = release.tag_name;
      const cleanLatest = latestTag.replace(/^v/i, '');
      const updateAvailable = isNewerVersion(cleanLatest, this.currentVersion);

      let downloadUrl = release.html_url;
      if (Array.isArray(release.assets) && release.assets.length > 0) {
        const setupAsset = release.assets.find(a => a.name.endsWith('.exe'));
        const zipAsset = release.assets.find(a => a.name.endsWith('.zip'));
        if (setupAsset && setupAsset.browser_download_url) {
          downloadUrl = setupAsset.browser_download_url;
        } else if (zipAsset && zipAsset.browser_download_url) {
          downloadUrl = zipAsset.browser_download_url;
        }
      }

      this.lastCheckResult = {
        status: updateAvailable ? 'available-dev' : 'up-to-date',
        updateAvailable,
        readyToInstall: false,
        isDevMode: true,
        currentVersion: this.currentVersion,
        latestVersion: cleanLatest,
        rawTag: latestTag,
        releaseUrl: release.html_url,
        downloadUrl: downloadUrl || release.html_url,
        releaseNotes: release.body || '',
        publishedAt: release.published_at,
        isDismissed: this.dismissedVersion === cleanLatest
      };

      return this.lastCheckResult;
    } catch (err) {
      console.warn('[UpdateService] Update check failed:', err.message);
      this.lastCheckResult = {
        status: 'error',
        updateAvailable: false,
        error: err.message,
        currentVersion: this.currentVersion
      };
      return this.lastCheckResult;
    } finally {
      this.isChecking = false;
    }
  }

  installAndRestart() {
    if (app.isPackaged && this.updateReadyVersion) {
      app.isQuitting = true;
      autoUpdater.quitAndInstall(false, true);
      return true;
    }
    this.openDownload();
    return false;
  }

  dismissVersion(version) {
    this.dismissedVersion = version;
  }

  openDownload(url) {
    const targetUrl = url || (this.lastCheckResult && (this.lastCheckResult.downloadUrl || this.lastCheckResult.releaseUrl)) || `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
    shell.openExternal(targetUrl);
  }

  startPeriodicChecks(intervalMs = 24 * 60 * 60 * 1000, onUpdateStatus) {
    this.statusCallback = onUpdateStatus;
    if (this.checkTimer) clearInterval(this.checkTimer);

    // Initial check delayed by 5 seconds to let app boot smoothly
    setTimeout(async () => {
      const res = await this.checkForUpdates();
      if (!app.isPackaged && res && res.updateAvailable && !res.isDismissed) {
        this._emitStatus(res);
      }
    }, 5000);

    // Periodic check (default: 24h)
    this.checkTimer = setInterval(async () => {
      const res = await this.checkForUpdates();
      if (!app.isPackaged && res && res.updateAvailable && !res.isDismissed) {
        this._emitStatus(res);
      }
    }, intervalMs);
  }

  stopPeriodicChecks() {
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
    }
  }
}

module.exports = {
  UpdateService,
  isNewerVersion,
  parseSemver
};
