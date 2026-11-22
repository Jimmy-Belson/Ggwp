// "What if you jumped on the Moon?" — deterministic 3D animation.
// window.renderFrame(t) draws the frame at time t (seconds) and returns a JPEG data URL.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 1080, H = 1920;
const qs = new URLSearchParams(location.search);
const SCALE = parseFloat(qs.get('scale') || '1');
const w = Math.round(W * SCALE), h = Math.round(H * SCALE);
export const END = 57.4;

// ---------- math helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const ss = (a, b, x) => smooth((x - a) / (b - a));
const easeOutBack = (k) => { k = clamp(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const easeInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }

// ---------- renderer / canvases ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(w, h, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const out = document.createElement('canvas'); out.width = w; out.height = h;
document.body.appendChild(out);
const ctx = out.getContext('2d');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 3000);

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// ---------- lights ----------
const sun = new THREE.DirectionalLight(0xfff4e6, 3.4);
sun.position.set(7, 9, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 60 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0x9aa8c8, 0x3a3a3a, 0.55);
scene.add(hemi);
const rim = new THREE.DirectionalLight(0x9fb8ff, 0.8);
rim.position.set(-6, 4, -8);
scene.add(rim);

// ---------- stars ----------
{
  const r = mulberry32(3); const n = 4000; const pos = new Float32Array(n * 3); const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(th) * s * 1500, Math.abs(u) * 1500 * (u > -0.15 ? 1 : -1), Math.sin(th) * s * 1500], i * 3);
    const b = 0.45 + r() * 0.55; const tint = r();
    col.set([b * (tint > 0.8 ? 0.85 : 1), b, b * (tint < 0.2 ? 0.8 : 1)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2 * SCALE, sizeAttenuation: false, vertexColors: true, depthWrite: false })));
}

// ---------- Earth ----------
function earthTexture() {
  const cw = 1024, chh = 512; const c = document.createElement('canvas'); c.width = cw; c.height = chh;
  const g = c.getContext('2d'); const img = g.createImageData(cw, chh); const d = img.data;
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
    const lat = Math.abs(y / chh - 0.5) * 2;
    const nx = x / cw * 8, ny = y / chh * 4;
    const land = fbm(nx + 10, ny + 3, 6) + (fbm(nx * 0.5, ny * 0.5, 3) - 0.5) * 0.4;
    const cloud = fbm(nx * 1.6 + 40, ny * 2.4, 6);
    let r, gg, b;
    if (land > 0.53) { const k = fbm(nx * 3, ny * 3, 3); r = 70 + k * 90; gg = 110 + k * 50; b = 50 + k * 20; if (lat > 0.55 && lat < 0.75) { r += 60; gg += 30; } }
    else { const deep = clamp((0.53 - land) * 4); r = 20 - deep * 10; gg = 80 - deep * 30; b = 170 - deep * 40; }
    if (lat > 0.82) { r = gg = b = 240; }
    const ck = clamp((cloud - 0.5) * 3.2);
    r = lerp(r, 255, ck); gg = lerp(gg, 255, ck); b = lerp(b, 255, ck);
    const i = (y * cw + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const earth = new THREE.Group();
{
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.8, emissive: 0x0a1630, emissiveIntensity: 0.6 }));
  m.rotation.y = 2.2; m.rotation.z = 0.35;
  earth.add(m);
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gg = gc.getContext('2d');
  const grad = gg.createRadialGradient(128, 128, 60, 128, 128, 128);
  grad.addColorStop(0, 'rgba(110,170,255,0.55)'); grad.addColorStop(0.55, 'rgba(90,150,255,0.25)'); grad.addColorStop(1, 'rgba(60,120,255,0)');
  gg.fillStyle = grad; gg.fillRect(0, 0, 256, 256);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sp.scale.set(2.6, 2.6, 1); earth.add(sp);
}
scene.add(earth);
function placeEarth(x, y, z, r) { earth.position.set(x, y, z); earth.scale.setScalar(r); }

// ---------- terrain ----------
const rngT = mulberry32(7);
const craters = [];
for (let i = 0; i < 90; i++) {
  const r = 1.2 + Math.pow(rngT(), 2.2) * 24; const a = rngT() * Math.PI * 2; const dist = 9 + rngT() * 190;
  craters.push({ x: Math.cos(a) * dist, z: Math.sin(a) * dist, r });
}
craters.push({ x: -8, z: -13, r: 4.5 }, { x: 11, z: -24, r: 8 }, { x: 6.5, z: 6, r: 1.8 }, { x: -6.5, z: 3.5, r: 1.4 }, { x: -3, z: -30, r: 10 }, { x: 4, z: -9, r: 2.2 });
function craterH(d, r) {
  const x = d / r; let hh = 0;
  if (x < 1) hh -= 0.22 * r * (1 - x * x);
  hh += 0.06 * r * Math.exp(-Math.pow((x - 1) / 0.28, 2));
  return hh;
}
function terrainH(x, z) {
  let hh = (fbm(x * 0.03, z * 0.03, 4) - 0.5) * 3 + (fbm(x * 0.3 + 50, z * 0.3, 3) - 0.5) * 0.3;
  for (const c of craters) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.r * 1.8) hh += craterH(d, c.r); }
  const d0 = Math.hypot(x, z);
  hh *= ss(3.5, 10, d0);
  hh += (fbm(x * 0.006 + 7, z * 0.006, 4) - 0.35) * 30 * ss(70, 200, d0);
  return hh;
}
const ground = new THREE.Group(); scene.add(ground);
const nearRocks = [];
{
  const N = 260, S = 420;
  const geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2);
  // denser verts near center: warp positions
  const p = geo.attributes.position; const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const r = Math.hypot(x, z) / (S / 2); const k = r > 0 ? Math.pow(r, 1.8) / r : 0;
    x *= k; z *= k; p.setX(i, x); p.setZ(i, z);
    const y = terrainH(x, z); p.setY(i, y);
    let shade = 0.5 + (fbm(x * 0.08 + 100, z * 0.08, 3) - 0.5) * 0.25;
    for (const c of craters) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.r) shade -= 0.06 * (1 - d / c.r); }
    col.set([shade, shade * 0.98, shade * 0.95], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const g = gc.getContext('2d'); const id = g.createImageData(256, 256); const r2 = mulberry32(11);
  for (let i = 0; i < 256 * 256; i++) { const v = 175 + r2() * 80; id.data.set([v, v, v, 255], i * 4); }
  g.putImageData(id, 0, 0);
  const grain = new THREE.CanvasTexture(gc); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(700, 700); grain.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 1, metalness: 0 }));
  mesh.receiveShadow = true; ground.add(mesh);
  // rocks
  const rr = mulberry32(21); const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8782, roughness: 1, flatShading: true });
  for (let i = 0; i < 140; i++) {
    const a = rr() * Math.PI * 2, d = 2.6 + Math.pow(rr(), 1.6) * 60; const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const s = 0.05 + Math.pow(rr(), 3) * 0.6 * (1 + d / 30);
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), rockMat);
    rock.scale.set(s * (0.7 + rr() * 0.6), s * (0.4 + rr() * 0.4), s * (0.7 + rr() * 0.6));
    rock.rotation.set(rr() * 3, rr() * 3, rr() * 3);
    rock.position.set(x, terrainH(x, z) + s * 0.15, z);
    rock.castShadow = rock.receiveShadow = true; ground.add(rock); if (d < 7) nearRocks.push(rock);
  }
  // footprints around the jump spot
  const fpMat = new THREE.MeshStandardMaterial({ color: 0x5b5955, roughness: 1, transparent: true, opacity: 0.75 });
  const fr = mulberry32(5);
  for (let i = 0; i < 26; i++) {
    const zz = 1.2 + i * 0.45, xx = (i % 2 ? 0.17 : -0.17) + Math.sin(i * 0.4) * 0.6;
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.3), fpMat); fp.rotation.x = -Math.PI / 2; fp.rotation.z = (fr() - 0.5) * 0.2;
    fp.position.set(xx - 0.3, terrainH(xx, zz) + 0.004, zz); fp.receiveShadow = true; ground.add(fp);
  }
}

