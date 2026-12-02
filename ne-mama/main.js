// «НЕ МАМА» — first-person toon horror short (cel-shading + ink lines + fisheye).
// Deterministic: window.renderFrame(t) draws the frame at time t (seconds) and returns a JPEG data URL.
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
const easeOutBack = (k) => { k = clamp(k); const c1 = 2.0, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const D = Math.PI / 180;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function h1(i) { let x = Math.imul(i | 0, 374761393) ^ 0x5bd1e995; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967295; }
function n1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; }
const fbm1 = (x, s = 0) => n1(x + s * 31.7) * 0.65 + n1(x * 2.1 + s * 17.3) * 0.35;
const win = (t, a, b, f = 0.3) => ss(a, a + f, t) * (1 - ss(b - f, b, t));

// ---------- renderer + targets ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(w, h, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const SS = 1.25; // supersampling of the scene buffers
const rw = Math.round(w * SS), rh = Math.round(h * SS);
const rtColor = new THREE.WebGLRenderTarget(rw, rh, { samples: 4, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
const rtNormal = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType });
rtNormal.depthTexture = new THREE.DepthTexture(rw, rh, THREE.FloatType);
const out = document.createElement('canvas'); out.width = w; out.height = h;
document.body.appendChild(out);
const ctx = out.getContext('2d');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1426);
const camera = new THREE.PerspectiveCamera(100, W / H, 0.04, 120);
camera.rotation.order = 'YXZ';
camera.layers.enable(1);
scene.add(camera);
const normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });

// ---------- toon materials ----------
const grad = (() => { const d = new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });
function ctex(cw, chh, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = cw; c.height = chh;
  const g = c.getContext('2d'); draw(g, cw, chh);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
const R = mulberry32(11);
const texPlanks = ctex(512, 512, (g, W2, H2) => {
  const n = 5, ph = H2 / n;
  for (let i = 0; i < n; i++) {
    const b = 0.94 + R() * 0.1; g.fillStyle = `rgb(${176 * b | 0},${120 * b | 0},${78 * b | 0})`; g.fillRect(0, i * ph, W2, ph);
    for (let k = 0; k < 6; k++) { g.strokeStyle = 'rgba(120,72,40,0.25)'; g.lineWidth = 2; const y = i * ph + 12 + R() * (ph - 24); g.beginPath(); g.moveTo(R() * 100, y); g.bezierCurveTo(W2 * 0.3, y + 4, W2 * 0.6, y - 4, W2 - R() * 100, y); g.stroke(); }
    g.fillStyle = '#5a3620'; g.fillRect(0, i * ph, W2, 4); const cut = (i * 211) % W2; g.fillRect(cut, i * ph, 4, ph);
  }
});
const texWallBed = ctex(256, 256, (g, W2, H2) => { g.fillStyle = '#aab8c8'; g.fillRect(0, 0, W2, H2); g.fillStyle = '#b6c3d2'; for (let x = 0; x < W2; x += 64) g.fillRect(x, 0, 26, H2); g.fillStyle = '#93a3b6'; for (let y = 32; y < H2; y += 64) for (let x = 45; x < W2; x += 64) { g.beginPath(); g.arc(x, y + ((x / 64) % 2) * 32, 5, 0, 7); g.fill(); } });
const texWallHall = ctex(256, 256, (g, W2, H2) => { g.fillStyle = '#a7b392'; g.fillRect(0, 0, W2, H2); g.strokeStyle = '#8d9b78'; g.lineWidth = 5; for (let y = 0; y <= H2; y += 64) for (let x = 0; x <= W2; x += 64) { const ox = (y / 64) % 2 ? 32 : 0; g.beginPath(); g.moveTo(x + ox, y - 18); g.lineTo(x + ox + 14, y); g.lineTo(x + ox, y + 18); g.lineTo(x + ox - 14, y); g.closePath(); g.stroke(); } });
const texTiles = ctex(256, 256, (g, W2, H2) => { g.fillStyle = '#b8b09c'; g.fillRect(0, 0, W2, H2); const s = W2 / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#ece6d6'; g.fillRect(i * s + 4, j * s + 4, s - 8, s - 8); } });
const texChecker = ctex(256, 256, (g, W2, H2) => { const s = W2 / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#3b3640' : '#ddd2ba'; g.fillRect(i * s, j * s, s, s); } });
const texPlaid = ctex(256, 256, (g, W2, H2) => { g.fillStyle = '#3e5f95'; g.fillRect(0, 0, W2, H2); g.fillStyle = 'rgba(30,45,80,0.55)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 20, 0, 24, H2); g.fillRect(0, i * 64 + 20, W2, 24); } g.fillStyle = 'rgba(200,215,235,0.6)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 4, 0, 4, H2); g.fillRect(0, i * 64 + 4, W2, 4); } });
const texRug = ctex(256, 256, (g, W2, H2) => { g.fillStyle = '#8e2d2b'; g.fillRect(0, 0, W2, H2); g.strokeStyle = '#e9c98a'; g.lineWidth = 6; g.strokeRect(14, 14, W2 - 28, H2 - 28); g.fillStyle = '#e9c98a'; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = 40 + i * 35, y = 40 + j * 35; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 8, y); g.lineTo(x, y + 8); g.lineTo(x - 8, y); g.fill(); } g.fillStyle = '#2d4f7a'; g.fillRect(100, 100, 56, 56); });
const texCheckCloth = ctex(128, 128, (g, W2, H2) => { g.fillStyle = '#f2ece0'; g.fillRect(0, 0, W2, H2); g.fillStyle = 'rgba(196,52,52,0.6)'; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, H2); g.fillRect(0, i * 16, W2, 16); } });
const texSiding = ctex(256, 256, (g, W2, H2) => { const n = 8, ph = H2 / n; for (let i = 0; i < n; i++) { g.fillStyle = '#b9bfa9'; g.fillRect(0, i * ph, W2, ph); g.fillStyle = '#7d8471'; g.fillRect(0, i * ph + ph - 5, W2, 5); } });
const texApron = ctex(128, 128, (g, W2, H2) => { g.fillStyle = '#f1e9da'; g.fillRect(0, 0, W2, H2); g.fillStyle = '#d0626b'; for (let y = 16; y < H2; y += 32) for (let x = 16; x < W2; x += 32) { g.beginPath(); g.arc(x + (y % 64 ? 16 : 0), y, 5, 0, 7); g.fill(); } });
const texDrops = ctex(256, 256, (g, W2, H2) => { for (let k = 0; k < 120; k++) { const x = R() * W2, y = R() * H2, r = 2 + R() * 4; g.fillStyle = 'rgba(215,230,255,0.7)'; g.beginPath(); g.ellipse(x, y, r, r * 1.3, 0, 0, 7); g.fill(); if (R() < 0.3) g.fillRect(x - 1, y, 2, 14 + R() * 24); } }, { srgb: false });
const texTeeth = ctex(512, 32, (g, W2, H2) => { g.fillStyle = '#f4efe0'; g.fillRect(0, 0, W2, H2); g.fillStyle = '#1a0a0a'; for (let i = 0; i <= 28; i++) g.fillRect(i * W2 / 28 - 3, 0, 6, H2); });
const texBowl = ctex(512, 64, (g, W2, H2) => { g.fillStyle = '#d44a3e'; g.fillRect(0, 0, W2, H2); g.fillStyle = '#fff4e0'; g.font = `900 42px Inter, DejaVu Sans`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('МУРЗИК', W2 * 0.25, H2 / 2 + 2); g.fillText('МУРЗИК', W2 * 0.75, H2 / 2 + 2); });
const texClock = ctex(256, 256, (g) => { g.fillStyle = '#f6f0e0'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#222'; g.font = '700 30px DejaVu Sans'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); } });
const texSky = ctex(256, 512, (g, W2, H2) => { const gr = g.createLinearGradient(0, 0, 0, H2); gr.addColorStop(0, '#0a1224'); gr.addColorStop(0.7, '#1b2a48'); gr.addColorStop(1, '#2a3a5c'); g.fillStyle = gr; g.fillRect(0, 0, W2, H2); g.fillStyle = 'rgba(60,75,110,0.5)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(R() * W2, 60 + R() * 260, 60 + R() * 70, 14 + R() * 12, 0, 0, 7); g.fill(); } });
// cartoon photos for the hallway
function drawToonFace(g, x, y, s, { hair = '#4a2c1e', skin = '#f1c7a5', shirt = '#c46a5a', bun = false, smear = false } = {}) {
  g.lineWidth = s * 0.06; g.strokeStyle = '#1a1210';
  g.fillStyle = shirt; g.beginPath(); g.ellipse(x, y + s * 1.55, s * 0.95, s * 0.7, 0, Math.PI, 0); g.fill(); g.stroke();
  g.fillStyle = hair; g.beginPath(); g.arc(x, y - s * 0.08, s * 0.66, 0, 7); g.fill(); g.stroke(); if (bun) { g.beginPath(); g.arc(x, y - s * 0.72, s * 0.3, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = skin; g.beginPath(); g.ellipse(x, y + s * 0.1, s * 0.52, s * 0.6, 0, 0, 7); g.fill(); g.stroke();
  if (!smear) {
    for (const sx of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + sx * s * 0.2, y, s * 0.15, s * 0.17, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + sx * s * 0.2, y + s * 0.03, s * 0.065, 0, 7); g.fill(); }
    g.beginPath(); g.arc(x, y + s * 0.3, s * 0.15, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  } else {
    g.save(); g.filter = `blur(${s * 0.08}px)`; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) { g.strokeStyle = k % 2 ? 'rgba(240,200,170,0.95)' : 'rgba(60,40,40,0.75)'; g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(x - s * 0.45, y - s * 0.25 + k * s * 0.1); g.bezierCurveTo(x - s * 0.1, y - s * 0.4 + k * s * 0.12, x + s * 0.2, y + s * 0.3, x + s * 0.5, y + k * s * 0.08); g.stroke(); }
    g.restore();
  }
}
function photoTex(kind) {
  return ctex(256, 320, (g, W2, H2) => {
    g.fillStyle = kind === 0 ? '#9cc7e0' : kind === 1 ? '#b7c98f' : '#c9b9b0'; g.fillRect(0, 0, W2, H2);
    if (kind === 0) { g.fillStyle = '#4e8fb3'; g.fillRect(0, 190, W2, 50); g.fillStyle = '#e9d39d'; g.fillRect(0, 240, W2, 80); drawToonFace(g, 95, 130, 46, { bun: true }); drawToonFace(g, 175, 175, 32, { hair: '#6b4a30', shirt: '#3d6fa8' }); }
    if (kind === 1) { drawToonFace(g, 128, 120, 46, { hair: '#6b4a30', shirt: '#3d6fa8' }); g.lineWidth = 3; g.strokeStyle = '#1a1210'; g.fillStyle = '#e08a3a'; g.beginPath(); g.ellipse(128, 262, 64, 34, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(78, 236, 28, 0, 7); g.fill(); g.stroke(); for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(78 + sx * 22, 222); g.lineTo(78 + sx * 18, 196); g.lineTo(78 + sx * 6, 214); g.fill(); g.stroke(); } g.fillStyle = '#d4202e'; g.fillRect(60, 258, 36, 7); g.fillStyle = '#f0c040'; g.beginPath(); g.arc(78, 268, 5, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(70, 234, 3, 0, 7); g.arc(86, 234, 3, 0, 7); g.fill(); }
    if (kind === 2) drawToonFace(g, 128, 140, 70, { bun: true, shirt: '#8a4b5a', smear: true });
    g.strokeStyle = '#1a1210'; g.lineWidth = 6; g.strokeRect(3, 3, W2 - 6, H2 - 6);
  });
}
// phone chat UI (styled like a messenger)
const texPhone = ctex(480, 980, (g, W2, H2) => {
  g.fillStyle = '#0f1218'; g.fillRect(0, 0, W2, H2);
  g.fillStyle = '#1b2030'; g.fillRect(0, 0, W2, 150);
  g.fillStyle = '#fff'; g.font = '600 26px Inter'; g.textAlign = 'left'; g.fillText('20:47', 34, 44);
  g.fillStyle = '#d9a07a'; g.beginPath(); g.arc(70, 104, 30, 0, 7); g.fill(); g.fillStyle = '#4a2c1e'; g.beginPath(); g.arc(70, 92, 26, Math.PI, 0); g.fill();
  g.fillStyle = '#fff'; g.font = '800 34px Inter'; g.fillText('Мама', 116, 100); g.fillStyle = '#7f8aa3'; g.font = '500 22px Inter'; g.fillText('была в сети недавно', 116, 130);
  g.fillStyle = '#7f8aa3'; g.font = '600 22px Inter'; g.textAlign = 'center'; g.fillText('сегодня', W2 / 2, 210);
  const bub = (y, lines, mine) => { g.font = '500 30px Inter'; const bw = Math.max(...lines.map(l => g.measureText(l).width)) + 44, bh = lines.length * 40 + 26; const x = mine ? W2 - bw - 24 : 24; g.fillStyle = mine ? '#2f6fe0' : '#272d3d'; g.beginPath(); g.roundRect(x, y, bw, bh, 22); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; lines.forEach((l, i) => g.fillText(l, x + 22, y + 44 + i * 40)); return y + bh + 16; };
  let y = 240;
  y = bub(y, ['Сынок, суп на плите', 'не забудь поесть'], false);
  y = bub(y, ['ок'], true);
  y = bub(y, ['Задерживаюсь на работе,', 'буду после 11.', 'Покорми Мурзика ❤'], false);
  g.fillStyle = '#7f8aa3'; g.font = '500 20px Inter'; g.textAlign = 'right'; g.fillText('20:46', W2 - 30, y - 4);
  g.fillStyle = '#1b2030'; g.fillRect(0, H2 - 110, W2, 110); g.fillStyle = '#272d3d'; g.beginPath(); g.roundRect(24, H2 - 86, W2 - 48, 60, 30); g.fill(); g.fillStyle = '#6b7590'; g.textAlign = 'left'; g.font = '500 26px Inter'; g.fillText('Сообщение', 50, H2 - 46);
});

// ---------- geometry helpers ----------
const S = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
function worldUV(geo, scale) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / scale, v / scale);
  }
  uv.needsUpdate = true; return geo;
}
function box([x0, x1], [y0, y1], [z0, z1], mat, { uv = 1, parent = scene, shadow = true } = {}) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (uv) worldUV(g, uv);
  const m = new THREE.Mesh(g, mat); if (shadow) S(m); parent.add(m); return m;
}
const M = {
  floor: toon(0xffffff, { map: texPlanks }), ceil: toon(0xe9e5dc), wallBed: toon(0xffffff, { map: texWallBed }), wallHall: toon(0xffffff, { map: texWallHall }),
  tiles: toon(0xffffff, { map: texTiles }), checker: toon(0xffffff, { map: texChecker }), wood: toon(0x9a643c), darkWood: toon(0x5e3b24), white: toon(0xf2eee4),
  enamel: toon(0xf1eee6), steel: toon(0xb9bec4), black: toon(0x1d1b1e), cabinet: toon(0x8fae8a), counter: toon(0x4e4844), soup: toon(0x7a4a22),
  plaid: toon(0xffffff, { map: texPlaid }), sheet: toon(0xeeeae2), rug: toon(0xffffff, { map: texRug }), siding: toon(0xffffff, { map: texSiding }),
  grass: toon(0x355e2e), bush: toon(0x2c5a2c), bush2: toon(0x3a6b32), frame: toon(0xf3efe6), cloth: toon(0xffffff, { map: texCheckCloth }),
  red: toon(0xd42633), gold: toon(0xf0bf40), road: toon(0x2c2e34), door: toon(0xe9dfca), skirting: toon(0xf3efe6),
  glass: new THREE.MeshBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.12, depthWrite: false }),
  drops: new THREE.MeshBasicMaterial({ map: texDrops, transparent: true, opacity: 0.6, depthWrite: false, color: 0xb6c6e6 }),
};
const L1 = (o) => { o.traverse(n => n.layers.set(1)); return o; }; // objects excluded from ink lines

