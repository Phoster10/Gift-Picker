// Connects the players without a game server. The host's browser holds the room and everyone else
// connects to it directly (WebRTC, through PeerJS). PeerJS's free public service only introduces
// the two sides; it doesn't store the game.

import * as game from './game.js';

const PREFIX = 'giftdraw-room-';      // the room code turns into the host's address
const HOST_KEY = 'giftdraw:host';     // the host's copy of the room, so a reload doesn't lose it
const MAX_AGE = 6 * 3600 * 1000;

let on = { state() {}, status() {}, gone() {} };
export function listen(handlers) { on = handlers; }

let generation = 0;                   // bumped by stop(); anything older gives up
let peer = null, room = null, hostKey = '';
const guests = new Map();             // host side: connection -> that player's key
let link = null, guestKey = '';       // guest side
let pending = new Map(), nextId = 1, pingTimer = 0, missed = 0, retryTimer = 0;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const problem = (message, status) => Object.assign(new Error(message), { status });
const NO_ROOM = 'Room not found. Check the code, and make sure the host still has the game open.';
const NO_LINK = 'Couldn’t reach the host. Your network or theirs may be blocking the connection.';

function openPeer(id) {
  return new Promise((resolve, reject) => {
    if (!window.Peer) return reject(problem('The connection library didn’t load. Refresh the page.'));
    const p = id ? new window.Peer(id) : new window.Peer();
    const timer = setTimeout(() => { p.destroy(); reject(problem('Could not reach the matchmaking service. Check your connection.')); }, 12000);
    p.on('open', () => { clearTimeout(timer); resolve(p); });
    p.on('error', e => {
      if (p.open) return;
      clearTimeout(timer); p.destroy();
      reject(Object.assign(problem('Could not reach the matchmaking service. Check your connection.'), { type: e.type }));
    });
  });
}

export function stop() {
  generation++;
  clearInterval(pingTimer); clearTimeout(retryTimer);
  pending.forEach(p => p.reject(problem('Disconnected.'))); pending.clear();
  guests.clear(); link = null; room = null; hostKey = ''; guestKey = '';
  if (peer) peer.destroy(); peer = null;
}

export const isHost = () => !!hostKey;

// ---------- host ----------
function save() { try { localStorage.setItem(HOST_KEY, JSON.stringify(room)); } catch (e) {} }
function saved(sess) {
  try {
    const r = JSON.parse(localStorage.getItem(HOST_KEY) || 'null');
    const me = r && r.code === sess.room && r.players.find(p => p.key === sess.pid);
    return me && me.id === r.hostId && Date.now() - r.touched < MAX_AGE ? r : null;
  } catch (e) { return null; }
}
const push = (conn, message) => { if (conn.open) conn.send(message); };
const stateFor = key => { const me = room.players.find(p => p.key === key); return me && game.view(room, me); };

// Runs a request and tells everyone what changed.
function run(action, key, data) {
  const before = room.v;
  const reply = game.handle(room, action, key, data);
  if (room.v !== before) {
    save();
    guests.forEach((k, conn) => {
      if (room.kicked.includes(k)) { push(conn, { t: 'gone', message: 'The host removed you from the room.' }); guests.delete(conn); return; }
      const state = stateFor(k);
      if (state) push(conn, { t: 'state', state }); else guests.delete(conn);
    });
    on.state(stateFor(hostKey));
  }
  return reply;
}

function serve(p, key) {
  peer = p; hostKey = key;
  p.on('connection', conn => {
    conn.on('data', m => {
      if (!m || typeof m !== 'object' || !room) return;
      if (m.t === 'ping') return push(conn, { t: 'pong' });
      if (m.t !== 'request') return;
      const action = String(m.action), data = m.data && typeof m.data === 'object' ? m.data : {};
      const who = typeof m.key === 'string' ? m.key : '';
      const reply = run(action, who, data);
      if (reply.status === 200 && action === 'join') guests.set(conn, reply.body.pid);
      if (reply.status === 200 && action === 'state') guests.set(conn, who);
      const state = action !== 'state' && guests.has(conn) ? stateFor(guests.get(conn)) : null;
      push(conn, { t: 'reply', id: m.id, status: reply.status, body: state ? { ...reply.body, state } : reply.body });
    });
    conn.on('close', () => guests.delete(conn));
  });
  // Keep the room reachable if the link to the matchmaking service drops.
  p.on('disconnected', () => setTimeout(() => { if (peer === p && !p.destroyed) p.reconnect(); }, 2000));
}

export async function create(name) {
  name = game.cleanName(name);
  if (!name) throw problem('Enter a username.');
  stop();
  const mine = generation;
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = game.makeCode();
    let p;
    try { p = await openPeer(PREFIX + code); }
    catch (e) { if (e.type === 'unavailable-id') continue; throw e; }   // code already in use
    if (mine !== generation) { p.destroy(); throw problem('Cancelled.'); }
    room = game.newRoom(code, name); save();
    serve(p, room.players[0].key);
    return { room: code, pid: room.players[0].key };
  }
  throw problem('Could not create a room. Try again.');
}

