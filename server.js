// Gift Draw - online Christmas gift pairing game.
// Zero npm dependencies. Run: node server.js  (needs Node 18+)
// Open http://localhost:3000  (set PORT to change).
// The front end lives in ./public (Three.js is vendored in ./public/vendor).
// On Vercel this file isn't used: public/ is served as static files and api/ handles the game.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { serve } = require('./lib/game');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
function serveStatic(res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch { rel = ''; }
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    const vendor = file.includes(path.sep + 'vendor' + path.sep);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': vendor ? 'public, max-age=604800' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname.startsWith('/api/')) return serve(url.pathname.slice(5), req, res);
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, url.pathname);
  res.writeHead(405); res.end();
});

server.listen(PORT, () => console.log('Gift Draw running on http://localhost:' + PORT));