// ================= ARCHITECTURE =================
const F2 = 3.0, C2 = 5.6, C1 = 2.6;
// bedroom x[0,4.5] z[-2.5,2.0]
box([0, 4.5], [2.85, F2], [-2.5, 2.0], M.floor, { uv: 1.2 });
box([0, 4.5], [C2, C2 + 0.15], [-2.5, 2.0], M.ceil);
box([0, 4.5], [F2, C2], [-2.62, -2.5], M.wallBed);
box([0, 4.5], [F2, C2], [2.0, 2.12], M.wallBed);
const extMats = [M.siding, M.wallBed, M.wallBed, M.wallBed, M.wallBed, M.wallBed];
function eastWall(zr, yr) { const g = new THREE.BoxGeometry(0.15, yr[1] - yr[0], zr[1] - zr[0]); g.translate(4.575, (yr[0] + yr[1]) / 2, (zr[0] + zr[1]) / 2); worldUV(g, 1); const m = S(new THREE.Mesh(g, extMats)); scene.add(m); }
eastWall([-2.5, -0.5], [F2, C2]); eastWall([0.7, 2.0], [F2, C2]); eastWall([-0.5, 0.7], [F2, 3.9]); eastWall([-0.5, 0.7], [5.2, C2]);
box([-0.12, 0], [F2, C2], [-2.5, 0.25], M.wallBed); box([-0.12, 0], [F2, C2], [1.15, 2.0], M.wallBed); box([-0.12, 0], [5.1, C2], [0.25, 1.15], M.wallBed);
// door casing (inset so no faces coincide with the wall)
box([-0.15, 0.03], [F2, 5.17], [0.17, 0.27], M.frame); box([-0.15, 0.03], [F2, 5.17], [1.13, 1.23], M.frame); box([-0.15, 0.03], [5.08, 5.17], [0.17, 1.23], M.frame);
box([0.001, 4.499], [F2, F2 + 0.1], [-2.5, -2.46], M.skirting); box([0.001, 4.499], [F2, F2 + 0.1], [1.96, 2.0], M.skirting);
// hallway x[-4,-0.12] z[0,1.4]
box([-4, -0.12], [2.85, F2], [0, 1.4], M.floor, { uv: 1.2 });
box([-4, -0.12], [C2, C2 + 0.15], [0, 1.4], M.ceil);
box([-4, -0.12], [F2, C2], [-0.12, 0], M.wallHall, { uv: 0.55 });
box([-4, -0.12], [F2, C2], [1.4, 1.52], M.wallHall, { uv: 0.55 });
// stairwell x[-7.6,-4] z[0,2.6]
box([-7.6, -4], [C2, C2 + 0.15], [0, 2.6], M.ceil);
box([-7.6, -4], [0, C2], [-0.12, 0], M.wallHall, { uv: 0.55 });
box([-7.6, -4], [0, C2], [2.6, 2.72], M.wallHall, { uv: 0.55 });
box([-4, -3.88], [0, C2], [1.4, 2.6], M.wallHall, { uv: 0.55 });
box([-4, -3.88], [0, 2.85], [0, 1.4], M.wallHall, { uv: 0.55 });
box([-7.72, -7.6], [C1, C2], [0, 2.6], M.wallHall, { uv: 0.55 });
box([-7.6, -4], [-0.1, 0], [0, 2.6], M.floor);
for (let i = 0; i < 12; i++) {
  const x0 = -7.6 + 0.3 * i, top = 0.25 * (i + 1);
  box([x0, x0 + 0.3], [0, top - 0.035], [0.001, 1.4], M.wood, { uv: 0 });           // riser block stops below the tread
  box([x0 - 0.025, x0 + 0.3], [top - 0.035, top], [0.001, 1.43], M.darkWood, { uv: 0 }); // tread with nosing
}
const balusters = [];
for (let i = 0; i < 24; i++) { const x = -7.5 + 0.15 * i; const fy = 0.25 * (Math.floor((x + 7.6) / 0.3) + 1); balusters.push(box([x - 0.02, x + 0.02], [fy, fy + 0.92], [1.355, 1.395], M.white, { uv: 0 })); }
{ const len = Math.hypot(3.6, 3.0); const g = new THREE.BoxGeometry(len, 0.07, 0.08); const m = S(new THREE.Mesh(g, M.darkWood)); m.position.set(-5.8, 1.5 + 0.95 + 0.12, 1.375); m.rotation.z = Math.atan2(3.0, 3.6); scene.add(m); }
// kitchen x[-12,-7.6] z[-1.5,3.0]
box([-12, -7.6], [-0.1, 0], [-1.5, 3.0], M.checker, { uv: 0.7 });
box([-12, -7.6], [C1, C1 + 0.12], [-1.5, 3.0], M.ceil);
box([-12.12, -12], [0, C1], [-1.5, 3.0], M.tiles, { uv: 0.6 });
box([-12, -7.6], [0, C1], [-1.62, -1.5], M.tiles, { uv: 0.6 });
box([-12, -10.8], [0, C1], [3.0, 3.12], M.tiles, { uv: 0.6 }); box([-9.4, -7.6], [0, C1], [3.0, 3.12], M.tiles, { uv: 0.6 });
box([-10.8, -9.4], [0, 1.0], [3.0, 3.12], M.tiles, { uv: 0.6 }); box([-10.8, -9.4], [2.0, C1], [3.0, 3.12], M.tiles, { uv: 0.6 });
box([-10.86, -9.34], [0.94, 1.0], [2.9, 3.0], M.frame, { uv: 0 }); box([-10.13, -10.07], [1.0, 2.0], [3.03, 3.08], M.frame, { uv: 0 });
{ const kg = L1(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), M.glass)); kg.position.set(-10.1, 1.5, 3.06); kg.rotation.y = Math.PI; scene.add(kg); }
{ const curtain = toon(0xffffff, { map: texCheckCloth }); for (const x of [-10.95, -9.25]) box([x - 0.18, x + 0.18], [1.0, 2.3], [2.9, 2.95], curtain, { uv: 0.5 }); box([-11.2, -9.0], [2.3, 2.34], [2.92, 2.96], M.darkWood, { uv: 0 }); }
box([-7.72, -7.6], [0, C1], [-1.5, 0], M.tiles, { uv: 0.6 }); box([-7.72, -7.6], [0, C1], [2.6, 3.0], M.tiles, { uv: 0.6 });

// ---------- kitchen furniture ----------
box([-12, -11.42], [0, 0.86], [-1.5, 0.36], M.cabinet, { uv: 0 }); box([-12, -11.38], [0.86, 0.9], [-1.5, 0.36], M.counter, { uv: 0 });
box([-12, -11.42], [0, 0.86], [1.14, 2.4], M.cabinet, { uv: 0 }); box([-12, -11.38], [0.86, 0.9], [1.14, 2.4], M.counter, { uv: 0 });
box([-12, -11.65], [1.45, 2.2], [-1.5, 0.2], M.cabinet, { uv: 0 }); box([-12, -11.65], [1.45, 2.2], [1.3, 2.4], M.cabinet, { uv: 0 });
for (const z of [-1.08, -0.35, 1.47, 2.06]) { box([-11.415, -11.395], [0.08, 0.8], [z - 0.32, z + 0.32], M.cabinet, { uv: 0 }); box([-11.395, -11.37], [0.66, 0.7], [z - 0.06, z + 0.06], M.steel, { uv: 0 }); }
// jars + tangerines on the counter
for (let i = 0; i < 3; i++) { const j = S(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14 + i * 0.03, 16), toon([0xd9c37a, 0xc97a4a, 0xe8e0c8][i]))); j.position.set(-11.8, 0.97 + i * 0.015, -1.2 + i * 0.13); scene.add(j); const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 16), M.red); lid.position.set(-11.8, 0.97 + i * 0.015 + 0.08 + i * 0.015, -1.2 + i * 0.13); scene.add(lid); }
{ const bowl = S(new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(0x5c7fb0, { side: THREE.DoubleSide }))); bowl.position.set(-9.95, 0.89, 2.15); scene.add(bowl);
  for (let i = 0; i < 5; i++) { const t = S(new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), toon(0xf08a24))); t.scale.y = 0.85; const a = i * 1.3; t.position.set(-9.95 + Math.cos(a) * 0.06 * (i ? 1 : 0), 0.82 + (i ? 0 : 0.04), 2.15 + Math.sin(a) * 0.06 * (i ? 1 : 0)); scene.add(t); } }
