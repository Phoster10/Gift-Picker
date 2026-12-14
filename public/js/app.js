import { pipSVG, pipMark } from './pip.js';
import { sound, confetti } from './fx.js';

const $app = document.getElementById('app');
const $top = document.getElementById('topbar');
const $toasts = document.getElementById('toasts');
const $overlay = document.getElementById('overlay');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let sess = null, state = null, pollTimer = 0, error = '', busy = false;
let viewKey = '', lastRound = 0, connState = 'ok';
let revealHold = false, pickBusy = false, peek = false, peekTimer = 0;
let homeTab = null, form = { name: localStorage.getItem('giftdraw:name') || '', code: '' };
let copied = '', copiedTimer = 0;
const seenPlayers = new Set();
try { sess = JSON.parse(localStorage.getItem('giftdraw') || 'null'); } catch (e) {}

// ---------- 3D scene (optional: falls back to illustrations) ----------
let scene = null;
try {
  const probe = document.createElement('canvas');
  if (probe.getContext('webgl2') || probe.getContext('webgl')) {
    const { createScene } = await import('./scene.js');
    scene = createScene(document.getElementById('stage3d'), {
      reducedMotion,
      onPoke: () => { sound.boing(); say(pick1(POKES), 2600); },
      onHover: () => sound.tick(),
    });
    scene.onPick(pos => pickPaper(pos));
  }
} catch (e) { console.warn('3D disabled:', e); scene = null; }
document.body.classList.toggle('no3d', !scene);

// ---------- helpers ----------
function h(tag, attrs) {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;            // only ever used with our own static SVG
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (let i = 2; i < arguments.length; i++) add(el, arguments[i]);
  return el;
}
function add(el, c) {
  if (c == null || c === false) return;
  if (Array.isArray(c)) return c.forEach(x => add(el, x));
  el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
}
const pick1 = a => a[(Math.random() * a.length) | 0];
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const AV = ['#d62844', '#f5c451', '#2fae78', '#4aa3df', '#9b6bd6', '#ff8a3d', '#e85d9e', '#19b5a5'];
function hash(s) { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) | 0; return Math.abs(x); }
function avatar(name, size) {
  const parts = name.trim().split(/\s+/);
  const ini = (parts[0][0] + (parts[1] ? parts[1][0] : parts[0][1] || '')).toUpperCase();
  const col = AV[hash(name) % AV.length];
  return h('span', { class: 'avatar' + (size ? ' ' + size : ''), style: '--av:' + col, 'aria-hidden': 'true' }, ini);
}
const ICON = {
  crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M16 5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.5c2 0 3 1 4.2 2.7l2.6 4.6c1.2 1.7 2.2 2.7 4.2 2.7H21M3 17h3.5c1.4 0 2.3-.5 3.1-1.4M14.4 8.4c.8-.9 1.7-1.4 3.1-1.4H21M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>',
};
const icon = n => h('span', { class: 'ico', html: ICON[n] });

// ---------- networking ----------
function post(path, data) {
  return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    .then(r => r.json().catch(() => ({})).then(j => {
      if (!r.ok) throw Object.assign(new Error(j.error || 'The game server isn’t responding.'), { status: r.status, fromGame: !!j.error });
      return j;
    }), () => { throw new Error('Could not reach the server. Check your connection.'); });
}
function act(path, extra) {
  error = '';
  const mine = sess;
  return post(path, Object.assign({ room: mine.room, pid: mine.pid }, extra || {}))
    .then(j => { if (mine === sess) apply(j.state); return j; })
    .catch(e => { error = e.message; sound.error(); toast(e.message, 'bad'); render(); throw e; });
}
function enter(j) {
  sess = { room: j.room, pid: j.pid };
  localStorage.setItem('giftdraw', JSON.stringify(sess));
  history.replaceState(null, '', '?room=' + j.room);
  connect();
}
function leave(msg) {
  clearTimeout(pollTimer);
  localStorage.removeItem('giftdraw'); sess = null; state = null; revealHold = false;
  seenPlayers.clear(); viewKey = ''; connState = 'ok';
  history.replaceState(null, '', location.pathname);
  closeOverlay();
  if (msg) { error = msg; toast(msg, 'bad'); }
  render();
}
// Replies can arrive out of order, so only ever move to a newer version of the room.
function apply(s) { if (s && (!state || s.v > state.v)) onState(s); }

