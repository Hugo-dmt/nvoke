const https = require('https');
const { app, shell } = require('electron');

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
            // No releases published yet on repository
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
    try {
      const release = await this.fetchLatestRelease();
      if (!release || !release.tag_name) {
        this.lastCheckResult = {
          updateAvailable: false,
          currentVersion: this.currentVersion,
          latestVersion: this.currentVersion,
          message: 'Aucune release trouvée sur GitHub'
        };
        return this.lastCheckResult;
      }

      const latestTag = release.tag_name;
      const cleanLatest = latestTag.replace(/^v/i, '');
      const updateAvailable = isNewerVersion(cleanLatest, this.currentVersion);

      // Find direct download link if assets are attached (prefer .zip, then .exe)
      let downloadUrl = release.html_url;
      if (Array.isArray(release.assets) && release.assets.length > 0) {
        const zipAsset = release.assets.find(a => a.name.endsWith('.zip'));
        const exeAsset = release.assets.find(a => a.name.endsWith('.exe'));
        if (zipAsset && zipAsset.browser_download_url) {
          downloadUrl = zipAsset.browser_download_url;
        } else if (exeAsset && exeAsset.browser_download_url) {
          downloadUrl = exeAsset.browser_download_url;
        }
      }

      this.lastCheckResult = {
        updateAvailable,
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
        updateAvailable: false,
        error: err.message,
        currentVersion: this.currentVersion
      };
      return this.lastCheckResult;
    }
  }

  dismissVersion(version) {
    this.dismissedVersion = version;
  }

  openDownload(url) {
    const targetUrl = url || (this.lastCheckResult && this.lastCheckResult.downloadUrl) || `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
    shell.openExternal(targetUrl);
  }

  startPeriodicChecks(intervalMs = 24 * 60 * 60 * 1000, onUpdateAvailable) {
    if (this.checkTimer) clearInterval(this.checkTimer);

    // Initial check delayed by 5 seconds to let app boot smoothly
    setTimeout(async () => {
      const res = await this.checkForUpdates();
      if (res && res.updateAvailable && !res.isDismissed && typeof onUpdateAvailable === 'function') {
        onUpdateAvailable(res);
      }
    }, 5000);

    // Periodic check (default: 24h)
    this.checkTimer = setInterval(async () => {
      const res = await this.checkForUpdates();
      if (res && res.updateAvailable && !res.isDismissed && typeof onUpdateAvailable === 'function') {
        onUpdateAvailable(res);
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