// stove
box([-12, -11.4], [0, 0.88], [0.37, 1.13], M.enamel, { uv: 0 });
box([-11.405, -11.385], [0.14, 0.6], [0.46, 1.04], M.black, { uv: 0 });
box([-12, -11.4], [0.88, 0.9], [0.37, 1.13], M.black, { uv: 0 });
box([-12.0, -11.92], [0.9, 1.12], [0.37, 1.13], M.enamel, { uv: 0 });
for (const z of [0.47, 0.6, 0.73, 0.86, 1.0]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12), M.black); k.rotation.z = Math.PI / 2; k.position.set(-11.385, 0.78, z + 0.02); scene.add(k); }
const flameMat = new THREE.MeshBasicMaterial({ color: 0x5a8dff });
const flame = L1(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 6, 24), flameMat)); flame.rotation.x = Math.PI / 2; flame.position.set(-11.64, 0.915, 0.62); scene.add(flame);
for (const [x, z] of [[-11.82, 0.9], [-11.6, 0.95], [-11.82, 0.55]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.016, 20), M.black); b.position.set(x, 0.906, z); scene.add(b); }
box([-12, -11.55], [1.85, 2.05], [0.3, 1.2], M.steel, { uv: 0 });
const hoodBulb = L1(new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff2c8 }))); hoodBulb.rotation.x = Math.PI / 2; hoodBulb.position.set(-11.75, 1.845, 0.75); scene.add(hoodBulb);
// pot (front-right burner, on mom's right)
const potG = new THREE.Group(); potG.position.set(-11.64, 0.92, 0.62); scene.add(potG);
{ const p = S(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.2, 32, 1, true), toon(0x8f99a6, { side: THREE.DoubleSide }))); p.position.y = 0.1; potG.add(p);
  const b = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), M.steel); b.rotation.x = -Math.PI / 2; b.position.y = 0.005; potG.add(b);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 6, 32), M.steel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; potG.add(rim);
  for (const s of [-1, 1]) { const hnd = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12, Math.PI), M.black); hnd.position.set(0, 0.16, s * 0.18); hnd.rotation.y = Math.PI / 2; potG.add(hnd); } }
const soup = new THREE.Mesh(new THREE.CircleGeometry(0.163, 40), M.soup); soup.rotation.x = -Math.PI / 2; soup.position.y = 0.16; potG.add(soup);
const bubbles = []; for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x8c5a2c)); b.material = M.soup; b.visible = false; potG.add(b); bubbles.push(b); }
const collar = new THREE.Group(); potG.add(collar);
{ const c = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.011, 10, 32), toon(0xe8202e)); c.rotation.x = Math.PI / 2; collar.add(c);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.024), M.steel); buckle.position.set(-0.05, 0, 0); collar.add(buckle);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.013, 14, 10), M.gold); bell.position.set(0.063, -0.004, 0); collar.add(bell); }
const steam = [];
{ const st = ctex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  for (let i = 0; i < 8; i++) { const sp = L1(new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0.2 }))); potG.add(sp); steam.push(sp); } }
// table + chairs + plate
box([-10.4, -9.2], [0.72, 0.76], [1.6, 2.4], M.cloth, { uv: 0.4 });
for (const [x, z] of [[-10.3, 1.7], [-9.3, 1.7], [-10.3, 2.3], [-9.3, 2.3]]) box([x - 0.03, x + 0.03], [0, 0.72], [z - 0.03, z + 0.03], M.wood, { uv: 0 });
function chair(x, z, rot) { const g = new THREE.Group(); box([-0.22, 0.22], [0.44, 0.48], [-0.22, 0.22], M.wood, { parent: g, uv: 0 }); for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box([a - 0.02, a + 0.02], [0, 0.44], [b - 0.02, b + 0.02], M.wood, { parent: g, uv: 0 }); box([-0.22, 0.22], [0.48, 0.95], [0.18, 0.22], M.wood, { parent: g, uv: 0 }); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g); }
chair(-9.8, 1.25, Math.PI); chair(-9.8, 2.75, 0);
{ const pl = S(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.05, 28), M.white)); pl.position.set(-9.8, 0.785, 1.85); scene.add(pl);
  const ps = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), M.soup); ps.rotation.x = -Math.PI / 2; ps.position.set(-9.8, 0.806, 1.85); scene.add(ps);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.17), M.steel); sp.position.set(-9.6, 0.768, 1.85); scene.add(sp); }
// pendant
const pendantShade = S(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 24, 1, true), toon(0x4f7a52, { side: THREE.DoubleSide }))); pendantShade.position.set(-9.8, 2.12, 1.95); scene.add(pendantShade);
box([-9.805, -9.795], [2.2, C1], [1.945, 1.955], M.black, { uv: 0 });
const pendantBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9b8 });
const pendantBulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), pendantBulbMat); pendantBulb.position.set(-9.8, 2.04, 1.95); scene.add(pendantBulb);
// fridge + clock
box([-8.5, -7.75], [0, 1.85], [-1.48, -0.8], M.enamel, { uv: 0 }); box([-7.75, -7.72], [0.95, 1.4], [-0.96, -0.92], M.steel, { uv: 0 }); box([-7.75, -7.72], [1.5, 1.75], [-0.96, -0.92], M.steel, { uv: 0 });
const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.16, 32), toon(0xffffff, { map: texClock })); clockFace.position.set(-10.2, 1.95, -1.488); scene.add(clockFace);
const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.167, 0.014, 8, 32), M.darkWood); clockRim.position.set(-10.2, 1.95, -1.485); scene.add(clockRim);
function clockHand(len, wd) { const g = new THREE.BoxGeometry(wd, len, 0.006); g.translate(0, len / 2 - 0.015, 0); const m = new THREE.Mesh(g, M.black); m.position.set(-10.2, 1.95, -1.478); scene.add(m); return m; }
const hHour = clockHand(0.08, 0.014), hMin = clockHand(0.12, 0.01), hSec = clockHand(0.13, 0.004);
hSec.material = toon(0xc0202a); hHour.rotation.z = -(8.78 / 12) * Math.PI * 2; hMin.rotation.z = -(47 / 60) * Math.PI * 2;

// ---------- bedroom furniture ----------
box([1.6, 3.8], [F2, F2 + 0.3], [0.95, 2.0], M.wood, { uv: 0 }); box([1.62, 3.78], [F2 + 0.3, F2 + 0.46], [0.98, 1.97], M.sheet, { uv: 0 });
box([1.95, 3.82], [F2 + 0.46, F2 + 0.55], [0.93, 2.0], M.plaid, { uv: 0.7 }); box([1.66, 1.98], [F2 + 0.46, F2 + 0.62], [1.12, 1.84], M.sheet, { uv: 0 });
box([1.5, 1.6], [F2, F2 + 1.0], [0.95, 2.0], M.darkWood, { uv: 0 });
box([1.0, 3.4], [F2 + 0.001, F2 + 0.012], [-1.4, 0.6], M.rug, { uv: 0 });
{ const rugT = M.rug.map; rugT.repeat.set(1, 1); }
box([3.7, 4.48], [F2 + 0.72, F2 + 0.76], [-2.45, -1.2], M.wood, { uv: 0 }); for (const [x, z] of [[3.75, -2.4], [4.42, -2.4], [3.75, -1.25], [4.42, -1.25]]) box([x - 0.025, x + 0.025], [F2, F2 + 0.72], [z - 0.025, z + 0.025], M.wood, { uv: 0 });
box([0.15, 1.05], [F2, F2 + 2.0], [-2.46, -1.9], M.darkWood, { uv: 0 }); box([0.59, 0.61], [F2 + 0.1, F2 + 1.9], [-1.9, -1.89], M.black, { uv: 0 });
const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.15, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd98a, side: THREE.DoubleSide })); lampShade.position.set(4.15, F2 + 1.03, -1.75); scene.add(lampShade);
box([4.14, 4.16], [F2 + 0.76, F2 + 0.96], [-1.76, -1.74], M.black, { uv: 0 });
for (let i = 0; i < 5; i++) box([3.78, 3.98], [F2 + 0.76, F2 + 0.79 + i * 0.03], [-2.4 + i * 0.01, -2.1 + i * 0.01], toon([0xb03a3a, 0x3a5aa0, 0xe0b040, 0x4a8a4a, 0x777777][i]), { uv: 0 });
{ const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.85), toon(0xffffff, { map: ctex(128, 180, (g) => { g.fillStyle = '#1a2440'; g.fillRect(0, 0, 128, 180); g.fillStyle = '#f2d870'; for (let i = 0; i < 30; i++) g.fillRect(R() * 128, R() * 110, 3, 3); g.beginPath(); g.arc(84, 54, 20, 0, 7); g.fill(); g.fillStyle = '#e04040'; g.beginPath(); g.moveTo(40, 168); g.lineTo(64, 90); g.lineTo(88, 168); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(2, 2, 124, 176); }) }));
  poster.position.set(2.4, F2 + 1.6, -2.49); scene.add(poster); }
{ const bw = S(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.08, 32, 1, true), toon(0xffffff, { map: texBowl, side: THREE.DoubleSide }))); bw.position.set(0.42, F2 + 0.04, -0.2); bw.rotation.y = 2.1; scene.add(bw);
  const bb = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), toon(0x7a4626)); bb.rotation.x = -Math.PI / 2; bb.position.set(0.42, F2 + 0.06, -0.2); scene.add(bb);
  const kib = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 6, 4), toon(0x6b3a1c), 50); const mm = new THREE.Matrix4();
  for (let i = 0; i < 50; i++) { const a = R() * 7, r = Math.sqrt(R()) * 0.09; mm.makeTranslation(0.42 + Math.cos(a) * r, F2 + 0.066 + R() * 0.012, -0.2 + Math.sin(a) * r); kib.setMatrixAt(i, mm); } scene.add(kib); }
// door
const door = new THREE.Group(); door.position.set(0.03, F2, 1.15); scene.add(door);
box([-0.022, 0.022], [0.04, 2.06], [-0.88, 0], M.door, { parent: door, uv: 0 });
box([0.022, 0.03], [0.3, 0.9], [-0.78, -0.12], M.door, { parent: door, uv: 0 }); box([0.022, 0.03], [1.1, 1.9], [-0.78, -0.12], M.door, { parent: door, uv: 0 });
box([0.03, 0.08], [1.0, 1.04], [-0.8, -0.72], M.gold, { parent: door, uv: 0 });
// hallway photos + sconce
[[-1.05, 0], [-2.0, 1], [-3.0, 2]].forEach(([x, k], i) => {
  const g = new THREE.Group(); g.position.set(x, 4.5 + (i === 1 ? 0.06 : 0), 0.02); scene.add(g);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.03), M.darkWood));
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.47), toon(0xffffff, { map: photoTex(k) })); ph.position.z = 0.017; g.add(ph);
  g.rotation.z = i === 2 ? 0.06 : 0;
});
{ const sh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); sh.position.set(-2.5, 5.05, 1.38); sh.rotation.x = Math.PI; scene.add(sh); }
// bedroom window: frame + sashes
box([4.42, 4.72], [3.85, 3.92], [-0.58, 0.78], M.frame, { uv: 0 }); box([4.45, 4.62], [5.18, 5.25], [-0.58, 0.78], M.frame, { uv: 0 });
box([4.45, 4.62], [3.9, 5.2], [-0.58, -0.48], M.frame, { uv: 0 }); box([4.45, 4.62], [3.9, 5.2], [0.68, 0.78], M.frame, { uv: 0 });
function sash(sign) {
  const g = new THREE.Group(); const Ls = 0.58; const zr = (a, b) => sign > 0 ? [a, b] : [-b, -a];
  box([-0.025, 0.025], [0, 1.28], zr(0, 0.05), M.frame, { parent: g, uv: 0 }); box([-0.025, 0.025], [0, 1.28], zr(Ls - 0.05, Ls), M.frame, { parent: g, uv: 0 });
  box([-0.025, 0.025], [0, 0.05], zr(0.05, Ls - 0.05), M.frame, { parent: g, uv: 0 }); box([-0.025, 0.025], [1.23, 1.28], zr(0.05, Ls - 0.05), M.frame, { parent: g, uv: 0 }); box([-0.02, 0.02], [0.62, 0.66], zr(0.05, Ls - 0.05), M.frame, { parent: g, uv: 0 });
  const gl = L1(new THREE.Mesh(new THREE.PlaneGeometry(Ls - 0.1, 1.18), M.glass)); gl.rotation.y = Math.PI / 2; gl.position.set(0, 0.64, sign * Ls / 2); g.add(gl);
  const dr = L1(new THREE.Mesh(new THREE.PlaneGeometry(Ls - 0.1, 1.18), M.drops)); dr.rotation.y = -Math.PI / 2; dr.position.set(0.004, 0.64, sign * Ls / 2); g.add(dr);
  scene.add(g); return g;
}
const sashA = sash(1); sashA.position.set(4.55, 3.92, -0.48);
const sashB = sash(-1); sashB.position.set(4.55, 3.92, 0.68);
// curtains in the bedroom
{ const cm = toon(0x6f86b8); for (const z of [-0.85, 1.05]) box([4.3, 4.4], [3.75, 5.4], [z - 0.22, z + 0.22], cm, { uv: 0 }); box([4.36, 4.42], [5.42, 5.46], [-1.2, 1.4], M.darkWood, { uv: 0 }); }