// ---------- characters ----------
const suitMat = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.72 });
const jointMat = new THREE.MeshStandardMaterial({ color: 0x8d939e, roughness: 0.5, metalness: 0.2 });
const visorMat = new THREE.MeshStandardMaterial({ color: 0xffb347, metalness: 1, roughness: 0.1, envMap: envTex, envMapIntensity: 2.2 });
const patchMat = new THREE.MeshStandardMaterial({ color: 0x2d5bd8, roughness: 0.6 });
const redMat = new THREE.MeshStandardMaterial({ color: 0xd8342c, roughness: 0.6 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0a882, roughness: 0.7 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0x3a2516, roughness: 0.9 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0x2f7fe0, roughness: 0.8 });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.9 });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.7 });
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
const ghostMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.38, depthWrite: false });

function makeCharacter(kind = 'astro', override = null) {
  const casual = kind === 'casual';
  const M = (m) => override || m;
  const mk = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, M(mat)); m.position.set(x, y, z); m.castShadow = !override; m.receiveShadow = !override; parent.add(m); return m; };
  const body = casual ? shirtMat : suitMat, legMat = casual ? pantsMat : suitMat, ring = casual ? (override || pantsMat) : jointMat;
  const root = new THREE.Group();
  const pelvis = new THREE.Group(); root.add(pelvis);
  const torso = new THREE.Group(); pelvis.add(torso);
  const tr = casual ? 0.2 : 0.27;
  mk(new THREE.CapsuleGeometry(tr, casual ? 0.38 : 0.42, 8, 20), body, torso, 0, 0.36, 0).scale.set(1.05, 1, casual ? 0.8 : 0.9);
  mk(new THREE.CylinderGeometry(tr * 1.02, tr * 1.02, 0.07, 20), ring, torso, 0, 0.08, 0);
  const parts = { root, pelvis, torso };
  if (!casual) {
    mk(new THREE.BoxGeometry(0.3, 0.16, 0.07), jointMat, torso, 0, 0.42, 0.24);
    mk(new THREE.BoxGeometry(0.06, 0.05, 0.02), redMat, torso, -0.07, 0.44, 0.28);
    mk(new THREE.BoxGeometry(0.06, 0.05, 0.02), patchMat, torso, 0.06, 0.44, 0.28);
    mk(new THREE.BoxGeometry(0.13, 0.08, 0.01), patchMat, torso, 0.27, 0.62, 0.05).rotation.y = Math.PI / 2;
    const pack = mk(new THREE.BoxGeometry(0.56, 0.68, 0.3), suitMat, torso, 0, 0.46, -0.33);
    mk(new THREE.BoxGeometry(0.4, 0.16, 0.06), jointMat, pack, 0, 0.18, -0.16);
    mk(new THREE.TorusGeometry(0.18, 0.04, 10, 24), jointMat, torso, 0, 0.76, 0).rotation.x = Math.PI / 2;
    const helmet = new THREE.Group(); helmet.position.set(0, 0.95, 0.02); torso.add(helmet);
    mk(new THREE.SphereGeometry(0.255, 32, 24), suitMat, helmet);
    mk(new THREE.SphereGeometry(0.262, 32, 24, Math.PI / 2 - 0.95, 1.9, 0.72, 1.12), visorMat, helmet);
    parts.helmet = helmet;
  } else {
    mk(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 12), skinMat, torso, 0, 0.78, 0);
    const head = new THREE.Group(); head.position.set(0, 0.95, 0.01); torso.add(head);
    mk(new THREE.SphereGeometry(0.15, 24, 18), skinMat, head).scale.set(1, 1.12, 1.02);
    mk(new THREE.SphereGeometry(0.155, 24, 18, 0, Math.PI * 2, 0, 1.3), hairMat, head, 0, 0.02, -0.01).scale.set(1.02, 1.1, 1.05);
    if (!override) { mk(new THREE.SphereGeometry(0.018, 8, 8), eyeMat, head, -0.05, 0.02, 0.14); mk(new THREE.SphereGeometry(0.018, 8, 8), eyeMat, head, 0.05, 0.02, 0.14); }
    parts.head = head;
  }
  // legs
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.14, 0, 0); pelvis.add(hip);
    mk(new THREE.CapsuleGeometry(casual ? 0.085 : 0.115, 0.3, 6, 14), legMat, hip, 0, -0.22, 0);
    const knee = new THREE.Group(); knee.position.set(0, -0.45, 0); hip.add(knee);
    if (!casual) mk(new THREE.SphereGeometry(0.11, 12, 10), jointMat, knee);
    mk(new THREE.CapsuleGeometry(casual ? 0.075 : 0.105, 0.3, 6, 14), legMat, knee, 0, -0.22, 0);
    const ankle = new THREE.Group(); ankle.position.set(0, -0.45, 0); knee.add(ankle);
    mk(new THREE.BoxGeometry(casual ? 0.12 : 0.17, 0.1, casual ? 0.27 : 0.3), casual ? shoeMat : jointMat, ankle, 0, -0.05, 0.05);
    legs.push({ hip, knee, ankle });
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * (casual ? 0.27 : 0.36), 0.62, 0); torso.add(sh);
    mk(new THREE.SphereGeometry(casual ? 0.08 : 0.115, 12, 10), body, sh);
    mk(new THREE.CapsuleGeometry(casual ? 0.065 : 0.09, 0.22, 6, 12), body, sh, 0, -0.17, 0);
    const el = new THREE.Group(); el.position.set(0, -0.36, 0); sh.add(el);
    mk(new THREE.CapsuleGeometry(casual ? 0.055 : 0.085, 0.2, 6, 12), casual ? skinMat : suitMat, el, 0, -0.15, 0);
    mk(new THREE.SphereGeometry(casual ? 0.06 : 0.09, 12, 10), casual ? skinMat : jointMat, el, 0, -0.32, 0);
    arms.push({ sh, el, sx });
  }
  parts.legs = legs; parts.arms = arms;
  parts.setPose = (p = {}) => {
    const c = p.c || 0, tuck = p.tuck || 0;
    const t1 = c * 1.05 + tuck * 0.8, t2 = c * 2.1 + tuck * 1.5;
    for (const L of legs) { L.hip.rotation.x = -t1; L.knee.rotation.x = t2; L.ankle.rotation.x = t1 - t2 + (p.toe || 0); }
    pelvis.position.y = 0.1 + 0.45 * Math.cos(t1) + 0.45 * Math.cos(t1 - t2) + (p.bob || 0);
    torso.rotation.x = c * 0.45 + (p.lean || 0);
    for (const A of arms) {
      A.sh.rotation.x = (p.arm || 0) + (p.armOff || 0) * A.sx;
      A.sh.rotation.z = A.sx * (0.14 + (p.abd || 0));
      A.el.rotation.x = -0.35 - (p.elbow || 0);
    }
  };
  parts.setPose({});
  return parts;
}

