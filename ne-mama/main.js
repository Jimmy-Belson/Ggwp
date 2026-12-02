// «НЕ МАМА» — first-person 3D horror short. Deterministic: window.renderFrame(t) draws the frame at time t (s).
import * as THREE from 'three';

const W = 1080, H = 1920;
const qs = new URLSearchParams(location.search);
const SCALE = parseFloat(qs.get('scale') || '1');
const w = Math.round(W * SCALE), h = Math.round(H * SCALE);
export const END = 120.8;

// ---------- math ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const ss = (a, b, x) => smooth((x - a) / (b - a));
const easeOutBack = (k) => { k = clamp(k); const c1 = 2.2, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const D = Math.PI / 180;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function h1(i) { let x = Math.imul(i | 0, 374761393) ^ 0x5bd1e995; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967295; }
function n1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; }
const fbm1 = (x, s = 0) => n1(x + s * 31.7) * 0.6 + n1(x * 2.1 + s * 17.3) * 0.3 + n1(x * 4.3 + s * 5.1) * 0.1;
const win = (t, a, b, f = 0.3) => ss(a, a + f, t) * (1 - ss(b - f, b, t));

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(w, h, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const out = document.createElement('canvas'); out.width = w; out.height = h;
document.body.appendChild(out);
const ctx = out.getContext('2d');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x03050a);
scene.fog = new THREE.FogExp2(0x070a12, 0.03);
const camera = new THREE.PerspectiveCamera(84, W / H, 0.04, 200);
camera.rotation.order = 'YXZ';
scene.add(camera);

// ---------- canvas textures ----------
function ctex(cw, chh, draw, { srgb = true, rep = null } = {}) {
  const c = document.createElement('canvas'); c.width = cw; c.height = chh;
  const g = c.getContext('2d'); draw(g, cw, chh);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
const R = mulberry32(11);
const texPlanks = ctex(512, 512, (g, W2, H2) => {
  const n = 6, ph = H2 / n;
  for (let i = 0; i < n; i++) {
    const b = 0.75 + R() * 0.35;
    g.fillStyle = `rgb(${110 * b | 0},${72 * b | 0},${44 * b | 0})`; g.fillRect(0, i * ph, W2, ph);
    for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(40,22,10,${0.05 + R() * 0.12})`; g.lineWidth = 1 + R() * 2; const y = i * ph + R() * ph; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W2 * 0.3, y + R() * 6 - 3, W2 * 0.6, y + R() * 6 - 3, W2, y + R() * 4 - 2); g.stroke(); }
    g.fillStyle = 'rgba(20,10,4,0.85)'; g.fillRect(0, i * ph, W2, 3);
    const cut = R() * W2; g.fillRect(cut, i * ph, 3, ph);
  }
});
const texWallBed = ctex(256, 256, (g, W2, H2) => {
  g.fillStyle = '#5d6b78'; g.fillRect(0, 0, W2, H2);
  for (let x = 0; x < W2; x += 32) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x, 0, 14, H2); }
  g.fillStyle = 'rgba(230,235,255,0.10)';
  for (let y = 16; y < H2; y += 64) for (let x = 8; x < W2; x += 32) { g.beginPath(); g.arc(x + ((y / 64) % 2) * 16, y, 4, 0, 7); g.fill(); }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.05})`; g.fillRect(R() * W2, R() * H2, 2, 2); }
});
const texWallHall = ctex(256, 256, (g, W2, H2) => {
  g.fillStyle = '#3c4a35'; g.fillRect(0, 0, W2, H2);
  g.strokeStyle = 'rgba(200,190,140,0.12)'; g.lineWidth = 3;
  for (let y = 0; y < H2 + 64; y += 64) for (let x = 0; x < W2 + 64; x += 64) { g.beginPath(); g.ellipse(x + ((y / 64) % 2) * 32, y, 12, 22, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - 6 + ((y / 64) % 2) * 32, y); g.lineTo(x + 6 + ((y / 64) % 2) * 32, y); g.stroke(); }
  for (let k = 0; k < 1200; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.08})`; g.fillRect(R() * W2, R() * H2, 2, 2); }
});
const texTiles = ctex(256, 256, (g, W2, H2) => {
  g.fillStyle = '#9c9a8c'; g.fillRect(0, 0, W2, H2);
  const s = W2 / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const b = 0.93 + R() * 0.07; g.fillStyle = `rgb(${226 * b | 0},${224 * b | 0},${210 * b | 0})`; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
});
const texChecker = ctex(256, 256, (g, W2, H2) => {
  const s = W2 / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#2a2724' : '#cfc6b0'; g.fillRect(i * s, j * s, s, s); }
  for (let k = 0; k < 1500; k++) { g.fillStyle = `rgba(60,40,20,${R() * 0.06})`; g.fillRect(R() * W2, R() * H2, 3, 3); }
});
const texPlaster = ctex(128, 128, (g, W2, H2) => { g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, W2, H2); for (let k = 0; k < 800; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.04})`; g.fillRect(R() * W2, R() * H2, 2, 2); } });
const texSiding = ctex(256, 256, (g, W2, H2) => {
  const n = 8, ph = H2 / n;
  for (let i = 0; i < n; i++) { g.fillStyle = '#6f7a74'; g.fillRect(0, i * ph, W2, ph); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, i * ph + ph - 4, W2, 4); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, i * ph, W2, 3); }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(R() * W2, R() * H2, 2, 6); }
});
const texGrass = ctex(256, 256, (g, W2, H2) => { g.fillStyle = '#16200f'; g.fillRect(0, 0, W2, H2); for (let k = 0; k < 4000; k++) { const b = R(); g.fillStyle = `rgba(${40 + b * 40 | 0},${60 + b * 50 | 0},${20 + b * 20 | 0},0.5)`; g.fillRect(R() * W2, R() * H2, 1, 4); } });
const texDrops = ctex(256, 256, (g, W2, H2) => {
  g.clearRect(0, 0, W2, H2);
  for (let k = 0; k < 160; k++) { const x = R() * W2, y = R() * H2, r = 1 + R() * 4; g.fillStyle = `rgba(220,230,255,${0.35 + R() * 0.4})`; g.beginPath(); g.ellipse(x, y, r, r * 1.3, 0, 0, 7); g.fill(); if (R() < 0.3) { g.fillRect(x - 0.7, y, 1.4, 10 + R() * 30); } }
}, { srgb: false });