// ---------- exterior ----------
{ const ew = (yr, zr) => { const g = new THREE.BoxGeometry(0.15, yr[1] - yr[0], zr[1] - zr[0]); g.translate(4.575, (yr[0] + yr[1]) / 2, (zr[0] + zr[1]) / 2); worldUV(g, 1); scene.add(S(new THREE.Mesh(g, M.siding))); };
  ew([0, 2.85], [-4, 4.5]); ew([2.85, 6.2], [-4, -2.62]); ew([2.85, 6.2], [2.12, 4.5]); ew([5.75, 6.2], [-2.62, 2.12]); ew([2.85, 2.999], [-2.62, 2.12]);
  box([4.66, 4.72], [0.9, 2.1], [-1.5, -0.3], toon(0x2a3550), { uv: 0 }); box([4.66, 4.76], [0.85, 0.9], [-1.56, -0.24], M.frame, { uv: 0 });
  const roof = S(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 9), toon(0x5a3a32))); roof.position.set(4.95, 6.45, 0.25); roof.rotation.z = -0.5; scene.add(roof);
  box([4.65, 4.85], [6.1, 6.25], [-4, 4.5], M.darkWood, { uv: 0 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M.grass); gr.rotation.x = -Math.PI / 2; gr.position.set(34.75, 0, 0); gr.receiveShadow = true; scene.add(gr);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 80), M.road); road.rotation.x = -Math.PI / 2; road.position.set(30, 0.03, 0); road.receiveShadow = true; scene.add(road);
  const drive = new THREE.Mesh(new THREE.PlaneGeometry(22, 3), M.road); drive.rotation.x = -Math.PI / 2; drive.position.set(16, 0.06, -2.2); drive.receiveShadow = true; scene.add(drive);
  const br = mulberry32(5);
  for (let i = 0; i < 40; i++) {
    const x = 5.0 + br() * 2.6, z = -2.2 + br() * 4.6, s = 0.3 + br() * 0.4;
    if (Math.hypot(x - 6.15, z - 0.2) < 0.5 || Math.hypot(x - 6.35, z - 1.0) < 0.6 || (Math.abs(x - 6.2) < 0.4 && z > 0.1 && z < 1.1)) continue;
    const camP = new THREE.Vector3(6.15, 0.42, 0.2), farOK = (p, r) => p.distanceTo(camP) - r > 0.3;
    const mat = br() < 0.5 ? M.bush : M.bush2;
    const m = S(new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), mat)); m.position.set(x, s * 0.7, z); m.scale.y = 0.85; if (farOK(m.position, s)) scene.add(m);
    for (let k = 0; k < 3; k++) { const b = S(new THREE.Mesh(new THREE.SphereGeometry(s * 0.6, 14, 10), mat)); b.position.set(x + (br() - 0.5) * s, s * (0.9 + br() * 0.4), z + (br() - 0.5) * s); if (farOK(b.position, s * 0.6)) scene.add(b); }
  }
  for (let i = 0; i < 12; i++) { const x = 15 + br() * 12, z = -16 + br() * 32; const t = new THREE.Mesh(new THREE.ConeGeometry(1.3 + br(), 5 + br() * 3, 9), toon(0x1f3a26)); t.position.set(x, 2.5, z); scene.add(t); }
  for (let i = 0; i < 30; i++) box([13.9, 14], [0, 1.1], [-15 + i * 1.0, -14.94 + i * 1.0], M.wood, { uv: 0, shadow: false });
  box([13.9, 14.0], [0.7, 0.78], [-15, 15], M.wood, { uv: 0, shadow: false });
  const sky = L1(new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ map: texSky, fog: false }))); sky.position.set(45, 20, 0); sky.rotation.y = -Math.PI / 2; scene.add(sky);
  const sky2 = L1(new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ map: texSky }))); sky2.position.set(-11, 4, 30); sky2.rotation.y = Math.PI; scene.add(sky2);
}
const fgLeaves = new THREE.Group(); scene.add(fgLeaves);
{ const br = mulberry32(9); for (let i = 0; i < 14; i++) { const a = br() * Math.PI * 2; if (Math.sin(a) > 0.3) continue; const r = 0.35 + br() * 0.3; const m = new THREE.Mesh(new THREE.SphereGeometry(0.1 + br() * 0.08, 12, 8), br() < 0.5 ? M.bush : M.bush2); m.position.set(6.15 + Math.cos(a) * r, 0.28 + br() * 0.15, 0.2 + Math.sin(a) * r); m.scale.set(1.5, 0.6, 1.2); fgLeaves.add(m); } }
// car
const car = new THREE.Group(); scene.add(car);
{ box([-2.2, 2.2], [0.3, 0.95], [-0.9, 0.9], toon(0x8a2a2a), { parent: car, uv: 0 }); box([-1.2, 1.0], [0.95, 1.4], [-0.82, 0.82], toon(0x2a3040), { parent: car, uv: 0 });
  for (const z of [-0.65, 0.65]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfffbe8 })); l.position.set(-2.22, 0.7, z); car.add(l); } }
const carSpot = new THREE.SpotLight(0xfff2d0, 0, 60, 0.3, 0.4, 1.0); carSpot.castShadow = true; carSpot.shadow.mapSize.set(1024, 1024); carSpot.shadow.bias = -0.001; carSpot.shadow.normalBias = 0.03; scene.add(carSpot, carSpot.target);

// ---------- rain ----------
function makeRain(n, [x0, x1], [y0, y1], [z0, z1], seed, opacity) {
  const r = mulberry32(seed); const pos = new Float32Array(n * 6); const base = [];
  while (base.length < n) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); const ph = r(), ln = 0.2 + r() * 0.2; if (Math.hypot(x - 6.15, z - 0.2) < 0.9 || Math.hypot(x - 4.4, z - 0.15) < 0.6) continue; base.push([x, z, ph, ln]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = L1(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaec4ea, transparent: true, opacity }))); mesh.frustumCulled = false; scene.add(mesh);
  return { mesh, update(t) { const H2 = y1 - y0; for (let i = 0; i < n; i++) { const [x, z, ph, len] = base[i]; const y = y1 - (((t * 9 + ph * H2) % H2) + H2) % H2; const o = i * 6; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = x - 0.04; pos[o + 4] = y - len; pos[o + 5] = z + 0.02; } g.attributes.position.needsUpdate = true; } };
}
const rainE = makeRain(4000, [4.8, 12], [0, 7.5], [-5, 5], 21, 0.4);
const rainK = makeRain(600, [-12, -8], [0, 3], [3.15, 6], 22, 0.35);

// ---------- lights (toon: strong ambient, few keys) ----------
const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x6a5a50, 1.4); scene.add(hemi);
const moonSpot = new THREE.SpotLight(0x9fb4ff, 60, 30, 0.5, 0.5, 1.2); moonSpot.position.set(8, 6.0, 0.2); moonSpot.target.position.set(0.9, 3.0, 0.1);
moonSpot.castShadow = true; moonSpot.shadow.mapSize.set(1024, 1024); moonSpot.shadow.bias = -0.001; moonSpot.shadow.normalBias = 0.03; scene.add(moonSpot, moonSpot.target);
const deskLamp = new THREE.PointLight(0xffc27a, 6, 8, 1.2); deskLamp.position.set(4.15, F2 + 0.95, -1.75); scene.add(deskLamp);
const sconce = new THREE.PointLight(0xffd08a, 4, 6, 1.2); sconce.position.set(-2.5, 4.95, 1.2); scene.add(sconce);
const hallSpill = new THREE.PointLight(0xffc080, 3, 6, 1.2); hallSpill.position.set(-4.6, 3.4, 0.7); scene.add(hallSpill);
const stairMoon = new THREE.PointLight(0x7f9cff, 0, 9, 1.0); stairMoon.position.set(-5.6, 5.2, 2.0); scene.add(stairMoon);
const kGlow = new THREE.PointLight(0xffc888, 5, 9, 1.2); kGlow.position.set(-8.6, 2.2, 1.0); scene.add(kGlow);
const pendant = new THREE.SpotLight(0xffd6a0, 40, 9, 1.05, 0.5, 1.2); pendant.position.set(-9.8, 2.0, 1.95); pendant.target.position.set(-9.8, 0, 1.6);
pendant.castShadow = true; pendant.shadow.mapSize.set(1536, 1536); pendant.shadow.bias = -0.0008; pendant.shadow.normalBias = 0.03; scene.add(pendant, pendant.target);
const pendantFill = new THREE.PointLight(0xffd090, 3, 8, 1.2); pendantFill.position.set(-9.8, 1.9, 1.5); scene.add(pendantFill);
const hoodLight = new THREE.PointLight(0xffe6b0, 2, 3, 1.2); hoodLight.position.set(-11.72, 1.75, 0.75); scene.add(hoodLight);
const flameLight = new THREE.SpotLight(0x4a74ff, 0, 9, 1.3, 0.4, 1.0); flameLight.position.set(-11.45, 0.98, 0.62); flameLight.target.position.set(-10.4, 2.6, 0.9);
flameLight.castShadow = true; flameLight.shadow.mapSize.set(1536, 1536); flameLight.shadow.bias = -0.001; flameLight.shadow.normalBias = 0.03; scene.add(flameLight, flameLight.target);
const extMoon = new THREE.DirectionalLight(0x9fb2ff, 0); extMoon.position.set(20, 25, -6); extMoon.target.position.set(5, 0, 0); scene.add(extMoon, extMoon.target);
const catFill = new THREE.PointLight(0xa8b8ff, 0, 3, 1.2); catFill.position.set(6.7, 1.0, 1.5); scene.add(catFill);
const phoneLight = new THREE.PointLight(0xb8ccff, 0, 1.2, 1.5); camera.add(phoneLight);

// ================= TOON CHARACTER (mom / creature) =================
const SK = 0xf1c4a0;
const FM = { skin: toon(SK), hair: toon(0x4a2a1c), sweater: toon(0x9a5f74), skirt: toon(0x34406a), apron: toon(0xffffff, { map: texApron }), legs: toon(0x4a3a40), shoe: toon(0x7a3030),
  eyeW: toon(0xffffff, { emissive: 0x404040 }), pupil: new THREE.MeshBasicMaterial({ color: 0x0a0a0a }), mouth: new THREE.MeshBasicMaterial({ color: 0x120406, side: THREE.DoubleSide }), teeth: toon(0xffffff, { map: texTeeth, side: THREE.DoubleSide, emissive: 0x202020 }), nail: toon(0x2a2224), brow: toon(0x3a2218) };
