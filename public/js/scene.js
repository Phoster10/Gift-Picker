// The 3D stage: Pip as a velvet gift box with a gold bow, paper slips inside, snow and bokeh.
import * as THREE from 'three';
import { RoomEnvironment } from '/vendor/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from '/vendor/addons/RoundedBoxGeometry.js';

const W = 2.2, H = 1.5, T = 0.09;           // box width/depth, height, wall thickness
const LW = W + 0.14, LH = 0.36;             // lid
const LID_CLOSED_Y = H - 0.12 + LH / 2;
const BED_Y = 1.06;                         // top of the shredded-paper bed

const ease = {
  out: k => 1 - Math.pow(1 - k, 3),
  inOut: k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
  bounce: k => {
    const n = 7.5625, d = 2.75;
    if (k < 1 / d) return n * k * k;
    if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
    if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
    return n * (k -= 2.625 / d) * k + 0.984375;
  },
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; };
  return t;
}

function drawPaper(g, w, h) {
  g.fillStyle = '#fbf3e1'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = 'rgba(120,90,40,' + (Math.random() * 0.06) + ')';
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
  }
  g.strokeStyle = 'rgba(176,135,80,.28)'; g.lineWidth = 2;
  for (let y = 40; y < h; y += 34) { g.beginPath(); g.moveTo(18, y); g.lineTo(w - 18, y); g.stroke(); }
  g.strokeStyle = 'rgba(199,31,60,.5)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#c71f3c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 120px Fredoka, "Baloo 2", Georgia, sans-serif';
  g.fillText('?', w / 2, h / 2 + 8);
}

function drawLiner(g, w, h) {
  g.fillStyle = '#f4e7c9'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(200,150,60,.35)'; g.lineWidth = 10;
  for (let x = -h; x < w; x += 46) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  g.fillStyle = 'rgba(190,30,60,.55)';
  for (let y = 23; y < h; y += 46) for (let x = (y / 46 % 2) * 23; x < w; x += 46) star(g, x, y, 6);
}
function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}
function softDot(g, w, h) {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
}