// The room is kept up to date by asking the server every so often.
const POLL_MS = { lobby: 1500, drawing: 1200, done: 3000 };
function connect() {
  clearTimeout(pollTimer);
  const mine = sess;
  const again = ms => { if (mine !== sess) return; clearTimeout(pollTimer); pollTimer = setTimeout(connect, ms); };
  post('/api/state', { room: mine.room, pid: mine.pid, v: state ? state.v : 0 }).then(j => {
    if (mine !== sess) return;
    setConn('ok'); apply(j.state);
    if (!document.hidden) again(POLL_MS[state.status]);
  }, e => {
    if (mine !== sess) return;
    if (e.fromGame && [403, 404, 410].includes(e.status)) {
      return leave(e.status === 410 ? e.message : state ? 'That room no longer exists.' : 'Room not found. It may have expired.');
    }
    setConn('lost'); again(3000);
  });
}
// Hidden tabs stop asking, and catch up as soon as they're visible again.
document.addEventListener('visibilitychange', () => { if (!sess) return; if (document.hidden) clearTimeout(pollTimer); else connect(); });
window.addEventListener('pageshow', e => { if (e.persisted && sess) connect(); });
function setConn(s) { if (s !== connState) { connState = s; renderTop(); } }

// ---------- state transitions ----------
let queueP = Promise.resolve();
const queue = fn => (queueP = queueP.then(fn, fn).catch(e => console.error(e)));

function onState(s) {
  const prev = state;
  state = s; error = '';

  if (prev) {
    const before = new Map(prev.players.map(p => [p.id, p]));
    for (const p of s.players) {
      if (!before.has(p.id)) { toast(p.name + ' joined the room', 'join', p.name); sound.join(); }
      else if (s.status === 'drawing' && p.drawn && !before.get(p.id).drawn && p.id !== s.me) {
        toast(p.name + ' drew a paper', 'draw', p.name); sound.rustle();
      }
    }
    const now = new Set(s.players.map(p => p.id));
    for (const p of prev.players) if (!now.has(p.id)) toast(p.name + ' left the room', 'info', p.name);
    if (prev.hostId !== s.hostId && s.hostId === s.me) toast("You're the host now", 'info');
  }

  if (s.round !== lastRound && prev && prev.status !== 'lobby' && s.status === 'lobby') {
    toast('New round! Back to the lobby.', 'info'); revealHold = false; closeOverlay();
  }
  lastRound = s.round;

  if (prev && prev.status === 'lobby' && s.status === 'drawing') { sound.start(); say('Reach in and grab a paper!', 3500); }

  if (prev && prev.status === 'drawing' && s.status === 'done') {
    revealHold = true;
    queue(async () => { await countdown(); revealHold = false; render(); celebrate(true); });
  }

  if (scene) {
    scene.setMode(s.status === 'done' && revealHold ? 'drawing' : s.status);
    if (s.status !== 'lobby') scene.setPapers(s.papers, !prev || prev.status === 'lobby' || viewKey.indexOf('drawing') !== 0);
  }
  if (!prev && s.status === 'done') setTimeout(() => celebrate(false), 500);
  render();
}

function nameOf(id) { const p = state && state.players.find(x => x.id === id); return p ? p.name : ''; }

async function pickPaper(pos) {
  if (!state || state.status !== 'drawing' || state.myNumber != null || pickBusy) return;
  if (state.papers[pos] && state.papers[pos].taken) return;
  pickBusy = true; render();
  sound.rustle();
  const fly = scene ? scene.flyMine(pos) : Promise.resolve();
  if (scene) setTimeout(() => sound.whoosh(), 450);
  // Hold a spot in the overlay queue now, so my reveal always plays before the final countdown.
  let release; const slot = new Promise(r => (release = r));
  queue(() => slot);
  try {
    const j = await act('/api/pick', { pos });
    fly.then(() => showReveal(j.num)).then(release, release);
  } catch (e) {
    release();
    if (scene) { scene.cancelPick(); scene.setPapers(state.papers, false); }
  } finally { pickBusy = false; render(); }
}
function pickRandom() {
  const free = state.papers.map((p, i) => (p.taken ? -1 : i)).filter(i => i >= 0);
  if (free.length) pickPaper(pick1(free));
}