const cap = (r, len, mat, seg = 14) => { const g = new THREE.CapsuleGeometry(r, len, 6, seg); g.translate(0, -len / 2, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; };
const unitCap = (r, mat) => cap(r, 1, mat); // scaled in y later
function makeArm(sleeve) {
  const shoulder = new THREE.Group(); const upper = cap(0.052, 1, sleeve); shoulder.add(upper);
  const elbow = new THREE.Group(); shoulder.add(elbow); const ej = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), sleeve); elbow.add(ej);
  const fore = cap(0.047, 1, sleeve); elbow.add(fore);
  const wrist = new THREE.Group(); elbow.add(wrist);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), FM.skin); palm.scale.set(0.048, 0.055, 0.026); palm.position.y = -0.045; palm.castShadow = true; wrist.add(palm);
  const fingers = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4; const fg = new THREE.Group();
    if (thumb) { fg.position.set(0.04, -0.035, 0.012); fg.rotation.z = 0.8; } else fg.position.set(-0.03 + 0.02 * i, -0.088, 0);
    const f1 = cap(0.0115, 1, FM.skin, 8); fg.add(f1); const k = new THREE.Group(); fg.add(k); const f2 = cap(0.0105, 1, FM.skin, 8); k.add(f2);
    const nail = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.03, 6), FM.nail); nail.rotation.x = Math.PI; k.add(nail);
    wrist.add(fg); fingers.push({ fg, f1, k, f2, nail, thumb });
  }
  return {
    shoulder, elbow, wrist,
    set({ up = 0.27, fo = 0.25, fi = 0.06, sx = 0, sy = 0, sz = 0, el = 0, wx = 0, wz = 0, curl = 0.25, spread = 0, claw = 0 }) {
      upper.scale.y = up; elbow.position.y = -up; fore.scale.y = fo; wrist.position.y = -fo;
      shoulder.rotation.set(sx, sy, sz); elbow.rotation.x = el; wrist.rotation.set(wx, 0, wz);
      for (const f of fingers) { const Lf = f.thumb ? fi * 0.7 : fi; f.f1.scale.y = Lf * 0.55; f.k.position.y = -Lf * 0.55; f.f2.scale.y = Lf * 0.45; f.nail.visible = claw > 0.05; f.nail.position.y = -Lf * 0.45 - 0.01; f.nail.scale.setScalar(0.5 + claw); f.k.rotation.x = curl; if (!f.thumb) { f.fg.rotation.x = curl * 0.6; f.fg.rotation.z = f.fg.position.x * spread * 10; } }
    },
  };
}
function makeFigure() {
  const root = new THREE.Group(); scene.add(root);
  const hips = new THREE.Group(); root.add(hips);
  const legs = [-1, 1].map(s => { const l = cap(0.055, 1, FM.legs); l.position.x = s * 0.08; hips.add(l); const sh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), FM.shoe); sh.scale.set(0.06, 0.045, 0.11); sh.castShadow = true; hips.add(sh); return { l, sh }; });
  const skirt = S(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.3, 0.62, 30, 1, true), toon(0x34406a, { side: THREE.DoubleSide }))); skirt.position.y = -0.27; hips.add(skirt);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 30), FM.skirt); hem.rotation.x = Math.PI / 2; hem.position.y = -0.58; hips.add(hem);
  const apronL = S(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.31, 0.5, 20, 1, true, -0.75, 1.5), toon(0xffffff, { map: texApron, side: THREE.DoubleSide }))); apronL.position.y = -0.24; apronL.scale.set(1.03, 1, 1.03); hips.add(apronL);
  const spine = new THREE.Group(); hips.add(spine);
  const torso = S(new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.155, 0], [0.135, 0.18], [0.155, 0.4], [0.17, 0.6], [0.155, 0.86], [0.08, 0.98], [0.0, 1.0]].map(([r, y]) => new THREE.Vector2(r, y)), 28), FM.sweater)); torso.scale.z = 0.74; spine.add(torso);
  const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 1, 20, 1, true, -0.5, 1.0), toon(0xffffff, { map: texApron, side: THREE.DoubleSide })); bib.scale.z = 0.8; spine.add(bib);
  const top = new THREE.Group(); spine.add(top);
  const neckG = new THREE.Group(); top.add(neckG);
  const neck = new THREE.Mesh((() => { const g = new THREE.CylinderGeometry(0.045, 0.05, 1, 14); g.translate(0, 0.5, 0); return g; })(), FM.skin); neck.castShadow = true; neckG.add(neck);
  const headG = new THREE.Group(); headG.rotation.order = 'YXZ'; neckG.add(headG);
  const HS = [0.118, 0.13, 0.115], HC = [0, 0.12, 0.01];
  const head = S(new THREE.Mesh(new THREE.SphereGeometry(1, 36, 26), FM.skin)); head.scale.set(...HS); head.position.set(...HC); headG.add(head);
  const onHead = (az, el, r = 1.0) => new THREE.Vector3(Math.sin(az) * Math.cos(el) * HS[0] * r + HC[0], Math.sin(el) * HS[1] * r + HC[1], Math.cos(az) * Math.cos(el) * HS[2] * r + HC[2]);
  // hair: cap + volume lumps + bun
  const hairCap = S(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.42), FM.hair)); hairCap.scale.set(HS[0] * 1.09, HS[1] * 1.08, HS[2] * 1.12); hairCap.position.set(0, HC[1] + 0.006, -0.004); headG.add(hairCap);
  const hairBack = S(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18, Math.PI * 1.05, Math.PI * 0.9, 0, Math.PI * 0.7), FM.hair)); hairBack.scale.set(HS[0] * 1.1, HS[1] * 1.07, HS[2] * 1.1); hairBack.position.set(0, HC[1], -0.004); headG.add(hairBack);
  for (const [az, el, r] of [[1.4, 0.3, 0.045], [-1.4, 0.3, 0.045], [1.9, 0.05, 0.05], [-1.9, 0.05, 0.05], [2.6, 0.25, 0.055], [-2.6, 0.25, 0.055], [3.14, 0.35, 0.06]]) { const lump = S(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), FM.hair)); lump.position.copy(onHead(az, el, 1.02)); headG.add(lump); }
  const bun = S(new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), FM.hair)); bun.position.set(0, HC[1] + 0.1, -0.095); headG.add(bun);
  // face: big cartoon eyes, brows, nose, mouth
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), FM.eyeW.clone()); e.scale.set(0.033, 0.04, 0.018); e.position.copy(onHead(s * 0.33, 0.12, 0.96)); e.lookAt(e.position.clone().sub(new THREE.Vector3(...HC)).multiplyScalar(3).add(new THREE.Vector3(...HC))); headG.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 12, 8), FM.pupil); p.scale.z = 0.5; p.position.copy(onHead(s * 0.3, 0.1, 1.105)); headG.add(p);
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.04, 3, 6), FM.brow); br.rotation.z = Math.PI / 2 + s * 0.12; br.position.copy(onHead(s * 0.33, 0.38, 1.02)); br.rotation.y = s * 0.33; headG.add(br);
    return { e, p, br, s };
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), FM.skin); nose.scale.set(1, 1.1, 0.9); nose.position.copy(onHead(0, -0.08, 1.03)); headG.add(nose);
  const mouth = new THREE.Mesh(new THREE.BufferGeometry(), FM.mouth); headG.add(mouth);
  const teethU = new THREE.Mesh(new THREE.BufferGeometry(), FM.teeth); headG.add(teethU);
  const teethD = new THREE.Mesh(new THREE.BufferGeometry(), FM.teeth); headG.add(teethD);
  const NS = 32;
  const strip = (mesh, A, B) => { const pos = new Float32Array((NS + 1) * 6), uv = new Float32Array((NS + 1) * 4), idx = [];
    for (let i = 0; i <= NS; i++) { const s = i / NS * 2 - 1, a = A(s), b = B(s); pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); uv.set([i / NS, 1, i / NS, 0], i * 4); if (i < NS) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh.geometry.dispose(); mesh.geometry = g; };
  let lastSmile = -1;
  function buildMouth(sm) {
    if (Math.abs(sm - lastSmile) < 0.004) return; lastSmile = sm;
    const span = 0.22 + 0.78 * sm, kU = 0.03 + 0.2 * sm, base = -0.36, open = 0.025 + 0.15 * clamp(sm - 0.15, 0, 1.2);
    const eU = (s) => base + kU * s * s, eL = (s) => base + kU * s * s - open * Math.pow(1 - s * s, 0.7);
    const th = (s) => Math.min(0.05, open * 0.4) * Math.pow(1 - s * s, 0.3);
    strip(mouth, s => onHead(s * span, eU(s), 1.004), s => onHead(s * span, eL(s), 1.004));
    strip(teethU, s => onHead(s * span * 0.95, eU(s) - 0.005, 1.009), s => onHead(s * span * 0.95, eU(s) - th(s), 1.009));
    strip(teethD, s => onHead(s * span * 0.88, eL(s) + 0.005, 1.009), s => onHead(s * span * 0.88, eL(s) + th(s) * 0.8, 1.009));
    teethU.visible = teethD.visible = sm > 0.3;
  }
  const armL = makeArm(FM.sweater), armR = makeArm(FM.sweater);
  armL.shoulder.position.set(0.19, -0.05, 0); armR.shoulder.position.set(-0.19, -0.05, 0); top.add(armL.shoulder, armR.shoulder);
  const ladle = new THREE.Group(); armR.wrist.add(ladle);
  { const hd = cap(0.008, 0.36, M.steel, 8); hd.position.y = -0.04; ladle.add(hd); const bw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.steel); bw.position.y = -0.41; ladle.add(bw); }
  const P0 = { legL: 0.8, torsoL: 0.5, neckL: 0.07, neckBend: 0, spine: 0, spineRoll: 0, headYaw: 0, headPitch: 0, headRoll: 0, smile: 0, eyeDark: 0, monster: 0, look: [0, 0], up: 0.27, fo: 0.25, fi: 0.06, claw: 0 };
  const skinCol = new THREE.Color(SK), monsterCol = new THREE.Color(0xd9d4cc);
  function pose(P, aL, aR) {
    P = { ...P0, ...P };
    hips.position.y = P.legL;
    for (const { l, sh } of legs) { l.scale.y = P.legL - 0.06; sh.position.set(l.position.x, -P.legL + 0.04, 0.04); }
    spine.rotation.set(P.spine, 0, P.spineRoll);
    torso.scale.y = P.torsoL; bib.scale.y = P.torsoL * 0.42; bib.position.y = P.torsoL * 0.4;
    top.position.y = P.torsoL - 0.02;
    neckG.rotation.x = P.neckBend; neck.scale.y = P.neckL; headG.position.y = P.neckL;
    headG.rotation.set(P.headPitch, P.headYaw, P.headRoll);
    buildMouth(clamp(P.smile, 0, 1.4));
    for (const { e, p, s } of eyes) { e.material.color.setScalar(lerp(1, 0.03, P.eyeDark)); e.material.emissive.setScalar(lerp(0.25, 0, P.eyeDark)); p.visible = P.eyeDark < 0.6; p.position.copy(onHead(s * 0.3 + P.look[0], 0.1 + P.look[1], 1.105)); e.scale.set(0.033 * (1 + 0.15 * P.eyeDark), 0.04 * (1 + 0.25 * P.eyeDark), 0.018); }
    FM.skin.color.copy(skinCol).lerp(monsterCol, P.monster);
    armL.set({ up: P.up, fo: P.fo, fi: P.fi, claw: P.claw, ...aL }); armR.set({ up: P.up, fo: P.fo, fi: P.fi, claw: P.claw, ...aR });
  }
  return { root, pose, ladle };
}
const mom = makeFigure();
const setFacing = (obj, yawDeg) => { obj.rotation.y = (90 + yawDeg) * D; };
const grabArm = makeArm(FM.sweater); grabArm.shoulder.rotation.order = 'YXZ'; scene.add(grabArm.shoulder);
const doorFingers = new THREE.Group(); scene.add(doorFingers);
const dFing = [];
for (let i = 0; i < 4; i++) { const fg = new THREE.Group(); const a = cap(0.013, 0.2, FM.skin, 8); fg.add(a); const k = new THREE.Group(); k.position.y = -0.2; fg.add(k); const b = cap(0.011, 0.16, FM.skin, 8); k.add(b); const n = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.035, 6), FM.nail); n.rotation.x = Math.PI; n.position.y = -0.17; k.add(n); doorFingers.add(fg); dFing.push({ fg, k }); }

