import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const releaseDir = path.join(rootDir, 'release', 'strikevector-win');

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: rootDir });
}

console.log('1/4 Building client assets (Vite)...');
run('npm run build');

console.log('2/4 Bundling production server (esbuild -> dist-server/server.mjs)...');
run('npm run build:server');

console.log('3/4 Assembling Windows self-host package...');
fs.rmSync(releaseDir, { recursive: true, force: true });
fs.mkdirSync(releaseDir, { recursive: true });

// Copy compiled frontend & server
fs.cpSync(path.join(rootDir, 'dist'), path.join(releaseDir, 'dist'), { recursive: true });
fs.mkdirSync(path.join(releaseDir, 'dist-server'), { recursive: true });
fs.copyFileSync(
  path.join(rootDir, 'dist-server', 'server.mjs'),
  path.join(releaseDir, 'dist-server', 'server.mjs'),
);

// Build lean production package.json for Windows runtime (excludes vite/esbuild/tsx/tailwind)
const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const omitRuntimeDeps = new Set([
  'vite',
  '@vitejs/plugin-react',
  '@tailwindcss/vite',
  'drizzle-kit',
  '@types/pg',
  '@types/ws',
]);
const prodDeps = {};
for (const [name, version] of Object.entries(rootPkg.dependencies || {})) {
  if (!omitRuntimeDeps.has(name)) {
    prodDeps[name] = version;
  }
}

const prodPkg = {
  name: rootPkg.name || 'strikevector',
  private: true,
  version: rootPkg.version || '1.0.0',
  description: rootPkg.description || 'STRIKEVECTOR Self-Hosted Server',
  author: rootPkg.author || 'Gemini',
  type: 'module',
  scripts: {
    start: 'node dist-server/server.mjs',
  },
  dependencies: prodDeps,
  overrides: {
    'node-domexception': 'npm:empty-npm-package@1.0.0',
  },
  allowScripts: {
    protobufjs: false,
    '@firebase/util': false,
  },
};
fs.writeFileSync(path.join(releaseDir, 'package.json'), `${JSON.stringify(prodPkg, null, 2)}\n`);

// Copy env example & optional firebase config
fs.copyFileSync(path.join(rootDir, '.env.example'), path.join(releaseDir, '.env.example'));
const fbCfgPath = path.join(rootDir, 'firebase-applet-config.json');
if (fs.existsSync(fbCfgPath)) {
  fs.copyFileSync(fbCfgPath, path.join(releaseDir, 'firebase-applet-config.json'));
}

// Copy Windows runtime scripts & documentation (exclude repo-only build-exe.bat)
const winDeployDir = path.join(rootDir, 'deploy', 'windows');
for (const file of fs.readdirSync(winDeployDir)) {
  if (file === 'build-exe.bat') continue;
  fs.copyFileSync(path.join(winDeployDir, file), path.join(releaseDir, file));
}

console.log('4/4 Packaging archive (if zip utility is available)...');
const zipPath = path.join(rootDir, 'release', 'strikevector-win.zip');
fs.rmSync(zipPath, { force: true });
try {
  execSync('zip -qr ../strikevector-win.zip .', {
    cwd: releaseDir,
    stdio: 'ignore',
  });
  console.log(`Created zip archive: ${zipPath}`);
} catch {
  console.log('zip CLI not found; folder bundle is ready at release/strikevector-win/');
}

console.log(`Windows self-host bundle ready: ${releaseDir}`);
