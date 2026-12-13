// Tiny local preview server for the app/ folder. Only listens on this computer.
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, 'app');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer((req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  const file = path.join(root, name);
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, body) => {
    if (err) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': (types[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(body);
  });
}).listen(process.env.PORT || 5317, '127.0.0.1', () => console.log('Preview on http://localhost:' + (process.env.PORT || 5317)));