// ================= CAT (toon) =================
const cat = new THREE.Group(); scene.add(cat);
const catParts = {};
{ const fur = toon(0xe0892e), dark = toon(0xb8621c), white = toon(0xfff4e8);
  const body = S(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.18, 6, 14), fur)); body.rotation.x = Math.PI / 2; body.position.y = 0.16; cat.add(body); catParts.body = body;
  const head = new THREE.Group(); head.position.set(0, 0.25, 0.17); cat.add(head); catParts.head = head;
  const hd = S(new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), fur)); hd.scale.set(1.08, 0.94, 0.95); head.add(hd);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.06, 8), fur); ear.position.set(s * 0.04, 0.062, -0.005); ear.rotation.z = -s * 0.3; head.add(ear); catParts['ear' + s] = ear;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xe9f070 })); eye.scale.set(0.02, 0.024, 0.01); eye.position.set(s * 0.028, 0.012, 0.062); head.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), FM.pupil); pup.scale.set(0.005, 0.017, 0.006); pup.position.set(s * 0.028, 0.012, 0.07); head.add(pup); }
  const muz = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), white); muz.scale.set(1.2, 0.8, 0.8); muz.position.set(0, -0.022, 0.055); head.add(muz);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), toon(0xd86a7a)); nose.position.set(0, -0.008, 0.078); head.add(nose);
  const mo = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), FM.mouth); mo.position.set(0, -0.04, 0.066); mo.scale.set(1, 0.2, 0.5); head.add(mo); catParts.mouth = mo;
  for (const [x, z] of [[-0.045, 0.1], [0.045, 0.1], [-0.045, -0.1], [0.045, -0.1]]) { const l = cap(0.02, 0.12, fur); l.position.set(x, 0.14, z); cat.add(l); }
  const tail = S(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.18, -0.16), new THREE.Vector3(0.03, 0.3, -0.24), new THREE.Vector3(0.0, 0.42, -0.22), new THREE.Vector3(-0.03, 0.47, -0.17)]), 16, 0.017, 8), dark)); cat.add(tail); catParts.tail = tail;
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.025), dark); st.position.set(0, 0.235, 0.05 - i * 0.06); cat.add(st); } }

// ================= FIRST-PERSON HANDS + PHONE =================
const sleeveMat = toon(0x3f6b4a), handSkin = toon(0xdc9f78);
function fpHand(side) {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.32, 6, 14), sleeveMat); arm.rotation.x = Math.PI / 2; arm.position.z = 0.22; g.add(arm);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), handSkin); palm.scale.set(0.045, 0.02, 0.055); palm.position.z = -0.02; g.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.05, 4, 8), handSkin); f.rotation.x = Math.PI / 2; f.position.set(-0.03 + i * 0.02, 0, -0.085); g.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), handSkin); th.rotation.set(Math.PI / 2, 0, side * 0.9); th.position.set(side * 0.048, 0.004, -0.035); g.add(th);
  g.visible = false; camera.add(g); return g;
}
const handR = fpHand(-1), handL = fpHand(1);
const phone = new THREE.Group(); camera.add(phone); phone.visible = false;
{ const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.158, 0.009), toon(0x22252c)); phone.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.071, 0.148), new THREE.MeshBasicMaterial({ map: texPhone })); scr.position.z = 0.0047; phone.add(scr);
  for (const s of [-1, 1]) {
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), handSkin); palm.scale.set(0.03, 0.05, 0.022); palm.position.set(s * 0.05, -0.04, -0.012); phone.add(palm);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.035, 4, 8), handSkin); th.position.set(s * 0.034, -0.03, 0.008); th.rotation.z = -s * 0.5; phone.add(th);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.02, 4, 8), handSkin); f.rotation.z = Math.PI / 2; f.position.set(s * 0.046, 0.02 - i * 0.024, -0.008); phone.add(f); }
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.3, 6, 12), sleeveMat); arm.position.set(s * 0.085, -0.22, -0.05); arm.rotation.set(-0.5, 0, s * 0.3); phone.add(arm);
  } }