const astro = makeCharacter('astro'); scene.add(astro.root);
const ghostRed = makeCharacter('astro', ghostMat(0xff4a4a)); scene.add(ghostRed.root);
const ghostBlue = makeCharacter('casual', ghostMat(0x4fb0ff)); scene.add(ghostBlue.root);
const person = makeCharacter('casual'); scene.add(person.root);

// jump: returns {y, pose}
function jump(t, tL, v0, g, o = {}) {
  const T = 2 * v0 / g, dt = t - tL; const cd = o.crouchDur || 0.85; const cmax = o.cmax ?? 0.75; const st = o.stiff ? 0.45 : 1;
  let y = 0; const p = { c: 0, arm: 0, lean: 0, tuck: 0, elbow: 0, abd: 0 };
  if (dt < -cd) { /* idle */ }
  else if (dt < -0.13) { const k = easeInOut((dt + cd) / (cd - 0.13)); p.c = cmax * k; p.arm = 0.95 * k * st; p.lean = 0.2 * k; }
  else if (dt < 0) { const k = (dt + 0.13) / 0.13; p.c = cmax * (1 - k); p.arm = lerp(0.95 * st, -2.3 * st, k); p.lean = 0.2 * (1 - k); }
  else if (dt < T) {
    const u = dt / T; y = v0 * dt - 0.5 * g * dt * dt;
    p.tuck = (o.tuck ?? 0.35) * Math.sin(u * Math.PI) * st; p.arm = lerp(-2.3, -0.6, smooth(u)) * st; p.abd = 0.35 * Math.sin(u * Math.PI) * st; p.elbow = 0.2;
    p.toe = 0.25 * (1 - u);
  } else {
    const k = dt - T; const land = k < 0.12 ? k / 0.12 : Math.exp(-(k - 0.12) * 3.2);
    p.c = (o.landC ?? 0.55) * land * (o.stiff ? 0.6 : 1); p.arm = lerp(-0.6 * st, 0, smooth(k / 0.8)); p.lean = 0.15 * land;
  }
  return { y, p, T, airborne: dt >= 0 && dt < T, dt };
}
function idle(t) { return { c: 0, bob: Math.sin(t * 2.2) * 0.008, arm: Math.sin(t * 1.1) * 0.05 }; }
function applyJump(ch, state, x = 0, z = 0, ry = 0) {
  ch.root.position.set(x, state.y, z); ch.root.rotation.y = ry; ch.setPose(state.p);
}

// ---------- props ----------
const hoop = new THREE.Group(); scene.add(hoop);
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.5, 16), jointMat); pole.position.set(0, 1.75, -0.55); pole.castShadow = true; hoop.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.5), jointMat); arm.position.set(0, 3.3, -0.3); hoop.add(arm);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })); board.position.set(0, 3.35, -0.05); board.castShadow = true; hoop.add(board);
  const sq = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.06), new THREE.MeshStandardMaterial({ color: 0xff5a1f })); sq.position.set(0, 3.25, -0.05); sq.scale.z = 0.5; hoop.add(sq);
  const sq2 = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.34, 0.07), new THREE.MeshStandardMaterial({ color: 0xffffff })); sq2.position.set(0, 3.25, -0.05); sq2.scale.z = 0.6; hoop.add(sq2);
  const rimM = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 10, 32), new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.4 })); rimM.rotation.x = Math.PI / 2; rimM.position.set(0, 3.05, 0.26); hoop.add(rimM);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.42, 14, 3, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 })); net.position.set(0, 2.84, 0.26); hoop.add(net);
}
function dashLine(color, len = 6, axis = 'z') {
  const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color, transparent: true });
  for (let s = -len / 2; s < len / 2; s += 0.3) { const b = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 0.17 : 0.025, 0.025, axis === 'z' ? 0.17 : 0.025), m); if (axis === 'z') b.position.z = s; else b.position.x = s; g.add(b); }
  g.userData.mat = m; scene.add(g); return g;
}
const lineEarth = dashLine(0xff5050), lineMoon = dashLine(0xffd23f), lineSuit = dashLine(0xffd23f, 3, 'x');

// ---------- globe scene ----------
const globe = new THREE.Group(); scene.add(globe);
function moonTexture() {
  const cw = 1024, chh = 512; const c = document.createElement('canvas'); c.width = cw; c.height = chh; const g = c.getContext('2d');
  const img = g.createImageData(cw, chh);
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
    const nx = x / cw * 10, ny = y / chh * 5; const mare = fbm(nx * 0.5 + 3, ny * 0.5, 4);
    let v = 165 + (fbm(nx * 2, ny * 2, 5) - 0.5) * 60; if (mare > 0.55) v -= 55 * clamp((mare - 0.55) * 6);
    const i = (y * cw + x) * 4; img.data[i] = v; img.data[i + 1] = v * 0.98; img.data[i + 2] = v * 0.95; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const r = mulberry32(99);
  for (let i = 0; i < 420; i++) {
    const x = r() * cw, y = 40 + r() * (chh - 80), rad = 1.5 + Math.pow(r(), 3) * 26;
    g.fillStyle = 'rgba(60,58,55,0.35)'; g.beginPath(); g.ellipse(x, y, rad, rad, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(235,232,225,0.45)'; g.lineWidth = Math.max(1, rad * 0.18); g.beginPath(); g.arc(x, y, rad, 0, 7); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const globeMesh = new THREE.Mesh(new THREE.SphereGeometry(10, 128, 64), new THREE.MeshStandardMaterial({ map: moonTexture(), roughness: 1 }));
globeMesh.rotation.x = Math.PI / 2; globeMesh.receiveShadow = true; globe.add(globeMesh);
const miniAstro = makeCharacter('astro'); miniAstro.root.scale.setScalar(0.3); miniAstro.root.position.set(0, 10, 0); globe.add(miniAstro.root);
const trailYellowMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
const trailGreenMat = new THREE.MeshBasicMaterial({ color: 0x4dff88 });
let trailY = null, trailG = null;
const headY = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); globe.add(headY);
const headG = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), new THREE.MeshBasicMaterial({ color: 0xeaffef })); globe.add(headG);
const pathY = (s) => new THREE.Vector3(s * 0.6, 10.18 + 0.75 * Math.sin(Math.PI * s), 0);
const pathG = (s) => new THREE.Vector3(s * s * 30, 10.2 + s * 70, -s * 10);
class FnCurve extends THREE.Curve { constructor(f, s1) { super(); this.f = f; this.s1 = s1; } getPoint(u) { return this.f(u * this.s1); } }
function setTrail(which, s1) {
  const isY = which === 'y'; const old = isY ? trailY : trailG; if (old) { globe.remove(old); old.geometry.dispose(); }
  let m = null;
  if (s1 > 0.002) { m = new THREE.Mesh(new THREE.TubeGeometry(new FnCurve(isY ? pathY : pathG, s1), 80, isY ? 0.022 : 0.32, 8, false), isY ? trailYellowMat : trailGreenMat); globe.add(m); }
  if (isY) trailY = m; else trailG = m;
  const head = isY ? headY : headG; head.visible = s1 > 0.002 && s1 < 1; head.position.copy((isY ? pathY : pathG)(s1));
}