function celebrate(big) {
  if (scene) scene.celebrate();
  sound.fanfare();
  confetti({ x: innerWidth * 0.5, y: innerHeight * 0.35, count: big ? 220 : 90 });
  if (big) {
    setTimeout(() => confetti({ x: innerWidth * 0.15, y: innerHeight * 0.6, count: 90, spread: 0.6 }), 350);
    setTimeout(() => confetti({ x: innerWidth * 0.85, y: innerHeight * 0.6, count: 90, spread: 0.6 }), 600);
  }
  if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
  say('Ta-da! Happy gifting!', 4000);
}

// ---------- overlays ----------
function closeOverlay() { $overlay.replaceChildren(); $overlay.className = ''; document.body.classList.remove('modal-open'); }
function openOverlay(node, cls) {
  $overlay.onclick = null;
  $overlay.replaceChildren(node); $overlay.className = 'show ' + (cls || '');
  document.body.classList.add('modal-open');
}

function showReveal(num) {
  return new Promise(resolve => {
    sound.reveal();
    if (navigator.vibrate) navigator.vibrate(40);
    const done = () => { closeOverlay(); document.removeEventListener('keydown', onKey); resolve(); };
    const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter') done(); };
    const btn = h('button', { class: 'btn btn-gold btn-lg', onclick: done }, 'Got it, my lips are sealed');
    const node = h('div', { class: 'reveal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'reveal-title' },
      h('div', { class: 'reveal-pip', html: pipSVG({ mood: 'wow', slip: num, wave: false }) }),
      h('div', { class: 'paper-unfold' },
        h('div', { class: 'paper-half top' }, h('span', null, 'your number')),
        h('div', { class: 'paper-half bottom' }, h('strong', { class: 'paper-num' }, String(num)))),
      h('h2', { id: 'reveal-title' }, 'You drew number ' + num + '!'),
      h('p', null, 'Keep it secret until everyone has drawn. Whoever has the same number is your gift match.'),
      btn);
    openOverlay(node, 'dim');
    document.addEventListener('keydown', onKey);
    setTimeout(() => btn.focus(), 50);
  });
}

async function countdown() {
  closeOverlay();
  const n = h('div', { class: 'count-num' });
  const node = h('div', { class: 'countdown', role: 'status', 'aria-live': 'assertive' },
    h('p', { class: 'eyebrow' }, 'Everyone has drawn!'), n, h('p', { class: 'count-sub' }, 'Revealing the matches…'));
  openOverlay(node, 'dim');
  if (scene) scene.setMode('drawing');
  for (const t of ['3', '2', '1']) {
    n.textContent = t; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop');
    sound.tick(); await sleep(reducedMotion ? 400 : 800);
  }
  closeOverlay();
  if (scene) scene.setMode('done');
}

function confirmModal(title, text, yes, onYes) {
  const close = () => closeOverlay();
  const node = h('div', { class: 'modal card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'm-title' },
    h('div', { class: 'modal-pip', html: pipSVG({ mood: 'wow', wave: false }) }),
    h('h2', { id: 'm-title' }, title), h('p', null, text),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-ghost', onclick: close }, 'Stay'),
      h('button', { class: 'btn btn-red', onclick: () => { close(); onYes(); } }, yes)));
  openOverlay(node, 'dim');
  node.querySelector('.btn-ghost').focus();
  $overlay.onclick = e => { if (e.target === $overlay) close(); };
}

// ---------- toasts & Pip speech ----------
function toast(text, kind, who) {
  const el = h('div', { class: 'toast ' + (kind || '') }, who ? avatar(who, 'sm') : null, h('span', null, text));
  $toasts.appendChild(el);
  while ($toasts.children.length > 3) $toasts.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3000);
}

