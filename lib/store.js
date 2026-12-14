// Room storage. Uses Upstash Redis (REST API) when its env vars are set, which Vercel needs
// because its functions don't share memory. Otherwise rooms live in this process (local play).

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 6 * 3600; // seconds a room survives after its last change
const key = code => 'giftdraw:room:' + code;

// Write only if nobody else changed the room since we read it. An empty value deletes it.
const SWAP = `
local cur = redis.call('GET', KEYS[1])
if not cur or cjson.decode(cur).v ~= tonumber(ARGV[1]) then return 0 end
if ARGV[2] == '' then redis.call('DEL', KEYS[1]) else redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]) end
return 1`;

async function redis(...command) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error('Redis: ' + (j.error || r.status));
  return j.result;
}

const redisStore = {
  async get(code) {
    const s = await redis('GET', key(code));
    return s ? JSON.parse(s) : null;
  },
  async create(room) {
    return (await redis('SET', key(room.code), JSON.stringify(room), 'EX', TTL, 'NX')) === 'OK';
  },
  async swap(code, version, room) {
    return (await redis('EVAL', SWAP, 1, key(code), version, room ? JSON.stringify(room) : '', TTL)) === 1;
  },
};

const rooms = new Map(); // code -> { json, expires }
const live = code => {
  const r = rooms.get(code);
  if (r && r.expires < Date.now()) { rooms.delete(code); return null; }
  return r || null;
};
const put = room => rooms.set(room.code, { json: JSON.stringify(room), expires: Date.now() + TTL * 1000 });

const memoryStore = {
  async get(code) { const r = live(code); return r ? JSON.parse(r.json) : null; },
  async create(room) {
    for (const code of rooms.keys()) live(code);
    if (live(room.code)) return false;
    put(room); return true;
  },
  async swap(code, version, room) {
    const r = live(code);
    if (!r || JSON.parse(r.json).v !== version) return false;
    if (room) put(room); else rooms.delete(code);
    return true;
  },
};

const configured = Boolean(URL_ && TOKEN);
// On Vercel, falling back to memory would lose rooms at random, so report the problem instead.
const missing = !configured && Boolean(process.env.VERCEL);

module.exports = { store: configured ? redisStore : memoryStore, missing };