// ---------- dust particles ----------
const NDUST = 1400, NTRAIL = 46, TRAILPTS = 44;
const dust = [];
{
  const r = mulberry32(42);
  for (let i = 0; i < NDUST; i++) {
    const foot = r() < 0.5 ? -0.14 : 0.14; const a = r() * Math.PI * 2; const el = (12 + r() * 58) * Math.PI / 180; const sp = 0.25 + Math.pow(r(), 0.8) * 1.75;
    dust.push({ x0: foot + Math.cos(a) * 0.1, z0: 0.05 + Math.sin(a) * 0.12, vx: Math.cos(a) * Math.cos(el) * sp, vz: Math.sin(a) * Math.cos(el) * sp, vy: Math.sin(el) * sp });
  }
}
function dotTexture() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
const dot = dotTexture();
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NDUST * 3), 3));
const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.042, map: dot, transparent: true, color: 0xf2ead8, depthWrite: false, alphaTest: 0.05 }));
dustPts.frustumCulled = false; scene.add(dustPts);
const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NTRAIL * TRAILPTS * 3), 3));
const trailPts = new THREE.Points(trailGeo, new THREE.PointsMaterial({ size: 0.03, map: dot, transparent: true, color: 0xffd23f, opacity: 0.9, depthWrite: false }));
trailPts.frustumCulled = false; scene.add(trailPts);
const GM = 1.62;
function dustPos(d, t) { const T = 2 * d.vy / GM; const tt = Math.min(t, T); return [d.x0 + d.vx * tt, Math.max(0.004, d.vy * tt - 0.5 * GM * tt * tt), d.z0 + d.vz * tt]; }
function updateDust(t) {
  const pa = dustGeo.attributes.position.array;
  for (let i = 0; i < NDUST; i++) { const q = t < 0 ? [0, -5, 0] : dustPos(dust[i], t); pa.set(q, i * 3); }
  dustGeo.attributes.position.needsUpdate = true;
  const ta = trailGeo.attributes.position.array;
  for (let k = 0; k < NTRAIL; k++) {
    const d = dust[k * Math.floor(NDUST / NTRAIL)];
    for (let j = 0; j < TRAILPTS; j++) { const q = t < 0 ? [0, -5, 0] : dustPos(d, t * j / (TRAILPTS - 1)); ta.set(q, (k * TRAILPTS + j) * 3); }
  }
  trailGeo.attributes.position.needsUpdate = true;
}