const POKES = ['Hee hee, that tickles!', "I'm full of surprises!", 'Boop! You found my bow.', 'Shake me! …gently, please.',
  'Ho ho ho! (Practicing for the big guy.)', "Psst… I can't wait for the draw!", 'Careful, I bounce!'];
let speech = null, speechTimer = 0;
function say(text, ms) {
  speech = text; clearTimeout(speechTimer);
  speechTimer = setTimeout(() => { speech = null; updateBubble(); }, ms || 3000);
  updateBubble(true);
}
function defaultLine() {
  if (!state) return "Hi, I'm Pip! Tap me!";
  const s = state;
  if (s.status === 'lobby') {
    const need = s.min - s.players.length;
    return need > 0 ? 'I need ' + plural(need, 'more player') + '!' : s.hostId === s.me ? "Everyone in? Let's draw!" : 'Waiting for the host…';
  }
  if (s.status === 'drawing') return s.myNumber != null ? 'Shh… keep your number secret!' : pickBusy ? 'Ooh, good choice!' : 'Pick any paper inside me!';
  return 'Happy gifting!';
}
function updateBubble(bump) {
  const b = document.querySelector('.bubble');
  if (!b) return;
  const t = speech || defaultLine();
  if (b.textContent !== t) { b.textContent = t; bump = true; }
  if (bump) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
}

// ---------- shared bits ----------
function stage(extra) {
  return h('div', { class: 'stage' + (extra ? ' ' + extra : '') },
    h('div', { class: 'bubble', 'aria-live': 'polite' }, speech || defaultLine()),
    scene ? null : h('div', { class: 'stage-fallback', html: pipSVG({ mood: state && state.status === 'done' ? 'joy' : 'happy' }) }));
}
function copyText(text, key, label) {
  const ok = () => { copied = key; clearTimeout(copiedTimer); copiedTimer = setTimeout(() => { copied = ''; render(); }, 1800); sound.pop(); toast(label + ' copied', 'ok'); render(); };
  (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(text) : Promise.reject())
    .then(ok, () => {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : prompt('Copy this:', text); } catch (e) { prompt('Copy this:', text); }
      ta.remove();
    });
}