// ================= CAMERA PATH =================
// [t, x, y, z, yaw, pitch, roll, fov, bob]   yaw: 0=+x, 90=-z, 180=-x, 270=+z ; fov = vertical fov before fisheye
const K = [
  [0, 2.4, 3.95, 1.3, 32, 4, 0, 100, 0],
  [2.0, 2.4, 3.95, 1.3, 30, 4, 0, 100, 0],
  [3.4, 2.4, 3.95, 1.3, 70, 0, 0, 100, 0],
  [4.6, 2.35, 3.98, 1.28, 120, -4, 0, 100, 0],
  [5.8, 2.1, 4.4, 1.05, 150, -14, 0, 100, 0.4],
  [7.0, 1.2, 4.4, 0.62, 136, -42, 0, 96, 0.7],
  [8.3, 1.05, 4.4, 0.55, 131, -52, 0, 84, 0.05],
  [9.3, 0.55, 4.4, 0.7, 176, -6, 0, 100, 0.7],
  [10.3, -0.4, 4.4, 0.7, 180, -1, 0, 100, 0.8],
  [11.8, -1.3, 4.4, 0.75, 181, -1, 0, 100, 0.8],
  [13.1, -1.95, 4.4, 0.8, 148, 1, 0, 98, 0.6],
  [14.4, -2.45, 4.4, 0.85, 118, 0, 0, 84, 0.2],
  [15.2, -2.8, 4.4, 0.8, 150, -6, 0, 96, 0.5],
  [16.0, -3.5, 4.4, 0.72, 180, -18, 0, 100, 0.6],
  [20.0, -5.6, 3.07, 0.72, 180, -12, 0, 100, 0.5],
  [24.0, -7.6, 1.42, 0.75, 181, -6, 0, 100, 0.5],
  [25.9, -8.5, 1.42, 1.15, 172, -6, 0, 100, 0.6],
  [27.4, -9.35, 1.42, 1.6, 162, -6, 0, 98, 0.2],
  [31.0, -9.45, 1.42, 1.62, 160, -5, 0, 96, 0],
  [36.8, -9.5, 1.42, 1.62, 159, -4, 0, 90, 0],
  [40.6, -9.55, 1.42, 1.62, 159, -4, 0, 82, 0],
  [43.0, -10.4, 1.42, 1.5, 150, -16, 0, 92, 0.5],
  [45.0, -11.05, 1.42, 1.18, 145, -30, 0, 90, 0.3],
  [47.0, -11.2, 1.41, 1.02, 150, -40, 0, 76, 0.05],
  [50.8, -11.27, 1.4, 0.96, 152, -44, 0, 64, 0],
  [52.3, -11.27, 1.4, 0.96, 152, -44, 0, 64, 0],
  [52.8, -10.45, 1.42, 1.85, 140, -8, 0, 98, 0],
  [54.0, -10.4, 1.42, 1.95, 128, 2, 0, 96, 0],
  [57.2, -10.4, 1.42, 1.95, 127, 0, 0, 96, 0],
  [58.2, -10.4, 1.42, 1.95, 127, -14, 0, 96, 0],
  [62.6, -10.4, 1.42, 1.95, 127, -14, 0, 96, 0],
  [64.0, -10.4, 1.42, 1.95, 127, 3, 0, 92, 0],
  [68.2, -10.4, 1.42, 1.95, 127, 4, 0, 74, 0],
  [69.0, -9.75, 1.42, 1.45, 150, 6, 0, 90, 0.3],
  [72.6, -9.7, 1.42, 1.35, 153, 7, 0, 90, 0],
  [76.0, -9.3, 1.42, 1.15, 162, 14, 0, 98, 0.15],
  [81.2, -8.95, 1.42, 1.0, 168, 22, 0, 100, 0],
  [82.0, -8.6, 1.42, 0.85, 60, 8, 0, 100, 1.2],
  [82.6, -7.7, 1.52, 0.75, 4, 12, 0, 100, 1.6],
  [83.9, -6.0, 2.77, 0.7, 2, 14, 0, 100, 1.6],
  [84.45, -5.6, 3.07, 0.7, -28, 8, 0, 100, 0.8],
  [84.85, -5.25, 3.18, 0.45, -12, 4, -8, 100, 1.4],
  [85.6, -4.6, 3.9, 0.7, 0, 10, 0, 100, 1.6],
  [86.4, -3.6, 4.4, 0.7, 0, 0, 0, 100, 1.6],
  [87.9, -0.4, 4.4, 0.7, 0, 0, 0, 100, 1.6],
  [88.4, 0.8, 4.4, 0.8, 40, 0, 0, 100, 1.1],
  [89.15, 0.78, 4.4, 0.75, 180, -4, 0, 100, 0.4],
  [89.8, 0.72, 4.4, 0.75, 180, -4, 0, 100, 0],
  [91.6, 1.5, 4.4, 0.75, 180, -6, 0, 100, 0.2],
  [92.4, 1.5, 4.4, 0.75, 180, -8, 0, 100, 0],
  [93.6, 1.5, 4.4, 0.75, 180, -38, 0, 94, 0],
  [97.8, 1.5, 4.4, 0.75, 180, -40, 0, 86, 0],
  [98.8, 1.5, 4.4, 0.75, 180, -10, 0, 100, 0],
  [100.2, 2.2, 4.4, 0.45, 20, 0, 0, 100, 0.7],
  [101.0, 3.7, 4.4, 0.15, 2, -2, 0, 100, 0.6],
  [101.8, 3.78, 4.4, 0.15, 0, -6, 0, 100, 0],
  [102.1, 3.78, 4.4, 0.15, 0, -6, 0, 100, 0],
  [102.7, 3.78, 4.4, 0.15, 186, 4, 0, 96, 0],
  [103.3, 3.78, 4.4, 0.15, 187, 5, 0, 78, 0],
  [103.85, 3.85, 4.4, 0.15, 360, -12, 0, 100, 0],
  [104.3, 4.3, 4.7, 0.13, 360, -38, 0, 100, 0],
  [105.2, 5.9, 0.6, 0.1, 360, -78, 0, 100, 0],
  [107.4, 6.15, 0.42, 0.2, 177, 66, 6, 60, 0],
  [112.2, 6.15, 0.42, 0.2, 177, 68, 6, 48, 0],
  [113.8, 6.15, 0.42, 0.2, 275, -8, 3, 94, 0],
  [114.8, 6.15, 0.42, 0.2, 276, -9, 3, 90, 0],
  [116.4, 6.15, 0.42, 0.2, 177, 62, 5, 84, 0],
  [120.8, 6.15, 0.42, 0.2, 177, 63, 5, 84, 0],
];
const KT = K.map(k => k[0]);
const chan = (c) => {
  const ys = K.map(k => k[c]), n = ys.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (KT[i + 1] - KT[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (KT[i + 1] - KT[i - 1])) / ((2 * KT[i + 1] - KT[i] - KT[i - 1]) / d[i - 1] + (KT[i + 1] + KT[i] - 2 * KT[i - 1]) / d[i]);
  return (t) => { if (t <= KT[0]) return ys[0]; if (t >= KT[n - 1]) return ys[n - 1]; let i = 0; while (KT[i + 1] < t) i++; const hh = KT[i + 1] - KT[i], u = (t - KT[i]) / hh, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * hh * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * hh * m[i + 1]; };
};
const C = [1, 2, 3, 4, 5, 6, 7, 8].map(chan);
const IMPACTS = [[52.4, 0.4], [72.6, 0.6], [89.6, 0.7], [90.4, 0.5], [90.8, 0.4], [102.1, 0.7], [105.16, 1.0]];
function cameraAt(t) {
  let x = C[0](t), y = C[1](t), z = C[2](t), yaw = C[3](t), pitch = C[4](t), roll = C[5](t), fov = C[6](t), bob = C[7](t);
  if (t > 104.3 && t < 105.2) { const u = (t - 104.3) / 0.9, tau = t - 104.3; x = lerp(4.3, 5.9, u); y = 4.7 + 0.9 * tau - 6.3 * tau * tau; z = lerp(0.13, 0.1, u); pitch = lerp(-38, -78, smooth(u)); roll = 8 * smooth(u); }
  const run = (t > 81.8 && t < 88.6) || (t > 99.4 && t < 101.0);
  const ph = t * (run ? 3.0 : 1.8) * Math.PI;
  y += bob * (0.018 * Math.abs(Math.sin(ph)) - 0.009); roll += bob * 0.5 * Math.sin(ph);
  // gentle handheld; a little more when scared
  const fear = 0.25 + 0.5 * win(t, 52.3, 58, 0.5) + 0.8 * win(t, 72.6, 82, 0.4) + 0.5 * win(t, 89.5, 104.3, 0.4) + 0.3 * win(t, 107.4, 116.5, 1);
  yaw += fbm1(t * 0.3, 1) * 0.8 * fear; pitch += fbm1(t * 0.27, 2) * 0.5 * fear; roll += fbm1(t * 0.22, 3) * 0.4 * fear;
  for (const [ti, s] of IMPACTS) if (t >= ti && t < ti + 0.8) { const e = Math.exp(-(t - ti) * 9) * s; pitch += Math.sin((t - ti) * 40) * 1.4 * e; yaw += Math.sin((t - ti) * 33 + 1) * 0.9 * e; }
  camera.position.set(x, y, z);
  camera.rotation.set(pitch * D, (yaw - 90) * D, roll * D);
  camera.fov = fov; camera.updateProjectionMatrix();
}

// ================= TIMELINE =================
const CRACKS = [73.4, 73.9, 74.5, 75.1, 75.6, 76.3, 76.9, 77.5, 78.2, 78.8, 79.6, 80.3];
const transform = (t) => { let p = 0; for (const c of CRACKS) p += easeOutBack((t - c) / 0.25) / CRACKS.length; return clamp(p, 0, 1.03); };
function lightning(t) { let v = 0; for (const [ti, s] of [[1.25, 1], [1.45, 0.7], [72.75, 0.8], [110.2, 1], [110.42, 0.8], [110.7, 0.35]]) if (t >= ti) v += s * Math.exp(-(t - ti) * 14); return v; }
function flicker(t) { if (t >= 72.6) return 0; let v = 1; for (const [a, b] of [[38.4, 38.55], [38.7, 38.78], [40.0, 40.25], [70.4, 70.5], [70.9, 71.2], [71.6, 71.7], [71.95, 72.3]]) if (t > a && t < b) v = 0.15 + 0.2 * h1(Math.floor(t * 40)); return v; }
function momState(t) {
  const P = {}; let aL, aR;
  let pos = [-11.05, 0, 0.88], yaw = 180, vis = t > 15 && t < 82.2;
  // left hand on hip (rest), right arm stirs the pot (pot is on her right)
  aL = { sx: 0.15, sz: 0.55, el: -1.7, wx: 0.2, curl: 0.4 };
  const stirT = Math.min(t, 36.8), a = stirT / 2.0 * Math.PI * 2;
  aR = { sx: -1.0 + 0.1 * Math.sin(a), sz: -0.32 + 0.1 * Math.cos(a), el: -0.6, wx: 0.45, curl: 1.0 };
  P.headPitch = 0.28; P.headRoll = 0.06; P.look = [0, -0.1];
  const camYaw = 300;
  const ht = smooth((t - 63.4) / 1.8), bt = smooth((t - 65.4) / 1.8);
  if (t > 63.4) { yaw = lerp(180, camYaw, bt); P.headYaw = lerp(0, (camYaw - 180), ht) * (1 - bt) * D; P.headPitch = lerp(0.28, -0.04, ht); P.headRoll = lerp(0.06, 0.2, ht); P.look = [0, 0]; }
  if (t > 65.4) aR = { sx: lerp(aR.sx, -0.15, bt), sz: lerp(aR.sz, -0.05, bt), el: lerp(-0.6, -0.3, bt), wx: 0.1, curl: lerp(1.0, 0.5, bt) };
  P.smile = ss(65.6, 68.2, t);
  const p = transform(t); const pl = clamp(p * 1.5), pt = clamp(p * 1.3 - 0.1), pn = clamp(p * 1.6 - 0.5), pa = clamp(p * 1.4 - 0.3), pf = clamp(p * 2 - 1);
  if (t > 72.6) {
    pos = [lerp(-11.05, -10.85, pl), 0, lerp(0.88, 0.95, pl)];
    Object.assign(P, { legL: lerp(0.8, 1.4, pl), torsoL: lerp(0.5, 0.9, pt), neckL: lerp(0.07, 0.42, pn), neckBend: lerp(0, 0.5, pn), spine: lerp(0, 0.58, pt), up: lerp(0.27, 0.68, pa), fo: lerp(0.25, 0.66, pa), fi: lerp(0.06, 0.24, pf), claw: pf,
      headPitch: lerp(-0.04, -1.0, pn), headRoll: lerp(0.2, 1.15, pn), smile: lerp(1, 1.3, p), eyeDark: clamp(p * 2), monster: p });
    const tw = (k) => { let v = 0; for (const c of CRACKS) if (t >= c && t < c + 0.6) v += Math.sin((t - c) * 40 + k) * Math.exp(-(t - c) * 8) * 0.22; return v; };
    P.headRoll += tw(1); P.spineRoll = tw(2) * 0.5 + Math.sin(t * 1.3) * 0.04 * p;
    aL = { sx: lerp(0.15, -0.35 + tw(3), pa), sz: lerp(0.55, 0.18, pa), el: lerp(-1.7, -0.12, pa), curl: lerp(0.4, 0.35, pf), spread: pf * 0.6 };
    aR = { sx: lerp(-0.15, -0.5 + tw(4), pa), sz: lerp(-0.05, -0.2, pa), el: lerp(-0.3, -0.2, pa), curl: lerp(0.5, 0.3, pf), spread: pf * 0.6 };
  }
  const M2 = { legL: 1.4, torsoL: 0.9, neckL: 0.42, up: 0.68, fo: 0.66, fi: 0.24, claw: 1, smile: 1.3, eyeDark: 1, monster: 1 };
  if (t > 102.0 && t < 103.5) { vis = true; pos = [-0.75, F2, 0.7]; yaw = 0; const k = smooth((t - 102.1) / 0.45);
    Object.assign(P, M2, { spine: lerp(1.2, 0.92, k), neckBend: 0.25, headPitch: -0.85, headRoll: 1.0 + 0.1 * Math.sin(t * 3), headYaw: 0 });
    aL = { sx: -1.35, sz: 0.1, el: -0.2, curl: 0.25, spread: 0.6 }; aR = { sx: -0.6, sz: -0.5, el: -0.3, curl: 0.3, spread: 0.6 }; }
  if (t > 108.0 && t < 114.8) { vis = true; pos = [3.85, F2, 0.12]; yaw = 0; const tilt = 0.75 + 0.35 * ss(109.5, 112, t) + 0.05 * Math.sin(t * 2.1);
    Object.assign(P, M2, { spine: 1.1, neckBend: 0.45, headPitch: 0.95, headRoll: tilt, headYaw: 0.15 });
    aL = { sx: -1.5, sz: 0.05, el: -0.35, wx: 0.6, curl: 1.0, spread: 0.4 }; aR = { sx: -1.4, sz: -0.15, el: -0.45, wx: 0.6, curl: 1.1, spread: 0.4 }; }
  return { P, aL, aR, pos, yaw, vis };
}

// ================= POST: ink lines + fisheye + grade =================
const postScene = new THREE.Scene(); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  uniforms: { tColor: { value: rtColor.texture }, tNormal: { value: rtNormal.texture }, tDepth: { value: rtNormal.depthTexture }, res: { value: new THREE.Vector2(rw, rh) }, aspect: { value: W / H },
    k: { value: 0.38 }, nearF: { value: 0.04 }, farF: { value: 120 }, lineW: { value: 3.2 * SS * SCALE }, tint: { value: new THREE.Vector3(1, 1, 1) }, exposure: { value: 1 }, vig: { value: 0.35 }, time: { value: 0 }, inkAlpha: { value: qs.has('noink') ? 0 : 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    precision highp float; varying vec2 vUv;
    uniform sampler2D tColor, tNormal, tDepth; uniform vec2 res; uniform float aspect, k, nearF, farF, lineW, exposure, vig, time, inkAlpha; uniform vec3 tint;
    float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * nearF * farF / (farF + nearF - z * (farF - nearF)); }
    float invd(vec2 uv){ return 1.0 / lin(texture2D(tDepth, uv).r); }
    vec3 nrm(vec2 uv){ return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.0) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; c.x *= aspect; float r2 = dot(c, c);
      float f = (1.0 + k * r2) / (1.0 + k * 0.32); vec2 s = c * f; s.x /= aspect; vec2 uv = s + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      vec3 col = texture2D(tColor, uv).rgb;
      vec2 px = lineW / res;
      float wc = invd(uv); vec3 nc = nrm(uv); float bg = texture2D(tDepth, uv).r;
      float e = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, 1.0) : i == 2 ? vec2(0.707, 0.707) : vec2(0.707, -0.707);
        vec2 a = uv + o * px, b = uv - o * px;
        float wa = invd(a), wb = invd(b);
        float lap = abs(wa + wb - 2.0 * wc) / max(wc, 1e-4);
        e = max(e, smoothstep(0.035, 0.09, lap));
        float dn = max(1.0 - dot(nc, nrm(a)), 1.0 - dot(nc, nrm(b)));
        e = max(e, smoothstep(0.22, 0.45, dn) * step(bg, 0.99999));
      }
      col = mix(col, vec3(0.06, 0.05, 0.07), e * inkAlpha);
      col *= tint * exposure;
      vec2 vc = vUv - 0.5; col *= 1.0 - vig * smoothstep(0.25, 0.75, length(vc * vec2(1.0, 0.7)) * 1.4);
      col += (hash(vUv * 731.0) - 0.5) * 0.025;
      gl_FragColor = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// ================= 2D OVERLAY =================
