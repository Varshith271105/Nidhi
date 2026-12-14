// Assembles the website into dist/site/, ready for any static host.
//   node site/build.mjs           build
//   node site/build.mjs --serve   build, then preview on http://localhost:5330
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'site');
const put = (from, to) => cpSync(join(root, from), join(out, to), { recursive: true });

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'download'), { recursive: true });
for (const f of ['index.html', 'site.css', 'site.js', 'config.js', 'mark.svg']) put('site/' + f, f);
cpSync(join(root, 'app'), join(out, 'app'), { recursive: true, filter: (src) => !src.startsWith(join(root, 'app', 'vendor')) });
put('site/shots', 'shots');   // taken from the current app at 390x844, twice the pixels

// The sample data is the tests' own, turned into a browser script.
const demo = readFileSync(join(root, 'tests', 'demo-data.js'), 'utf8');
const inBrowser = demo.replace("require('../app/store.js')", 'window.Store').replace(/module\.exports\s*=[^;]+;/, 'window.demoComplete = demoComplete;');
if (inBrowser.includes('require(') || !inBrowser.includes('window.demoComplete')) throw new Error('tests/demo-data.js changed shape');
writeFileSync(join(out, 'demo.js'), `(function () {\n${inBrowser}\n})();\n`);

// Only the share copy is published: the full build asks for notification access.
const apk = join(root, 'dist', 'Nidhi-share.apk');
if (existsSync(apk)) cpSync(apk, join(out, 'download', 'Nidhi.apk'));
else console.warn('No dist/Nidhi-share.apk yet: the download button will say "APK coming soon".');
console.log('Built', out);

if (process.argv.includes('--serve')) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.apk': 'application/vnd.android.package-archive' };
  createServer(async (req, res) => {
    const name = req.url.split('?')[0].slice(1) || 'index.html';
    const file = join(out, name);
    if (!file.startsWith(out + sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': (types[extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  }).listen(5330, '127.0.0.1', () => console.log('Preview on http://localhost:5330'));
}
