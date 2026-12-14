// Gift Draw - online Christmas gift pairing game.
// Zero npm dependencies. Run: node server.js  (needs Node 16+)
// Open http://localhost:3000  (set PORT to change). Deploy anywhere that runs Node.
// The front end lives in ./public (Three.js is vendored in ./public/vendor).

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 12;
const MIN_PLAYERS = 3;
const PUBLIC = path.join(__dirname, 'public');
const rooms = new Map();

// ---------- game logic ----------
function makeCode() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s;
  do { s = Array.from({ length: 4 }, () => c[crypto.randomInt(c.length)]).join(''); } while (rooms.has(s));
  return s;
}
const newId = () => crypto.randomBytes(8).toString('hex');

// n papers for n players: pairs of equal numbers; if n is odd, one number appears 3 times.
function buildDeck(n) {
  const deck = [];
  let g = 1;
  if (n % 2 === 1) { deck.push(g, g, g); g++; n -= 3; }
  while (n > 0) { deck.push(g, g); g++; n -= 2; }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function results(room) {
  const groups = {};
  room.players.filter(p => p.num != null).sort((a, b) => a.order - b.order)
    .forEach(p => (groups[p.num] = groups[p.num] || []).push(p));
  return Object.keys(groups).map(Number).sort((a, b) => a - b).map(num => {
    const m = groups[num];
    return { num, members: m.map(p => p.name),
      gifts: m.map((p, i) => ({ from: p.name, to: m[(i + 1) % m.length].name })) };
  });
}

function view(room, me) {
  const started = room.status !== 'lobby';
  return {
    code: room.code, status: room.status, hostId: room.hostId, me: me.id, round: room.round,
    min: MIN_PLAYERS, max: MAX_PLAYERS,
    players: room.players.map(p => ({ id: p.id, name: p.name, drawn: p.num != null })),
    papers: started ? room.picks.map(pid => {
      const p = pid && room.players.find(x => x.id === pid);
      return { taken: !!pid, by: p ? p.name : null };
    }) : [],
    myNumber: me.num,
    results: room.status === 'done' ? results(room) : null,
  };
}

function broadcast(room) {
  room.touched = Date.now();
  for (const p of room.players) {
    if (!p.streams.size) continue;
    const msg = 'data: ' + JSON.stringify(view(room, p)) + '\n\n';
    for (const res of p.streams) res.write(msg);
  }
}

function removePlayer(room, p, event) {
  room.players = room.players.filter(x => x !== p);
  for (const res of p.streams) { if (event) res.write('event: ' + event + '\ndata: {}\n\n'); res.end(); }
  p.streams.clear();
  if (!room.players.length) { rooms.delete(room.code); return; }
  if (room.hostId === p.id) room.hostId = room.players[0].id;
  broadcast(room);
}

// ---------- http ----------
function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise(resolve => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 5000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
  });
}
const cleanName = s => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 20);

