const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function run(cmd, inherit = false) {
  return execSync(cmd, {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf-8',
    stdio: inherit ? 'inherit' : 'pipe'
  });
}

function getNextVersion(current, type = 'patch') {
  const parts = current.split('.').map(n => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  if (type === 'major') {
    parts[0]++;
    parts[1] = 0;
    parts[2] = 0;
  } else if (type === 'minor') {
    parts[1]++;
    parts[2] = 0;
  } else {
    parts[2]++;
  }
  return parts.join('.');
}

async function main() {
  const rootDir = path.resolve(__dirname, '..');
  const pkgPath = path.join(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

  // 1. Verify working directory is clean
  const status = run('git status --porcelain').trim();
  if (status) {
    console.error('❌ Des modifications locales non commitées sont présentes.');
    console.error('Veuillez commiter ou remiser vos modifications avant de lancer une release.');
    process.exit(1);
  }

  // 2. Verify current branch is dev
  let currentBranch = run('git branch --show-current').trim();
  if (currentBranch !== 'dev') {
    console.log(`ℹ️ Branche actuelle : "${currentBranch}". Bascule sur "dev"...`);
    run('git checkout dev');
    currentBranch = 'dev';
  }

  // 3. Determine target version
  const argVersion = process.argv[2];
  let targetVersion = '';
  if (argVersion && /^\d+\.\d+\.\d+$/.test(argVersion.replace(/^v/, ''))) {
    targetVersion = argVersion.replace(/^v/, '');
  } else if (['major', 'minor', 'patch'].includes(argVersion)) {
    targetVersion = getNextVersion(pkg.version, argVersion);
  } else {
    targetVersion = getNextVersion(pkg.version, 'patch');
  }

  const tag = `v${targetVersion}`;
  console.log(`\n🚀 Préparation de la release ${tag} (actuelle : v${pkg.version})...\n`);

  // 4. Update package.json
  pkg.version = targetVersion;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');

  // Update package-lock.json if present
  const lockPath = path.join(rootDir, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    try {
      const lock = JSON.parse(fs.readFileSync(lockPath, 'utf-8'));
      lock.version = targetVersion;
      if (lock.packages && lock.packages['']) {
        lock.packages[''].version = targetVersion;
      }
      fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n', 'utf-8');
    } catch (_e) {}
  }

  // 5. Commit version bump on dev
  const filesToAdd = fs.existsSync(lockPath) ? 'package.json package-lock.json' : 'package.json';
  run(`git add ${filesToAdd}`);
  run(`git commit -m "chore(release): bump version to ${tag}"`);
  console.log(`✅ Version incrémentée à ${tag} sur la branche locale dev.`);

  // 6. Check out or create main
  const branches = run('git branch').split('\n').map(b => b.replace('*', '').trim());
  const hasMain = branches.includes('main');

  if (hasMain) {
    run('git checkout main');
  } else {
    run('git checkout -b main');
  }

  // 7. Merge dev into main
  run('git merge dev -m "chore(release): merge dev for ' + tag + '"');
  console.log(`✅ Branche main mise à jour avec les nouveautés de dev.`);

  // 8. Create git tag
  run(`git tag -a ${tag} -m "Release ${tag}"`);
  console.log(`✅ Tag ${tag} créé.`);

  // 9. Build NSIS installer locally as a pre-push sanity check
  console.log(`\n🔨 Compilation locale de l'installeur Windows (NSIS) Nvoke (${tag})...`);
  run('npm run build', true);
  console.log(`✅ Installeur et métadonnées générés avec succès dans dist/ !`);

  // 10. Push ONLY main and tags to origin (dev stays 100% local)
  console.log(`\n📡 Envoi de la branche main et du tag ${tag} vers GitHub...`);
  run(`git push origin main ${tag}`, true);
  console.log(`🎉 Publication terminée sur GitHub (main + tag ${tag}) !`);

  // 11. Switch back to dev for continued local work
  run('git checkout dev');
  console.log(`\n🔄 Retour automatique sur ta branche locale "dev". Bon code !\n`);
}

main().catch(err => {
  console.error('\n❌ Erreur pendant le processus de release :', err.message);
  process.exit(1);
});