// ---------- views ----------
function homeView() {
  const q = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 4);
  if (homeTab == null) homeTab = q ? 'join' : 'create';
  if (q && !form.code) form.code = q;
  const nameIn = h('input', { id: 'name', 'data-k': 'name', maxlength: 20, placeholder: 'e.g. Auntie Mel', autocomplete: 'nickname', value: form.name, enterkeyhint: 'go',
    oninput: e => { form.name = e.target.value; } });
  const codeIn = h('input', { id: 'code', 'data-k': 'code', class: 'code-input', maxlength: 4, placeholder: 'ABCD', value: form.code, autocapitalize: 'characters',
    autocomplete: 'off', spellcheck: 'false', inputmode: 'text', enterkeyhint: 'go',
    oninput: e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); form.code = e.target.value; } });

  const guard = fn => () => {
    if (busy) return;
    if (!form.name.trim()) { error = 'Pop your name in first.'; sound.error(); render(); document.getElementById('name').focus(); return; }
    if (homeTab === 'join' && form.code.length !== 4) { error = 'Room codes have 4 letters.'; sound.error(); render(); document.getElementById('code').focus(); return; }
    busy = true; error = ''; render();
    localStorage.setItem('giftdraw:name', form.name.trim());
    fn().then(() => { busy = false; }, e => { busy = false; error = e.message; sound.error(); render(); });
  };
  const submit = guard(() => homeTab === 'join'
    ? post('/api/join', { name: form.name, room: form.code }).then(enter)
    : post('/api/create', { name: form.name }).then(enter));
  const onKey = e => { if (e.key === 'Enter') submit(); };
  nameIn.addEventListener('keydown', onKey); codeIn.addEventListener('keydown', onKey);
  const tab = (id, label) => h('button', { class: 'tab' + (homeTab === id ? ' on' : ''), role: 'tab', 'aria-selected': String(homeTab === id), 'data-k': 'tab-' + id,
    onclick: () => { homeTab = id; error = ''; sound.pop(); render(); } }, label);

  return h('div', { class: 'view home' },
    h('section', { class: 'panel' },
      h('p', { class: 'eyebrow' }, h('span', { class: 'spark' }, '✦'), ' The merry gift-matching game'),
      h('h1', { class: 'hero' }, 'Draw a paper.', h('br'), h('span', { class: 'hl' }, 'Find your match.'), h('br'), 'Swap the gifts!'),
      h('p', { class: 'lead' }, 'Everyone pulls a folded paper from Pip’s magic box. Same number? You’re buying gifts for each other — from anywhere in the world.'),
      h('div', { class: 'card form-card' },
        h('div', { class: 'tabs', role: 'tablist' }, tab('join', 'Join a room'), tab('create', 'Start a new room')),
        h('label', { for: 'name' }, 'Your name'), nameIn,
        homeTab === 'join' ? h('div', { class: 'field' }, h('label', { for: 'code' }, 'Room code'), codeIn) : h('p', { class: 'hint' }, 'You’ll be the host and get a code to share with everyone.'),
        h('button', { class: 'btn btn-red btn-lg btn-block' + (busy ? ' loading' : ''), 'data-k': 'go', disabled: busy, onclick: submit },
          busy ? 'One sec…' : homeTab === 'join' ? 'Join the fun' : 'Create my room'),
        h('div', { class: 'err', role: 'alert' }, error)),
      h('ol', { class: 'steps' },
        h('li', null, h('b', null, '1'), h('span', null, h('strong', null, 'Gather your crew'), ' — share a 4-letter code with 3 to 12 people.')),
        h('li', null, h('b', null, '2'), h('span', null, h('strong', null, 'Everyone draws'), ' — tap a paper in the box. Numbers stay secret.')),
        h('li', null, h('b', null, '3'), h('span', null, h('strong', null, 'The big reveal'), ' — matching numbers swap gifts. Odd group? One trio gifts in a circle.')))),
    stage());
}

function playerList(s, mode) {
  const host = s.hostId === s.me;
  const items = s.players.map(p => {
    const isNew = !seenPlayers.has(p.id); seenPlayers.add(p.id);
    return h('li', { class: 'player' + (isNew ? ' enter' : '') + (p.id === s.me ? ' me' : '') + (mode === 'drawing' ? (p.drawn ? ' drawn' : ' waiting') : '') },
      avatar(p.name),
      h('span', { class: 'pname' }, p.name),
      p.id === s.me ? h('span', { class: 'badge you' }, 'You') : null,
      p.id === s.hostId ? h('span', { class: 'badge host', title: 'Host' }, icon('crown'), 'Host') : null,
      h('span', { class: 'grow' }),
      mode === 'drawing' ? h('span', { class: 'status' }, p.drawn ? [icon('check'), 'Drew'] : [h('i', { class: 'dots' }, h('i'), h('i'), h('i')), 'Choosing']) : null,
      mode === 'lobby' && host && p.id !== s.me
        ? h('button', { class: 'icon-btn kick', 'aria-label': 'Remove ' + p.name, title: 'Remove ' + p.name, 'data-k': 'kick-' + p.id,
          onclick: () => confirmModal('Remove ' + p.name + '?', 'They’ll be taken out of this room. They can rejoin with the code.', 'Remove', () => act('/api/kick', { target: p.id }).catch(() => {})) }, icon('x'))
        : null);
  });
  if (mode === 'lobby') for (let i = s.players.length; i < s.min; i++) {
    items.push(h('li', { class: 'player empty' }, h('span', { class: 'avatar ghost' }, '?'), h('span', { class: 'pname' }, 'Waiting for a friend…')));
  }
  return h('ul', { class: 'players' }, items);
}

