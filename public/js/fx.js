// Little effects: synthesized sounds (no audio files) and canvas confetti.

let ctx = null;
let muted = localStorage.getItem('giftdraw:muted') === '1';

function ac() {
  if (muted) return null;
  // Browsers block audio until the person has interacted with the page.
  if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// unlock audio on first gesture (mobile browsers)
window.addEventListener('pointerdown', () => { if (!muted) ac(); }, { once: true });

function tone(freq, start, dur, { type = 'sine', gain = 0.18, attack = 0.005, bend = 0 } = {}) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (bend) o.frequency.exponentialRampToValueAtTime(freq * bend, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function bell(freq, start, gain = 0.14) {
  tone(freq, start, 1.2, { gain });
  tone(freq * 2.01, start, 0.7, { gain: gain * 0.35 });
  tone(freq * 3.02, start, 0.4, { gain: gain * 0.15 });
}
function noise(start, dur, { freq = 2400, q = 0.8, gain = 0.25 } = {}) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}

export const sound = {
  get muted() { return muted; },
  toggle() {
    muted = !muted; localStorage.setItem('giftdraw:muted', muted ? '1' : '0');
    if (!muted) this.pop();
    return muted;
  },
  pop() { tone(660, 0, 0.12, { type: 'triangle', gain: 0.12, bend: 1.6 }); },
  boing() { tone(220, 0, 0.35, { type: 'triangle', gain: 0.14, bend: 2.4 }); tone(330, 0.05, 0.3, { gain: 0.06, bend: 2 }); },
  join() { bell(1046.5, 0, 0.08); bell(1318.5, 0.08, 0.07); },
  rustle() { noise(0, 0.18, { freq: 3200, gain: 0.22 }); noise(0.12, 0.22, { freq: 2200, gain: 0.18 }); noise(0.3, 0.15, { freq: 4200, gain: 0.12 }); },
  whoosh() { noise(0, 0.5, { freq: 900, q: 0.5, gain: 0.12 }); },
  reveal() { [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => bell(f, i * 0.09, 0.11)); },
  tick() { tone(880, 0, 0.09, { type: 'square', gain: 0.05 }); },
  start() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, i * 0.11, 0.1)); },
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => { tone(f, i * 0.1, 0.35, { type: 'triangle', gain: 0.09 }); bell(f * 2, i * 0.1 + 0.02, 0.04); });
    for (let i = 0; i < 10; i++) bell(1800 + Math.random() * 1800, 0.8 + i * 0.06, 0.03);
  },
  error() { tone(240, 0, 0.18, { type: 'sawtooth', gain: 0.05, bend: 0.7 }); },
};

// ---------- confetti ----------
const COLORS = ['#f5c451', '#d62844', '#fff8ea', '#2fae78', '#ff8fa3', '#ffd97a', '#4aa3df'];
let canvas = null, g = null, parts = [], running = false;

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  g = canvas.getContext('2d');
  const fit = () => { const r = Math.min(devicePixelRatio || 1, 2); canvas.width = innerWidth * r; canvas.height = innerHeight * r; g.setTransform(r, 0, 0, r, 0, 0); };
  fit(); window.addEventListener('resize', fit);
}

export function confetti({ x = innerWidth / 2, y = innerHeight * 0.4, count = 160, spread = 1 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) count = Math.min(count, 40);
  ensure();
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1 * spread;
    const s = 7 + Math.random() * 11;
    parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3,
      w: 6 + Math.random() * 8, h: 8 + Math.random() * 10, r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.4,
      c: COLORS[(Math.random() * COLORS.length) | 0], shape: Math.random() < 0.25 ? 'star' : Math.random() < 0.5 ? 'circle' : 'rect',
      tilt: Math.random() * 6.3, life: 1,
    });
  }
  if (!running) { running = true; requestAnimationFrame(step); }
}

function drawStar(x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}

function step() {
  g.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.y < innerHeight + 40 && p.life > 0);
  for (const p of parts) {
    p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985;
    p.x += p.vx + Math.sin(p.tilt) * 0.8; p.y += p.vy; p.r += p.vr; p.tilt += 0.08;
    if (p.vy > 0) p.life -= 0.004;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, p.life * 2);
    g.fillStyle = p.c;
    if (p.shape === 'circle') { g.beginPath(); g.arc(0, 0, p.w / 2.4, 0, 6.3); g.fill(); }
    else if (p.shape === 'star') drawStar(0, 0, p.w * 0.8);
    else { g.scale(1, Math.cos(p.tilt)); g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
    g.restore();
  }
  if (parts.length) requestAnimationFrame(step);
  else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
}