async function api(req, res, route) {
  const b = await body(req);
  if (route === '/api/create') {
    const name = cleanName(b.name);
    if (!name) return send(res, 400, { error: 'Enter a username.' });
    const room = { code: makeCode(), status: 'lobby', round: 1, players: [], deck: [], picks: [], counter: 0, touched: Date.now() };
    const p = { id: newId(), name, num: null, order: 0, streams: new Set() };
    room.hostId = p.id; room.players.push(p); rooms.set(room.code, room);
    return send(res, 200, { room: room.code, pid: p.id });
  }
  const room = rooms.get(String(b.room || '').trim().toUpperCase());
  if (!room) return send(res, 404, { error: 'Room not found. Check the code.' });
  if (route === '/api/join') {
    const name = cleanName(b.name);
    if (!name) return send(res, 400, { error: 'Enter a username.' });
    if (room.status !== 'lobby') return send(res, 400, { error: 'This game has already started.' });
    if (room.players.length >= MAX_PLAYERS) return send(res, 400, { error: 'Room is full.' });
    if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase()))
      return send(res, 400, { error: 'That username is taken in this room.' });
    const p = { id: newId(), name, num: null, order: 0, streams: new Set() };
    room.players.push(p); broadcast(room);
    return send(res, 200, { room: room.code, pid: p.id });
  }
  const me = room.players.find(p => p.id === b.pid);
  if (!me) return send(res, 403, { error: 'You are not in this room.' });
  if (route === '/api/check') return send(res, 200, { ok: true });
  if (route === '/api/start') {
    if (me.id !== room.hostId) return send(res, 403, { error: 'Only the host can start.' });
    if (room.status !== 'lobby') return send(res, 400, { error: 'Already started.' });
    if (room.players.length < MIN_PLAYERS) return send(res, 400, { error: 'Need at least ' + MIN_PLAYERS + ' players.' });
    room.deck = buildDeck(room.players.length);
    room.picks = room.deck.map(() => null);
    room.status = 'drawing'; broadcast(room);
    return send(res, 200, {});
  }
  if (route === '/api/pick') {
    const pos = b.pos | 0;
    if (room.status !== 'drawing') return send(res, 400, { error: 'Not drawing right now.' });
    if (me.num != null) return send(res, 400, { error: 'You already drew a paper.' });
    if (pos < 0 || pos >= room.deck.length || room.picks[pos]) return send(res, 409, { error: 'Someone just grabbed that paper. Pick another!' });
    room.picks[pos] = me.id; me.num = room.deck[pos]; me.order = ++room.counter;
    if (room.players.every(p => p.num != null)) room.status = 'done';
    broadcast(room);
    return send(res, 200, { num: me.num });
  }
  if (route === '/api/reset') {
    if (me.id !== room.hostId) return send(res, 403, { error: 'Only the host can do this.' });
    room.status = 'lobby'; room.deck = []; room.picks = []; room.counter = 0; room.round++;
    room.players.forEach(p => { p.num = null; p.order = 0; });
    broadcast(room);
    return send(res, 200, {});
  }
  if (route === '/api/leave') {
    // Leaving only removes you while in the lobby; mid-draw the game needs everyone.
    if (room.status === 'lobby') removePlayer(room, me);
    return send(res, 200, {});
  }
  if (route === '/api/kick') {
    if (me.id !== room.hostId) return send(res, 403, { error: 'Only the host can do this.' });
    if (room.status !== 'lobby') return send(res, 400, { error: 'You can only remove players before the draw.' });
    const target = room.players.find(p => p.id === b.target);
    if (!target || target === me) return send(res, 400, { error: 'Player not found.' });
    removePlayer(room, target, 'kicked');
    return send(res, 200, {});
  }
  send(res, 404, { error: 'Unknown action.' });
}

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
  if (req.method === 'POST' && url.pathname.startsWith('/api/')) return api(req, res, url.pathname);
  if (req.method === 'GET' && url.pathname === '/events') {
    const room = rooms.get(String(url.searchParams.get('room') || '').toUpperCase());
    const me = room && room.players.find(p => p.id === url.searchParams.get('pid'));
    if (!me) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    me.streams.add(res);
    res.write('retry: 2000\ndata: ' + JSON.stringify(view(room, me)) + '\n\n');
    req.on('close', () => me.streams.delete(res));
    return;
  }
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, url.pathname);
  res.writeHead(405); res.end();
});

setInterval(() => {                         // keep SSE connections alive
  for (const r of rooms.values()) for (const p of r.players) for (const s of p.streams) s.write(': ping\n\n');
}, 25000);
setInterval(() => {                         // drop rooms idle for 6 hours
  for (const [c, r] of rooms) if (Date.now() - r.touched > 6 * 3600 * 1000) rooms.delete(c);
}, 600000);

server.listen(PORT, () => console.log('Gift Draw running on http://localhost:' + PORT));
