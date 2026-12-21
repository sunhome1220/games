#!/usr/bin/env node
// 更新多檔版 qiaolian 的版本號（version.js）、快取參數（?v=...）與內嵌更新提示。
// 用法：node qiaolian/tools/bump_version.js [版本號] [更新說明]
// 或透過環境變數：NOTE="更新說明" bash qiaolian/tools/sync.sh [版本號]
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dir = path.resolve(__dirname, '..');
const now = new Date(Date.now() + 8 * 3600e3);
const pad = (n) => String(n).padStart(2, '0');
const defaultVer = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}.${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}`;

let ver = process.argv[2] || process.env.VER || defaultVer;
let note = process.argv[3] !== undefined ? process.argv[3] : (process.env.NOTE || '');

const files = [
  'css/style.css',
  'data/terrain.js',
  'data/geo.js',
  'js/core.js',
  'js/tower.js',
  'js/surroundings.js',
  'js/interior-plans.js',
  'js/interior-core.js',
  'js/daylight.js',
  'js/app.js',
];

const indexPath = path.join(dir, 'index.html');
const verPath = path.join(dir, 'version.js');
const rawHtml = fs.readFileSync(indexPath, 'utf8');
const normHtml = rawHtml
  .replace(/\?v=[0-9.-]+/g, '?v=VER')
  .replace(/const VERSION = '[^']+', NOTE = .*, box =/, "const VERSION = 'VER', NOTE = \"\", box =");

const h = crypto.createHash('md5');
h.update(normHtml);
for (const rel of files) {
  const p = path.join(dir, rel);
  if (fs.existsSync(p)) h.update(fs.readFileSync(p));
}
const hash = h.digest('hex').slice(0, 8);

if (fs.existsSync(verPath) && !process.env.FORCE_BUMP) {
  const prev = fs.readFileSync(verPath, 'utf8');
  if (prev.includes(`HASH = '${hash}'`)) {
    const mv = prev.match(/const VERSION = '([^']+)'/);
    const mn = prev.match(/^const NOTE = (.*);$/m);
    if (mv) ver = mv[1];
    if (mn && !note) note = JSON.parse(mn[1]);
  }
}

const verContent = [
  '// 由 tools/sync.sh（tools/bump_version.js）產生，請勿手動修改',
  `const VERSION = '${ver}';`,
  `const HASH = '${hash}';`,
  `const NOTE = ${JSON.stringify(note)};`,
  '',
].join('\n');
fs.writeFileSync(verPath, verContent, 'utf8');

const updatedHtml = rawHtml
  .replace(/((?:css|data|js)\/[a-zA-Z0-9_.-]+)\?v=[0-9.-]+/g, `$1?v=${ver}`)
  .replace(
    /const VERSION = '[^']+', NOTE = .*, box =/,
    `const VERSION = '${ver}', NOTE = ${JSON.stringify(note)}, box =`
  );
fs.writeFileSync(indexPath, updatedHtml, 'utf8');
console.log(`synced qiaolian (${files.length + 1} files), VERSION ${ver}, HASH ${hash}`);
