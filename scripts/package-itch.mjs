import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const rootDir = process.cwd();
const itchDir = path.join(rootDir, 'release', 'strikevector-itch-html5');
const zipPath = path.join(rootDir, 'release', 'strikevector-itch-html5.zip');

// Standard IEEE 802.3 CRC32 table for ZIP headers
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, baseDir = dir) {
  const list = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      list.push(...collectFiles(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      list.push({ rel, full });
    }
  }
  return list.sort((a, b) => a.rel.localeCompare(b.rel));
}

function createZipFromDir(sourceDir, outZipPath) {
  const files = collectFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const raw = fs.readFileSync(file.full);
    const nameBuf = Buffer.from(file.rel, 'utf8');
    const crc = crc32(raw);

    // MP3 files are already compressed; store them directly for speed & clean ratio
    const isAlreadyCompressed = path.extname(file.rel).toLowerCase() === '.mp3';
    const method = isAlreadyCompressed ? 0 : 8;
    const dataBuf = isAlreadyCompressed ? raw : zlib.deflateRawSync(raw, { level: 9 });

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed to extract (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBuf.copy(localHeader, 30);

    localParts.push(localHeader, dataBuf);

    const centralHeader = Buffer.alloc(46 + nameBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBuf.copy(centralHeader, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const finalZip = Buffer.concat([...localParts, centralDir, eocd]);
  fs.writeFileSync(outZipPath, finalZip);
  return files.length;
}

console.log('1/3 Building static HTML5 client (VITE_ITCH_STATIC=true, base=./)...');
fs.rmSync(itchDir, { recursive: true, force: true });
execSync('npx vite build --base=./ --outDir release/strikevector-itch-html5 --emptyOutDir', {
  stdio: 'inherit',
  cwd: rootDir,
  env: {
    ...process.env,
    VITE_ITCH_STATIC: 'true',
  },
});

console.log('2/3 Pruning non-runtime files from itch.io export...');
const aiStudioAssetsDir = path.join(itchDir, 'assets', 'aistudio');
if (fs.existsSync(aiStudioAssetsDir)) {
  for (const entry of fs.readdirSync(aiStudioAssetsDir)) {
    const ext = path.extname(entry).toLowerCase();
    if (ext === '.png' || ext === '.txt') {
      fs.rmSync(path.join(aiStudioAssetsDir, entry), { force: true });
    }
  }
}

console.log('3/3 Creating release/strikevector-itch-html5.zip...');
fs.rmSync(zipPath, { force: true });
const fileCount = createZipFromDir(itchDir, zipPath);

const stats = fs.statSync(zipPath);
const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`itch.io HTML5 package ready: ${zipPath} (${fileCount} files, ${sizeMb} MB)`);