function lobbyView(s) {
  const host = s.hostId === s.me;
  const link = location.origin + '/?room=' + s.code;
  const need = s.min - s.players.length;
  const canShare = !!navigator.share;
  return h('div', { class: 'view lobby' },
    h('section', { class: 'panel' },
      h('p', { class: 'eyebrow' }, h('span', { class: 'spark' }, '✦'), ' Waiting room · round ' + s.round),
      h('h1', null, host ? 'Invite your crew' : 'You’re in!'),
      h('div', { class: 'card code-card' },
        h('p', { class: 'label' }, 'Room code'),
        h('div', { class: 'code-tiles', 'aria-label': 'Room code ' + s.code.split('').join(' ') }, s.code.split('').map((c, i) => h('span', { style: '--i:' + i }, c))),
        h('div', { class: 'row wrap' },
          canShare ? h('button', { class: 'btn btn-gold', 'data-k': 'share', onclick: () => navigator.share({ title: 'Gift Draw', text: 'Join my Gift Draw! Room code: ' + s.code, url: link }).catch(() => {}) }, icon('share'), 'Share') : null,
          h('button', { class: 'btn ' + (canShare ? 'btn-ghost' : 'btn-gold'), 'data-k': 'link', onclick: () => copyText(link, 'link', 'Invite link') }, icon(copied === 'link' ? 'check' : 'link'), copied === 'link' ? 'Copied!' : 'Copy link'),
          h('button', { class: 'btn btn-ghost', 'data-k': 'code', onclick: () => copyText(s.code, 'code', 'Room code') }, icon(copied === 'code' ? 'check' : 'copy'), copied === 'code' ? 'Copied!' : 'Copy code'))),
      h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', null, 'Guest list'), h('span', { class: 'pill' }, s.players.length + ' / ' + s.max)),
        playerList(s, 'lobby')),
      host
        ? h('div', { class: 'cta' },
            h('button', { class: 'btn btn-gold btn-xl btn-block shimmer', 'data-k': 'start', disabled: need > 0, onclick: () => act('/api/start').catch(() => {}) }, 'Start the draw'),
            h('p', { class: 'hint center' }, need > 0 ? 'Need ' + plural(need, 'more player') + ' to start (minimum ' + s.min + ').' : 'Everyone here? Lock it in. Nobody can join once the draw starts.'))
        : h('p', { class: 'waiting-note' }, h('i', { class: 'dots' }, h('i'), h('i'), h('i')), ' Waiting for ', h('strong', null, nameOf(s.hostId)), ' to start the draw'),
      h('div', { class: 'err', role: 'alert' }, error)),
    stage());
}

function drawView(s) {
  const drew = s.myNumber != null;
  const drawn = s.players.filter(p => p.drawn).length;
  const pct = Math.round((drawn / s.players.length) * 100);
  const holding = revealHold;
  return h('div', { class: 'view drawing' },
    h('section', { class: 'panel' },
      h('p', { class: 'eyebrow' }, h('span', { class: 'spark' }, '✦'), ' The draw is on'),
      h('h1', null, holding ? 'Everyone has drawn!' : drew ? 'You’ve got your paper!' : 'Pick a paper'),
      !drew ? h('p', { class: 'lead' }, scene ? 'Tap any folded paper inside Pip’s box. ' : 'Tap any paper below. ', 'Your number stays secret until everyone has drawn.') : null,
      !drew && !scene ? h('div', { class: 'slips' }, s.papers.map((p, i) => p.taken
        ? h('div', { class: 'slip taken' }, icon('check'), h('small', null, p.by))
        : h('button', { class: 'slip', 'aria-label': 'Paper ' + (i + 1), disabled: pickBusy, onclick: () => pickPaper(i) }, '?'))) : null,
      !drew ? h('button', { class: 'btn btn-red btn-lg btn-block' + (pickBusy ? ' loading' : ''), 'data-k': 'random', disabled: pickBusy, onclick: pickRandom }, icon('shuffle'), pickBusy ? 'Drawing…' : 'Surprise me — grab one for me') : null,
      drew ? h('div', { class: 'card mynum' },
        h('div', null, h('p', { class: 'label' }, 'Your secret number'),
          h('p', { class: 'hint' }, peek ? 'Shh! Hiding again in a moment.' : 'Hidden in case someone’s peeking at your screen.')),
        h('button', { class: 'peek' + (peek ? ' on' : ''), 'data-k': 'peek', 'aria-label': peek ? 'Hide my number' : 'Show my number', onclick: togglePeek },
          h('span', { class: 'peek-num' }, String(s.myNumber)), h('span', { class: 'peek-cover' }, icon('eye'), 'Tap to peek'))) : null,
      h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', null, 'Who’s drawn'), h('span', { class: 'pill' }, drawn + ' of ' + s.players.length)),
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('span', { style: 'width:' + pct + '%' })),
        playerList(s, 'drawing')),
      h('div', { class: 'err', role: 'alert' }, error)),
    stage());
}
function togglePeek() {
  peek = !peek; sound.pop(); clearTimeout(peekTimer);
  if (peek) peekTimer = setTimeout(() => { peek = false; render(); }, 4000);
  render();
}