export function closeRoom() {
  guests.forEach((k, conn) => push(conn, { t: 'closed' }));
  localStorage.removeItem(HOST_KEY);
  room = null; hostKey = '';
  const p = peer; peer = null;
  setTimeout(() => p && p.destroy(), 500);      // give the message time to leave
}

// ---------- guest ----------
function ask(action, data) {
  return new Promise((resolve, reject) => {
    if (!link || !link.open) return reject(problem('Not connected to the host. Try again in a moment.'));
    const id = nextId++;
    const timer = setTimeout(() => { pending.delete(id); reject(problem('The host isn’t responding.')); }, 8000);
    pending.set(id, {
      resolve: v => { clearTimeout(timer); resolve(v); },
      reject: e => { clearTimeout(timer); reject(e); },
    });
    link.send({ t: 'request', id, action, key: guestKey, data });
  });
}

function dial(p, code) {
  return new Promise((resolve, reject) => {
    const conn = p.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    const done = (fn, value) => { clearTimeout(timer); p.off('error', onError); fn(value); };
    const onError = e => done(reject, Object.assign(problem(e.type === 'peer-unavailable' ? NO_ROOM : NO_LINK), { type: e.type }));
    const timer = setTimeout(() => done(reject, problem(NO_LINK)), 15000);
    p.on('error', onError);
    conn.on('open', () => done(resolve, conn));
  });
}

async function openLink(code) {
  const mine = generation;
  const p = await openPeer();
  if (mine !== generation) { p.destroy(); throw problem('Cancelled.'); }
  if (peer) peer.destroy();
  peer = p;
  const conn = await dial(p, code);
  if (mine !== generation) throw problem('Cancelled.');
  link = conn; missed = 0;
  conn.on('data', m => {
    if (link !== conn || !m) return;
    missed = 0;
    if (m.t === 'state') on.state(m.state);
    else if (m.t === 'reply') {
      const waiting = pending.get(m.id); pending.delete(m.id);
      if (waiting) m.status === 200 ? waiting.resolve(m.body) : waiting.reject(problem(m.body.error, m.status));
    } else if (m.t === 'gone' || m.t === 'closed') {
      const message = m.t === 'closed' ? 'The host closed the room.' : m.message;
      stop(); on.gone(message, m.t);
    }
  });
  conn.on('close', () => { if (link === conn) reconnect(code); });
  clearInterval(pingTimer);
  pingTimer = setInterval(() => {
    if (link !== conn) return;
    if (++missed > 3) return reconnect(code);     // the close event doesn't always fire
    push(conn, { t: 'ping' });
  }, 3000);
}

function reconnect(code) {
  link = null; clearInterval(pingTimer);
  on.status('lost');
  follow(code, generation, Infinity);
}

// Connects (or reconnects) as an existing player, retrying while the host is away.
async function follow(code, mine, attempts) {
  for (let n = 1; mine === generation; n++) {
    try {
      await openLink(code);
      const { state } = await ask('state');
      if (mine !== generation) return;
      on.status('ok'); on.state(state);
      return;
    } catch (e) {
      if (mine !== generation) return;
      if (e.status === 403 || e.status === 410) { stop(); return on.gone(e.message); }
      if (n >= attempts) { stop(); return on.gone(e.message); }
      on.status('lost');
      await sleep(3000);
    }
  }
}

export async function join(name, code) {
  if (!game.cleanName(name)) throw problem('Enter a username.');
  stop();
  try {
    await openLink(code);
    const j = await ask('join', { name });
    guestKey = j.pid;
    return { room: j.room, pid: j.pid };
  } catch (e) { stop(); throw e; }
}

// ---------- both ----------
// Start delivering the room to the screen, after create/join or after a page reload.
export function start(sess) {
  if (hostKey === sess.pid && peer && !peer.destroyed) return on.state(stateFor(hostKey));
  if (guestKey === sess.pid && link && link.open) return ask('state').then(j => on.state(j.state), () => {});
  const stored = saved(sess);
  stop();
  if (stored) return rehost(stored, sess.pid, generation);
  guestKey = sess.pid;
  follow(sess.room, generation, 5);
}

// After a reload the old address can stay taken for a little while, so keep trying.
async function rehost(stored, key, mine) {
  for (let n = 1; mine === generation; n++) {
    try {
      const p = await openPeer(PREFIX + stored.code);
      if (mine !== generation) return p.destroy();
      room = stored; serve(p, key);
      on.status('ok'); return on.state(stateFor(key));
    } catch (e) {
      if (mine !== generation) return;
      on.status('lost');
      if (n === 10) on.gone(e.type === 'unavailable-id' ? 'This room is already open in another tab.' : e.message, 'busy');
      if (n >= 10) return stop();
      await sleep(3000);
    }
  }
}

export async function request(action, data) {
  if (!hostKey) return ask(action, data);
  const reply = run(action, hostKey, data);
  if (reply.status !== 200) throw problem(reply.body.error, reply.status);
  return { ...reply.body, state: stateFor(hostKey) };
}

// Free the room's address right away when the page goes, so a reload can take it back.
window.addEventListener('pagehide', () => { if (peer) peer.destroy(); });