// ---------- 2D overlay helpers ----------
const FONT = '"Inter", "DejaVu Sans", sans-serif';
function text(s, x, y, o = {}) {
  const { size = 72, color = '#fff', align = 'center', alpha = 1, stroke = size * 0.2, weight = 900, rot = 0, maxW = 1000 } = o;
  let { scale = 1 } = o;
  if (alpha <= 0.001) return;
  s = L(s);
  ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`;
  const mw = ctx.measureText(s).width; if (mw > maxW) scale *= maxW / mw;
  ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  if (stroke > 0) { ctx.lineWidth = stroke; ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.strokeText(s, 0, 0); }
  ctx.fillStyle = color; ctx.fillText(s, 0, 0); ctx.restore();
}
function pop(t, t0, dur = 0.22) { return t < t0 ? 0 : easeOutBack((t - t0) / dur); }
function fadeWin(t, a, b, f = 0.15) { return Math.min(ss(a, a + f, t), 1 - ss(b - f, b, t)); }
function project(v) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; }
function pill(x, y, wdt, hgt, fill, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - hgt / 2, wdt, hgt, hgt / 2); ctx.fill(); ctx.restore();
}
function label3D(v, s, o = {}) { const [x, y, z] = project(v); if (z > 1) return; text(s, (o.fixX ?? x) + (o.dx || 0), y + (o.dy || 0), { size: 54, ...o }); }
function vignette(strength = 0.55, color = '0,0,0') {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},${strength})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ---------- localization ----------
export const LANG = qs.get('lang') || 'en';
const RU = {
  'WHAT IF YOU': 'ЧТО, ЕСЛИ', 'JUMPED ON': 'ПРЫГНУТЬ', 'THE MOON?': 'НА ЛУНЕ?',
  'GRAVITY': 'ГРАВИТАЦИЯ', 'EARTH': 'ЗЕМЛЯ', 'MOON': 'ЛУНА', '9.8 m/s²': '9,8 м/с²', '1.6 m/s²': '1,6 м/с²',
  'EARTH: 0.5 m': 'ЗЕМЛЯ: 0,5 м', 'MOON: 3 m': 'ЛУНА: 3 м', 'HOOP: 3.05 m': 'КОЛЬЦО: 3,05 м',
  'HANG TIME': 'ЗАВИС В ВОЗДУХЕ', 'THE CATCH': 'ПОДВОХ', 'SUIT + BACKPACK': 'СКАФАНДР + РАНЕЦ', '≈ 90 kg': '≈ 90 кг',
  '= 1 EXTRA PERSON': '= ЕЩЁ ОДИН ЧЕЛОВЕК', 'STIFF!': 'ЖЁСТКИЙ!', 'REAL APOLLO JUMP': 'ПРЫЖОК НА «АПОЛЛОНЕ»',
  '≈ 40 cm': '≈ 40 см', '40 cm': '40 см', 'JUMP OFF THE MOON?': 'СПРЫГНУТЬ С ЛУНЫ?', 'YOU: ~3 m/s': 'ТЫ: ~3 м/с',
  'NO.': 'НЕТ.', 'ESCAPE SPEED': 'ВТОРАЯ КОСМИЧЕСКАЯ', '2.4 km/s': '2,4 км/с', '(8,600 km/h)': '(8 600 км/ч)',
  'HUMAN JUMP': 'ПРЫЖОК ЧЕЛОВЕКА', '3 m/s': '3 м/с', 'ESCAPE': 'ВТОРАЯ КОСМИЧЕСКАЯ', '2,400 m/s': '2 400 м/с',
  'SLOW MOTION': 'ЗАМЕДЛЕНИЕ', 'NO DUST CLOUD': 'НИКАКОГО ОБЛАКА', 'NO AIR =': 'НЕТ ВОЗДУХА =', 'PERFECT ARCS': 'ИДЕАЛЬНЫЕ ДУГИ',
  'NO SUIT?': 'БЕЗ СКАФАНДРА?', "YOU WOULDN'T": 'ТЫ НЕ', 'EXPLODE': 'ВЗОРВЁШЬСЯ', 'CONSCIOUS FOR': 'В СОЗНАНИИ ЕЩЁ',
};
function L(s) {
  if (LANG !== 'ru') return s;
  if (RU[s]) return RU[s];
  return s.replace(/(\d)\.(\d)/g, '$1,$2').replace(/ s$/, ' с');
}

// captions (timed to the voiceover)
const CAPS_EN = [
  [0.0, 1.9, 'WHAT IF YOU JUMPED ON THE MOON?', ['MOON?']],
  [2.03, 4.1, 'YOU CROUCH DOWN ON THE GREY DUST...', ['CROUCH']],
  [4.17, 6.3, 'AND PUSH OFF AS HARD AS YOU CAN', ['PUSH', 'OFF']],
  [6.49, 9.25, "THE MOON'S GRAVITY IS ONLY ONE-SIXTH OF EARTH'S", ['ONE-SIXTH']],
  [9.4, 11.4, 'A JUMP THAT LIFTS YOU HALF A METER ON EARTH...', ['HALF', 'METER']],
  [11.4, 13.7, 'SENDS YOU ABOUT THREE METERS UP', ['THREE', 'METERS']],
  [13.82, 15.8, "THAT'S AS HIGH AS A BASKETBALL HOOP", ['BASKETBALL', 'HOOP']],
  [15.95, 17.3, 'AND YOU HANG THERE', ['HANG']],
  [17.39, 20.1, 'ON EARTH, A JUMP LASTS LESS THAN A SECOND', ['LESS', 'THAN', 'A', 'SECOND']],
  [20.21, 23.2, 'HERE, YOU FLOAT FOR ALMOST FOUR SECONDS', ['FOUR', 'SECONDS']],
  [23.3, 24.6, "BUT THERE'S A CATCH", ['CATCH']],
  [24.71, 27.6, 'YOUR SPACESUIT WEIGHS ABOUT AS MUCH AS A SECOND PERSON', ['SECOND', 'PERSON']],
  [27.69, 28.95, "AND IT'S STIFF", ['STIFF']],
  [29.0, 32.8, 'REAL APOLLO ASTRONAUTS ONLY GOT ABOUT 40 CM OFF THE GROUND', ['40', 'CM']],
  [32.98, 34.7, 'COULD YOU JUMP RIGHT OFF THE MOON?', ['OFF', 'THE', 'MOON?']],
  [34.79, 35.4, 'NO.', ['NO.']],
  [35.45, 38.85, "YOU'D NEED TO LAUNCH AT 2.4 KILOMETERS PER SECOND", ['2.4', 'KILOMETERS', 'PER', 'SECOND']],
  [38.91, 42.4, "THAT'S ABOUT 800 TIMES FASTER THAN ANY HUMAN CAN JUMP", ['800', 'TIMES']],
  [42.65, 45.2, "WHEN YOU LAND, THE DUST DOESN'T MAKE A CLOUD", ['DOESN\'T', 'CLOUD']],
  [45.28, 46.2, 'WITH NO AIR,', ['NO', 'AIR,']],
  [46.25, 50.0, 'EVERY GRAIN FLIES IN A PERFECT ARC AND DROPS STRAIGHT BACK DOWN', ['PERFECT', 'ARC']],
  [50.19, 51.8, 'AND IF YOU JUMPED WITHOUT A SUIT?', ['WITHOUT', 'A', 'SUIT?']],
  [51.87, 53.15, "YOU WOULDN'T EXPLODE...", ['EXPLODE...']],
  [53.22, 56.5, "BUT YOU'D HAVE ABOUT 15 SECONDS BEFORE YOU PASSED OUT", ['15', 'SECONDS']],
];
// Russian lines (same order as CAPS_EN); their times come from RU_TIMES (start, end per line in the Russian voiceover)
const CAPS_RU_TEXT = [
  ['Что, если подпрыгнуть на Луне?', ['ЛУНЕ?']],
  ['Ты приседаешь на серую пыль...', ['ПРИСЕДАЕШЬ']],
  ['и отталкиваешься изо всех сил', ['ОТТАЛКИВАЕШЬСЯ']],
  ['Гравитация на Луне — всего одна шестая от земной', ['ОДНА', 'ШЕСТАЯ']],
  ['Прыжок, который на Земле поднимает тебя на полметра...', ['ПОЛМЕТРА...']],
  ['здесь подбросит тебя примерно на три метра', ['ТРИ', 'МЕТРА']],
  ['Это высота баскетбольного кольца', ['БАСКЕТБОЛЬНОГО', 'КОЛЬЦА']],
  ['И ты зависаешь в воздухе', ['ЗАВИСАЕШЬ']],
  ['На Земле прыжок длится меньше секунды', ['МЕНЬШЕ', 'СЕКУНДЫ']],
  ['А здесь ты паришь почти четыре секунды', ['ЧЕТЫРЕ', 'СЕКУНДЫ']],
  ['Но есть подвох', ['ПОДВОХ']],
  ['Скафандр весит примерно как ещё один человек,', ['ЕЩЁ', 'ОДИН', 'ЧЕЛОВЕК,']],
  ['и он очень жёсткий', ['ЖЁСТКИЙ']],
  ['Настоящие астронавты «Аполлона» подпрыгивали всего сантиметров на 40', ['40', 'САНТИМЕТРОВ']],
  ['А можно спрыгнуть с Луны насовсем?', ['СПРЫГНУТЬ', 'НАСОВСЕМ?']],
  ['Нет.', ['НЕТ.']],
  ['Для этого нужно оттолкнуться со скоростью 2,4 километра в секунду', ['2,4', 'КИЛОМЕТРА', 'В', 'СЕКУНДУ']],
  ['Это примерно в 800 раз быстрее, чем может прыгнуть человек', ['800', 'РАЗ']],
  ['Когда ты приземляешься, пыль не поднимается облаком', ['НЕ', 'ПОДНИМАЕТСЯ', 'ОБЛАКОМ']],
  ['Без воздуха...', ['ВОЗДУХА...']],
  ['каждая пылинка летит по идеальной дуге и падает обратно', ['ИДЕАЛЬНОЙ', 'ДУГЕ']],
  ['А если прыгнуть без скафандра?', ['БЕЗ', 'СКАФАНДРА?']],
  ['Ты не взорвёшься...', ['ВЗОРВЁШЬСЯ...']],
  ['но у тебя будет секунд 15, прежде чем ты потеряешь сознание', ['15', 'СЕКУНД']],
];
const RU_TIMES = JSON.parse(qs.get('ruTimes') || 'null');
const CAPS = LANG === 'ru' && RU_TIMES ? CAPS_RU_TEXT.map(([s, hl], i) => [RU_TIMES[i][0], RU_TIMES[i][1], s.toUpperCase(), hl]) : CAPS_EN;
// map output time -> English master timeline (piecewise linear between line starts)
const RU_END = RU_TIMES ? RU_TIMES[RU_TIMES.length - 1][1] + 1.05 : END;
function warp(t) {
  if (!(LANG === 'ru' && RU_TIMES)) return t;
  const a = [0, ...RU_TIMES.slice(1).map(r => r[0] - 0.12), RU_END], b = [0, ...CAPS_EN.slice(1).map(c => c[0] - 0.12), END];
  for (let i = 0; i < a.length - 1; i++) if (t <= a[i + 1]) return b[i] + (b[i + 1] - b[i]) * (t - a[i]) / (a[i + 1] - a[i]);
  return END;
}
function drawCaption(t) {
  const cap = CAPS.find(c => t >= c[0] && t < c[1]); if (!cap) return;
  const [t0, , s, hl] = cap; const size = 70; ctx.font = `900 ${size}px ${FONT}`;
  const words = s.split(' '); const lines = [[]]; let lw = 0; const space = ctx.measureText(' ').width; const maxW = 900;
  for (const wd of words) { const ww = ctx.measureText(wd).width; if (lw + ww > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(wd); lw += ww + space; }
  const k = pop(t, t0, 0.2); const sc = 0.75 + 0.25 * k; const y0 = 1390 - (lines.length - 1) * 44;
  ctx.save(); ctx.translate(W / 2, y0); ctx.scale(sc, sc);
  lines.forEach((ln, li) => {
    const tw = ln.reduce((a, wd) => a + ctx.measureText(wd).width, 0) + space * (ln.length - 1); let x = -tw / 2;
    for (const wd of ln) { const ww = ctx.measureText(wd).width; text(wd, x + ww / 2, li * 88, { size, color: hl.includes(wd) ? '#ffd23f' : '#ffffff', stroke: 16, alpha: clamp(k * 1.5) }); x += ww + space; }
  });
  ctx.restore();
}

// ---------- scene director ----------
const tmpV = new THREE.Vector3();
function setCam(px, py, pz, tx, ty, tz, fov = 50) { camera.position.set(px, py, pz); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(tx, ty, tz); }
function show(o) { for (const r of nearRocks) r.visible = !o.noRocks; ground.visible = !!o.ground; globe.visible = !!o.globe; astro.root.visible = !!o.astro; ghostRed.root.visible = !!o.ghostRed; ghostBlue.root.visible = !!o.ghostBlue; person.root.visible = !!o.person; hoop.visible = !!o.hoop; lineEarth.visible = !!o.lineEarth; lineMoon.visible = !!o.lineMoon; lineSuit.visible = !!o.lineSuit; dustPts.visible = trailPts.visible = !!o.dust; astro.helmet.visible = true; }
function sunAt(x, y, z) { sun.target.position.set(x, y, z); sun.position.set(x + 7, y + 9, z + 6); }

const V0 = 3.12; // m/s -> ~3 m apex on the Moon
const G_MOON = 1.62, G_EARTH = 9.81;

function renderScene(tOut) {
  const t = warp(tOut);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  sunAt(0, 0, 0); hemi.intensity = 0.55; renderer.toneMappingExposure = 1.05;
  placeEarth(-38, 62, -250, 17);
  const post = [];

  if (t < 1.95) { // ---- title
    show({ ground: 1, astro: 1 });
    applyJump(astro, { y: 0, p: idle(t) }, 0, 0, 0.35);
    const k = easeInOut(t / 1.95);
    setCam(lerp(2.6, 1.9, k), lerp(1.3, 1.45, k), lerp(5.6, 4.3, k), 0, 1.25, 0, 50);
    post.push(() => {
      text('WHAT IF YOU', W / 2, 300, { size: 92, scale: pop(t, 0.05), alpha: clamp(t * 6) });
      text('JUMPED ON', W / 2, 410, { size: 120, color: '#ffd23f', scale: pop(t, 0.2), alpha: clamp((t - 0.2) * 6) });
      text('THE MOON?', W / 2, 540, { size: 140, scale: pop(t, 0.38), alpha: clamp((t - 0.38) * 6) });
    });
  } else if (t < 6.3) { // ---- crouch & push off
    show({ ground: 1, astro: 1 });
    const tL = 4.7; const st = jump(t, tL, V0, G_MOON, { crouchDur: 2.4, cmax: 0.85 });
    applyJump(astro, st, 0, 0, 0.5);
    if (t < tL - 0.1) {
      const k = easeInOut((t - 1.95) / 2.6);
      setCam(lerp(2.3, 1.9, k), lerp(0.6, 0.45, k), lerp(3.9, 3.3, k), 0, lerp(0.95, 0.8, k), 0, 52);
    } else {
      const k = smooth((t - tL) / 1.4);
      setCam(2.2, 0.4, 3.6 + k * 0.8, 0, 0.9 + st.y * 0.95, 0, 56);
    }
    if (t > tL && t < tL + 0.35) { const k = (t - tL) / 0.35; camera.position.x += Math.sin(t * 90) * 0.02 * (1 - k); }
    updateDust(t > tL ? (t - tL) : -1); show({ ground: 1, astro: 1, dust: t > tL }); trailPts.visible = false;
  } else if (t < 9.3) { // ---- one-sixth gravity
    show({ ground: 1, astro: 1 });
    const st = jump(t, 4.7, V0, G_MOON); applyJump(astro, st, 0, 0, 0.5);
    updateDust(t - 4.7); dustPts.visible = true;
    const k = easeInOut((t - 6.3) / 3);
    setCam(lerp(3.2, 4.4, k), lerp(1.0, 1.4, k), lerp(6.4, 7.2, k), 0, st.y + 2.2, 0, 50);
    post.push(() => {
      const a = fadeWin(t, 6.45, 9.3);
      pill(W / 2, 360, 900, 400, 'rgba(10,12,20,0.55)', a);
      text('GRAVITY', W / 2, 225, { size: 52, color: '#bbbbbb', alpha: a, stroke: 0 });
      const bars = [['EARTH', 9.81, '#4fb0ff', '9.8 m/s²'], ['MOON', 1.62, '#ffd23f', '1.6 m/s²']];
      bars.forEach(([nm, gv, cl, lbl], i) => {
        const y = 310 + i * 110; const grow = ss(6.6 + i * 0.35, 7.3 + i * 0.35, t);
        text(nm, 150, y, { size: 46, align: 'left', alpha: a, stroke: 0 });
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = cl; ctx.beginPath(); ctx.roundRect(360, y - 28, 520 * (gv / 9.81) * grow + 4, 56, 12); ctx.fill(); ctx.restore();
        text(lbl, 360 + 520 * (gv / 9.81) * grow + 24, y, { size: 40, align: 'left', alpha: a * grow, stroke: 8 });
      });
      text('1/6', W / 2, 640, { size: 190, color: '#ffd23f', scale: pop(t, 7.4, 0.3), alpha: fadeWin(t, 7.4, 9.3) });
    });
  } else if (t < 15.8) { // ---- 0.5 m vs 3 m, basketball hoop
    show({ ground: 1, astro: 1, ghostRed: 1, hoop: 1, lineEarth: 1, lineMoon: 1 });
    hoop.position.set(0, 0, -1.6); hoop.rotation.y = Math.PI / 2;
    const ge = jump(t, 9.95, Math.sqrt(2 * G_EARTH * 0.5), G_EARTH, { crouchDur: 0.45 });
    applyJump(ghostRed, ge, 0, 1.35, Math.PI / 2);
    const sm = jump(t, 11.55, V0, G_MOON, { crouchDur: 0.6 });
    applyJump(astro, sm, 0, 0, Math.PI / 2);
    const k = easeInOut((t - 9.3) / 6.5);
    setCam(9.5, lerp(1.6, 2.6, k), 0, 0, lerp(1.5, 2.45, k), 0, 50);
    const eA = ss(10.0, 10.3, t), mA = ss(12.4, 13.0, t);
    lineEarth.position.set(0, 0.5, 0.6); lineEarth.scale.z = eA; lineEarth.userData.mat.opacity = eA;
    lineMoon.position.set(0, 3.0, 0.2); lineMoon.scale.z = mA; lineMoon.userData.mat.opacity = mA;
    post.push(() => {
      label3D(new THREE.Vector3(0, 0.5, 0), 'EARTH: 0.5 m', { color: '#ff6b6b', alpha: eA, dy: -38, size: 50, fixX: 1020, align: 'right' });
      label3D(new THREE.Vector3(0, 3.0, 0), 'MOON: 3 m', { color: '#ffd23f', alpha: mA, dy: -42, size: 58, fixX: 60, align: 'left' });
      if (t > 13.8) label3D(new THREE.Vector3(0, 4.0, -1.6), 'HOOP: 3.05 m', { size: 44, alpha: ss(13.8, 14.1, t), scale: pop(t, 13.8), stroke: 10 });
    });
  } else if (t < 23.25) { // ---- hang time
    if (t < 17.6) {
      show({ ground: 1, astro: 1 });
      const st = jump(t, 14.0, V0, G_MOON); applyJump(astro, st, 0, 0, 0.2 + (t - 15.8) * 0.15);
      const a = (t - 15.8) * 0.35;
      const cy = st.y + 1.0;
      setCam(Math.sin(a + 0.4) * 4.6, cy - 0.45, Math.cos(a + 0.4) * 4.6, 0, cy + 0.15, 0, 46);
      post.push(() => { if (t > 15.95) text('HANG TIME', W / 2, 300, { size: 96, color: '#ffd23f', scale: pop(t, 15.95), alpha: fadeWin(t, 15.95, 17.55) }); });
    } else {
      show({ ground: 1, astro: 1, ghostRed: 1 });
      const ge = jump(t, 17.95, Math.sqrt(2 * G_EARTH * 0.5), G_EARTH, { crouchDur: 0.4 });
      applyJump(ghostRed, ge, -0.95, -0.2, 0.25);
      const sm = jump(t, 19.25, V0, G_MOON, { crouchDur: 0.75 });
      applyJump(astro, sm, 0.75, 0.2, -0.15);
      const k = easeInOut((t - 17.6) / 5.65);
      setCam(lerp(1.2, -0.6, k), lerp(2.3, 2.7, k), lerp(8.2, 8.6, k), 0, 3.2, 0, 48);
      const eT = clamp(t - 17.95, 0, ge.T), mT = clamp(t - 19.25, 0, sm.T);
      post.push(() => {
        const a = fadeWin(t, 17.6, 23.25);
        pill(W / 2, 300, 920, 230, 'rgba(10,12,20,0.55)', a);
        text('EARTH', 300, 245, { size: 44, color: '#ff8080', alpha: a, stroke: 0 });
        text(eT.toFixed(1) + ' s', 300, 330, { size: 100, color: '#ff6b6b', alpha: a, stroke: 0 });
        text('MOON', 780, 245, { size: 44, color: '#ffe680', alpha: a, stroke: 0 });
        const moonAlpha = a * (t > 19.0 ? 1 : 0.35);
        text(mT.toFixed(1) + ' s', 780, 330, { size: 100, color: '#ffd23f', alpha: moonAlpha, stroke: 0, scale: t > 19.25 + sm.T ? pop(t, 19.25 + sm.T, 0.3) : 1 });
      });
    }
  } else if (t < 32.8) { // ---- spacesuit catch
    show({ ground: 1, astro: 1, ghostBlue: t > 24.6 && t < 29.0, lineSuit: t > 29.6 });
    let st;
    if (t < 27.7) st = { y: 0, p: idle(t) };
    else if (t < 29.2) { // stiff crouch attempt
      const k = (t - 27.7) / 1.5; const c = 0.28 * Math.sin(Math.PI * clamp(k * 1.25)); st = { y: 0, p: { c, arm: 0.25 * c, lean: 0.1 * c } };
      st.p.bob = Math.sin(t * 60) * 0.006 * Math.sin(Math.PI * clamp(k * 1.25));
    } else {
      const v = Math.sqrt(2 * G_MOON * 0.4); const T = 2 * v / G_MOON; const period = T + 0.55;
      const n = Math.floor((t - 29.75) / period); const tL = 29.75 + Math.max(0, n) * period;
      st = jump(t, tL, v, G_MOON, { stiff: true, crouchDur: 0.5, cmax: 0.3, tuck: 0.1 });
    }
    applyJump(astro, st, 0, 0, t < 29.2 ? -0.25 : 0.75);
    const gIn = ss(24.7, 25.2, t) * (1 - ss(28.5, 29.0, t));
    ghostBlue.root.visible = gIn > 0.01; applyJump(ghostBlue, { y: 0, p: { arm: 0.1 } }, 0.85, -0.3, -0.35);
    ghostBlue.root.scale.setScalar(lerp(0.6, 1, gIn));
    if (t < 29.2) { const k = easeInOut((t - 23.25) / 6); setCam(lerp(0.4, 0.9, k), 1.5, lerp(3.6, 4.5, k), 0.42 * ss(24.6, 25.4, t), 1.45, 0, 50); }
    else { const k = easeInOut((t - 29.2) / 3.6); setCam(lerp(3.4, 3.9, k), 1.0, lerp(3.7, 4.1, k), 0, 1.1, 0, 50); }
    lineSuit.position.set(0, 0.4, 0); lineSuit.userData.mat.opacity = ss(29.6, 30.0, t);
    post.push(() => {
      if (t < 24.7) text('THE CATCH', W / 2, 300, { size: 110, color: '#ff6b6b', scale: pop(t, 23.3), alpha: fadeWin(t, 23.3, 24.7) });
      if (t >= 24.7 && t < 27.7) {
        const a = fadeWin(t, 24.75, 27.7);
        text('SUIT + BACKPACK', W / 2, 260, { size: 70, alpha: a, scale: pop(t, 24.75) });
        text('≈ 90 kg', W / 2, 370, { size: 120, color: '#ffd23f', alpha: a, scale: pop(t, 25.0) });
        text('= 1 EXTRA PERSON', W / 2, 480, { size: 62, color: '#4fb0ff', alpha: fadeWin(t, 25.9, 27.7), scale: pop(t, 25.9) });
      }
      if (t >= 27.7 && t < 29.2) text('STIFF!', W / 2, 330, { size: 150, color: '#ff6b6b', scale: pop(t, 27.75), alpha: fadeWin(t, 27.75, 29.15), rot: -0.06 });
      if (t >= 29.2) {
        const a = fadeWin(t, 29.3, 32.8);
        text('REAL APOLLO JUMP', W / 2, 260, { size: 66, alpha: a, scale: pop(t, 29.3) });
        text('≈ 40 cm', W / 2, 380, { size: 130, color: '#ffd23f', alpha: a, scale: pop(t, 29.6) });
        label3D(new THREE.Vector3(-1.2, 0.4, 0), '40 cm', { size: 60, color: '#ffd23f', alpha: ss(29.6, 30.0, t), dy: -34 });
      }
    });
  } else if (t < 42.45) { // ---- escape velocity (globe)
    show({ globe: 1 }); sunAt(0, 10, 0); hemi.intensity = 0.35;
    placeEarth(-26, 30, -140, 7);
    miniAstro.setPose(idle(t));
    // camera pull back
    const k1 = easeInOut((t - 34.5) / 2.4);
    const cp = new THREE.Vector3(lerp(0.3, 3, k1), lerp(10.8, 6, k1), lerp(3.4, 50, k1));
    const tg = new THREE.Vector3(lerp(0.2, 2, k1), lerp(10.55, 8, k1), 0);
    if (t > 37) { const k2 = easeInOut((t - 37) / 5.45); cp.set(lerp(3, -6, k2), lerp(6, 4, k2), lerp(50, 56, k2)); tg.set(lerp(2, 4, k2), lerp(8, 14, k2), 0); }
    setCam(cp.x, cp.y, cp.z, tg.x, tg.y, tg.z, 50);
    // yellow (your jump) trail
    const sy = ss(33.25, 34.6, t); setTrail('y', sy); headY.visible = false;
    const flying = sy > 0 && sy < 1;
    miniAstro.root.position.copy(flying ? pathY(sy) : new THREE.Vector3(sy >= 1 ? 0.6 : 0, 10, 0));
    if (flying) miniAstro.root.position.y -= 0.18;
    const sg = smooth(clamp((t - 35.6) / 2.2)); setTrail('g', sg);
    post.push(() => {
      if (t < 34.75) text('JUMP OFF THE MOON?', W / 2, 300, { size: 84, scale: pop(t, 33.0), alpha: fadeWin(t, 33.0, 34.75) });
      if (t >= 33.6 && t < 34.75) { label3D(pathY(0.5), 'YOU: ~3 m/s', { size: 44, color: '#ffd23f', dy: -70, alpha: fadeWin(t, 33.6, 34.75) }); }
      if (t >= 34.75 && t < 35.9) text('NO.', W / 2, 760, { size: 300, color: '#ff3b3b', scale: lerp(1.6, 1, easeOutBack((t - 34.75) / 0.25)), alpha: fadeWin(t, 34.75, 35.9, 0.08), rot: -0.12, stroke: 30 });
      if (t >= 35.6 && t < 38.9) {
        const a = fadeWin(t, 35.6, 38.9);
        text('ESCAPE SPEED', W / 2, 260, { size: 70, alpha: a, scale: pop(t, 35.6) });
        text('2.4 km/s', W / 2, 380, { size: 140, color: '#4dff88', alpha: a, scale: pop(t, 35.9) });
        text('(8,600 km/h)', W / 2, 480, { size: 52, color: '#cccccc', alpha: fadeWin(t, 36.6, 38.9), stroke: 10 });
      }
      if (t >= 38.9) {
        const a = fadeWin(t, 38.9, 42.45);
        pill(W / 2, 370, 960, 420, 'rgba(10,12,20,0.6)', a);
        text('HUMAN JUMP', 110, 230, { size: 44, align: 'left', alpha: a, stroke: 0 });
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(110, 265, 8, 50, 3); ctx.fill(); ctx.restore();
        text('3 m/s', 140, 290, { size: 44, color: '#ffd23f', align: 'left', alpha: a, stroke: 0 });
        text('ESCAPE', 110, 370, { size: 44, align: 'left', alpha: a, stroke: 0 });
        const gw = 860 * ss(39.1, 40.0, t);
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#4dff88'; ctx.beginPath(); ctx.roundRect(110, 405, Math.max(8, gw), 50, 12); ctx.fill(); ctx.restore();
        text('2,400 m/s', 130 + Math.max(8, gw) - 20, 430, { size: 40, color: '#062b14', align: 'right', alpha: a * ss(39.6, 40.0, t), stroke: 0 });
        text('800×', W / 2, 660, { size: 220, color: '#4dff88', scale: pop(t, 40.1, 0.3), alpha: fadeWin(t, 40.1, 42.45) });
      }
    });
  } else if (t < 50.0) { // ---- dust arcs
    show({ ground: 1, astro: 1, dust: 1, noRocks: 1 });
    const tLand = 43.0; const sm = 0.42;
    const tt = t < tLand ? t : tLand + (t - tLand) * sm;
    const st = jump(tt, tLand - 2 * V0 / G_MOON, V0, G_MOON); applyJump(astro, st, 0, 0, 1.0);
    updateDust(tt - tLand);
    const k = easeInOut((t - 42.45) / 7.55);
    const a = lerp(1.25, 1.65, k);
    setCam(Math.sin(a) * lerp(4.6, 5.2, k), 0.4, Math.cos(a) * lerp(4.6, 5.2, k), 0, 0.8, 0, 50);
    post.push(() => {
      if (t > tLand) { text('SLOW MOTION', 60, 140, { size: 38, align: 'left', alpha: 0.8 * ss(43, 43.3, t), stroke: 8, color: '#ffd23f' }); }
      if (t >= 42.65 && t < 45.25) { const a2 = fadeWin(t, 42.7, 45.25); text('NO DUST CLOUD', W / 2, 330, { size: 96, scale: pop(t, 43.4), alpha: a2 }); }
      if (t >= 45.25) { const a2 = fadeWin(t, 45.3, 50); text('NO AIR =', W / 2, 270, { size: 80, scale: pop(t, 45.3), alpha: a2 }); text('PERFECT ARCS', W / 2, 380, { size: 110, color: '#ffd23f', scale: pop(t, 46.3), alpha: fadeWin(t, 46.3, 50) }); }
    });
  } else { // ---- no suit
    show({ ground: 1, person: 1 });
    const st = jump(t, 50.8, V0, G_MOON, { crouchDur: 0.6 });
    applyJump(person, st, 0, 0, 0.25);
    const k = easeInOut((t - 50) / 7.4);
    const cy = 1.25 + st.y * 0.9;
    setCam(lerp(1.4, 0.3, k), cy + 0.1, lerp(4.4, 3.3, k), 0, cy, 0, 50);
    hemi.intensity = lerp(0.55, 0.3, ss(53.2, 56, t));
    post.push(() => {
      const red = ss(53.2, 55.5, t) * (0.55 + 0.15 * Math.sin(t * 7));
      vignette(red, '170,0,0');
      if (t >= 50.2 && t < 51.85) text('NO SUIT?', W / 2, 320, { size: 120, color: '#ff6b6b', scale: pop(t, 50.25), alpha: fadeWin(t, 50.25, 51.85) });
      if (t >= 51.85 && t < 53.2) { const a = fadeWin(t, 51.9, 53.2); text("YOU WOULDN'T", W / 2, 260, { size: 70, alpha: a, scale: pop(t, 51.9) }); text('EXPLODE', W / 2, 370, { size: 130, color: '#ffd23f', alpha: a, scale: pop(t, 52.05) }); }
      if (t >= 53.2) {
        const left = Math.max(0, 15 - Math.floor(t - 53.22));
        text('CONSCIOUS FOR', W / 2, 250, { size: 62, alpha: fadeWin(t, 53.25, 60), scale: pop(t, 53.25) });
        text(left + ' s', W / 2, 400, { size: 190, color: '#ff4040', alpha: fadeWin(t, 53.25, 60), scale: 1 + 0.08 * Math.exp(-((t - 53.22) % 1) * 6) });
      }
    });
  }

  renderer.render(scene, camera);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(renderer.domElement, 0, 0, w, h);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  vignette(0.45);
  for (const f of post) f();
  drawCaption(tOut);
  // fade in / out
  const fade = Math.max(1 - ss(0, 0.25, t), ss(56.5, END - 0.1, t));
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
}

window.renderFrame = (t, q = 0.92) => { renderScene(t); return out.toDataURL('image/jpeg', q); };
window.END = LANG === 'ru' && RU_TIMES ? RU_END : END;
window.__ready = document.fonts.load(`900 64px Inter`).then(() => document.fonts.ready).then(() => true);