function doneView(s) {
  const meName = nameOf(s.me);
  const host = s.hostId === s.me;
  const mine = [], forMe = [];
  let myGroup = null;
  s.results.forEach(g => g.gifts.forEach(x => {
    if (x.from === meName) { mine.push(x.to); myGroup = g; }
    if (x.to === meName) forMe.push(x.from);
  }));
  const summary = '🎁 Gift Draw · room ' + s.code + '\n' + s.results.map(g =>
    '#' + g.num + ': ' + (g.members.length === 2 ? g.members.join(' ⇄ ') : g.members.concat(g.members[0]).join(' → '))).join('\n');

  return h('div', { class: 'view done' },
    h('section', { class: 'panel' },
      h('p', { class: 'eyebrow' }, h('span', { class: 'spark' }, '✦'), ' The big reveal'),
      h('h1', null, 'Ta-da! Here are the matches'),
      h('div', { class: 'gift-tag-wrap' }, h('div', { class: 'gift-tag' },
        h('span', { class: 'tag-hole', 'aria-hidden': 'true' }),
        h('p', { class: 'label' }, 'You’re buying a gift for'),
        h('p', { class: 'tag-name' }, mine.join(' & ') || '—'),
        h('p', { class: 'tag-meta' }, 'Number ' + (myGroup ? myGroup.num : s.myNumber),
          forMe.length && forMe.join() !== mine.join() ? ' · ' + forMe.join(' & ') + ' is buying for you' : ' · and they’re buying for you!'))),
      h('div', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', null, 'All matches'), h('span', { class: 'pill' }, plural(s.results.length, 'group'))),
        h('div', { class: 'matches' }, s.results.map((g, i) => {
          const involved = g.members.includes(meName);
          return h('div', { class: 'match' + (involved ? ' mine' : ''), style: '--i:' + i },
            h('span', { class: 'match-num' }, String(g.num)),
            g.members.length === 2
              ? h('div', { class: 'match-row' }, h('span', { class: 'who' }, avatar(g.members[0], 'sm'), g.members[0]), h('span', { class: 'swap', 'aria-label': 'swap gifts with' }, '⇄'), h('span', { class: 'who' }, avatar(g.members[1], 'sm'), g.members[1]))
              : h('div', null,
                  h('div', { class: 'match-row trio' }, g.gifts.map(x => h('span', { class: 'who' }, avatar(x.from, 'sm'), x.from, h('span', { class: 'arrow', 'aria-label': 'buys for' }, '→')))),
                  h('p', { class: 'trio-note' }, 'A trio! Each person buys for the next one in the circle.')));
        }))),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn btn-ghost', 'data-k': 'copyres', onclick: () => copyText(summary, 'res', 'Results') }, icon(copied === 'res' ? 'check' : 'copy'), copied === 'res' ? 'Copied!' : 'Copy results'),
        host ? h('button', { class: 'btn btn-gold', 'data-k': 'again', onclick: () => confirmModal('Start a new round?', 'Everyone goes back to the lobby and these matches are cleared.', 'New round', () => act('/api/reset').catch(() => {})) }, 'Play again') : null),
      !host ? h('p', { class: 'hint' }, 'The host can start another round.') : null,
      h('div', { class: 'err', role: 'alert' }, error)),
    stage('celebrate'));
}

