// Game rules and API actions, shared by server.js (local) and api/ (Vercel).

const crypto = require('crypto');
const { store, missing } = require('./store');

const MAX_PLAYERS = 12;
const MIN_PLAYERS = 3;

const newId = () => crypto.randomBytes(8).toString('hex');
const makeCode = () => {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length: 4 }, () => c[crypto.randomInt(c.length)]).join('');
};
const cleanName = s => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 20);
// `id` is public (everyone in the room sees it); `key` is the player's private credential.
const newPlayer = name => ({ id: newId(), key: newId(), name, num: null, order: 0 });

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
    v: room.v, code: room.code, status: room.status, hostId: room.hostId, me: me.id, round: room.round,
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

const fail = (status, error) => ({ status, body: { error } });
const ok = body => ({ status: 200, body });

function removePlayer(room, p) {
  room.players = room.players.filter(x => x !== p);
  if (room.hostId === p.id && room.players.length) room.hostId = room.players[0].id;
}

// Each action changes `room` in place and returns a reply. A 200 reply means "save the room".
const actions = {
  start(room, me) {
    if (me.id !== room.hostId) return fail(403, 'Only the host can start.');
    if (room.status !== 'lobby') return fail(400, 'Already started.');
    if (room.players.length < MIN_PLAYERS) return fail(400, 'Need at least ' + MIN_PLAYERS + ' players.');
    room.deck = buildDeck(room.players.length);
    room.picks = room.deck.map(() => null);
    room.status = 'drawing';
    return ok({});
  },
  pick(room, me, b) {
    const pos = b.pos | 0;
    if (room.status !== 'drawing') return fail(400, 'Not drawing right now.');
    if (me.num != null) return fail(400, 'You already drew a paper.');
    if (pos < 0 || pos >= room.deck.length || room.picks[pos]) return fail(409, 'Someone just grabbed that paper. Pick another!');
    room.picks[pos] = me.id; me.num = room.deck[pos]; me.order = ++room.counter;
    if (room.players.every(p => p.num != null)) room.status = 'done';
    return ok({ num: me.num });
  },
  reset(room, me) {
    if (me.id !== room.hostId) return fail(403, 'Only the host can do this.');
    room.status = 'lobby'; room.deck = []; room.picks = []; room.counter = 0; room.round++;
    room.players.forEach(p => { p.num = null; p.order = 0; });
    return ok({});
  },
  leave(room, me) {
    // Leaving only removes you while in the lobby; mid-draw the game needs everyone.
    if (room.status === 'lobby') removePlayer(room, me);
    return ok({});
  },
  kick(room, me, b) {
    if (me.id !== room.hostId) return fail(403, 'Only the host can do this.');
    if (room.status !== 'lobby') return fail(400, 'You can only remove players before the draw.');
    const target = room.players.find(p => p.id === b.target);
    if (!target || target === me) return fail(400, 'Player not found.');
    removePlayer(room, target);
    room.kicked.push(target.key);
    return ok({});
  },
};

async function create(b) {
  const name = cleanName(b.name);
  if (!name) return fail(400, 'Enter a username.');
  const p = newPlayer(name);
  for (let i = 0; i < 20; i++) {
    const room = { v: 1, code: makeCode(), status: 'lobby', round: 1, hostId: p.id, players: [p], deck: [], picks: [], counter: 0, kicked: [] };
    if (await store.create(room)) return ok({ room: room.code, pid: p.key });
  }
  return fail(503, 'Could not create a room. Try again.');
}

// Runs `change` on the latest copy of a room, retrying if another request saved first.
async function update(code, change) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const room = await store.get(code);
    if (!room) return fail(404, 'Room not found. Check the code.');
    const version = room.v;
    const reply = change(room);
    if (reply.status !== 200) return reply;
    room.v++;
    if (await store.swap(code, version, room.players.length ? room : null)) return reply;
    await new Promise(r => setTimeout(r, 10 + Math.random() * 40));
  }
  return fail(503, 'The room is busy. Try again.');
}

async function handle(action, b) {
  if (missing) return fail(500, 'The game database is not connected yet.');
  b = b || {};
  if (action === 'create') return create(b);
  const code = String(b.room || '').trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) return fail(404, 'Room not found. Check the code.');

  if (action === 'join') {
    const name = cleanName(b.name);
    if (!name) return fail(400, 'Enter a username.');
    const p = newPlayer(name);
    return update(code, room => {
      if (room.status !== 'lobby') return fail(400, 'This game has already started.');
      if (room.players.length >= MAX_PLAYERS) return fail(400, 'Room is full.');
      if (room.players.some(x => x.name.toLowerCase() === name.toLowerCase())) return fail(400, 'That username is taken in this room.');
      room.players.push(p);
      return ok({ room: room.code, pid: p.key });
    });
  }

  // Browsers call this every second or two. It only reads.
  if (action === 'state') {
    const room = await store.get(code);
    if (!room) return fail(404, 'Room not found. Check the code.');
    const me = room.players.find(p => p.key === b.pid);
    if (!me) return room.kicked.includes(b.pid) ? fail(410, 'The host removed you from the room.') : fail(403, 'You are not in this room.');
    return ok(b.v === room.v ? { unchanged: true } : { state: view(room, me) });
  }

  if (!Object.hasOwn(actions, action)) return fail(404, 'Unknown action.');
  return update(code, room => {
    const me = room.players.find(p => p.key === b.pid);
    if (!me) return fail(403, 'You are not in this room.');
    const reply = actions[action](room, me, b);
    // Send the new state back so the player who acted sees it immediately.
    if (reply.status === 200 && action !== 'leave') reply.body.state = { ...view(room, me), v: room.v + 1 };
    return reply;
  });
}

// Node request handler used by both entry points.
async function serve(action, req, res) {
  let reply;
  try {
    reply = await handle(action, await readBody(req));
  } catch (e) {
    console.error(e);
    reply = fail(500, 'The game server hit a problem. Try again.');
  }
  res.writeHead(reply.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(reply.body));
}

async function readBody(req) {
  try {
    if (req.body !== undefined) return typeof req.body === 'object' ? req.body : JSON.parse(req.body); // Vercel pre-parses
    let d = '';
    for await (const c of req) { d += c; if (d.length > 5000) return {}; }
    return JSON.parse(d || '{}');
  } catch {
    return {};
  }
}

module.exports = { serve };
