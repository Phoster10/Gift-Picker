// Game rules. These run in the host's browser, which holds the only copy of the room.

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 3;

// Unbiased random whole number from 0 to n - 1.
function randomInt(n) {
  const limit = 2 ** 32 - (2 ** 32 % n), a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= limit);
  return a[0] % n;
}
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
export const makeCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[randomInt(24)]).join('');
export const cleanName = s => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 20);
// `id` is public (everyone in the room sees it); `key` is the player's private credential.
const newPlayer = name => ({ id: newId(), key: newId(), name, num: null, order: 0 });

export function newRoom(code, name) {
  const host = newPlayer(name);
  return { v: 1, code, status: 'lobby', round: 1, hostId: host.id, players: [host], deck: [], picks: [], counter: 0, kicked: [], touched: Date.now() };
}

// n papers for n players: pairs of equal numbers; if n is odd, one number appears 3 times.
function buildDeck(n) {
  const deck = [];
  let g = 1;
  if (n % 2 === 1) { deck.push(g, g, g); g++; n -= 3; }
  while (n > 0) { deck.push(g, g); g++; n -= 2; }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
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

// What one player is allowed to see.
export function view(room, me) {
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
const ok = body => ({ status: 200, body: body || {} });

function join(room, data) {
  const name = cleanName(data.name);
  if (!name) return fail(400, 'Enter a username.');
  if (room.status !== 'lobby') return fail(400, 'This game has already started.');
  if (room.players.length >= MAX_PLAYERS) return fail(400, 'Room is full.');
  if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase())) return fail(400, 'That username is taken in this room.');
  const p = newPlayer(name);
  room.players.push(p);
  return ok({ room: room.code, pid: p.key });
}

const actions = {
  start(room, me) {
    if (me.id !== room.hostId) return fail(403, 'Only the host can start.');
    if (room.status !== 'lobby') return fail(400, 'Already started.');
    if (room.players.length < MIN_PLAYERS) return fail(400, 'Need at least ' + MIN_PLAYERS + ' players.');
    room.deck = buildDeck(room.players.length);
    room.picks = room.deck.map(() => null);
    room.status = 'drawing';
    return ok();
  },
  pick(room, me, data) {
    const pos = data.pos | 0;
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
    return ok();
  },
  leave(room, me) {
    // Leaving only removes you while in the lobby; mid-draw the game needs everyone.
    if (room.status === 'lobby' && me.id !== room.hostId) room.players = room.players.filter(p => p !== me);
    return ok();
  },
  kick(room, me, data) {
    if (me.id !== room.hostId) return fail(403, 'Only the host can do this.');
    if (room.status !== 'lobby') return fail(400, 'You can only remove players before the draw.');
    const target = room.players.find(p => p.id === data.target);
    if (!target || target === me) return fail(400, 'Player not found.');
    room.players = room.players.filter(p => p !== target);
    room.kicked.push(target.key);
    return ok();
  },
};

// Runs one request against the room. `room.v` goes up whenever the room may have changed.
export function handle(room, action, key, data) {
  data = data || {};
  let reply;
  if (action === 'join') reply = join(room, data);
  else {
    const me = room.players.find(p => p.key === key);
    if (!me) return room.kicked.includes(key) ? fail(410, 'The host removed you from the room.') : fail(403, 'You are not in this room.');
    if (action === 'state') return ok({ state: view(room, me) });
    if (!Object.hasOwn(actions, action)) return fail(404, 'Unknown action.');
    reply = actions[action](room, me, data);
  }
  if (reply.status === 200) { room.v++; room.touched = Date.now(); }
  return reply;
}