export function createScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);

  // ---- lights ----
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x0d2a1e, 0.7));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.4);
  key.position.set(4, 8, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 25 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd8ff, 1.4); rim.position.set(-6, 3, -5); scene.add(rim);
  const warm = new THREE.PointLight(0xffc56b, 0, 4, 2); warm.position.set(0, 1.9, 0.2); scene.add(warm);

  // ---- materials ----
  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x9c0d27, roughness: 0.6, sheen: 0.7, sheenRoughness: 0.4,
    sheenColor: new THREE.Color(0xff4d6d), clearcoat: 0.12, clearcoatRoughness: 0.6 });
  const velvetLid = velvet.clone(); velvetLid.color.set(0xab1330);
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xf7c75a, metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const goldRibbon = gold.clone(); goldRibbon.side = THREE.DoubleSide;
  const liner = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, drawLiner), roughness: 0.9 });
  liner.map.wrapS = liner.map.wrapT = THREE.RepeatWrapping;
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x1a0509, roughness: 0.12, clearcoat: 1 });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blush = new THREE.MeshBasicMaterial({ color: 0xff8da3, transparent: true, opacity: 0.75, depthWrite: false });
  const paperTex = canvasTex(256, 200, drawPaper);
  if (document.fonts && document.fonts.load) document.fonts.load('700 100px Fredoka').then(() => paperTex.userData.redraw(), () => {});

  const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const rbox = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, r);

  // ---- gift (Pip) ----
  const root = new THREE.Group(); scene.add(root);          // receives layout transforms
  const gift = new THREE.Group(); root.add(gift);           // bob / hop / turn

  const box = new THREE.Group(); gift.add(box);
  box.add(shadowy(new THREE.Mesh(rbox(W, T, W), velvet))).position.y = T / 2;
  for (const s of [1, -1]) {
    const fz = shadowy(new THREE.Mesh(rbox(W, H, T), velvet)); fz.position.set(0, H / 2, s * (W / 2 - T / 2)); box.add(fz);
    const fx = shadowy(new THREE.Mesh(rbox(T, H, W - 2 * T), velvet)); fx.position.set(s * (W / 2 - T / 2), H / 2, 0); box.add(fx);
    const bz = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.34, H - 0.02, 0.02), gold)); bz.position.set(0, H / 2, s * (W / 2 + 0.008)); box.add(bz);
    const bx = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.02, H - 0.02, 0.34), gold)); bx.position.set(s * (W / 2 + 0.008), H / 2, 0); box.add(bx);
  }
  const inner = W - 2 * T - 0.004, innerH = H - T - 0.01;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(inner, inner), liner);
  floor.rotation.x = -Math.PI / 2; floor.position.y = T + 0.002; floor.receiveShadow = true; box.add(floor);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(inner, innerH), liner); p.receiveShadow = true;
    const a = (i * Math.PI) / 2;
    p.rotation.y = a + Math.PI;
    p.position.set(Math.sin(a) * (inner / 2), T + innerH / 2, Math.cos(a) * (inner / 2));
    box.add(p);
  }

  // shredded paper bed
  const shredN = reduced ? 260 : 520;
  const shred = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.012, 0.2),
    new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.5 }), shredN);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const shredColors = [0xe8b44c, 0xf6e3b4, 0xc4183a, 0xe8b44c, 0xffffff];
  for (let i = 0; i < shredN; i++) {
    const lim = inner / 2 - 0.08;
    v.set((Math.random() * 2 - 1) * lim, BED_Y - 0.14 + Math.random() * 0.14, (Math.random() * 2 - 1) * lim);
    q.setFromEuler(e.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3));
    shred.setMatrixAt(i, m4.compose(v, q, one));
    shred.setColorAt(i, new THREE.Color(shredColors[i % shredColors.length]));
  }
  const bedFill = new THREE.Mesh(new THREE.PlaneGeometry(inner, inner), new THREE.MeshStandardMaterial({ color: 0xd9b26a, roughness: 0.8 }));
  bedFill.rotation.x = -Math.PI / 2; bedFill.position.y = BED_Y - 0.12;
  box.add(shred, bedFill);

  // face
  const face = new THREE.Group(); face.position.set(0, 0, W / 2 + 0.012); box.add(face);
  const eyes = new THREE.Group(); face.add(eyes);
  const eyeOpen = [], eyeJoy = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.46, H * 0.6, 0);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), ink); ball.scale.set(0.8, 1, 0.32);
    const sh1 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), shine); sh1.position.set(0.05, 0.07, 0.05);
    const sh2 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), shine); sh2.position.set(-0.045, -0.07, 0.05);
    g.add(ball, sh1, sh2); eyes.add(g); eyeOpen.push(g);
    const joy = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 10, 28, Math.PI), ink);
    joy.position.set(s * 0.46, H * 0.56, 0.02); joy.visible = false; face.add(joy); eyeJoy.push(joy);
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), blush);
    b.scale.set(1, 0.58, 1); b.position.set(s * 0.74, H * 0.43, 0.004); face.add(b);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 10, 28, Math.PI), ink);
  smile.rotation.z = Math.PI; smile.position.set(0, H * 0.45, 0.02); face.add(smile);
  const mouthO = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 16), new THREE.MeshPhysicalMaterial({ color: 0x5e1020, roughness: 0.3 }));
  mouthO.scale.set(1, 1.15, 0.3); mouthO.position.copy(smile.position); mouthO.visible = false; face.add(mouthO);

  // lid
  const lid = new THREE.Group(); gift.add(lid); lid.position.y = LID_CLOSED_Y;
  lid.add(shadowy(new THREE.Mesh(rbox(LW, LH, LW, 0.06), velvetLid)));
  lid.add(shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.36, LH + 0.02, LW + 0.02), gold)));
  lid.add(shadowy(new THREE.Mesh(new THREE.BoxGeometry(LW + 0.02, LH + 0.028, 0.36), gold)));
  const bow = new THREE.Group(); bow.position.y = LH / 2 + 0.01; lid.add(bow);
  const loopGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.24, 48, 1, true);
  const loops = [
    { x: -0.36, y: 0.24, rz: 0.42, ry: 0, s: 1 }, { x: 0.36, y: 0.24, rz: -0.42, ry: 0, s: 1 },
    { x: 0, y: 0.2, rz: 0, ry: Math.PI / 2, s: 0.8, z: -0.3, rx: -0.4 }, { x: 0, y: 0.2, rz: 0, ry: Math.PI / 2, s: 0.8, z: 0.3, rx: 0.4 },
  ];
  for (const L of loops) {
    const holder = new THREE.Group();
    holder.position.set(L.x, L.y, L.z || 0); holder.rotation.set(L.rx || 0, L.ry, L.rz);
    const m = shadowy(new THREE.Mesh(loopGeo, goldRibbon));
    m.rotation.x = Math.PI / 2; m.scale.set(1.15 * L.s, 1, 0.62 * L.s);
    holder.add(m); bow.add(holder);
  }
  const knot = shadowy(new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), gold)); knot.scale.set(1, 0.75, 1); knot.position.y = 0.08; bow.add(knot);
  for (const s of [-1, 1]) {
    const tail = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.014, 0.62), gold));
    tail.position.set(s * 0.2, 0.01, 0.28); tail.rotation.y = s * 0.55; bow.add(tail);
  }

  // contact shadow
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(0.45, 'rgba(0,0,0,.25)'); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }), transparent: true, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.002; root.add(ground);

  // ---- snow and bokeh ----
  const dot = canvasTex(64, 64, softDot);
  const snowN = reduced ? 160 : 700;
  const snowPos = new Float32Array(snowN * 3), snowSpd = new Float32Array(snowN), snowPh = new Float32Array(snowN);
  for (let i = 0; i < snowN; i++) {
    snowPos[i * 3] = (Math.random() * 2 - 1) * 11; snowPos[i * 3 + 1] = Math.random() * 12 - 2; snowPos[i * 3 + 2] = Math.random() * 16 - 12;
    snowSpd[i] = 0.35 + Math.random() * 0.6; snowPh[i] = Math.random() * 6.3;
  }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: dot, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false, color: 0xffffff }));
  scene.add(snow);

  const bokeh = [];
  const bokehColors = [0xffcf6b, 0xffb347, 0xff6b81, 0xfff1c9, 0x9be7c4];
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: bokehColors[i % bokehColors.length], transparent: true,
      opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.set((Math.random() * 2 - 1) * 13, Math.random() * 9 - 1, -9 - Math.random() * 7);
    const sc = 0.6 + Math.random() * 2; s.scale.set(sc, sc, 1);
    s.userData = { base: 0.1 + Math.random() * 0.25, ph: Math.random() * 6.3, sp: 0.4 + Math.random() };
    scene.add(s); bokeh.push(s);
  }

  // ---- sparkles (celebration burst) ----
  const sparkN = reduced ? 80 : 320;
  const sparkPos = new Float32Array(sparkN * 3), sparkVel = new Float32Array(sparkN * 3), sparkCol = new Float32Array(sparkN * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkMat = new THREE.PointsMaterial({ map: dot, size: 0.16, vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; gift.add(sparks);
  let sparkLife = 0;

  // ---- slips ----
  const slips = new Map();             // pos -> group
  const slipHit = [];                  // meshes for raycast
  const halfH = 0.46, halfW = 0.56, tent = 0.34;
  const halfGeo = new THREE.PlaneGeometry(halfW, halfH); halfGeo.translate(0, -halfH / 2, 0);
  // generous invisible hit box so slips are easy to tap on phones
  const hitGeo = new THREE.BoxGeometry(halfW * 1.15, halfH * 1.25, halfH * 1.1); hitGeo.translate(0, -halfH * 0.45, 0);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  function slipLayout(n) {
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    const span = inner - 0.7, out = [];
    for (let i = 0; i < n; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      const inRow = r === rows - 1 ? n - r * cols : cols;
      const x = inRow === 1 ? 0 : (c / (inRow - 1) - 0.5) * span * (inRow / cols);
      const z = rows === 1 ? 0 : (r / (rows - 1) - 0.5) * span * 0.85;
      const seed = Math.sin(i * 91.7) * 0.5 + 0.5, seed2 = Math.sin(i * 37.1 + 2) * 0.5 + 0.5;
      out.push({ x: x + (seed - 0.5) * 0.12, z: z + (seed2 - 0.5) * 0.1, ry: (seed - 0.5) * 1.1, tilt: (seed2 - 0.5) * 0.25 });
    }
    return out;
  }

  function makeSlip(pos, L) {
    const mat = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.85, side: THREE.DoubleSide, transparent: true, emissive: 0xffc56b, emissiveIntensity: 0 });
    const g = new THREE.Group();
    const a = shadowy(new THREE.Mesh(halfGeo, mat)); a.rotation.x = tent;
    const b = shadowy(new THREE.Mesh(halfGeo, mat)); b.rotation.x = -tent; b.rotation.y = Math.PI;
    const hb = new THREE.Mesh(hitGeo, hitMat);
    g.add(a, b, hb);
    const baseY = BED_Y + 0.12 + Math.cos(tent) * halfH;
    g.position.set(L.x, baseY, L.z); g.rotation.set(0, L.ry, L.tilt);
    g.userData = { pos, mat, baseY, lift: 0, busy: false };
    a.userData.slip = g; b.userData.slip = g; hb.userData.slip = g;
    box.add(g); slips.set(pos, g); slipHit.push(hb);
    return g;
  }
  function dropSlip(g) {
    slipHit.splice(0, slipHit.length, ...slipHit.filter(m => m.userData.slip !== g));
    slips.delete(g.userData.pos);
  }
  function disposeSlip(g) { box.remove(g); g.userData.mat.dispose(); }

  // ---- tiny tween system ----
  const tweens = [];
  function tween(dur, fn, delay = 0) {
    return new Promise(res => tweens.push({ t: -delay, dur: reduced ? Math.min(dur, 0.35) : dur, fn, res }));
  }

  // ---- state ----
  const presets = {
    home:    { dir: [0, 2.0, 7.4], look: [0, 1.05, 0], fit: [4.1, 3.9], lidOpen: false },
    lobby:   { dir: [0, 2.2, 7.4], look: [0, 1.05, 0], fit: [4.1, 3.9], lidOpen: false },
    drawing: { dir: [0, 6.0, 4.4], look: [0.3, 1.15, -0.2], fit: [4.4, 3.7], lidOpen: true },
    done:    { dir: [0, 2.8, 7.2], look: [0.35, 1.55, 0], fit: [5.2, 5.0], lidOpen: true },
  };
  let mode = 'home', preset = presets.home;
  const focus = { x: innerWidth / 2, y: innerHeight / 2, w: innerWidth, h: innerHeight };
  const cur = { ox: 0, oy: 0, dist: 9, look: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3(0, 2, 7.4).normalize() };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false };
  let pickable = false, hovered = null, pickCb = null, mood = 'happy', hop = 0, nextHop = 4, nextBlink = 2, blinkT = -1;
  let lidPop = 0, lidBurst = 0;

  function setMood(m) {
    mood = m;
    eyeOpen.forEach(g => (g.visible = m !== 'joy'));
    eyeJoy.forEach(g => (g.visible = m === 'joy'));
    smile.visible = m !== 'wow'; mouthO.visible = m === 'wow';
  }

  // ---- input ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hit(cx, cy) {
    if (!pickable || !slipHit.length) return null;
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(slipHit, false)[0];
    return h ? h.object.userData.slip : null;
  }
  function hitGift(cx, cy) {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects([box, lid], true).length > 0;
  }
  function setHover(g) {
    if (hovered === g) return;
    hovered = g;
    canvas.style.cursor = g ? 'pointer' : '';
    if (g && opts.onHover) opts.onHover();
  }
  window.addEventListener('pointermove', ev => {
    pointer.x = (ev.clientX / innerWidth) * 2 - 1; pointer.y = -(ev.clientY / innerHeight) * 2 + 1;
    if (ev.target === canvas) setHover(hit(ev.clientX, ev.clientY)); else setHover(null);
  }, { passive: true });
  let down = null;
  canvas.addEventListener('pointerdown', ev => {
    down = { x: ev.clientX, y: ev.clientY, slip: hit(ev.clientX, ev.clientY) };
    if (down.slip) setHover(down.slip);
  });
  canvas.addEventListener('pointerup', ev => {
    if (!down) return;
    const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 12;
    const g = hit(ev.clientX, ev.clientY);
    if (!moved && g && g === down.slip && pickCb && !g.userData.busy) pickCb(g.userData.pos);
    else if (!moved && !g && mode !== 'drawing' && hitGift(ev.clientX, ev.clientY)) poke();
    down = null;
  });
  canvas.addEventListener('pointerleave', () => setHover(null));

  function poke() { hop = 1; lidPop = 1; if (opts.onPoke) opts.onPoke(); }

  // ---- resize ----
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  // ---- loop ----
  const clock = new THREE.Clock();
  let time = 0;
  const tmpV = new THREE.Vector3(), lidTarget = new THREE.Vector3(), lidRot = new THREE.Euler();
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  // adaptive quality: step down on slow devices so it stays smooth
  let quality = 2, perfT = 0, perfN = 0;
  function adapt(raw) {
    if (document.hidden) return;
    perfT += Math.min(raw, 1); perfN++;
    if (perfT < 2.5) return;
    const avg = perfT / perfN; perfT = 0; perfN = 0;
    if (avg < 0.034 || quality === 0) return;
    quality--;
    if (quality === 1) { renderer.setPixelRatio(1); resize(); }
    else { renderer.shadowMap.enabled = false; key.castShadow = false; snowGeo.setDrawRange(0, Math.floor(snowN / 3)); scene.traverse(o => o.material && (o.material.needsUpdate = true)); }
  }

  function frame() {
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05), tdt = Math.min(raw, 0.5); time += dt;
    adapt(raw);
    const motion = reduced ? 0.25 : 1;

    // tweens
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; tw.t += tdt;
      if (tw.t < 0) continue;
      const k = Math.min(tw.t / tw.dur, 1); tw.fn(k);
      if (k >= 1) { tweens.splice(i, 1); tw.res(); }
    }

    // camera framing: the box fills the DOM "stage" rect
    const W0 = innerWidth, H0 = innerHeight;
    const vis = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const needH = preset.fit[0] / Math.max(focus.h, 60) * H0 / vis;
    const needW = preset.fit[1] / Math.max(focus.w, 60) * H0 / vis;
    const dist = THREE.MathUtils.clamp(Math.max(needH, needW), 5, 26);
    cur.dist = damp(cur.dist, dist, 3, dt);
    cur.dir.lerp(tmpV.set(...preset.dir).normalize(), 1 - Math.exp(-3 * dt)).normalize();
    cur.look.lerp(tmpV.set(...preset.look), 1 - Math.exp(-3 * dt));
    pointer.sx = damp(pointer.sx, pointer.x, 4, dt); pointer.sy = damp(pointer.sy, pointer.y, 4, dt);
    camera.position.copy(cur.dir).multiplyScalar(cur.dist).add(cur.look);
    camera.position.x += pointer.sx * 0.35 * motion; camera.position.y += pointer.sy * 0.2 * motion;
    camera.lookAt(cur.look);
    cur.ox = damp(cur.ox, W0 / 2 - focus.x, 5, dt); cur.oy = damp(cur.oy, H0 / 2 - focus.y, 5, dt);
    camera.setViewOffset(W0, H0, cur.ox, cur.oy, W0, H0);

    // gift idle motion
    const idle = mode === 'home' || mode === 'lobby';
    nextHop -= dt;
    if (idle && nextHop < 0 && !reduced) { hop = 1; nextHop = 5 + Math.random() * 5; if (mode === 'lobby') lidPop = 1; }
    hop = Math.max(0, hop - dt * 1.6);
    const hopY = Math.sin((1 - hop) * Math.PI) * (hop > 0 ? 0.35 : 0);
    gift.position.y = (idle ? Math.sin(time * 1.3) * 0.06 * motion : 0) + hopY;
    const squash = hop > 0.85 ? 1 - (hop - 0.85) * 0.8 : 1;
    gift.scale.set(2 - squash, squash, 2 - squash);
    const turn = idle ? Math.sin(time * 0.35) * 0.45 * motion + pointer.sx * 0.35 : mode === 'drawing' ? -0.12 + pointer.sx * 0.06 : Math.sin(time * 0.5) * 0.15;
    gift.rotation.y = damp(gift.rotation.y, turn, 2.5, dt);
    gift.rotation.z = damp(gift.rotation.z, idle ? Math.sin(time * 0.9) * 0.025 * motion : 0, 2, dt);

    // lid
    lidPop = Math.max(0, lidPop - dt * 2.2);
    lidBurst = Math.max(0, lidBurst - dt * 0.7);
    if (preset.lidOpen) { lidTarget.set(1.45, H + 0.55 + lidBurst * 2.6, -1.35); lidRot.set(-0.55, -0.35, -0.55 + lidBurst * 2); }
    else { lidTarget.set(0, LID_CLOSED_Y + Math.sin(lidPop * Math.PI) * 0.28, 0); lidRot.set(0, 0, Math.sin(lidPop * Math.PI * 2) * 0.06); }
    const lk = lidBurst > 0 ? 9 : 4;
    lid.position.x = damp(lid.position.x, lidTarget.x, lk, dt);
    lid.position.y = damp(lid.position.y, lidTarget.y + (preset.lidOpen ? Math.sin(time * 1.4) * 0.07 * motion : 0), lk, dt);
    lid.position.z = damp(lid.position.z, lidTarget.z, lk, dt);
    lid.rotation.x = damp(lid.rotation.x, lidRot.x, lk, dt);
    lid.rotation.y = damp(lid.rotation.y, lidRot.y, lk, dt);
    lid.rotation.z = damp(lid.rotation.z, lidRot.z, lk, dt);
    warm.intensity = damp(warm.intensity, preset.lidOpen ? 5 : 0, 2, dt);

    // eyes: look at pointer and blink
    eyes.position.x = damp(eyes.position.x, pointer.sx * 0.07, 6, dt);
    eyes.position.y = damp(eyes.position.y, pointer.sy * 0.05, 6, dt);
    nextBlink -= dt;
    if (nextBlink < 0) { blinkT = 0; nextBlink = 2.5 + Math.random() * 3.5; }
    if (blinkT >= 0) { blinkT += dt; const k = blinkT / 0.16; eyeOpen.forEach(g => (g.scale.y = k < 1 ? Math.abs(1 - 2 * k) * 0.92 + 0.08 : 1)); if (k >= 1) blinkT = -1; }

    // slips hover
    for (const g of slips.values()) {
      if (g.userData.busy) continue;
      const on = g === hovered && pickable;
      g.userData.lift = damp(g.userData.lift, on ? 1 : 0, 10, dt);
      const l = g.userData.lift;
      g.position.y = g.userData.baseY + l * 0.16 + (pickable ? Math.sin(time * 2 + g.userData.pos) * 0.012 : 0);
      g.scale.setScalar(1 + l * 0.1);
      g.userData.mat.emissiveIntensity = l * 0.45;
    }

    // snow
    const p = snowGeo.attributes.position.array;
    for (let i = 0; i < snowN; i++) {
      p[i * 3 + 1] -= snowSpd[i] * dt * motion;
      p[i * 3] += Math.sin(time * 0.8 + snowPh[i]) * 0.18 * dt * motion;
      if (p[i * 3 + 1] < -2) { p[i * 3 + 1] = 10; p[i * 3] = (Math.random() * 2 - 1) * 11; }
    }
    snowGeo.attributes.position.needsUpdate = true;
    for (const s of bokeh) s.material.opacity = s.userData.base * (0.65 + 0.35 * Math.sin(time * s.userData.sp + s.userData.ph));

    // sparkles
    if (sparkLife > 0) {
      sparkLife -= dt;
      const sp = sparkGeo.attributes.position.array;
      for (let i = 0; i < sparkN; i++) {
        sparkVel[i * 3 + 1] -= 4.2 * dt;
        for (let j = 0; j < 3; j++) { sparkVel[i * 3 + j] *= 1 - 0.6 * dt; sp[i * 3 + j] += sparkVel[i * 3 + j] * dt; }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkMat.opacity = Math.min(1, sparkLife / 1.2);
      sparkMat.size = 0.12 + 0.06 * Math.sin(time * 20);
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---- public api ----
  return {
    setMode(m) {
      if (!presets[m] || m === mode) return;
      mode = m; preset = presets[m];
      if (m !== 'done') setMood('happy');
      if (m === 'home' || m === 'lobby') { for (const g of [...slips.values()]) { dropSlip(g); disposeSlip(g); } }
    },
    setFocus(r) { Object.assign(focus, r); },
    setPickable(v) { pickable = v; if (!v) setHover(null); },
    onPick(fn) { pickCb = fn; },
    setMood,
    poke,
    // papers: [{taken}], animate: drop new slips in from above
    setPapers(papers, animate) {
      const L = slipLayout(papers.length);
      papers.forEach((p, i) => {
        const g = slips.get(i);
        if (!p.taken && !g) {
          const s = makeSlip(i, L[i]);
          if (animate) {
            const y0 = s.userData.baseY; s.userData.busy = true; s.position.y = y0 + 3.2; s.visible = false;
            tween(0.9, k => { s.visible = true; s.position.y = y0 + 3.2 * (1 - ease.bounce(k)); }, 0.25 + i * 0.07).then(() => (s.userData.busy = false));
          }
        } else if (p.taken && g && g.userData.busy) {
          dropSlip(g); disposeSlip(g);           // taken while still dropping in
        } else if (p.taken && g) {
          // someone else took it: float up and fade
          dropSlip(g); g.userData.busy = true;
          const y0 = g.position.y, r0 = g.rotation.y;
          tween(0.85, k => {
            g.position.y = y0 + ease.out(k) * 1.4; g.rotation.y = r0 + k * 3;
            g.userData.mat.opacity = 1 - k; g.scale.setScalar(1 - 0.4 * k);
          }).then(() => disposeSlip(g));
        }
      });
      for (const [pos, g] of slips) if (pos >= papers.length) { dropSlip(g); disposeSlip(g); }
    },
    // my pick: lift out of the box and fly toward the camera
    flyMine(pos) {
      const g = slips.get(pos);
      if (!g) return Promise.resolve();
      dropSlip(g); g.userData.busy = true; setHover(null);
      setMood('wow');
      const start = g.position.clone(), r0 = g.rotation.clone();
      const world = new THREE.Vector3(), local = new THREE.Vector3();
      return tween(0.5, k => {
        const e = ease.out(k);
        g.position.set(start.x * (1 - e), start.y + e * 1.3, start.z * (1 - e));
        g.rotation.set(r0.x * (1 - e), r0.y + e * Math.PI * 2, r0.z * (1 - e));
        g.userData.mat.emissiveIntensity = 0.5 * e;
      }).then(() => {
        const from = g.position.clone();
        return tween(0.55, k => {
          const e = ease.inOut(k);
          camera.getWorldDirection(world);
          world.multiplyScalar(2.2).add(camera.position);
          local.copy(world); box.worldToLocal(local);
          g.position.lerpVectors(from, local, e);
          g.lookAt(camera.position);
          g.scale.setScalar(1 + e * 0.6);
          g.userData.mat.opacity = 1 - Math.max(0, (k - 0.6) / 0.4);
        });
      }).then(() => { disposeSlip(g); setMood('happy'); });
    },
    cancelPick() { setMood('happy'); },
    celebrate() {
      setMood('joy'); hop = 1; lidBurst = 1; sparkLife = 3.2;
      const sp = sparkGeo.attributes.position.array, sc = sparkGeo.attributes.color.array;
      const cols = [[1, 0.82, 0.4], [1, 1, 0.9], [1, 0.45, 0.55], [1, 0.7, 0.2]];
      for (let i = 0; i < sparkN; i++) {
        sp[i * 3] = (Math.random() - 0.5) * 1.2; sp[i * 3 + 1] = H; sp[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
        const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 2.6;
        sparkVel[i * 3] = Math.cos(a) * s; sparkVel[i * 3 + 1] = 4 + Math.random() * 4.5; sparkVel[i * 3 + 2] = Math.sin(a) * s;
        const c = cols[i % cols.length]; sc[i * 3] = c[0]; sc[i * 3 + 1] = c[1]; sc[i * 3 + 2] = c[2];
      }
      sparkGeo.attributes.color.needsUpdate = true;
    },
  };
}