const FONT = 'Inter, "DejaVu Sans", sans-serif';
const CAPS = [ // [start, end, text, who, label]
  [2.2, 5.6, 'Сынок! Спускайся, ужин готов!', 'm', 'МАМА (СНИЗУ)'],
  [20.5, 25.1, '♪ Баю-баюшки-баю… не ложися на краю… ♪', 'm', 'МАМА НАПЕВАЕТ'],
  [27.7, 30.5, 'Еда готова. Садись.', 'm', 'МАМА'],
  [32.6, 36.7, 'Мам… а где Мурзик? Я его с утра не видел.', 's', ''],
  [50.6, 52.2, 'Мурзик?..', 's', ''],
  [53.2, 56.0, 'Мам… что с Мурзиком?!', 's', ''],
  [69.0, 72.0, 'Ты… ты не моя мама.', 's', ''],
  [95.2, 98.9, 'Сыно-о-ок… еда остынет.', 'm', 'ГОЛОС ЗА ДВЕРЬЮ'],
];
function wrapLines(s, maxW) { const words = s.split(' '); const lines = []; let cur = ''; for (const wd of words) { const tst = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = tst; } if (cur) lines.push(cur); return lines; }
function outlinedText(s, x, y, fill, size, weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 14; ctx.lineWidth = size * 0.2; ctx.strokeStyle = 'rgba(8,8,12,0.95)'; ctx.strokeText(s, x, y); ctx.shadowBlur = 0; ctx.fillStyle = fill; ctx.fillText(s, x, y);
}
function drawCaptions(t) {
  for (const [a, b, s, who, label] of CAPS) {
    if (t < a || t > b) continue;
    const al = clamp((t - a) / 0.12) * clamp((b - t) / 0.18);
    ctx.save(); ctx.globalAlpha = al; ctx.font = `800 54px ${FONT}`;
    const lines = wrapLines(s, 880); const y0 = 1180 - (lines.length - 1) * 34;
    if (label) outlinedText(label, W / 2, y0 - 62, '#ff9a3c', 28, 800);
    lines.forEach((ln, i) => outlinedText(ln, W / 2, y0 + i * 68, who === 'm' ? '#8fe6ff' : '#ffe14a', 54));
    ctx.restore();
  }
}
function drawTitle(t) {
  if (t > 5.2) return; const a = ss(0.6, 1.1, t) * (1 - ss(4.4, 5.2, t));
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 30px ${FONT}`; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText('НЕ МАМА · ЧАСТЬ 1', 70, 200); ctx.fillStyle = '#ff4a4a'; ctx.fillText('НЕ МАМА · ЧАСТЬ 1', 70, 200);
  ctx.font = `900 76px ${FONT}`; ctx.lineWidth = 12; ctx.strokeText('ВТОРНИК · 20:47', 66, 286); ctx.fillStyle = '#ffffff'; ctx.fillText('ВТОРНИК · 20:47', 66, 286);
  ctx.restore();
}

// ================= RENDER FRAME =================
const whiteBg = new THREE.Color(1, 1, 1);
function renderScene(t) {
  cameraAt(t);
  const Lg = lightning(t), out1 = t >= 72.6, fl = flicker(t);
  pendant.intensity = 26 * fl; pendantFill.intensity = 2 * fl; pendantBulbMat.color.setRGB(fl, fl * 0.92, fl * 0.75);
  hoodLight.intensity = out1 ? 0 : 1.5 * (0.6 + 0.4 * fl); hoodBulb.visible = !out1;
  kGlow.intensity = out1 ? 0 : 3 * (0.5 + 0.5 * fl); hallSpill.intensity = out1 ? 0 : 3 * (0.5 + 0.5 * fl);
  const fv = 0.85 + 0.15 * fbm1(t * 9, 4);
  flameLight.intensity = out1 ? 30 * fv * ss(72.6, 73.6, t) : 0;
  const outside = t > 104.0;
  moonSpot.intensity = (outside ? 0 : 60) + 600 * Lg; stairMoon.intensity = out1 ? 10 + 20 * Lg : 0;
  extMoon.intensity = outside ? 0.55 + 3 * Lg : 0.3; catFill.intensity = t > 111 ? 3 : 0;
  // ambient level per location (toon look stays readable)
  let amb = 0.55;
  if (t > 15 && t < 72.6) amb = 0.72 * (0.55 + 0.45 * fl);
  if (out1 && t < 82.5) amb = 0.45; if (t >= 82.5 && t < 104) amb = 0.6; if (outside) amb = 0.75;
  hemi.intensity = amb + 1.5 * Lg;
  const inKitchen = t > 15 && t < 82.5, inBed = t < 16 || (t > 86 && t < 104.5);
  pendant.castShadow = inKitchen && !out1; flameLight.castShadow = inKitchen && out1; moonSpot.castShadow = inBed; carSpot.castShadow = t > 114;
  if (t > 113.8) { const u = clamp((t - 114.2) / 3.6); const cx = lerp(40, 21, smooth(u)), cz = lerp(-14, -2.2, smooth(clamp(u * 1.6))); const cyaw = lerp(-0.9, 0, smooth(clamp(u * 1.4)));
    car.position.set(cx, 0, cz); car.rotation.y = cyaw; car.visible = true;
    carSpot.position.set(cx - 2.3 * Math.cos(cyaw), 0.75, cz + 2.3 * Math.sin(cyaw)); carSpot.target.position.set(cx - 20 * Math.cos(cyaw), 2.6, cz + 20 * Math.sin(cyaw)); carSpot.intensity = 220 * ss(114.2, 114.8, t);
  } else { car.visible = false; carSpot.intensity = 0; }
  rainE.update(t); rainK.update(t);
  // door
  let dA = -90;
  if (t > 89.4) dA = lerp(-90, 0, clamp((t - 89.4) / 0.2));
  if (t > 89.6) dA = 3 * Math.sin((t - 89.6) * 50) * Math.exp(-(t - 89.6) * 9);
  for (const tb of [90.4, 90.64, 90.8, 91.06]) if (t > tb && t < tb + 0.4) dA += 3 * Math.sin((t - tb) * 60) * Math.exp(-(t - tb) * 12);
  if (t > 102.1) dA = lerp(0, -115, easeOutBack((t - 102.1) / 0.25));
  door.rotation.y = dA * D;
  const wo = smooth((t - 101.05) / 0.6); sashA.rotation.y = 78 * D * wo; sashB.rotation.y = -78 * D * wo;
  hSec.rotation.z = -((t < 65.0 ? Math.floor(t) : 65) % 60) / 60 * Math.PI * 2;
  // pot
  const cr = ss(46.8, 49.3, t);
  collar.visible = t > 46.6; collar.position.set(0.03, lerp(0.11, 0.165, cr), 0.02); collar.rotation.set(lerp(0.9, 0.1, cr), 0.6, lerp(0.5, 0.06, cr));
  for (let i = 0; i < bubbles.length; i++) { const per = 1.3 + h1(i) * 1.1, ph = ((t + h1(i + 9) * 5) % per) / per; const b = bubbles[i]; b.visible = ph < 0.35; const r = 0.006 + 0.012 * Math.sin(ph / 0.35 * Math.PI); b.scale.set(r, r * 0.6, r); const a = h1(i + 3) * 6.28, rr = Math.sqrt(h1(i + 5)) * 0.13; b.position.set(Math.cos(a) * rr, 0.16, Math.sin(a) * rr); }
  steam.forEach((sp, i) => { const per = 3.2, ph = ((t * 0.9 + i * 0.37) % per) / per; sp.position.set(Math.sin(i * 2.1 + t * 0.3) * 0.06, 0.2 + ph * 0.5, Math.cos(i * 1.7) * 0.06); sp.scale.setScalar(0.08 + ph * 0.22); sp.material.opacity = 0.22 * Math.sin(ph * Math.PI) * (out1 ? 0.3 : 1); });
  // mom
  const ms = momState(t);
  mom.root.visible = ms.vis; mom.root.position.set(...ms.pos); setFacing(mom.root, ms.yaw); mom.pose(ms.P, ms.aL, ms.aR);
  mom.ladle.visible = t < 72.6;
  if (t > 84.0 && t < 85.6) {
    grabArm.shoulder.visible = true; const u = clamp((t - 84.1) / 0.55), back = ss(85.0, 85.5, t);
    grabArm.shoulder.position.set(-4.95, 2.9, 2.5);
    grabArm.set({ up: 0.85, fo: 0.85, fi: 0.26, claw: 1, sx: lerp(-0.4, -1.75, easeOutBack(u)) + back * 1.2, el: lerp(-1.2, -0.05, u), curl: lerp(0.9, 0.2, u) + Math.sin(t * 30) * 0.1, spread: 0.7 });
    grabArm.shoulder.rotation.y = Math.PI;
  } else grabArm.shoulder.visible = false;
  if (t > 93.4 && t < 99.4) { doorFingers.visible = true; const ext = ss(93.6, 96.0, t) * (1 - ss(98.6, 99.1, t));
    dFing.forEach(({ fg, k }, i) => { fg.position.set(-0.32 + ext * 0.6 + Math.sin(i * 1.7) * 0.03, F2 + 0.014, 0.42 + i * 0.12); fg.rotation.set(0, (i - 1.5) * 0.08, Math.PI / 2 + 0.02); k.rotation.z = -0.25 - 0.35 * Math.max(0, Math.sin(t * 5 + i * 1.3)) * ext; });
  } else doorFingers.visible = false;
  cat.visible = t > 107;
  { cat.position.set(6.32, 0.0, 0.98); cat.rotation.y = -Math.PI / 2 - 0.25; const hs = ss(113.7, 114.0, t);
    catParts.body.scale.set(1, 1, 1 + 0.12 * hs); catParts.body.position.y = 0.16 + 0.04 * hs; catParts.head.rotation.x = -0.3 - 0.2 * hs; catParts.mouth.scale.set(1, 0.2 + 0.9 * hs, 0.5);
    catParts['ear-1'].rotation.x = -0.9 * hs; catParts['ear1'].rotation.x = -0.9 * hs; }
  fgLeaves.visible = t > 105;
  // hands & phone
  phone.visible = t > 57.5 && t < 63.4; phoneLight.intensity = phone.visible ? 0.25 : 0;
  if (phone.visible) { const up = smooth((t - 57.7) / 0.7) * (1 - smooth((t - 62.6) / 0.7)); phone.position.set(0.0, lerp(-0.4, -0.005, up), -0.17); phone.rotation.set(lerp(-0.6, 0.05, up), 0, 0.02); }
  handR.visible = (t > 89.0 && t < 89.9) || (t > 100.8 && t < 102.0) || (t > 103.6 && t < 104.5);
  handL.visible = (t > 100.8 && t < 102.0) || (t > 103.6 && t < 104.5);
  if (t > 89.0 && t < 89.9) { const p = Math.sin(clamp((t - 89.05) / 0.7) * Math.PI); handR.position.set(0.1, -0.15, -0.25 - 0.22 * p); handR.rotation.set(0.3, 0.1, 0); }
  if (t > 100.8 && t < 102.0) { const p = smooth((t - 100.85) / 0.75); handR.position.set(0.13, -0.12, -0.3 - 0.22 * p); handL.position.set(-0.13, -0.12, -0.3 - 0.22 * p); handR.rotation.set(-0.4, 0, 1.3); handL.rotation.set(-0.4, 0, -1.3); }
  if (t > 103.6 && t < 104.5) { const p = smooth((t - 103.65) / 0.4); handR.position.set(0.16, -0.2 + 0.05 * p, -0.3); handL.position.set(-0.16, -0.2 + 0.05 * p, -0.3); handR.rotation.set(0.9, 0, 0); handL.rotation.set(0.9, 0, 0); }

  // ---- passes: colour (MSAA) then normals+depth (for ink lines) then fisheye composite
  renderer.setRenderTarget(rtColor); renderer.render(scene, camera);
  const bg = scene.background; scene.background = null; scene.overrideMaterial = normalMat; camera.layers.disable(1);
  renderer.setRenderTarget(rtNormal); renderer.setClearColor(0x8080ff, 1); renderer.clear(); renderer.render(scene, camera);
  scene.overrideMaterial = null; scene.background = bg; camera.layers.enable(1); renderer.setClearColor(0x000000, 1);
  // grade: warm interior, blue night after the lights die
  const tint = postMat.uniforms.tint.value;
  if (t < 16) tint.set(0.8, 0.88, 1.12);
  else if (t < 72.6) tint.set(1.0, 0.95, 0.86);
  else if (t < 104.2) tint.set(0.72, 0.84, 1.18);
  else tint.set(0.7, 0.82, 1.2);
  postMat.uniforms.time.value = t; postMat.uniforms.nearF.value = camera.near; postMat.uniforms.farF.value = camera.far;
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);

  // ---- 2D: blur at wake-up, blacks, captions, title
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  let blur = 0; if (t > 107.4 && t < 110) blur = 10 * (1 - smooth((t - 107.4) / 2.4)) * SCALE;
  ctx.filter = blur > 0.3 ? `blur(${blur}px)` : 'none';
  ctx.drawImage(renderer.domElement, 0, 0, w, h); ctx.filter = 'none';
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  let black = Math.max(1 - ss(0.0, 1.4, t), ss(116.6, 117.4, t));
  if (t > 105.2 && t < 107.4) black = 1;
  if (t > 107.4 && t < 109.2) black = Math.max(black, 1 - ss(107.4, 109.2, t));
  if (black > 0) { ctx.fillStyle = `rgba(0,0,0,${black})`; ctx.fillRect(0, 0, W, H); }
  if (Lg > 0.02 && t < 105) { ctx.fillStyle = `rgba(210,225,255,${clamp(Lg * 0.12)})`; ctx.fillRect(0, 0, W, H); }
  drawTitle(t); drawCaptions(t);
  if (t > 117.4) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const a = ss(117.6, 118.0, t) * (1 - ss(120.2, 120.7, t)), jit = h1(Math.floor(t * 24)) < 0.1 ? 0.3 : 1;
    ctx.save(); ctx.globalAlpha = a * jit; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 150px ${FONT}`; ctx.lineWidth = 16; ctx.strokeStyle = '#000'; ctx.strokeText('НЕ МАМА', W / 2, H / 2 - 30); ctx.fillStyle = '#e8263a'; ctx.fillText('НЕ МАМА', W / 2, H / 2 - 30);
    ctx.font = `800 40px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = a * ss(118.4, 118.9, t); ctx.fillText('продолжение следует…', W / 2, H / 2 + 80);
    ctx.restore();
  }
}

window.renderFrame = (t, q = 0.92) => { renderScene(t); return out.toDataURL('image/jpeg', q); };
window.END = END;
window.__ready = document.fonts.load(`800 54px Inter`).then(() => document.fonts.load('900 76px Inter')).then(() => document.fonts.ready).then(() => true);
