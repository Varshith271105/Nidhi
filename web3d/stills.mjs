// Draws every bot once and saves the pictures to app/bot-stills.js, so the phone never has to draw them for lists,
// the journey road or the first moment of the corner bot. Run after changing how a bot looks:
//   node web3d/build.mjs && node web3d/stills.mjs     then open the address it prints in any browser.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const page = `<!DOCTYPE html><meta charset="utf-8"><title>Bot pictures</title><p id="say">Drawing…</p>
<script src="/roster.js"></script><script src="/nidhi3d.js"></script><script>
(async () => {
  const out = {};
  for (const bot of Roster.ROSTER) {
    const img = new Image(); img.src = Nidhi3D.botStill(bot.id); await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0); out[bot.id] = c.toDataURL('image/webp', 0.86);
    say.textContent = 'Drawing ' + Object.keys(out).length + ' of ' + Roster.ROSTER.length;
  }
  const res = await fetch('/save', { method: 'POST', body: JSON.stringify(out) });
  say.textContent = res.ok ? 'Saved ' + Object.keys(out).length + ' pictures. You can close this.' : 'Could not save';
})();
</script>`;

const server = createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/save') {
    let body = ''; for await (const chunk of req) body += chunk;
    const pictures = JSON.parse(body);
    for (const [id, url] of Object.entries(pictures)) if (!/^[a-z]+$/.test(id) || !/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(url)) return res.writeHead(400).end();
    await writeFile(join(app, 'bot-stills.js'), '// Made by web3d/stills.mjs; do not edit.\nwindow.BOT_STILLS = ' + JSON.stringify(pictures) + ';\n');
    res.writeHead(200).end(); console.log('Wrote app/bot-stills.js'); return setTimeout(() => process.exit(0), 500);
  }
  if (req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(page);
  const name = { '/roster.js': 'roster.js', '/nidhi3d.js': 'nidhi3d.js' }[req.url];
  if (!name) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(await readFile(join(app, name)));
});
server.listen(5320, '127.0.0.1', () => console.log('Open http://localhost:5320 to draw the pictures'));