// photos in the hallway
function drawPerson(g, x, y, s, { hair = '#3a2416', shirt = '#7a3b3b', bun = false, face = '#e9c7a8', smear = false } = {}) {
  g.fillStyle = shirt; g.beginPath(); g.ellipse(x, y + s * 1.25, s * 0.85, s * 0.9, 0, Math.PI, 0); g.fill(); g.fillRect(x - s * 0.85, y + s * 1.25, s * 1.7, s);
  g.fillStyle = hair; g.beginPath(); g.arc(x, y - s * 0.05, s * 0.62, 0, 7); g.fill();
  if (bun) { g.beginPath(); g.arc(x, y - s * 0.62, s * 0.3, 0, 7); g.fill(); }
  g.fillStyle = face; g.beginPath(); g.ellipse(x, y + s * 0.08, s * 0.47, s * 0.56, 0, 0, 7); g.fill();
  g.fillStyle = '#2a1a12'; g.beginPath(); g.arc(x - s * 0.17, y, s * 0.05, 0, 7); g.arc(x + s * 0.17, y, s * 0.05, 0, 7); g.fill();
  g.strokeStyle = '#8a3b33'; g.lineWidth = s * 0.05; g.beginPath(); g.arc(x, y + s * 0.18, s * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  if (smear) {
    g.save(); g.filter = `blur(${s * 0.12}px)`;
    for (let k = 0; k < 7; k++) { g.strokeStyle = k % 2 ? 'rgba(232,200,170,0.85)' : 'rgba(90,60,50,0.55)'; g.lineWidth = s * (0.12 + 0.05 * k % 3); g.beginPath(); g.moveTo(x - s * 0.5 + k * 3, y - s * 0.3 + k * s * 0.08); g.bezierCurveTo(x - s * 0.1, y - s * 0.4 + k * s * 0.1, x + s * 0.2, y + s * 0.4, x + s * 0.55, y + s * 0.1 + k * s * 0.1); g.stroke(); }
    g.restore();
    g.fillStyle = 'rgba(20,10,8,0.6)'; g.beginPath(); g.ellipse(x - s * 0.15, y + s * 0.02, s * 0.08, s * 0.03, 0.3, 0, 7); g.fill();
  }
}
function photoTex(kind) {
  return ctex(256, 320, (g, W2, H2) => {
    const grad = g.createLinearGradient(0, 0, 0, H2);
    if (kind === 0) { grad.addColorStop(0, '#8fb3cf'); grad.addColorStop(0.62, '#b9d1dc'); grad.addColorStop(0.63, '#3f7590'); grad.addColorStop(1, '#d8c59a'); }
    else if (kind === 1) { grad.addColorStop(0, '#7a8a5a'); grad.addColorStop(1, '#4a5530'); }
    else { grad.addColorStop(0, '#6b5d58'); grad.addColorStop(1, '#3a302e'); }
    g.fillStyle = grad; g.fillRect(0, 0, W2, H2);
    if (kind === 0) { drawPerson(g, 95, 140, 46, { bun: true, shirt: '#b0484a' }); drawPerson(g, 170, 190, 32, { hair: '#4a3020', shirt: '#2f5d8a' }); }
    if (kind === 1) { drawPerson(g, 128, 150, 46, { hair: '#4a3020', shirt: '#2f5d8a' });
      g.fillStyle = '#d07a2a'; g.beginPath(); g.ellipse(128, 258, 60, 34, 0, 0, 7); g.fill(); g.beginPath(); g.arc(80, 238, 26, 0, 7); g.fill();
      g.beginPath(); g.moveTo(62, 222); g.lineTo(66, 196); g.lineTo(78, 214); g.fill(); g.beginPath(); g.moveTo(98, 222); g.lineTo(96, 196); g.lineTo(84, 214); g.fill();
      g.fillStyle = '#b30e1a'; g.fillRect(64, 256, 34, 6); g.fillStyle = '#e0b040'; g.beginPath(); g.arc(81, 265, 4, 0, 7); g.fill();
      g.fillStyle = '#1a1a10'; g.beginPath(); g.arc(72, 236, 3, 0, 7); g.arc(88, 236, 3, 0, 7); g.fill(); }
    if (kind === 2) drawPerson(g, 128, 150, 72, { bun: true, shirt: '#6b2c34', smear: true });
    for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 230},200,${R() * 0.05})`; g.fillRect(R() * W2, R() * H2, 1, 1); }
    g.fillStyle = 'rgba(255,240,200,0.08)'; g.fillRect(0, 0, W2, H2);
  });
}
const texBowl = ctex(512, 64, (g, W2, H2) => {
  g.fillStyle = '#c23a3a'; g.fillRect(0, 0, W2, H2);
  g.fillStyle = '#fff4e0'; g.font = `900 40px Inter, DejaVu Sans`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('МУРЗИК', W2 * 0.25, H2 / 2 + 2); g.fillText('МУРЗИК', W2 * 0.75, H2 / 2 + 2);
});
const texClock = ctex(256, 256, (g, W2) => {
  g.fillStyle = '#efe6d0'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = '#222'; g.font = '700 30px DejaVu Serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(String(i), 128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; g.fillRect(128 + Math.sin(a) * 118 - 1, 128 - Math.cos(a) * 118 - 1, 2, 2); }
});
const texApron = ctex(128, 128, (g, W2, H2) => { g.fillStyle = '#d8cfb8'; g.fillRect(0, 0, W2, H2); for (let y = 12; y < H2; y += 40) for (let x = 12; x < W2; x += 40) { g.fillStyle = '#a5484e'; g.beginPath(); g.arc(x + (y % 44 ? 11 : 0), y, 4, 0, 7); g.fill(); g.fillStyle = '#5f7a4a'; g.fillRect(x + (y % 44 ? 11 : 0) + 3, y + 2, 5, 2); } }, { rep: [1, 1] });
const texTeeth = ctex(512, 32, (g, W2, H2) => { g.fillStyle = '#ddd5bc'; g.fillRect(0, 0, W2, H2); for (let i = 0; i <= 40; i++) { const x = i * W2 / 40; g.fillStyle = 'rgba(70,40,30,0.85)'; g.fillRect(x - 1.5, 0, 3, H2); } const gr = g.createLinearGradient(0, 0, 0, H2); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(120,90,60,0.5)'); g.fillStyle = gr; g.fillRect(0, 0, W2, H2); });
const texCloth = ctex(128, 128, (g, W2, H2) => { g.fillStyle = '#efe7d8'; g.fillRect(0, 0, W2, H2); g.fillStyle = 'rgba(170,40,40,0.55)'; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, H2); g.fillRect(0, i * 16, W2, 16); } }, { rep: [4, 4] });

// phone screen
const texPhone = ctex(400, 820, (g, W2, H2) => {
  const grad = g.createLinearGradient(0, 0, W2, H2); grad.addColorStop(0, '#1d2a4a'); grad.addColorStop(1, '#0a0f1e'); g.fillStyle = grad; g.fillRect(0, 0, W2, H2);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '300 120px Inter'; g.fillText('20:47', W2 / 2, 230);
  g.font = '500 28px Inter'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText('вторник, 2 декабря', W2 / 2, 95);
  g.fillStyle = 'rgba(235,238,245,0.93)'; g.beginPath(); g.roundRect(20, 300, W2 - 40, 300, 30); g.fill();
  g.fillStyle = '#3aa457'; g.beginPath(); g.roundRect(42, 324, 46, 46, 11); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(65, 345, 15, 12, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(54, 352); g.lineTo(50, 362); g.lineTo(60, 355); g.fill();
  g.textAlign = 'left'; g.fillStyle = '#555'; g.font = '600 22px Inter'; g.fillText('СООБЩЕНИЯ', 102, 355); g.textAlign = 'right'; g.fillText('сейчас', W2 - 44, 355);
  g.textAlign = 'left'; g.fillStyle = '#111'; g.font = '800 40px Inter'; g.fillText('Мама', 44, 420);
  g.font = '500 33px Inter'; g.fillStyle = '#222';
  ['Задерживаюсь на работе,', 'буду после 11.', 'Покорми Мурзика'].forEach((s, i) => g.fillText(s, 44, 470 + i * 42));
  // heart
  const hx = 330, hy = 540; g.fillStyle = '#e0283c'; g.beginPath(); g.moveTo(hx, hy + 12); g.bezierCurveTo(hx - 26, hy - 6, hx - 12, hy - 24, hx, hy - 10); g.bezierCurveTo(hx + 12, hy - 24, hx + 26, hy - 6, hx, hy + 12); g.fill();
});

// ---------- geometry helpers ----------
const S = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
function worldUV(geo, scale) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / scale, v / scale);
  }
  uv.needsUpdate = true; return geo;
}
function box([x0, x1], [y0, y1], [z0, z1], mat, { uv = 1, parent = scene, shadow = true } = {}) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (uv) worldUV(g, uv);
  const m = new THREE.Mesh(g, mat); if (shadow) S(m); parent.add(m); return m;
}
const std = (o) => new THREE.MeshStandardMaterial(o);
const M = {
  floor: std({ map: texPlanks, roughness: 0.62, color: 0xd0c0b0 }),
  ceil: std({ map: texPlaster, roughness: 0.95, color: 0xcfcac0 }),
  wallBed: std({ map: texWallBed, roughness: 0.9 }),
  wallHall: std({ map: texWallHall, roughness: 0.9 }),
  tiles: std({ map: texTiles, roughness: 0.35 }),
  plaster: std({ map: texPlaster, roughness: 0.95, color: 0xd8d0bc }),
  checker: std({ map: texChecker, roughness: 0.4 }),
  wood: std({ color: 0x5a3a22, roughness: 0.55 }),
  darkWood: std({ color: 0x2e1d12, roughness: 0.5 }),
  white: std({ color: 0xe8e4da, roughness: 0.3 }),
  enamel: std({ color: 0xe6e2d6, roughness: 0.25, metalness: 0.05 }),
  steel: std({ color: 0x9aa0a6, roughness: 0.28, metalness: 0.9 }),
  black: std({ color: 0x0b0b0c, roughness: 0.6 }),
  cabinet: std({ color: 0x7d9078, roughness: 0.55 }),
  counter: std({ color: 0x3a3632, roughness: 0.4 }),
  soup: std({ color: 0x3a2412, roughness: 0.22, emissive: 0x0a0602 }),
  bed: std({ color: 0x31435c, roughness: 0.9 }),
  sheet: std({ color: 0xc9c6bd, roughness: 0.95 }),
  rug: std({ color: 0x6b2f2f, roughness: 1 }),
  siding: std({ map: texSiding, roughness: 0.8 }),
  grass: std({ map: texGrass, roughness: 1 }),
  bush: std({ color: 0x18280f, roughness: 0.9, flatShading: true }),
  bush2: std({ color: 0x223515, roughness: 0.9, flatShading: true }),
  frame: std({ color: 0xded8cc, roughness: 0.5 }),
  glass: std({ color: 0x8090a0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }),
  drops: new THREE.MeshBasicMaterial({ map: texDrops, transparent: true, opacity: 0.55, depthWrite: false, color: 0x9aa6c0 }),
  cloth: std({ map: texCloth, roughness: 0.9 }),
  red: std({ color: 0xa81420, roughness: 0.45 }),
  gold: std({ color: 0xd8a640, roughness: 0.25, metalness: 1 }),
  road: std({ color: 0x15161a, roughness: 0.25, metalness: 0.2 }),
};

// ================= ARCHITECTURE =================
// Upper floor (y=3.0..5.6): bedroom x[0,4.5] z[-2.5,2.0]; hallway x[-4,0] z[0,1.4]
// Stairwell x[-7.6,-4] z[0,2.6], 12 steps down toward -x. Kitchen x[-12,-7.6] z[-1.5,3.0], ceiling 2.6.
const F2 = 3.0, C2 = 5.6, C1 = 2.6;
// bedroom shell
box([0, 4.5], [2.85, F2], [-2.5, 2.0], M.floor);
box([0, 4.5], [C2, C2 + 0.15], [-2.5, 2.0], M.ceil);
box([0, 4.5], [F2, C2], [-2.62, -2.5], M.wallBed);
box([0, 4.5], [F2, C2], [2.0, 2.12], M.wallBed);
const extMats = [M.siding, M.wallBed, M.wallBed, M.wallBed, M.wallBed, M.wallBed].map(m => m);
function eastWall(zr, yr) { const g = new THREE.BoxGeometry(0.15, yr[1] - yr[0], zr[1] - zr[0]); g.translate(4.575, (yr[0] + yr[1]) / 2, (zr[0] + zr[1]) / 2); worldUV(g, 1); const m = S(new THREE.Mesh(g, extMats)); scene.add(m); return m; }
eastWall([-2.5, -0.5], [F2, C2]); eastWall([0.7, 2.0], [F2, C2]); eastWall([-0.5, 0.7], [F2, 3.9]); eastWall([-0.5, 0.7], [5.2, C2]);
// west wall with door z[0.25,1.15]
box([-0.12, 0], [F2, C2], [-2.5, 0.25], M.wallBed); box([-0.12, 0], [F2, C2], [1.15, 2.0], M.wallBed); box([-0.12, 0], [5.1, C2], [0.25, 1.15], M.wallBed);
box([-0.14, 0.02], [F2, 5.15], [0.2, 0.25], M.frame); box([-0.14, 0.02], [F2, 5.15], [1.15, 1.2], M.frame); box([-0.14, 0.02], [5.1, 5.16], [0.2, 1.2], M.frame);
// skirting
box([0, 4.5], [F2, F2 + 0.1], [-2.5, -2.47], M.frame); box([0, 4.5], [F2, F2 + 0.1], [1.97, 2.0], M.frame);
// hallway
box([-4, 0], [2.85, F2], [0, 1.4], M.floor);
box([-4, 0], [C2, C2 + 0.15], [0, 1.4], M.ceil);
box([-4, 0], [F2, C2], [-0.12, 0], M.wallHall);
box([-4, 0], [F2, C2], [1.4, 1.52], M.wallHall);
// stairwell
box([-7.6, -4], [C2, C2 + 0.15], [0, 2.6], M.ceil);
box([-7.6, -4], [0, C2], [-0.12, 0], M.wallHall);
box([-7.6, -4], [0, C2], [2.6, 2.72], M.wallHall);
box([-4, -3.88], [0, C2], [1.4, 2.6], M.wallHall);
box([-4, -3.88], [0, 2.85], [0, 1.4], M.wallHall);
box([-7.72, -7.6], [C1, C2], [0, 2.6], M.wallHall);
box([-7.6, -4], [-0.1, 0], [0, 2.6], M.floor);
for (let i = 0; i < 12; i++) {
  const x0 = -7.6 + 0.3 * i, top = 0.25 * (i + 1);
  box([x0, x0 + 0.3], [0, top], [0, 1.4], M.wood);
  box([x0 - 0.02, x0 + 0.3], [top - 0.03, top], [-0.0, 1.42], M.darkWood);
}
// banister on z=1.4 side (open to the void z[1.4,2.6])
const balusters = [];
for (let i = 0; i < 24; i++) {
  const x = -7.5 + 0.15 * i; const fy = 0.25 * (Math.floor((x + 7.6) / 0.3) + 1);
  balusters.push(box([x - 0.018, x + 0.018], [fy, fy + 0.92], [1.36, 1.39], M.darkWood));
}
{ // sloped handrail
  const len = Math.hypot(3.6, 3.0); const g = new THREE.BoxGeometry(len, 0.06, 0.07); const m = S(new THREE.Mesh(g, M.darkWood));
  m.position.set(-5.8, 1.5 + 0.95 + 0.12, 1.375); m.rotation.z = Math.atan2(3.0, 3.6); scene.add(m);
}
// kitchen shell
box([-12, -7.6], [-0.1, 0], [-1.5, 3.0], M.checker, { uv: 0.6 });
box([-12, -7.6], [C1, C1 + 0.12], [-1.5, 3.0], M.ceil);
box([-12.12, -12], [0, C1], [-1.5, 3.0], M.tiles, { uv: 0.6 });
box([-12, -7.6], [0, C1], [-1.62, -1.5], M.tiles, { uv: 0.6 });
// south wall with window x[-10.8,-9.4] y[1.0,2.0]
box([-12, -10.8], [0, C1], [3.0, 3.12], M.tiles, { uv: 0.6 }); box([-9.4, -7.6], [0, C1], [3.0, 3.12], M.tiles, { uv: 0.6 });
box([-10.8, -9.4], [0, 1.0], [3.0, 3.12], M.tiles, { uv: 0.6 }); box([-10.8, -9.4], [2.0, C1], [3.0, 3.12], M.tiles, { uv: 0.6 });
box([-10.85, -9.35], [0.95, 1.0], [2.9, 3.12], M.frame); box([-10.13, -10.07], [1.0, 2.0], [3.02, 3.08], M.frame);
const kWinGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), M.glass); kWinGlass.position.set(-10.1, 1.5, 3.05); kWinGlass.rotation.y = Math.PI; scene.add(kWinGlass);
const kWinDrops = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), M.drops); kWinDrops.position.set(-10.1, 1.5, 3.04); kWinDrops.rotation.y = Math.PI; scene.add(kWinDrops);
// east kitchen walls around stairwell opening z[0,2.6]
box([-7.72, -7.6], [0, C1], [-1.5, 0], M.tiles, { uv: 0.6 }); box([-7.72, -7.6], [0, C1], [2.6, 3.0], M.tiles, { uv: 0.6 });

// ---------- kitchen furniture ----------
box([-12, -11.42], [0, 0.86], [-1.5, 0.36], M.cabinet); box([-12, -11.38], [0.86, 0.9], [-1.5, 0.36], M.counter);
box([-12, -11.42], [0, 0.86], [1.14, 2.4], M.cabinet); box([-12, -11.38], [0.86, 0.9], [1.14, 2.4], M.counter);
box([-12, -11.65], [1.45, 2.2], [-1.5, 0.2], M.cabinet); box([-12, -11.65], [1.45, 2.2], [1.3, 2.4], M.cabinet);
for (const z of [-1.1, -0.35, 1.5, 2.05]) box([-11.43, -11.41], [0.3, 0.8], [z - 0.3, z + 0.3], M.cabinet);
// stove
box([-12, -11.4], [0, 0.88], [0.37, 1.13], M.enamel);
box([-11.41, -11.39], [0.12, 0.6], [0.45, 1.05], M.black);
box([-12, -11.4], [0.88, 0.9], [0.37, 1.13], M.black);
box([-12.0, -11.92], [0.9, 1.12], [0.37, 1.13], M.enamel);
for (const z of [0.47, 0.6, 0.73, 0.86, 1.0]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 10), M.black); k.rotation.z = Math.PI / 2; k.position.set(-11.39, 0.78, z + 0.02); scene.add(k); }
const flameMat = new THREE.MeshBasicMaterial({ color: 0x4a7dff, transparent: true, opacity: 0.9 });
const flame = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 24), flameMat); flame.rotation.x = Math.PI / 2; flame.position.set(-11.64, 0.915, 0.9); scene.add(flame);
for (const [x, z] of [[-11.82, 0.55], [-11.6, 0.55], [-11.82, 0.92]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 20), M.black); b.position.set(x, 0.905, z); scene.add(b); }
// hood
box([-12, -11.55], [1.85, 2.05], [0.3, 1.2], M.steel);
const hoodBulb = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); hoodBulb.rotation.x = Math.PI / 2; hoodBulb.position.set(-11.75, 1.845, 0.75); scene.add(hoodBulb);
// pot
const potG = new THREE.Group(); potG.position.set(-11.64, 0.92, 0.9); scene.add(potG);
{ const p = S(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.2, 32, 1, true), M.steel)); p.material = M.steel.clone(); p.material.side = THREE.DoubleSide; p.position.y = 0.1; potG.add(p);
  const b = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), M.steel); b.rotation.x = -Math.PI / 2; b.position.y = 0.005; potG.add(b);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.006, 6, 32), M.steel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; potG.add(rim);
  for (const s of [-1, 1]) { const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12, Math.PI), M.black); hnd.position.set(0, 0.16, s * 0.18); hnd.rotation.y = Math.PI / 2; potG.add(hnd); } }
const soup = new THREE.Mesh(new THREE.CircleGeometry(0.165, 40), M.soup); soup.rotation.x = -Math.PI / 2; soup.position.y = 0.16; potG.add(soup);
const bubbles = []; for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.soup); b.visible = false; potG.add(b); bubbles.push(b); }
const collar = new THREE.Group(); potG.add(collar);
{ const c = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 32), std({ color: 0xff1a2a, roughness: 0.3, emissive: 0x300000 })); c.rotation.x = Math.PI / 2; collar.add(c);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.022), M.steel); buckle.position.set(-0.05, 0, 0); collar.add(buckle);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.011, 14, 10), M.gold); bell.position.set(0.062, -0.004, 0); collar.add(bell);
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 14), M.gold); tag.position.set(0.05, -0.006, 0.03); tag.rotation.x = 0.4; collar.add(tag); }
const steam = [];
{ const st = ctex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  for (let i = 0; i < 10; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0.2 })); potG.add(sp); steam.push(sp); } }
// table, chairs, plate
box([-10.4, -9.2], [0.72, 0.76], [1.6, 2.4], M.cloth);
for (const [x, z] of [[-10.3, 1.7], [-9.3, 1.7], [-10.3, 2.3], [-9.3, 2.3]]) box([x - 0.03, x + 0.03], [0, 0.72], [z - 0.03, z + 0.03], M.wood);
function chair(x, z, rot) { const g = new THREE.Group(); box([-0.22, 0.22], [0.44, 0.48], [-0.22, 0.22], M.wood, { parent: g, uv: 0 }); for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box([a - 0.02, a + 0.02], [0, 0.44], [b - 0.02, b + 0.02], M.wood, { parent: g, uv: 0 }); box([-0.22, 0.22], [0.48, 0.95], [0.18, 0.22], M.wood, { parent: g, uv: 0 }); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g); }
chair(-9.8, 1.25, Math.PI); chair(-9.8, 2.75, 0);
{ const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.05, 28), M.white); pl.position.set(-9.8, 0.785, 1.85); S(pl); scene.add(pl);
  const ps = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), M.soup); ps.rotation.x = -Math.PI / 2; ps.position.set(-9.8, 0.805, 1.85); scene.add(ps);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.17), M.steel); sp.position.set(-9.62, 0.765, 1.85); scene.add(sp);
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.06), std({ color: 0x9c6b3a, roughness: 0.9 })); br.position.set(-10.0, 0.775, 2.1); scene.add(br); }
// pendant lamp
const pendantShade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 24, 1, true), std({ color: 0x3d5a3a, roughness: 0.5, side: THREE.DoubleSide })); pendantShade.position.set(-9.8, 2.12, 1.95); scene.add(pendantShade);
box([-9.805, -9.795], [2.2, C1], [1.945, 1.955], M.black, { uv: 0 });
const pendantBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
const pendantBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), pendantBulbMat); pendantBulb.position.set(-9.8, 2.04, 1.95); scene.add(pendantBulb);
// fridge, clock
box([-8.5, -7.75], [0, 1.85], [-1.48, -0.8], M.enamel, { uv: 0 }); box([-7.76, -7.73], [0.9, 1.4], [-0.95, -0.92], M.steel, { uv: 0 });
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), std({ map: texClock, roughness: 0.6 })); clockFace.position.set(-10.2, 1.95, -1.49); scene.add(clockFace);
const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, 8, 32), M.darkWood); clockRim.position.copy(clockFace.position); scene.add(clockRim);
function hand(len, wdt, col) { const g = new THREE.BoxGeometry(wdt, len, 0.004); g.translate(0, len / 2 - 0.015, 0); const m = new THREE.Mesh(g, std({ color: col })); m.position.set(-10.2, 1.95, -1.48); scene.add(m); return m; }
const hHour = hand(0.08, 0.012, 0x111111), hMin = hand(0.12, 0.008, 0x111111), hSec = hand(0.13, 0.003, 0xaa1111);
hHour.rotation.z = -(8.78 / 12) * Math.PI * 2; hMin.rotation.z = -(47 / 60) * Math.PI * 2;

// ---------- bedroom furniture ----------
box([1.6, 3.8], [F2, F2 + 0.3], [0.95, 2.0], M.darkWood); box([1.62, 3.78], [F2 + 0.3, F2 + 0.48], [0.98, 1.97], M.sheet);
box([1.9, 3.78], [F2 + 0.48, F2 + 0.56], [0.95, 1.99], M.bed); box([1.62, 1.95], [F2 + 0.48, F2 + 0.62], [1.1, 1.85], M.sheet);
box([1.55, 1.62], [F2, F2 + 0.95], [0.95, 2.0], M.darkWood);
box([1.0, 3.4], [F2, F2 + 0.01], [-1.4, 0.6], M.rug, { uv: 0 });
box([3.7, 4.48], [F2 + 0.72, F2 + 0.76], [-2.45, -1.2], M.wood); for (const [x, z] of [[3.75, -2.4], [4.42, -2.4], [3.75, -1.25], [4.42, -1.25]]) box([x - 0.025, x + 0.025], [F2, F2 + 0.72], [z - 0.025, z + 0.025], M.wood);
box([0.15, 1.05], [F2, F2 + 2.0], [-2.48, -1.9], M.darkWood);
const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 18, 1, true), std({ color: 0xd8b070, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x6a4010, emissiveIntensity: 0.6 })); lampShade.position.set(4.15, F2 + 1.02, -1.75); scene.add(lampShade);
box([4.14, 4.16], [F2 + 0.76, F2 + 0.96], [-1.76, -1.74], M.black, { uv: 0 });
for (let i = 0; i < 5; i++) box([3.78, 3.98], [F2 + 0.76, F2 + 0.79 + i * 0.03], [-2.4 + i * 0.01, -2.1 + i * 0.01], std({ color: [0x7a2a2a, 0x2a4a7a, 0xc0a040, 0x3a6a3a, 0x555555][i], roughness: 0.8 }), { uv: 0 });
{ const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.85), std({ map: ctex(128, 180, (g) => { g.fillStyle = '#10182a'; g.fillRect(0, 0, 128, 180); g.fillStyle = '#e8d070'; for (let i = 0; i < 40; i++) g.fillRect(R() * 128, R() * 120, 2, 2); g.beginPath(); g.arc(80, 60, 22, 0, 7); g.fill(); g.fillStyle = '#d33'; g.beginPath(); g.moveTo(40, 170); g.lineTo(64, 90); g.lineTo(88, 170); g.fill(); }), roughness: 0.8 }));
  poster.position.set(2.4, F2 + 1.6, -2.49); scene.add(poster); }
// cat bowl by the door
{ const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.07, 32, 1, true), std({ map: texBowl, roughness: 0.4, side: THREE.DoubleSide })); bw.position.set(0.38, F2 + 0.035, -0.18); bw.rotation.y = 2.3; S(bw); scene.add(bw);
  const bb = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), std({ color: 0x6b3a20, roughness: 0.9 })); bb.rotation.x = -Math.PI / 2; bb.position.set(0.38, F2 + 0.05, -0.18); scene.add(bb);
  const kib = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 6, 4), std({ color: 0x5a3216, roughness: 0.8 }), 60); const mm = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { const a = R() * 7, r = Math.sqrt(R()) * 0.085; mm.makeTranslation(0.38 + Math.cos(a) * r, F2 + 0.055 + R() * 0.012, -0.18 + Math.sin(a) * r); kib.setMatrixAt(i, mm); } scene.add(kib); }
// bedroom door (hinge at x=0.03, z=1.15)
const door = new THREE.Group(); door.position.set(0.03, F2, 1.15); scene.add(door);
const doorPanel = box([-0.022, 0.022], [0.04, 2.08], [-0.9, 0], std({ color: 0xcfc7b4, roughness: 0.5 }), { parent: door });
box([0.02, 0.07], [1.0, 1.04], [-0.8, -0.72], M.gold, { parent: door, uv: 0 });
// hallway photos (wall z=0)
const photos = [];
[[-1.05, 0], [-2.0, 1], [-3.0, 2]].forEach(([x, k], i) => {
  const g = new THREE.Group(); g.position.set(x, 4.5 + (i === 1 ? 0.06 : 0), 0.02); scene.add(g);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.03), M.darkWood); g.add(fr);
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.45), std({ map: photoTex(k), roughness: 0.3 })); ph.position.z = 0.016; g.add(ph);
  g.rotation.z = i === 2 ? 0.05 : 0; photos.push(g);
});

// ---------- bedroom window: frame + two sashes ----------
box([4.45, 4.7], [3.86, 3.92], [-0.55, 0.75], M.frame); box([4.45, 4.62], [5.18, 5.24], [-0.55, 0.75], M.frame);
box([4.45, 4.62], [3.9, 5.2], [-0.56, -0.5], M.frame); box([4.45, 4.62], [3.9, 5.2], [0.7, 0.76], M.frame);
box([4.2, 4.5], [3.86, 3.9], [-0.6, 0.8], M.frame);
function sash(sign) {
  const g = new THREE.Group(); const L = 0.6;
  const zr = (a, b) => sign > 0 ? [a, b] : [-b, -a];
  box([-0.025, 0.025], [0, 1.3], zr(0, 0.04), M.frame, { parent: g, uv: 0 }); box([-0.025, 0.025], [0, 1.3], zr(L - 0.04, L), M.frame, { parent: g, uv: 0 });
  box([-0.025, 0.025], [0, 0.04], zr(0, L), M.frame, { parent: g, uv: 0 }); box([-0.025, 0.025], [1.26, 1.3], zr(0, L), M.frame, { parent: g, uv: 0 }); box([-0.02, 0.02], [0.63, 0.67], zr(0, L), M.frame, { parent: g, uv: 0 });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.3), M.glass); gl.rotation.y = Math.PI / 2; gl.position.set(0, 0.65, sign * L / 2); g.add(gl);
  const dr = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.3), M.drops); dr.rotation.y = -Math.PI / 2; dr.position.set(0.005, 0.65, sign * L / 2); g.add(dr);
  scene.add(g); return g;
}
const sashA = sash(1); sashA.position.set(4.55, 3.9, -0.5);
const sashB = sash(-1); sashB.position.set(4.55, 3.9, 0.7);

// ---------- exterior ----------
{ const ew = (yr, zr) => { const g = new THREE.BoxGeometry(0.15, yr[1] - yr[0], zr[1] - zr[0]); g.translate(4.575, (yr[0] + yr[1]) / 2, (zr[0] + zr[1]) / 2); worldUV(g, 1); const m = S(new THREE.Mesh(g, M.siding)); scene.add(m); };
  ew([0, 2.85], [-4, 4.5]); ew([2.85, 6.2], [-4, -2.5]); ew([2.85, 6.2], [2.0, 4.5]); ew([5.6, 6.2], [-2.5, 2.0]); ew([2.85, 3.0], [-2.5, 2.0]);
  // ground floor dark window
  box([4.64, 4.7], [0.9, 2.1], [-1.5, -0.3], M.black, { uv: 0 }); box([4.66, 4.74], [0.86, 0.9], [-1.55, -0.25], M.frame, { uv: 0 });
  // roof overhang
  const roof = S(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 9), std({ color: 0x2a2220, roughness: 0.8 }))); roof.position.set(4.9, 6.45, 0.25); roof.rotation.z = -0.5; scene.add(roof);
  box([4.65, 4.85], [6.1, 6.25], [-4, 4.5], M.darkWood);
  // ground
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M.grass); gr.rotation.x = -Math.PI / 2; gr.position.set(34, 0, 0); gr.receiveShadow = true; M.grass.map.repeat.set(30, 30); scene.add(gr);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 80), M.road); road.rotation.x = -Math.PI / 2; road.position.set(30, 0.01, 0); road.receiveShadow = true; scene.add(road);
  const drive = new THREE.Mesh(new THREE.PlaneGeometry(26, 3), M.road); drive.rotation.x = -Math.PI / 2; drive.position.set(18, 0.012, -2.2); scene.add(drive);
  // bushes
  const br = mulberry32(5);
  for (let i = 0; i < 46; i++) {
    const x = 5.0 + br() * 2.6, z = -2.2 + br() * 4.6, s = 0.28 + br() * 0.42;
    if (Math.hypot(x - 6.15, z - 0.2) < 0.45 || Math.hypot(x - 6.35, z - 1.0) < 0.55 || (Math.abs(x - 6.2) < 0.35 && z > 0.2 && z < 1.0)) continue;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), br() < 0.5 ? M.bush : M.bush2); m.position.set(x, s * 0.75, z); m.scale.y = 0.8 + br() * 0.5; m.rotation.set(br() * 3, br() * 3, 0); S(m); scene.add(m);
  }
  // trees & fence far away
  for (let i = 0; i < 14; i++) { const x = 15 + br() * 14, z = -18 + br() * 36; const t = new THREE.Mesh(new THREE.ConeGeometry(1.2 + br(), 5 + br() * 4, 7), std({ color: 0x0c140c, roughness: 1, flatShading: true })); t.position.set(x, 2.5, z); scene.add(t); }
  for (let i = 0; i < 30; i++) box([13.9, 14], [0, 1.1], [-15 + i * 1.0, -14.94 + i * 1.0], M.darkWood, { uv: 0, shadow: false });
  box([13.9, 14], [0.7, 0.78], [-15, 15], M.darkWood, { uv: 0, shadow: false });
}
// foreground leaves for the lying shot (near camera)
const fgLeaves = new THREE.Group(); scene.add(fgLeaves);
{ const br = mulberry32(9); for (let i = 0; i < 26; i++) { const a = br() * Math.PI * 2, r = 0.25 + br() * 0.35; if (Math.sin(a) > 0.5) continue; const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08 + br() * 0.1, 0), br() < 0.5 ? M.bush : M.bush2); m.position.set(6.15 + Math.cos(a) * r, 0.25 + br() * 0.2, 0.2 + Math.sin(a) * r); m.scale.set(1.6, 0.4, 1); m.rotation.set(br() * 3, br() * 3, br() * 3); fgLeaves.add(m); } }

// ---------- car ----------
const car = new THREE.Group(); scene.add(car);
{ box([-2.2, 2.2], [0.3, 0.95], [-0.9, 0.9], std({ color: 0x1a1d24, roughness: 0.3, metalness: 0.6 }), { parent: car, uv: 0 }); box([-1.2, 1.0], [0.95, 1.4], [-0.82, 0.82], std({ color: 0x0c0e12, roughness: 0.1 }), { parent: car, uv: 0 });
  for (const z of [-0.65, 0.65]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6dd })); l.position.set(-2.22, 0.7, z); car.add(l); } }
const carSpot = new THREE.SpotLight(0xfff0d0, 0, 60, 0.32, 0.5, 1.2); carSpot.castShadow = true; carSpot.shadow.mapSize.set(1024, 1024); carSpot.shadow.bias = -0.0005; scene.add(carSpot, carSpot.target);

// ---------- rain ----------
function makeRain(n, [x0, x1], [y0, y1], [z0, z1], seed, opacity) {
  const r = mulberry32(seed); const pos = new Float32Array(n * 6); const base = [];
  for (let i = 0; i < n; i++) base.push([x0 + r() * (x1 - x0), z0 + r() * (z1 - z0), r(), 0.18 + r() * 0.2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9fb2d0, transparent: true, opacity, depthWrite: false }));
  mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, update(t) { const H2 = y1 - y0; for (let i = 0; i < n; i++) { const [x, z, ph, len] = base[i]; const y = y1 - (((t * 9 + ph * H2) % H2) + H2) % H2; const o = i * 6; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = x - 0.04; pos[o + 4] = y - len; pos[o + 5] = z + 0.02; } g.attributes.position.needsUpdate = true; } };
}
const rainE = makeRain(5000, [4.75, 12], [0, 7.5], [-5, 5], 21, 0.35);
const rainK = makeRain(700, [-12, -8], [0, 3], [3.15, 6], 22, 0.3);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0x8a9ab8, 0x1a1410, 0.06); scene.add(hemi);
const moonSpot = new THREE.SpotLight(0x7d93d0, 40, 30, 0.5, 0.6, 1.5); moonSpot.position.set(8, 6.0, 0.2); moonSpot.target.position.set(0.9, 3.0, 0.1);
moonSpot.castShadow = true; moonSpot.shadow.mapSize.set(1024, 1024); moonSpot.shadow.bias = -0.0005; scene.add(moonSpot, moonSpot.target);
const deskLamp = new THREE.PointLight(0xffa860, 10, 9, 1.5); deskLamp.position.set(4.15, F2 + 0.95, -1.75); scene.add(deskLamp);
const hallMoon = new THREE.PointLight(0x6b7fb8, 2.5, 7, 1.5); hallMoon.position.set(-2, 5.3, 0.7); scene.add(hallMoon);
const sconce = new THREE.PointLight(0xffc27a, 2.2, 4, 1.6); sconce.position.set(-2.5, 5.0, 1.2); scene.add(sconce);
{ const sh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xffe0b0, emissive: 0xffb060, emissiveIntensity: 0.6 })); sh.position.set(-2.5, 5.05, 1.36); sh.rotation.x = Math.PI; scene.add(sh); }
const hallSpill = new THREE.PointLight(0xffb070, 2.0, 6, 1.5); hallSpill.position.set(-4.6, 3.4, 0.7); scene.add(hallSpill);
const stairMoon = new THREE.PointLight(0x5a78d0, 0, 9, 1.3); stairMoon.position.set(-5.6, 5.2, 2.0); scene.add(stairMoon);
const kGlow = new THREE.PointLight(0xffb070, 4, 8, 1.6); kGlow.position.set(-8.6, 2.2, 1.0); scene.add(kGlow);
const pendant = new THREE.SpotLight(0xffc888, 30, 9, 1.05, 0.65, 1.4); pendant.position.set(-9.8, 2.0, 1.95); pendant.target.position.set(-9.8, 0, 1.6);
pendant.castShadow = true; pendant.shadow.mapSize.set(1024, 1024); pendant.shadow.bias = -0.0004; scene.add(pendant, pendant.target);
const pendantFill = new THREE.PointLight(0xffc080, 1.6, 7, 1.5); pendantFill.position.set(-9.8, 1.9, 1.5); scene.add(pendantFill);
const hoodLight = new THREE.PointLight(0xffe0a0, 1.6, 3, 1.5); hoodLight.position.set(-11.72, 1.75, 0.75); scene.add(hoodLight);
const flameLight = new THREE.SpotLight(0x3a62ff, 0, 7, 1.2, 0.5, 1.2); flameLight.position.set(-11.4, 0.98, 0.9); flameLight.target.position.set(-10.6, 2.6, 0.85);
flameLight.castShadow = true; flameLight.shadow.mapSize.set(1024, 1024); flameLight.shadow.bias = -0.0005; scene.add(flameLight, flameLight.target);
const kWinLight = new THREE.DirectionalLight(0xb8c8ff, 0); kWinLight.position.set(-10, 3, 8); kWinLight.target.position.set(-10, 0, 0); scene.add(kWinLight, kWinLight.target);
const extMoon = new THREE.DirectionalLight(0x5a6e9e, 0.0); extMoon.position.set(20, 25, -6); extMoon.target.position.set(5, 0, 0); scene.add(extMoon, extMoon.target);
const catFill = new THREE.PointLight(0x8aa0d8, 0, 3, 1.5); catFill.position.set(6.7, 1.0, 1.5); scene.add(catFill);
const phoneLight = new THREE.PointLight(0x9fb8ff, 0, 1.2, 2); camera.add(phoneLight);

// ================= FIGURE (mom / creature) =================
const skinMat = std({ color: 0xe8c4a8, roughness: 0.55 });
const FM = {
  skin: skinMat, legs: skinMat,
  dress: std({ color: 0x4a1c24, roughness: 0.85 }), cardigan: std({ color: 0x9a8a72, roughness: 0.95 }),
  apron: std({ map: texApron, roughness: 0.9 }), hair: std({ color: 0x2a1a12, roughness: 0.75 }), shoe: std({ color: 0x1a1210, roughness: 0.6 }),
  eyeW: std({ color: 0xece6dc, roughness: 0.3 }), iris: std({ color: 0x2a1a0e, roughness: 0.2 }), mouth: std({ color: 0x150405, roughness: 0.6 }),
  teeth: std({ color: 0xe6e0cc, roughness: 0.3 }), nail: std({ color: 0x3a2a24, roughness: 0.4 }), brow: std({ color: 0x2a1a12 }),
};
function cylY(r0, r1, mat, seg = 12) { const g = new THREE.CylinderGeometry(r0, r1, 1, seg); g.translate(0, -0.5, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
function makeArm(mats, sleeve) {
  const shoulder = new THREE.Group();
  const upper = cylY(0.045, 0.036, sleeve); shoulder.add(upper);
  const elbow = new THREE.Group(); shoulder.add(elbow);
  const fore = cylY(0.035, 0.026, mats.skin); elbow.add(fore);
  const cuff = cylY(0.04, 0.04, sleeve); cuff.scale.y = 0.08; elbow.add(cuff);
  const wrist = new THREE.Group(); elbow.add(wrist);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.026), mats.skin); palm.position.y = -0.04; palm.castShadow = true; wrist.add(palm);
  const fingers = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4; const fg = new THREE.Group();
    if (thumb) { fg.position.set(0.036, -0.03, 0.01); fg.rotation.z = 0.7; } else fg.position.set(-0.027 + 0.018 * i, -0.083, 0);
    const f1 = cylY(0.0085, 0.0075, mats.skin, 8); fg.add(f1); const k = new THREE.Group(); fg.add(k); const f2 = cylY(0.0075, 0.0055, mats.skin, 8); k.add(f2);
    const nail = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 6), mats.nail); nail.rotation.x = Math.PI; k.add(nail);
    wrist.add(fg); fingers.push({ fg, f1, k, f2, nail, thumb });
  }
  return {
    shoulder, upper, elbow, fore, wrist, fingers,
    set({ up = 0.3, fo = 0.27, fi = 0.085, sx = 0, sy = 0, sz = 0, el = 0, wx = 0, wz = 0, curl = 0.2, spread = 0 }) {
      upper.scale.y = up; elbow.position.y = -up; fore.scale.y = fo; wrist.position.y = -fo; cuff.position.y = 0;
      shoulder.rotation.set(sx, sy, sz); elbow.rotation.x = el; wrist.rotation.set(wx, 0, wz);
      for (const f of fingers) { const L = f.thumb ? fi * 0.7 : fi; f.f1.scale.y = L * 0.55; f.k.position.y = -L * 0.55; f.f2.scale.y = L * 0.45; f.nail.position.y = -L * 0.45 - 0.004; f.nail.scale.y = 0.6 + fi * 6; f.k.rotation.x = curl; if (!f.thumb) { f.fg.rotation.x = curl * 0.6; f.fg.rotation.z = (f.fg.position.x) * spread * 10; } }
    },
  };
}
function makeFigure() {
  const root = new THREE.Group(); scene.add(root);
  const hips = new THREE.Group(); root.add(hips);
  const legs = [-1, 1].map(s => { const l = cylY(0.048, 0.034, FM.legs); l.position.x = s * 0.075; hips.add(l); const sh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.2), FM.shoe); sh.castShadow = true; hips.add(sh); return { l, sh, s }; });
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.3, 0.64, 28, 1, true), FM.dress); skirt.material = FM.dress.clone(); skirt.material.side = THREE.DoubleSide; skirt.position.y = -0.28; skirt.castShadow = true; hips.add(skirt);
  const apronL = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.5), FM.apron); apronL.position.set(0, -0.24, 0.235); apronL.rotation.x = -0.2; hips.add(apronL);
  const spine = new THREE.Group(); hips.add(spine);
  const torso = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.142, 0], [0.122, 0.22], [0.15, 0.52], [0.168, 0.72], [0.155, 0.93], [0.07, 1.0], [0.0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 28), FM.cardigan); torso.castShadow = true; torso.scale.z = 0.72; spine.add(torso);
  const bib = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 1), FM.apron); bib.position.z = 0.112; spine.add(bib);
  const top = new THREE.Group(); spine.add(top);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12), FM.cardigan); shoulders.scale.set(1.12, 0.45, 0.72); shoulders.castShadow = true; top.add(shoulders);
  const neckG = new THREE.Group(); top.add(neckG);
  const neck = new THREE.Mesh((() => { const g = new THREE.CylinderGeometry(0.04, 0.047, 1, 14); g.translate(0, 0.5, 0); return g; })(), FM.skin); neck.castShadow = true; neckG.add(neck);
  const headG = new THREE.Group(); headG.rotation.order = 'YXZ'; neckG.add(headG);
  const HS = [0.088, 0.122, 0.098], HC = [0, 0.105, 0.0];
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), FM.skin); head.scale.set(...HS); head.position.set(...HC); head.castShadow = true; headG.add(head);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.36), FM.hair); hairTop.scale.set(HS[0] * 1.08, HS[1] * 1.06, HS[2] * 1.1); hairTop.position.set(0, HC[1] + 0.005, -0.006); headG.add(hairTop);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, Math.PI, Math.PI, 0, Math.PI * 0.78), FM.hair); hairBack.scale.set(HS[0] * 1.09, HS[1] * 1.06, HS[2] * 1.08); hairBack.position.set(0, HC[1], -0.004); headG.add(hairBack);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), FM.hair); bun.position.set(0, HC[1] + 0.08, -0.09); bun.castShadow = true; headG.add(bun);
  const onHead = (az, el, r = 1.0) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * HS[0] * r + HC[0], Math.sin(el) * HS[1] * r + HC[1], Math.cos(az) * Math.cos(el) * HS[2] * r + HC[2]);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), FM.skin); chin.scale.set(0.062, 0.05, 0.07); chin.position.set(0, 0.025, 0.028); headG.add(chin);
  const sockMat = std({ color: 0x3a2420, roughness: 0.9, transparent: true, opacity: 0.45, depthWrite: false });
  const eyes = [-1, 1].map(s => { const so = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), sockMat); so.scale.set(0.024, 0.017, 0.01); so.position.copy(onHead(s * 0.36, 0.13, 0.985)); so.lookAt(so.position.clone().multiplyScalar(2)); headG.add(so);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), FM.eyeW.clone()); e.position.copy(onHead(s * 0.36, 0.14, 0.9)); headG.add(e); const ir = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 12, 8), FM.iris); ir.position.copy(onHead(s * 0.35, 0.14, 1.015)); headG.add(ir); const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.006), FM.brow); br.position.copy(onHead(s * 0.36, 0.33, 1.0)); br.rotation.y = s * 0.36; br.rotation.z = -s * 0.15; headG.add(br); return { e, ir, br }; });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.035, 10), FM.skin); nose.position.copy(onHead(0, -0.02, 1.02)); nose.rotation.x = Math.PI / 2 + 0.4; headG.add(nose);
  const mouthMat = std({ color: 0x1a0204, roughness: 0.7, side: THREE.DoubleSide });
  const teethMat = std({ map: texTeeth, roughness: 0.35, side: THREE.DoubleSide });
  const lipMat = std({ color: 0x9a5a58, roughness: 0.6 });
  const mouth = new THREE.Mesh(new THREE.BufferGeometry(), mouthMat); headG.add(mouth);
  const teethU = new THREE.Mesh(new THREE.BufferGeometry(), teethMat); headG.add(teethU);
  const teethD = new THREE.Mesh(new THREE.BufferGeometry(), teethMat); headG.add(teethD);
  const lips = new THREE.Mesh(new THREE.BufferGeometry(), lipMat); headG.add(lips);
  const NS = 32;
  const strip = (mesh, A, B) => { const pos = new Float32Array((NS + 1) * 6), uv = new Float32Array((NS + 1) * 4), idx = [];
    for (let i = 0; i <= NS; i++) { const s = i / NS * 2 - 1, a = A(s), b = B(s); pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); uv.set([i / NS, 1, i / NS, 0], i * 4); if (i < NS) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh.geometry.dispose(); mesh.geometry = g; };
  let lastSmile = -1;
  function buildMouth(sm) {
    if (Math.abs(sm - lastSmile) < 0.004) return; lastSmile = sm;
    const span = 0.3 + 0.72 * sm, kU = 0.04 + 0.2 * sm, base = -0.42, open = 0.006 + 0.15 * clamp(sm - 0.2, 0, 1.2);
    const eU = (s) => base + kU * s * s, eL = (s) => base + kU * s * s - open * Math.pow(1 - s * s, 0.7);
    const th = (s) => Math.min(0.05, open * 0.42) * Math.pow(1 - s * s, 0.3);
    strip(mouth, s => onHead(s * span, eU(s), 1.002), s => onHead(s * span, eL(s), 1.002));
    strip(teethU, s => onHead(s * span * 0.96, eU(s) - 0.004, 1.006), s => onHead(s * span * 0.96, eU(s) - th(s), 1.006));
    strip(teethD, s => onHead(s * span * 0.9, eL(s) + 0.004, 1.006), s => onHead(s * span * 0.9, eL(s) + th(s) * 0.8, 1.006));
    const lp = []; for (let i = 0; i <= 24; i++) { const s = i / 12 - 1; lp.push(onHead(s * span * 1.02, eU(s) + 0.006, 1.004)); }
    lips.geometry.dispose(); lips.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lp), 40, 0.0035, 6, false);
    teethU.visible = teethD.visible = sm > 0.3;
  }
  const armL = makeArm(FM, FM.cardigan), armR = makeArm(FM, FM.cardigan);
  armL.shoulder.position.set(0.18, -0.03, 0); armR.shoulder.position.set(-0.18, -0.03, 0); top.add(armL.shoulder, armR.shoulder);
  const ladle = new THREE.Group(); armL.wrist.add(ladle);
  { const hd = cylY(0.006, 0.006, M.steel, 8); hd.scale.y = 0.36; hd.position.y = -0.06; ladle.add(hd); const bw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.steel); bw.position.y = -0.42; ladle.add(bw); }
  const P0 = { legL: 0.86, torsoL: 0.52, neckL: 0.11, neckBend: 0, spine: 0, spineRoll: 0, headYaw: 0, headPitch: 0, headRoll: 0, smile: 0, eyeDark: 0, monster: 0, up: 0.29, fo: 0.26, fi: 0.08 };
  function pose(P, aL, aR) {
    P = { ...P0, ...P };
    hips.position.y = P.legL;
    for (const { l, sh } of legs) { l.scale.y = P.legL; sh.position.set(l.position.x, -P.legL + 0.03, 0.04); }
    spine.rotation.set(P.spine, 0, P.spineRoll);
    torso.scale.y = P.torsoL; bib.scale.y = P.torsoL * 0.4; bib.position.y = P.torsoL * 0.3;
    top.position.y = P.torsoL;
    neckG.rotation.x = P.neckBend; neck.scale.y = P.neckL; headG.position.y = P.neckL;
    headG.rotation.set(P.headPitch, P.headYaw, P.headRoll);
    buildMouth(clamp(P.smile, 0, 1.4));
    for (const { e, ir } of eyes) { e.material.color.setRGB(...[0.92, 0.9, 0.86].map(c => lerp(c, 0.02, P.eyeDark))); ir.visible = P.eyeDark < 0.5; e.scale.setScalar(1 + P.eyeDark * 0.25); }
    skinMat.color.setRGB(lerp(0.91, 0.78, P.monster), lerp(0.77, 0.74, P.monster), lerp(0.66, 0.72, P.monster));
    armL.set({ up: P.up, fo: P.fo, fi: P.fi, ...aL }); armR.set({ up: P.up, fo: P.fo, fi: P.fi, ...aR });
  }
  return { root, pose, headG, ladle, armL, armR };
}
const mom = makeFigure();
const setFacing = (obj, yawDeg) => { obj.rotation.y = (90 + yawDeg) * D; };

// separate long arm for the staircase grab, fingers under the door
const grabArm = makeArm(FM, FM.dress); grabArm.shoulder.rotation.order = 'YXZ'; scene.add(grabArm.shoulder);
const doorFingers = new THREE.Group(); scene.add(doorFingers);
const dFing = [];
for (let i = 0; i < 4; i++) { const fg = new THREE.Group(); const a = cylY(0.011, 0.009, skinMat, 8); a.scale.y = 0.2; fg.add(a); const k = new THREE.Group(); k.position.y = -0.2; fg.add(k); const b = cylY(0.009, 0.006, skinMat, 8); b.scale.y = 0.16; k.add(b); const n = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.03, 6), FM.nail); n.rotation.x = Math.PI; n.position.y = -0.17; k.add(n); doorFingers.add(fg); dFing.push({ fg, k }); }

// ================= CAT =================
const cat = new THREE.Group(); scene.add(cat);
const catParts = {};
{ const fur = std({ color: 0x8a4a1c, roughness: 0.9 }), dark = std({ color: 0x5a2e10, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), fur); body.scale.set(0.085, 0.08, 0.17); body.position.y = 0.16; body.castShadow = true; cat.add(body); catParts.body = body;
  const head = new THREE.Group(); head.position.set(0, 0.24, 0.17); cat.add(head); catParts.head = head;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.06, 18, 12), fur); hd.scale.set(1.05, 0.92, 0.95); head.add(hd);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 4), dark); ear.position.set(s * 0.033, 0.055, -0.005); ear.rotation.z = -s * 0.25; head.add(ear); catParts['ear' + s] = ear;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc8d040, emissive: 0x8a9a10, emissiveIntensity: 0.8, roughness: 0.1 })); eye.position.set(s * 0.024, 0.012, 0.05); head.add(eye);
    const pup = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.016, 0.004), M.black); pup.position.set(s * 0.024, 0.012, 0.062); head.add(pup); }
  const muz = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), std({ color: 0xb06a30, roughness: 0.9 })); muz.position.set(0, -0.018, 0.05); head.add(muz);
  const mo = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), std({ color: 0x3a0a0a })); mo.position.set(0, -0.032, 0.058); mo.scale.set(1, 0.2, 0.5); head.add(mo); catParts.mouth = mo;
  for (const [x, z] of [[-0.045, 0.1], [0.045, 0.1], [-0.045, -0.1], [0.045, -0.1]]) { const l = cylY(0.016, 0.014, fur); l.position.set(x, 0.14, z); l.scale.y = 0.14; cat.add(l); }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.18, -0.16), new THREE.Vector3(0.03, 0.3, -0.24), new THREE.Vector3(0.0, 0.42, -0.22), new THREE.Vector3(-0.03, 0.47, -0.17)]), 16, 0.014, 6), dark); cat.add(tail); catParts.tail = tail; }

// ================= FIRST-PERSON HANDS + PHONE =================
const sleeveMat = std({ color: 0x263040, roughness: 0.95 }), handSkin = std({ color: 0xe6bea0, roughness: 0.6 });
function fpHand(side) {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.4, 14), sleeveMat); arm.rotation.x = Math.PI / 2; arm.position.z = 0.2; g.add(arm);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.09), handSkin); palm.position.z = -0.03; g.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.05, 3, 6), handSkin); f.rotation.x = Math.PI / 2; f.position.set(-0.027 + i * 0.018, 0, -0.1); g.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.04, 3, 6), handSkin); th.rotation.set(Math.PI / 2, 0, side * 0.9); th.position.set(side * 0.045, 0.005, -0.05); g.add(th);
  g.visible = false; camera.add(g); return g;
}
const handR = fpHand(-1), handL = fpHand(1);
const phone = new THREE.Group(); camera.add(phone); phone.visible = false;
{ const body = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.008), std({ color: 0x111216, roughness: 0.3, metalness: 0.5 })); phone.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142), new THREE.MeshBasicMaterial({ map: texPhone, toneMapped: false })); scr.position.z = 0.0042; phone.add(scr);
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.045, 3, 6), handSkin); th.position.set(0.04, -0.035, 0.004); th.rotation.z = 0.5; phone.add(th);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 3, 6), handSkin); f.rotation.z = Math.PI / 2; f.position.set(-0.042, -0.02 - i * 0.022, -0.004); phone.add(f); }
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.03), handSkin); palm.position.set(0.0, -0.075, -0.02); phone.add(palm);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.35, 14), sleeveMat); arm.position.set(0.02, -0.25, -0.03); phone.add(arm); }

// ================= CAMERA PATH =================
// [t, x, y, z, yaw, pitch, roll, fov, bob]   yaw: 0=+x, 90=-z, 180=-x, 270=+z
const K = [
  [0, 2.4, 3.95, 1.3, 30, 6, 0, 84, 0],
  [2.0, 2.4, 3.95, 1.3, 27, 5, 0, 84, 0],
  [3.3, 2.4, 3.95, 1.3, 70, 0, 0, 84, 0],
  [4.5, 2.35, 3.98, 1.28, 120, -3, 0, 84, 0],
  [5.7, 2.1, 4.45, 1.05, 150, -16, 0, 84, 0.4],
  [6.9, 1.15, 4.45, 0.62, 133, -48, 0, 80, 0.8],
  [8.3, 1.0, 4.45, 0.58, 131, -55, 0, 56, 0.05],
  [9.2, 0.55, 4.45, 0.7, 176, -6, 0, 84, 0.8],
  [10.2, -0.35, 4.45, 0.7, 180, -1, 0, 84, 1],
  [11.8, -1.3, 4.45, 0.75, 182, -1, 0, 84, 1],
  [13.1, -2.0, 4.45, 0.8, 145, 1, 0, 82, 0.8],
  [14.4, -2.45, 4.45, 0.82, 120, 0, 0, 70, 0.25],
  [15.2, -2.8, 4.45, 0.8, 150, -6, 0, 80, 0.6],
  [16.0, -3.5, 4.45, 0.72, 180, -18, 0, 84, 0.8],
  [20.0, -5.6, 3.12, 0.72, 180, -12, 0, 84, 0.6],
  [24.0, -7.6, 1.45, 0.75, 181, -6, 0, 84, 0.6],
  [25.9, -8.5, 1.45, 1.15, 170, -6, 0, 84, 0.8],
  [27.4, -9.35, 1.45, 1.6, 160, -6, 0, 84, 0.2],
  [31.0, -9.45, 1.45, 1.62, 158, -5, 0, 82, 0],
  [36.8, -9.5, 1.45, 1.62, 157, -4, 0, 76, 0],
  [40.6, -9.55, 1.45, 1.62, 157, -4, 0, 68, 0],
  [43.0, -10.45, 1.45, 1.6, 140, -18, 0, 76, 0.6],
  [45.0, -11.15, 1.45, 1.45, 129, -28, 0, 76, 0.4],
  [47.0, -11.28, 1.43, 1.35, 127, -34, 0, 62, 0.1],
  [50.8, -11.33, 1.42, 1.3, 127, -37, 0, 52, 0],
  [52.3, -11.33, 1.42, 1.3, 127, -37, 0, 52, 0],
  [52.75, -10.4, 1.45, 2.0, 135, -8, 0, 80, 0],
  [54.0, -10.4, 1.45, 2.0, 116, 2, 0, 80, 0],
  [57.2, -10.4, 1.45, 2.0, 114, 0, 0, 80, 0],
  [58.2, -10.4, 1.45, 2.0, 113, -26, 0, 80, 0],
  [62.6, -10.4, 1.45, 2.0, 113, -26, 0, 80, 0],
  [64.0, -10.4, 1.45, 2.0, 113, 3, 0, 76, 0],
  [68.2, -10.4, 1.45, 2.0, 113, 4, 0, 62, 0],
  [69.0, -9.75, 1.45, 1.4, 150, 6, 0, 74, 0.3],
  [72.6, -9.7, 1.45, 1.3, 153, 7, 0, 74, 0],
  [76.0, -9.3, 1.45, 1.1, 165, 16, 0, 82, 0.2],
  [81.2, -8.9, 1.45, 0.95, 175, 27, 0, 86, 0],
  [81.8, -8.6, 1.45, 0.85, 40, 10, 0, 84, 1.5],
  [82.4, -7.7, 1.55, 0.75, 2, 14, 0, 84, 2],
  [83.9, -6.0, 2.8, 0.7, 2, 18, 0, 84, 2],
  [84.45, -5.6, 3.12, 0.7, -32, 8, 0, 84, 1],
  [84.8, -5.25, 3.22, 0.45, -14, 4, -14, 84, 2],
  [85.6, -4.6, 3.95, 0.7, 0, 12, 0, 84, 2],
  [86.4, -3.6, 4.45, 0.7, 0, 0, 0, 84, 2],
  [87.9, -0.4, 4.45, 0.7, 0, 0, 0, 84, 2],
  [88.4, 0.8, 4.45, 0.8, 40, 0, 0, 84, 1.5],
  [89.15, 0.78, 4.45, 0.75, 180, -4, 0, 84, 0.5],
  [89.8, 0.72, 4.45, 0.75, 180, -4, 0, 84, 0],
  [91.6, 1.5, 4.45, 0.75, 180, -6, 0, 84, 0.3],
  [92.4, 1.5, 4.45, 0.75, 180, -8, 0, 84, 0],
  [93.6, 1.5, 4.45, 0.75, 180, -42, 0, 78, 0],
  [97.8, 1.5, 4.45, 0.75, 180, -44, 0, 70, 0],
  [98.8, 1.5, 4.45, 0.75, 180, -10, 0, 80, 0],
  [100.2, 2.2, 4.45, 0.45, 20, 0, 0, 84, 0.8],
  [101.0, 3.72, 4.45, 0.15, 2, -2, 0, 84, 0.8],
  [101.8, 3.78, 4.45, 0.15, 0, -6, 0, 84, 0],
  [102.1, 3.78, 4.45, 0.15, 0, -6, 0, 84, 0],
  [102.55, 3.78, 4.45, 0.15, 188, 3, 0, 80, 0],
  [103.3, 3.78, 4.45, 0.15, 188, 6, 0, 52, 0],
  [103.8, 3.85, 4.45, 0.15, 360, -12, 0, 84, 0],
  [104.3, 4.35, 4.78, 0.13, 360, -40, 0, 84, 0],
  [105.2, 5.9, 0.6, 0.1, 360, -80, 0, 84, 0],
  [107.4, 6.15, 0.42, 0.2, 176, 64, 14, 62, 0],
  [112.4, 6.15, 0.42, 0.2, 176, 68, 12, 50, 0],
  [113.6, 6.15, 0.42, 0.2, 281, -10, 6, 72, 0],
  [115.0, 6.15, 0.42, 0.2, 282, -11, 6, 66, 0],
  [116.2, 6.15, 0.42, 0.2, 176, 64, 10, 62, 0],
  [120.8, 6.15, 0.42, 0.2, 176, 65, 10, 62, 0],
];
// monotone cubic interpolation per channel (no overshoot, holds stay flat)
const KT = K.map(k => k[0]);
const chan = (c) => {
  const ys = K.map(k => k[c]), n = ys.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (KT[i + 1] - KT[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (KT[i + 1] - KT[i - 1])) / ((2 * KT[i + 1] - KT[i] - KT[i - 1]) / d[i - 1] + (KT[i + 1] - 2 * KT[i] + KT[i - 1]) / d[i]);
  m[0] = 0; m[n - 1] = 0;
  return (t) => {
    if (t <= KT[0]) return ys[0]; if (t >= KT[n - 1]) return ys[n - 1];
    let i = 0; while (KT[i + 1] < t) i++;
    const hh = KT[i + 1] - KT[i], u = (t - KT[i]) / hh, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * hh * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * hh * m[i + 1];
  };
};
const C = [1, 2, 3, 4, 5, 6, 7, 8].map(chan);
// impacts: [time, strength]
const IMPACTS = [[49.4, 0.15], [52.4, 0.5], [57.45, 0.12], [72.6, 0.9], [73.5, 0.3], [74.5, 0.35], [75.6, 0.35], [76.9, 0.35], [78.2, 0.35], [79.6, 0.4], [80.3, 0.45], [89.6, 1.0], [90.4, 0.8], [90.64, 0.6], [90.8, 0.7], [91.06, 0.6], [102.1, 1.0], [105.16, 1.6]];

function cameraAt(t) {
  let x = C[0](t), y = C[1](t), z = C[2](t), yaw = C[3](t), pitch = C[4](t), roll = C[5](t), fov = C[6](t), bob = C[7](t);
  if (t > 104.3 && t < 105.2) { // fall
    const u = (t - 104.3) / 0.9, tau = t - 104.3;
    x = lerp(4.35, 5.9, u); y = 4.78 + 0.9 * tau - 6.4 * tau * tau; z = lerp(0.13, 0.1, u); pitch = lerp(-40, -82, smooth(u)); roll = 18 * Math.sin(u * 3);
  }
  // walking bob
  const run = (t > 81.6 && t < 88.6) || (t > 99.4 && t < 101.0);
  const f = run ? 3.2 : 1.8;
  const ph = t * f * Math.PI;
  y += bob * (0.022 * Math.abs(Math.sin(ph)) - 0.011); x += 0; roll += bob * 0.6 * Math.sin(ph);
  pitch += bob * 0.6 * Math.sin(ph * 2);
  // handheld + fear shake
  const fear = 0.35 + 1.4 * win(t, 52.3, 58, 0.5) + 2.2 * win(t, 72.6, 82, 0.4) + 1.6 * win(t, 89.5, 104.3, 0.4) + 0.8 * win(t, 107.4, 116.5, 1);
  yaw += fbm1(t * 0.35, 1) * 0.9 * fear + fbm1(t * 7, 7) * 0.12 * (fear - 0.35);
  pitch += fbm1(t * 0.3, 2) * 0.6 * fear + fbm1(t * 7, 8) * 0.1 * (fear - 0.35);
  roll += fbm1(t * 0.25, 3) * 0.5 * fear;
  for (const [ti, s] of IMPACTS) { if (t >= ti && t < ti + 1.2) { const e = Math.exp(-(t - ti) * 6) * s; pitch += Math.sin((t - ti) * 55) * 1.6 * e; yaw += Math.sin((t - ti) * 43 + 1) * 1.2 * e; y += Math.sin((t - ti) * 50) * 0.01 * e; } }
  camera.position.set(x, y, z);
  camera.rotation.set(pitch * D, (yaw - 90) * D, roll * D);
  camera.fov = fov; camera.updateProjectionMatrix();
}

// ================= TIMELINE HELPERS =================
const CRACKS = [73.4, 73.9, 74.5, 75.1, 75.6, 76.3, 76.9, 77.5, 78.2, 78.8, 79.6, 80.3];
const transform = (t) => { let p = 0; for (const c of CRACKS) p += easeOutBack((t - c) / 0.25) / CRACKS.length; return clamp(p, 0, 1.03); };
function lightning(t) { let v = 0; for (const [ti, s] of [[1.25, 1], [1.45, 0.7], [72.75, 0.8], [110.2, 1], [110.42, 0.8], [110.7, 0.35]]) if (t >= ti) v += s * Math.exp(-(t - ti) * 14); return v; }
const lightsOut = (t) => t >= 72.6;
function flicker(t) { // pendant flicker before lights die
  if (t >= 72.6) return 0;
  let v = 1;
  for (const [a, b] of [[38.4, 38.55], [38.7, 38.78], [40.0, 40.25], [70.4, 70.5], [70.9, 71.2], [71.6, 71.7], [71.95, 72.3]]) if (t > a && t < b) v = 0.15 + 0.2 * h1(Math.floor(t * 40));
  return v;
}

function momState(t) {
  const P = {}; let aL = {}, aR = { sx: -0.12, sz: 0.06, el: -0.35, curl: 0.4 };
  let pos = [-11.0, 0, 0.62], yaw = 180, vis = t > 15 && t < 82.2;
  // stirring (mechanical 2.0 s period) until 36.8
  const stirT = Math.min(t, 36.8);
  const a = stirT / 2.0 * Math.PI * 2;
  aL = { sx: -1.05 + 0.1 * Math.sin(a), sz: -0.28 + 0.12 * Math.cos(a), el: -0.55, wx: 0.5, curl: 0.9 };
  P.headPitch = 0.25; P.headYaw = 0; P.headRoll = 0.05;
  // head turn & body turn (toward camera at -10.4,2.0 → world yaw 293.5)
  const ht = smooth((t - 63.4) / 1.8), bt = smooth((t - 65.4) / 1.8);
  const camYaw = 293.5;
  if (t > 63.4) { yaw = lerp(180, camYaw, bt); P.headYaw = lerp(0, (camYaw - 180), ht) * (1 - bt) * D; P.headPitch = lerp(0.25, -0.05, ht); P.headRoll = lerp(0.05, 0.22, ht); }
  if (t > 65.4) { aL = { sx: lerp(aL.sx, -0.1, bt), sz: lerp(aL.sz, -0.05, bt), el: lerp(-0.55, -0.3, bt), wx: 0, curl: 0.5 }; }
  P.smile = ss(65.6, 68.2, t);
  // step closer while the boy steps back / transformation
  const p = transform(t); const pl = clamp(p * 1.5), pt = clamp(p * 1.3 - 0.1), pn = clamp(p * 1.6 - 0.5), pa = clamp(p * 1.4 - 0.3), pf = clamp(p * 2 - 1);
  if (t > 72.6) {
    pos = [lerp(-11.0, -10.85, pl), 0, lerp(0.62, 0.9, pl)]; yaw = lerp(293.5, 360 - 8, pl);
    Object.assign(P, { legL: lerp(0.86, 1.42, pl), torsoL: lerp(0.52, 0.92, pt), neckL: lerp(0.11, 0.42, pn), neckBend: lerp(0, 0.55, pn), spine: lerp(0, 0.62, pt), up: lerp(0.29, 0.7, pa), fo: lerp(0.26, 0.68, pa), fi: lerp(0.08, 0.3, pf),
      headPitch: lerp(-0.05, -1.05, pn), headRoll: lerp(0.22, 1.2, pn), smile: lerp(1, 1.35, p), eyeDark: clamp(p * 2), monster: p });
    const tw = (k) => { let v = 0; for (const c of CRACKS) if (t >= c && t < c + 0.6) v += Math.sin((t - c) * 40 + k) * Math.exp(-(t - c) * 8) * 0.25; return v; };
    P.headRoll += tw(1); P.spineRoll = tw(2) * 0.5;
    aL = { sx: lerp(aL.sx, -0.35 + tw(3), pa), sz: lerp(aL.sz, -0.18, pa), el: lerp(-0.3, -0.12, pa), curl: lerp(0.5, 0.35, pf), spread: pf * 0.6 };
    aR = { sx: lerp(aR.sx, -0.5 + tw(4), pa), sz: lerp(0.06, 0.2, pa), el: lerp(-0.35, -0.2, pa), curl: lerp(0.4, 0.3, pf), spread: pf * 0.6 };
    const sway = Math.sin(t * 1.3) * 0.04 * p; P.spineRoll += sway;
  }
  const M2 = { legL: 1.42, torsoL: 0.92, neckL: 0.42, up: 0.7, fo: 0.68, fi: 0.3, smile: 1.35, eyeDark: 1, monster: 1 };
  if (t > 102.0 && t < 103.5) { // in the doorway
    vis = true; pos = [-0.75, F2, 0.7]; yaw = 0;
    const k = smooth((t - 102.1) / 0.45);
    Object.assign(P, M2, { spine: lerp(1.25, 0.95, k), neckBend: 0.25, headPitch: -0.85, headRoll: 1.0 + 0.1 * Math.sin(t * 3), headYaw: 0 });
    aL = { sx: -1.35, sz: -0.1, el: -0.2, curl: 0.25, spread: 0.6 }; aR = { sx: -0.6, sz: 0.5, el: -0.3, curl: 0.3, spread: 0.6 };
  }
  if (t > 108.0 && t < 114.8) { // in the bedroom window, head out
    vis = true; pos = [3.55, F2, 0.12]; yaw = 0;
    const tilt = 0.75 + 0.35 * ss(109.5, 112, t) + 0.05 * Math.sin(t * 2.1);
    Object.assign(P, M2, { spine: 1.05, neckBend: 0.35, headPitch: 0.55, headRoll: tilt, headYaw: 0.15 });
    aL = { sx: -1.5, sz: -0.05, el: -0.35, wx: 0.6, curl: 1.0, spread: 0.4 }; aR = { sx: -1.4, sz: 0.15, el: -0.45, wx: 0.6, curl: 1.1, spread: 0.4 };
  }
  return { P, aL, aR, pos, yaw, vis };
}

// ================= 2D OVERLAY =================
const FONT = 'Inter, "DejaVu Sans", sans-serif';
const CAPS = [ // [start, end, text, who]
  [2.2, 5.6, '— Сынок! Спускайся, ужин готов!', 'm'],
  [20.5, 25.1, '♪ Баю-баюшки-баю… не ложися на краю… ♪', 'm'],
  [27.7, 30.5, '— Еда готова. Садись.', 'm'],
  [32.6, 36.7, '— Мам… а где Мурзик? Я его с утра не видел.', 's'],
  [50.6, 52.2, '— Мурзик?..', 's'],
  [53.2, 56.0, '— Мам… что с Мурзиком?!', 's'],
  [69.0, 72.0, '— Ты… ты не моя мама.', 's'],
  [95.2, 98.9, '— Сыно-о-ок… еда остынет.', 'm'],
];
function wrapLines(s, maxW) { const words = s.split(' '); const lines = []; let cur = ''; for (const wd of words) { const tst = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tst; } if (cur) lines.push(cur); return lines; }
function drawCaptions(t) {
  for (const [a, b, s, who] of CAPS) {
    if (t < a || t > b) continue;
    const al = clamp((t - a) / 0.15) * clamp((b - t) / 0.2);
    ctx.save(); ctx.font = `600 50px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = wrapLines(s, 900); const y0 = 1560 - (lines.length - 1) * 33;
    lines.forEach((ln, i) => { ctx.globalAlpha = al; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round'; ctx.strokeText(ln, W / 2, y0 + i * 66); ctx.fillStyle = who === 'm' ? '#ffe2b8' : '#ffffff'; ctx.fillText(ln, W / 2, y0 + i * 66); });
    ctx.restore();
  }
}
const grains = [0, 1, 2, 3].map(i => { const c = document.createElement('canvas'); c.width = 270; c.height = 480; const g = c.getContext('2d'); const im = g.createImageData(270, 480); const r = mulberry32(100 + i); for (let k = 0; k < im.data.length; k += 4) { const v = r() * 255; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); return c; });
function vignette(strength, col = '0,0,0') { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, H * 0.62); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${strength})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }

// ================= RENDER FRAME =================
function renderScene(t) {
  // ---- camera
  cameraAt(t);
  // ---- lights
  const L = lightning(t);
  const out1 = lightsOut(t), fl = flicker(t);
  pendant.intensity = 34 * fl; pendantFill.intensity = 1.6 * fl; pendantBulbMat.color.setRGB(fl, fl * 0.88, fl * 0.66);
  hoodLight.intensity = out1 ? 0 : 1.4 * (0.6 + 0.4 * fl); hoodBulb.visible = !out1;
  kGlow.intensity = out1 ? 0 : 4.5 * (0.5 + 0.5 * fl);
  const fv = 0.85 + 0.15 * fbm1(t * 9, 4);
  flameLight.intensity = out1 ? 14 * fv * (0.4 + 0.6 * ss(72.6, 74, t)) : 0.6; flameMat.opacity = 0.75 + 0.25 * fv;
  moonSpot.intensity = (t > 104.5 ? 0 : 90) + 900 * L * (t > 104.5 ? 0.3 : 1); hallMoon.intensity = 2.5 + 6 * L;
  kWinLight.intensity = 0.15 + 8 * L;
  hemi.intensity = 0.05 + 0.6 * L;
  const outside = t > 104.0;
  extMoon.intensity = outside ? 1.2 + 6 * L : 0.25; catFill.intensity = t > 111 ? 5 : 0; pendantShade.visible = !(t > 72.6 && t < 82.5);
  deskLamp.intensity = 10;
  hallSpill.intensity = out1 ? 0 : 2.0 * (0.5 + 0.5 * fl); stairMoon.intensity = out1 ? 14 + 20 * L : 0;
  // which shadows matter now
  const inKitchen = t > 15 && t < 82.5, inBed = t < 16 || (t > 86 && t < 104.5);
  pendant.castShadow = inKitchen && !out1; flameLight.castShadow = inKitchen && out1; moonSpot.castShadow = inBed; carSpot.castShadow = t > 114;
  // car
  if (t > 113.8) { const u = clamp((t - 114.2) / 3.6); const cx = lerp(40, 21, smooth(u)), cz = lerp(-14, -2.2, smooth(clamp(u * 1.6))); const cyaw = lerp(-0.9, 0, smooth(clamp(u * 1.4)));
    car.position.set(cx, 0, cz); car.rotation.y = cyaw; car.visible = true;
    carSpot.position.set(cx - 2.3 * Math.cos(cyaw), 0.75, cz + 2.3 * Math.sin(cyaw)); carSpot.target.position.set(cx - 20 * Math.cos(cyaw), 2.6, cz + 20 * Math.sin(cyaw)); carSpot.intensity = 520 * ss(114.2, 114.8, t);
  } else { car.visible = false; carSpot.intensity = 0; }
  scene.fog.density = outside ? 0.045 : 0.02;
  // ---- rain
  rainE.update(t); rainK.update(t);
  rainE.mesh.material.opacity = 0.28 + 0.4 * L;
  // ---- door
  let dA = -90;
  if (t > 89.4) dA = lerp(-90, 0, clamp((t - 89.4) / 0.2));
  if (t > 89.6) dA = 0 + 3 * Math.sin((t - 89.6) * 50) * Math.exp(-(t - 89.6) * 9);
  for (const tb of [90.4, 90.64, 90.8, 91.06]) if (t > tb && t < tb + 0.4) dA += 4 * Math.sin((t - tb) * 60) * Math.exp(-(t - tb) * 12);
  if (t > 102.1) dA = lerp(0, -118, easeOutBack((t - 102.1) / 0.25));
  door.rotation.y = dA * D;
  // ---- window sashes
  const wo = smooth((t - 101.05) / 0.6) + 0.04 * Math.sin(t * 5) * ss(101.6, 102, t);
  sashA.rotation.y = 78 * D * wo; sashB.rotation.y = -78 * D * wo;
  // ---- clock
  const sec = t < 65.0 ? Math.floor(t) : 65; hSec.rotation.z = -(sec % 60) / 60 * Math.PI * 2;
  // ---- pot / collar / bubbles / steam
  const cr = ss(46.8, 49.3, t);
  collar.visible = t > 46.6; collar.position.set(0.03, lerp(0.11, 0.163, cr), 0.02); collar.rotation.set(lerp(0.9, 0.12, cr), 0.6, lerp(0.5, 0.08, cr));
  for (let i = 0; i < bubbles.length; i++) { const per = 1.3 + h1(i) * 1.1, ph = ((t + h1(i + 9) * 5) % per) / per; const b = bubbles[i]; b.visible = ph < 0.35; const r = 0.004 + 0.01 * Math.sin(ph / 0.35 * Math.PI) * (1 + (t > 46 ? 0.5 : 0)); b.scale.set(r, r * 0.5, r); const a = h1(i + 3) * 6.28, rr = Math.sqrt(h1(i + 5)) * 0.13; b.position.set(Math.cos(a) * rr, 0.16, Math.sin(a) * rr); }
  steam.forEach((sp, i) => { const per = 3.2, ph = ((t * 0.9 + i * 0.37) % per) / per; sp.position.set(Math.sin(i * 2.1 + t * 0.3) * 0.06, 0.2 + ph * 0.5, Math.cos(i * 1.7) * 0.06); sp.scale.setScalar(0.08 + ph * 0.22); sp.material.opacity = 0.16 * Math.sin(ph * Math.PI) * (out1 ? 0.3 : 1); });
  // ---- mom / creature
  const ms = momState(t);
  mom.root.visible = ms.vis; mom.root.position.set(...ms.pos); setFacing(mom.root, ms.yaw);
  mom.pose(ms.P, ms.aL, ms.aR);
  mom.ladle.visible = t < 72.6 && !(t > 101);
  // grab arm on the stairs
  if (t > 84.0 && t < 85.6) {
    grabArm.shoulder.visible = true; const u = clamp((t - 84.1) / 0.55), back = ss(85.0, 85.5, t);
    grabArm.shoulder.position.set(-4.95, 2.9, 2.5);
    grabArm.set({ up: 0.85, fo: 0.85, fi: 0.32, sx: lerp(-0.4, -1.75, easeOutBack(u)) + back * 1.2, sz: 0, el: lerp(-1.2, -0.05, u), curl: lerp(0.9, 0.2, u) + Math.sin(t * 30) * 0.1, spread: 0.7 });
    grabArm.shoulder.rotation.y = Math.PI;
  } else grabArm.shoulder.visible = false;
  // fingers under the door
  if (t > 93.4 && t < 99.4) {
    doorFingers.visible = true; const ext = ss(93.6, 96.0, t) * (1 - ss(98.6, 99.1, t));
    dFing.forEach(({ fg, k }, i) => { fg.position.set(-0.32 + ext * 0.6 + Math.sin(i * 1.7) * 0.03, F2 + 0.012, 0.42 + i * 0.12); fg.rotation.set(0, 0, Math.PI / 2 + 0.02); fg.rotation.y = (i - 1.5) * 0.08; k.rotation.x = 0; k.rotation.z = -0.25 - 0.35 * Math.max(0, Math.sin(t * 5 + i * 1.3)) * ext; });
  } else doorFingers.visible = false;
  // cat
  cat.visible = t > 107;
  { cat.position.set(6.32, 0.0, 0.98); cat.rotation.y = -Math.PI / 2 - 0.25; const hs = ss(113.7, 114.0, t);
    catParts.body.scale.set(0.085, 0.08 + 0.025 * hs, 0.17); catParts.body.position.y = 0.16 + 0.04 * hs; catParts.head.rotation.x = -0.35 - 0.25 * hs; catParts.mouth.scale.set(1, 0.2 + 0.9 * hs, 0.5);
    catParts['ear-1'].rotation.x = -0.9 * hs; catParts['ear1'].rotation.x = -0.9 * hs; catParts.tail.scale.y = 1 + 0.2 * hs; }
  fgLeaves.visible = t > 105;
  // ---- first-person hands & phone
  phone.visible = t > 57.5 && t < 63.4; phoneLight.intensity = phone.visible ? 0.4 : 0;
  if (phone.visible) { const up = smooth((t - 57.7) / 0.7) * (1 - smooth((t - 62.6) / 0.7)); phone.position.set(0.0, lerp(-0.42, -0.095, up), -0.27); phone.rotation.set(lerp(-0.6, 0.12, up), -0.05, 0.04); }
  handR.visible = (t > 89.0 && t < 89.9) || (t > 100.8 && t < 102.0) || (t > 103.6 && t < 104.5);
  handL.visible = (t > 100.8 && t < 102.0) || (t > 103.6 && t < 104.5);
  if (t > 89.0 && t < 89.9) { const p = Math.sin(clamp((t - 89.05) / 0.7) * Math.PI); handR.position.set(0.1, -0.16, -0.25 - 0.25 * p); handR.rotation.set(0.25, 0.1, 0); }
  if (t > 100.8 && t < 102.0) { const p = smooth((t - 100.85) / 0.75); handR.position.set(0.14, -0.1, -0.3 - 0.25 * p); handL.position.set(-0.14, -0.1, -0.3 - 0.25 * p); handR.rotation.set(-0.5, 0, 1.4); handL.rotation.set(-0.5, 0, -1.4); }
  if (t > 103.6 && t < 104.5) { const p = smooth((t - 103.65) / 0.4); handR.position.set(0.17, -0.22 + 0.05 * p, -0.32); handL.position.set(-0.17, -0.22 + 0.05 * p, -0.32); handR.rotation.set(0.9, 0, 0); handL.rotation.set(0.9, 0, 0); }

  // ---- render
  renderer.render(scene, camera);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  let blur = 0; if (t > 107.4 && t < 110) blur = 14 * (1 - smooth((t - 107.4) / 2.4)) * SCALE;
  ctx.filter = `${blur > 0.3 ? `blur(${blur}px) ` : ''}contrast(1.08) saturate(0.82)`;
  ctx.drawImage(renderer.domElement, 0, 0, w, h);
  if (t > 107.4 && t < 110) { ctx.globalAlpha = 0.35 * (1 - smooth((t - 107.4) / 2.4)); ctx.drawImage(renderer.domElement, 22 * SCALE, 8 * SCALE, w, h); ctx.globalAlpha = 1; }
  ctx.filter = 'none';
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  vignette(0.72);
  // red/dark pulse during the chase
  const pulse = win(t, 72.6, 105.2, 0.5) * (0.25 + 0.1 * Math.sin(t * 7));
  if (pulse > 0) vignette(pulse, '60,0,0');
  // grain
  ctx.globalAlpha = 0.07; ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(grains[Math.floor(t * 24) % 4], 0, 0, W, H);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // blinks / blacks
  let black = Math.max(1 - ss(0.0, 2.0, t), win(t, 105.2, 107.6, 0.05), ss(116.6, 117.4, t));
  if (t > 105.2 && t < 107.4) black = 1;
  if (t > 107.4 && t < 109.2) black = Math.max(black, 1 - ss(107.4, 109.2, t) * (0.7 + 0.3 * Math.abs(Math.sin((t - 107.4) * 3))));
  if (black > 0) { ctx.fillStyle = `rgba(0,0,0,${black})`; ctx.fillRect(0, 0, W, H); }
  // lightning wash
  if (L > 0.02 && t < 105) { ctx.fillStyle = `rgba(200,215,255,${clamp(L * 0.08)})`; ctx.fillRect(0, 0, W, H); }
  drawCaptions(t);
  // title
  if (t > 117.4) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const a = ss(117.6, 118.0, t) * (1 - ss(120.2, 120.7, t));
    const jit = h1(Math.floor(t * 24)) < 0.12 ? 0.25 : 1;
    ctx.save(); ctx.globalAlpha = a * jit; ctx.font = `700 168px "DejaVu Serif", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const dx = (h1(Math.floor(t * 24) + 7) - 0.5) * 8;
    ctx.fillStyle = 'rgba(0,160,255,0.35)'; ctx.fillText('НЕ МАМА', W / 2 - 6 + dx, H / 2 + 2);
    ctx.fillStyle = '#b3000c'; ctx.fillText('НЕ МАМА', W / 2 + dx, H / 2);
    ctx.restore();
  }
}

window.renderFrame = (t, q = 0.92) => { renderScene(t); return out.toDataURL('image/jpeg', q); };
window.END = END;
window.__ready = document.fonts.load(`600 50px Inter`).then(() => document.fonts.load('700 100px "DejaVu Serif"')).then(() => document.fonts.ready).then(() => true);
