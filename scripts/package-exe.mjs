import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const electronWebDir = path.join(rootDir, 'dist-electron');
const releaseExeDir = path.join(rootDir, 'release', 'strikevector-exe');

function hasBinary(cmd) {
  try {
    execSync(process.platform === 'win32' ? `where ${cmd}` : `command -v ${cmd}`, {
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

function run(cmd, extraEnv = {}) {
  console.log(`> ${cmd}`);
  execSync(cmd, {
    stdio: 'inherit',
    cwd: rootDir,
    env: {
      ...process.env,
      ...extraEnv,
    },
  });
}

console.log('1/4 Building standalone Electron web assets (Vite -> dist-electron/)...');
fs.rmSync(electronWebDir, { recursive: true, force: true });
run('npx vite build --base=./ --outDir dist-electron --emptyOutDir', {
  VITE_ITCH_STATIC: 'true',
});

console.log('2/4 Pruning non-runtime design/reference files from dist-electron/...');
const aiStudioAssetsDir = path.join(electronWebDir, 'assets', 'aistudio');
if (fs.existsSync(aiStudioAssetsDir)) {
  for (const entry of fs.readdirSync(aiStudioAssetsDir)) {
    const ext = path.extname(entry).toLowerCase();
    if (ext === '.png' || ext === '.txt') {
      fs.rmSync(path.join(aiStudioAssetsDir, entry), { force: true });
    }
  }
}

console.log('3/4 Preparing release/strikevector-exe/ output directory...');
fs.rmSync(releaseExeDir, { recursive: true, force: true });

const isWindowsHost = process.platform === 'win32';
const hasWine = !isWindowsHost && (hasBinary('wine') || hasBinary('wine64'));
const dirOnlyFlag = process.argv.includes('--dir');

console.log('4/4 Packaging Windows Electron .exe with electron-builder...');
if (isWindowsHost && !dirOnlyFlag) {
  run('npx electron-builder --win --config electron-builder.json');
} else if (hasWine && !dirOnlyFlag) {
  run('npx electron-builder --win --config electron-builder.json');
} else {
  if (!isWindowsHost && !dirOnlyFlag) {
    console.log(
      '[STRIKEVECTOR] Non-Windows host without Wine detected: building unpacked Windows x64 Electron binary (--dir).',
    );
    console.log(
      '[STRIKEVECTOR] Run `npm run package:exe` or `deploy\\windows\\build-exe.bat` on Windows to also produce Portable + Setup .exe installers.',
    );
  }
  run(
    'npx electron-builder --win --dir --config electron-builder.json -c.win.signAndEditExecutable=false',
  );
}

console.log('\nElectron Windows package outputs:');
if (fs.existsSync(releaseExeDir)) {
  for (const entry of fs.readdirSync(releaseExeDir)) {
    const full = path.join(releaseExeDir, entry);
    const stat = fs.statSync(full);
    if (stat.isFile() && entry.toLowerCase().endsWith('.exe')) {
      const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);
      console.log(`  - ${full} (${sizeMb} MB)`);
    } else if (stat.isDirectory() && entry === 'win-unpacked') {
      const exeInside = path.join(full, 'STRIKEVECTOR.exe');
      console.log(`  - ${exeInside}${fs.existsSync(exeInside) ? ' (ready)' : ''}`);
    }
  }
}