// ---------- top bar ----------
function renderTop() {
  const inRoom = sess && state;
  $top.replaceChildren(
    h('a', { class: 'brand', href: '/', 'aria-label': 'Gift Draw home', onclick: e => { e.preventDefault(); if (!inRoom) { scene && scene.poke(); sound.boing(); } } },
      h('span', { class: 'brand-mark', html: pipMark() }), h('span', { class: 'brand-word' }, 'Gift', h('em', null, 'Draw'))),
    h('div', { class: 'top-actions' },
      inRoom ? h('span', { class: 'room-chip' + (connState === 'lost' ? ' lost' : ''), title: connState === 'lost' ? 'Reconnecting…' : 'Connected' },
        h('i', { class: 'live' }), connState === 'lost' ? 'Reconnecting…' : 'Room ' + state.code) : null,
      h('button', { class: 'icon-btn', 'aria-label': sound.muted ? 'Turn sound on' : 'Turn sound off', title: sound.muted ? 'Sound off' : 'Sound on',
        onclick: () => { sound.toggle(); renderTop(); }, html: ICON[sound.muted ? 'mute' : 'sound'] }),
      inRoom ? h('button', { class: 'btn btn-ghost btn-sm', onclick: onLeave }, 'Leave') : null));
}
function onLeave() {
  if (state.status === 'lobby') {
    confirmModal('Leave this room?', 'You can rejoin with the code as long as the draw hasn’t started.', 'Leave', () => { post('/api/leave', { room: sess.room, pid: sess.pid }).catch(() => {}); leave(); });
  } else if (state.status === 'drawing') {
    confirmModal('Leave mid-draw?', 'The draw is in progress — you won’t be able to rejoin it from this device and the others still need your pick.', 'Leave anyway', () => leave());
  } else {
    confirmModal('Leave this room?', 'Make sure you remember who you’re buying for!', 'Leave', () => leave());
  }
}

// ---------- render ----------
function render() {
  const focusK = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-k');
  let v, key;
  if (!sess || !state) { v = homeView(); key = 'home'; }
  else if (state.status === 'lobby') { v = lobbyView(state); key = 'lobby'; }
  else if (state.status === 'drawing' || revealHold) { v = drawView(state); key = 'drawing'; }
  else { v = doneView(state); key = 'done'; }
  if (key !== viewKey) { v.classList.add('enter'); window.scrollTo({ top: 0 }); }
  viewKey = key;
  document.body.dataset.view = key;
  $app.replaceChildren(v);
  renderTop();
  if (focusK) { const el = $app.querySelector('[data-k="' + focusK + '"]') || $top.querySelector('[data-k="' + focusK + '"]'); if (el) el.focus({ preventScroll: true }); }
  if (scene) {
    if (key === 'home') scene.setMode('home');
    scene.setPickable(key === 'drawing' && state.myNumber == null && !pickBusy && !revealHold);
  }
  updateBubble();
  syncStage();
}

function syncStage() {
  if (!scene) return;
  const st = $app.querySelector('.stage');
  if (!st) return;
  const r = st.getBoundingClientRect();
  // Frame the 3D box in the part of the stage the speech bubble doesn't cover.
  let top = r.top, bottom = r.bottom;
  const b = st.querySelector('.bubble');
  if (b) {
    const br = b.getBoundingClientRect();
    if (br.top - r.top < r.height / 2) top = Math.max(top, br.bottom + 8); else bottom = Math.min(bottom, br.top - 8);
  }
  const hgt = Math.max(bottom - top, 120);
  scene.setFocus({ x: r.left + r.width / 2, y: top + hgt / 2, w: r.width, h: hgt });
}
window.addEventListener('resize', syncStage);
window.addEventListener('scroll', syncStage, { passive: true });
new ResizeObserver(syncStage).observe($app);

render();
if (sess) connect();
