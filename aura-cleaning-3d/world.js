// A&C Aura Cleaning — scroll-driven flight through a clay diorama world (three.js r170)
import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const world = document.getElementById('world');
const canvas = document.getElementById('wgl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.classList.add('noworld');
  window.dispatchEvent(new Event('world:fail'));
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;

const PAPER = 0xf4f1ea;
const scene = new THREE.Scene();
scene.background = new THREE.Color(PAPER);
scene.fog = new THREE.Fog(PAPER, 55, 120);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 260);

scene.add(new THREE.HemisphereLight(0xfffaf0, 0xd9cdb5, 1.1));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 70;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun, sun.target);

/* ---------------- helpers ---------------- */
const C = {
  cream: 0xf6f1e6, slab: 0xefe6d3, soil: 0xd7c29c, soil2: 0xc5ab7f, ink: 0x004743, ink2: 0x0a5a55,
  sun: 0xf9b233, wood: 0xd8b27f, wood2: 0xb98c5a, green: 0x6fa57c, green2: 0x4f8a63, white: 0xfffdf8,
  tile: 0xdfe7e6, blue: 0x9fc6d6, skin: 0xc98d63, box: 0xc9975a, grey: 0xc9ccd2
};
const mats = new Map();
const mat = (c, o = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0, ...o }));
  return mats.get(k);
};
const geoCache = new Map();
function rbox(w, h, d, color, r = 0.12, o) {
  const k = [w, h, d, r].join();
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999));
  const m = new THREE.Mesh(geoCache.get(k), mat(color, o));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function mesh(geo, color, o) { const m = new THREE.Mesh(geo, mat(color, o)); m.castShadow = m.receiveShadow = true; return m; }
function at(m, x, y, z, ry = 0) { m.position.set(x, y, z); m.rotation.y = ry; return m; }
// place a box by its bottom face (y = floor)
function put(g, m, x, y, z, ry = 0) { m.geometry.computeBoundingBox(); const h = m.geometry.boundingBox.max.y; g.add(at(m, x, y + h, z, ry)); return m; }

const anim = [];   // per-frame callbacks (t, dt)
const sceneOpen = []; // per scene: function(open 0..1)

function island(cx, cz, size = 16) {
  const g = new THREE.Group(); g.position.set(cx, 0, cz);
  g.add(at(rbox(size, 1.4, size, C.slab, 0.5), 0, -0.7, 0));
  g.add(at(rbox(size - 1.2, 2.2, size - 1.2, C.soil, 0.6), 0, -2.3, 0));
  g.add(at(rbox(size - 4, 2.2, size - 4, C.soil2, 0.8), 0, -4.1, 0));
  const tip = mesh(new THREE.ConeGeometry((size - 6) / 2, 4.5, 7), C.soil2, { flatShading: true });
  tip.rotation.x = Math.PI; g.add(at(tip, 0, -7.3, 0));
  scene.add(g); return g;
}
function plant(g, x, z, s = 1) {
  const p = new THREE.Group();
  p.add(at(mesh(new THREE.CylinderGeometry(0.32 * s, 0.24 * s, 0.6 * s, 12), C.ink), 0, 0.3 * s, 0));
  const leaves = mesh(new THREE.IcosahedronGeometry(0.62 * s, 1), C.green, { flatShading: true });
  p.add(at(leaves, 0, 1.05 * s, 0));
  g.add(at(p, x, 0, z)); return p;
}
function tree(g, x, z, s = 1) {
  const t = new THREE.Group();
  t.add(at(mesh(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.6 * s, 8), C.wood2), 0, 0.8 * s, 0));
  t.add(at(mesh(new THREE.IcosahedronGeometry(1.1 * s, 1), C.green2, { flatShading: true }), 0, 2.2 * s, 0));
  t.add(at(mesh(new THREE.IcosahedronGeometry(0.75 * s, 1), C.green, { flatShading: true }), 0.4 * s, 2.9 * s, 0.2 * s));
  g.add(at(t, x, 0, z)); return t;
}
function person(g, x, z, ry = 0, tool = 'mop') {
  const p = new THREE.Group();
  const body = mesh(new THREE.CapsuleGeometry(0.34, 0.62, 6, 14), C.sun); p.add(at(body, 0, 0.72, 0));
  const apron = rbox(0.5, 0.5, 0.08, C.ink, 0.04); p.add(at(apron, 0, 0.7, 0.33));
  const head = mesh(new THREE.SphereGeometry(0.27, 18, 14), C.skin); p.add(at(head, 0, 1.6, 0));
  const cap = mesh(new THREE.SphereGeometry(0.29, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), C.ink); p.add(at(cap, 0, 1.64, 0));
  const visor = rbox(0.34, 0.04, 0.22, C.ink, 0.02); p.add(at(visor, 0, 1.66, 0.28));
  let toolG = new THREE.Group();
  if (tool === 'mop') {
    toolG.add(at(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), C.wood2), 0, 0.85, 0));
    toolG.add(at(rbox(0.6, 0.12, 0.22, C.blue, 0.05), 0, 0.06, 0));
    toolG.position.set(0.48, 0, 0.32); toolG.rotation.z = -0.25;
  } else if (tool === 'spray') {
    toolG.add(at(rbox(0.22, 0.34, 0.14, C.sun, 0.05), 0, 0, 0));
    toolG.add(at(rbox(0.2, 0.1, 0.1, C.ink, 0.03), 0.04, 0.22, 0));
    toolG.position.set(0.46, 1.05, 0.3);
  } else if (tool === 'vac') {
    toolG.add(at(rbox(0.5, 0.36, 0.4, C.ink2, 0.12), 0, 0.18, 0));
    toolG.add(at(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), C.grey), 0.02, 0.9, -0.1));
    toolG.position.set(0.6, 0, 0.45);
  }
  p.add(toolG);
  p.rotation.y = ry; g.add(at(p, x, 0, z));
  const ph = Math.random() * 6;
  anim.push(t => {
    p.position.y = Math.abs(Math.sin(t * 2.4 + ph)) * 0.06;
    toolG.rotation.y = Math.sin(t * 2.4 + ph) * 0.35;
    if (tool === 'mop') toolG.position.x = 0.48 + Math.sin(t * 2.4 + ph) * 0.12;
  });
  return p;
}
function bubbles(g, x, y, z, n = 10, spread = 1.4, height = 3) {
  const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.55, envMapIntensity: 1.5 });
  const geo = new THREE.SphereGeometry(1, 16, 12);
  const list = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(geo, bm);
    b.userData = { ox: x + (Math.random() - 0.5) * spread, oz: z + (Math.random() - 0.5) * spread, s: 0.08 + Math.random() * 0.14, ph: Math.random(), sp: 0.12 + Math.random() * 0.15 };
    g.add(b); list.push(b);
  }
  anim.push(t => list.forEach(b => {
    const u = (t * b.userData.sp + b.userData.ph) % 1;
    b.position.set(b.userData.ox + Math.sin(u * 9 + b.userData.ph * 6) * 0.15, y + u * height, b.userData.oz);
    const s = b.userData.s * Math.sin(Math.PI * Math.min(1, u * 1.15));
    b.scale.setScalar(Math.max(0.001, s));
  }));
}
function sparkle(g, x, y, z, s = 0.25) {
  const m = mesh(new THREE.OctahedronGeometry(s, 0), 0x3ff3f4, { emissive: 0x00d9dc, emissiveIntensity: 0.5 });
  m.castShadow = false; m.scale.y = 1.6; g.add(at(m, x, y, z));
  const ph = Math.random() * 6;
  anim.push(t => { m.rotation.y = t * 1.5 + ph; const k = 0.6 + 0.4 * Math.sin(t * 3 + ph); m.scale.set(k, k * 1.6, k); });
  return m;
}
// L-shaped back walls for open dioramas
function backWalls(g, w = 12, h = 4.2, color = C.cream, th = 0.4) {
  g.add(at(rbox(w, h, th, color, 0.08), 0, h / 2, -w / 2));
  g.add(at(rbox(th, h, w, color, 0.08), -w / 2, h / 2, 0));
}
function windowOn(g, x, y, z, w, h, axis = 'z') {
  const fr = axis === 'z' ? rbox(w + 0.3, h + 0.3, 0.12, C.ink, 0.05) : rbox(0.12, h + 0.3, w + 0.3, C.ink, 0.05);
  const pane = axis === 'z' ? rbox(w, h, 0.14, C.blue, 0.03, { roughness: 0.15 }) : rbox(0.14, h, w, C.blue, 0.03, { roughness: 0.15 });
  g.add(at(fr, x, y, z)); g.add(at(pane, x, y, z));
}
function floor(g, w, color, y = 0.06) { const f = rbox(w, 0.12, w, color, 0.05); g.add(at(f, 0, y, 0)); return f; }
function checkerFloor(g, n, size, a, b) {
  const s = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const t = rbox(s * 0.98, 0.1, s * 0.98, (i + j) % 2 ? a : b, 0.02);
    t.castShadow = false; g.add(at(t, -size / 2 + s / 2 + i * s, 0.05, -size / 2 + s / 2 + j * s));
  }
}
function boxCard(g, x, z, w = 1.1, h = 0.8, d = 0.9, y = 0, ry = 0) {
  const b = rbox(w, h, d, C.box, 0.06); g.add(at(b, x, y + h / 2, z, ry));
  const tape = rbox(0.22, 0.02, d + 0.01, 0xe6c58f, 0.01); g.add(at(tape, x, y + h + 0.005, z, ry));
  return b;
}

/* ---------------- the spray bottle (hero product) ---------------- */
function makeBottle() {
  const b = new THREE.Group();
  b.add(at(rbox(2.1, 3.3, 1.3, C.sun, 0.42, { roughness: 0.38 }), 0, 1.65, 0));
  const shoulder = mesh(new THREE.CylinderGeometry(0.42, 0.9, 0.6, 20), C.sun, { roughness: 0.38 }); b.add(at(shoulder, 0, 3.55, 0));
  b.add(at(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.45, 20), C.ink), 0, 4.05, 0));
  b.add(at(rbox(1.9, 0.62, 0.66, C.ink, 0.2), 0.32, 4.55, 0));
  b.add(at(rbox(0.36, 0.3, 0.32, C.ink2, 0.08), 1.38, 4.6, 0));
  b.add(at(rbox(0.12, 0.12, 0.12, C.sun, 0.03), 1.6, 4.6, 0));
  const trig = rbox(0.22, 0.75, 0.3, C.ink2, 0.08); trig.rotation.z = 0.45; b.add(at(trig, 0.72, 3.95, 0));
  b.add(at(rbox(1.5, 1.4, 0.06, C.white, 0.08), 0, 1.7, 0.66));
  const dot = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), C.ink); dot.rotation.x = Math.PI / 2; b.add(at(dot, -0.42, 2.0, 0.7));
  b.add(at(rbox(0.6, 0.12, 0.04, C.ink, 0.04), 0.2, 2.06, 0.7));
  b.add(at(rbox(1.1, 0.07, 0.04, 0xcfc8b8, 0.03), 0, 1.6, 0.7));
  b.add(at(rbox(0.9, 0.07, 0.04, 0xcfc8b8, 0.03), -0.1, 1.4, 0.7));
  b.add(at(rbox(1.0, 0.07, 0.04, 0xcfc8b8, 0.03), -0.05, 1.2, 0.7));
  return b;
}

/* ---------------- islands ---------------- */
const CENTERS = [[0, 0], [27, -9], [50, 5], [73, -8], [96, 6], [119, -2]];

// 0 — Casa: roof lifts and front walls sink as the camera dives in
(() => {
  const g = island(...CENTERS[0]);
  // garden
  tree(g, -6, 5.6, 1); tree(g, 5.8, -6, 0.85); plant(g, 6.3, 5.8, 0.9);
  const path = rbox(1.6, 0.08, 4, 0xe4d8c1, 0.04); g.add(at(path, 1.2, 0.04, 5.6));
  const h = new THREE.Group(); g.add(at(h, 0, 0, -0.5));
  floor(h, 10, C.wood);
  const W = 10, H = 3.6, T = 0.35;
  h.add(at(rbox(W, H, T, C.cream, 0.08), 0, H / 2, -W / 2));
  h.add(at(rbox(T, H, W, C.cream, 0.08), -W / 2, H / 2, 0));
  windowOn(h, 2.4, 2.1, -W / 2 + 0.2, 2.2, 1.4); windowOn(h, -W / 2 + 0.2, 2.1, -1.8, 2.2, 1.4, 'x');
  // front walls (sink on open)
  const front = new THREE.Group(); h.add(front);
  front.add(at(rbox(W, H, T, 0xf1e9d8, 0.08), 0, H / 2, W / 2));
  front.add(at(rbox(T, H, W, 0xf1e9d8, 0.08), W / 2, H / 2, 0));
  front.add(at(rbox(1.3, 2.3, 0.1, C.sun, 0.06), 1.2, 1.15, W / 2 + 0.2));
  windowOn(front, -2.6, 2.1, W / 2 + 0.2, 2, 1.3); windowOn(front, W / 2 + 0.2, 2.1, 2, 2, 1.3, 'x'); windowOn(front, W / 2 + 0.2, 2.1, -2.4, 2, 1.3, 'x');
  // roof
  const roof = new THREE.Group(); h.add(at(roof, 0, H, 0));
  const rl = rbox(W + 1.2, 0.35, 6.4, C.ink, 0.1); rl.rotation.x = 0.62; roof.add(at(rl, 0, 1.55, -2.6));
  const rr = rbox(W + 1.2, 0.35, 6.4, C.ink, 0.1); rr.rotation.x = -0.62; roof.add(at(rr, 0, 1.55, 2.6));
  roof.add(at(rbox(0.9, 1.6, 0.9, C.cream, 0.08), 2.8, 2.6, -1.6));
  // interior
  put(h, rbox(3.6, 0.04, 2.6, C.sun, 0.02), -0.6, 0.12, 0.4).castShadow = false;
  put(h, rbox(3.4, 0.55, 1.2, C.ink2, 0.2), -1.6, 0.12, -3.6);
  put(h, rbox(3.4, 0.7, 0.35, C.ink2, 0.15), -1.6, 0.5, -4.15);
  put(h, rbox(0.4, 0.45, 1.2, C.ink2, 0.12), -3.3, 0.5, -3.6); put(h, rbox(0.4, 0.45, 1.2, C.ink2, 0.12), 0.1, 0.5, -3.6);
  put(h, rbox(0.7, 0.3, 0.5, C.sun, 0.14), -2.4, 0.67, -3.65);
  put(h, rbox(1.5, 0.45, 0.9, C.wood2, 0.08), -0.8, 0.12, -1.3);
  put(h, rbox(0.4, 0.4, 0.4, C.white, 0.15), -0.6, 0.57, -1.3);
  put(h, rbox(0.4, 1.2, 2.6, C.wood2, 0.06), -4.5, 0.12, 1.2);
  put(h, rbox(0.12, 0.9, 1.6, 0x23293a, 0.04), -4.25, 1.4, 1.2);
  plant(h, -4.2, -4.2, 1); plant(h, 3.8, -4.2, 0.8);
  put(h, rbox(1.8, 0.8, 1.2, C.white, 0.1), 3, 0.12, 2.6);
  const lamp = new THREE.Group(); lamp.add(at(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 8), C.ink), 0, 1, 0));
  lamp.add(at(mesh(new THREE.ConeGeometry(0.45, 0.5, 16, 1, true), C.sun, { side: THREE.DoubleSide }), 0, 2.1, 0)); h.add(at(lamp, 1.6, 0.12, -4.1));
  person(h, 1.6, 0.8, -0.6, 'vac'); person(h, -2.2, 2.6, 0.8, 'mop');
  sparkle(h, 0.4, 1.4, 1.6); sparkle(h, -1.2, 2.1, -2.2, 0.18); sparkle(h, 2.6, 1.8, 2.4, 0.2);
  sceneOpen[0] = o => {
    roof.position.y = H + o * 9; roof.rotation.z = o * 0.25; roof.visible = o < 0.98;
    front.position.y = -o * (H + 0.2); front.visible = o < 0.98;
  };
})();

// 1 — Cocina
(() => {
  const g = island(...CENTERS[1]);
  checkerFloor(g, 8, 12, 0xf3eee4, 0xdfe5e4);
  backWalls(g, 12, 4.2, 0xf4efe3);
  // backsplash tiles
  g.add(at(rbox(11.6, 1.1, 0.06, 0xdfe7e6, 0.02), 0, 1.75, -5.77));
  g.add(at(rbox(0.06, 1.1, 11.6, 0xdfe7e6, 0.02), -5.77, 1.75, 0));
  // counters along back wall
  for (let i = 0; i < 5; i++) { put(g, rbox(1.9, 1.05, 1.2, C.ink, 0.06), -3.8 + i * 1.95, 0.1, -5.1); }
  g.add(at(rbox(10, 0.14, 1.36, C.white, 0.05), -0.05, 1.22, -5.05));
  for (let i = 0; i < 3; i++) put(g, rbox(1.2, 1.05, 1.9, C.ink, 0.06), -5.1, 0.1, -3 + i * 1.95);
  g.add(at(rbox(1.36, 0.14, 6, C.white, 0.05), -5.05, 1.22, -1.05));
  // upper cabinets
  for (let i = 0; i < 4; i++) g.add(at(rbox(1.9, 1.1, 0.7, C.white, 0.06), -3.3 + i * 2, 3.2, -5.35));
  // stove + hood
  g.add(at(rbox(1.6, 0.04, 1, 0x2b2f38, 0.02), 1.2, 1.31, -5.05));
  [[-0.35, -0.2], [0.35, -0.2], [-0.35, 0.2], [0.35, 0.2]].forEach(([dx, dz]) => g.add(at(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16), 0x111111), 1.2 + dx, 1.34, -5.05 + dz)));
  g.add(at(mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.35, 16), C.sun), 0.85, 1.5, -5.25));
  // sink
  g.add(at(rbox(1.1, 0.1, 0.7, 0xb8c2c8, 0.04, { roughness: 0.3, metalness: 0.4 }), -2.6, 1.28, -5.05));
  const fau = mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16, Math.PI), C.grey, { metalness: 0.6, roughness: 0.3 }); g.add(at(fau, -2.6, 1.5, -5.45));
  // fridge
  put(g, rbox(1.5, 3.6, 1.3, 0xe9e5dc, 0.12), 4.9, 0.1, -5.0);
  g.add(at(rbox(0.08, 1.2, 0.08, C.ink, 0.03), 4.3, 2.3, -4.3));
  // island counter
  put(g, rbox(3.6, 1.05, 1.6, C.sun, 0.1), 1.0, 0.1, 0.6);
  g.add(at(rbox(3.9, 0.14, 1.9, C.white, 0.06), 1.0, 1.22, 0.6));
  const bowl = mesh(new THREE.SphereGeometry(0.45, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), C.white); g.add(at(bowl, 1.8, 1.75, 0.6));
  [[0, 0xe24a3b], [0.25, 0xf2a33a], [-0.2, 0x8bbf5a]].forEach(([dx, c]) => g.add(at(mesh(new THREE.SphereGeometry(0.17, 12, 10), c), 1.8 + dx, 1.72, 0.6 + dx * 0.4)));
  // stools
  [-0.2, 1.0, 2.2].forEach(x => { g.add(at(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), C.ink), x, 0.55, 2)); g.add(at(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16), C.wood), x, 1.02, 2)); });
  plant(g, 4.9, 2.8, 1.1); tree(g, 6, 6, 0.8);
  person(g, -3.6, -3.3, 0.9, 'spray');
  bubbles(g, -2.6, 1.35, -5.0, 9, 0.8, 2.6);
  sparkle(g, 1.2, 2.4, -4.2, 0.2); sparkle(g, -4.4, 2.0, -1.5, 0.18); sparkle(g, 2.8, 2.2, 0.6, 0.2);
})();

// 2 — Baño
(() => {
  const g = island(...CENTERS[2]);
  checkerFloor(g, 10, 12, 0xffffff, 0xe3ebec);
  backWalls(g, 12, 4.2, C.tile);
  for (let i = 0; i < 5; i++) { g.add(at(rbox(11.6, 0.03, 0.04, 0xc9d6d8, 0.01), 0, 0.85 * (i + 1), -5.78)); g.add(at(rbox(0.04, 0.03, 11.6, 0xc9d6d8, 0.01), -5.78, 0.85 * (i + 1), 0)); }
  // tub
  put(g, rbox(5.2, 1.3, 2.4, C.white, 0.45), -1.8, 0.1, -4.4);
  g.add(at(rbox(4.6, 0.1, 1.8, 0x8fc3d8, 0.08, { roughness: 0.1 }), -1.8, 1.25, -4.4));
  for (let i = 0; i < 14; i++) g.add(at(mesh(new THREE.SphereGeometry(0.18 + Math.random() * 0.2, 12, 10), C.white), -3.8 + Math.random() * 4, 1.38, -5.1 + Math.random() * 1.4));
  g.add(at(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), C.grey, { metalness: 0.6, roughness: 0.3 }), -4.0, 2.2, -5.6));
  g.add(at(mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.12, 16), C.grey, { metalness: 0.6, roughness: 0.3 }), -4.0, 2.9, -5.4));
  bubbles(g, -1.8, 1.4, -4.4, 12, 3.2, 3);
  // vanity + mirror
  put(g, rbox(1.4, 1.1, 2.4, C.wood, 0.08), -5.0, 0.1, 0.4);
  g.add(at(rbox(1.5, 0.14, 2.6, C.white, 0.05), -5.0, 1.28, 0.4));
  g.add(at(mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.2, 18), C.white), -5.0, 1.42, 0.4));
  g.add(at(rbox(0.08, 1.6, 1.4, 0xbfe0ea, 0.3, { roughness: 0.05, metalness: 0.2 }), -5.75, 2.6, 0.4));
  // toilet
  put(g, rbox(0.9, 0.9, 0.5, C.white, 0.2), -5.4, 0.1, 3.4, Math.PI / 2);
  g.add(at(mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.55, 18), C.white), -4.8, 0.4, 3.4));
  // towel rail + towel
  g.add(at(rbox(1.8, 0.06, 0.06, C.grey, 0.02), 2.6, 2.5, -5.65));
  g.add(at(rbox(0.9, 1.1, 0.12, C.sun, 0.05), 2.3, 2.0, -5.6));
  g.add(at(rbox(0.7, 0.9, 0.12, C.white, 0.05), 3.3, 2.1, -5.6));
  put(g, rbox(2.2, 0.05, 1.3, C.sun, 0.04), 0.2, 0.1, -1.8).castShadow = false;
  plant(g, 4.6, -4.6, 1); put(g, rbox(0.8, 0.8, 0.8, C.ink, 0.15), 4.6, 0.1, -2.8);
  person(g, 1.6, 0.6, -0.4, 'mop');
  tree(g, 6, 5.6, 0.75);
  sparkle(g, -3.2, 2.2, -3.6, 0.2); sparkle(g, -5.0, 3.6, 0.2, 0.22); sparkle(g, 0.8, 1.6, 1.8, 0.16);
})();

// 3 — Mudanza
(() => {
  const g = island(...CENTERS[3]);
  floor(g, 12, 0xe8dcc6);
  backWalls(g, 12, 4.2, 0xf6f1e6);
  windowOn(g, 1.5, 2.3, -5.75, 3, 1.6); windowOn(g, -5.75, 2.3, -0.5, 2.6, 1.6, 'x');
  // stacked boxes
  boxCard(g, -3.6, -3.8, 1.4, 1, 1.1); boxCard(g, -3.4, -3.8, 1.1, 0.8, 0.9, 1.0, 0.2);
  boxCard(g, -1.8, -4.2, 1.2, 1, 1); boxCard(g, -4.6, -1.8, 1, 0.9, 1.2, 0, 0.3);
  boxCard(g, -4.4, -1.6, 0.9, 0.7, 0.8, 0.9, -0.2); boxCard(g, 0.0, -4.3, 0.9, 0.7, 0.8);
  // rolled rug + lamp
  const rug = mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.6, 16), C.sun); rug.rotation.z = Math.PI / 2; g.add(at(rug, -1.0, 0.42, -2.4));
  // truck outside
  const tr = new THREE.Group(); tr.scale.setScalar(0.72); g.add(at(tr, -3.4, 0, 5.9, 0.15));
  tr.add(at(rbox(3.2, 2.1, 1.9, C.sun, 0.14), -0.6, 1.45, 0));
  tr.add(at(rbox(1.4, 1.5, 1.8, C.ink, 0.2), 1.75, 1.15, 0));
  tr.add(at(rbox(0.5, 0.7, 1.7, C.blue, 0.1, { roughness: 0.15 }), 2.25, 1.45, 0));
  tr.add(at(rbox(3.0, 0.14, 1.94, C.ink, 0.04), -0.6, 1.1, 0));
  [[-1.5, 0.95], [-1.5, -0.95], [1.6, 0.95], [1.6, -0.95]].forEach(([x, z]) => { const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18), 0x1a1d24); w.rotation.x = Math.PI / 2; tr.add(at(w, x, 0.42, z)); });
  boxCard(tr, -2.6, 0, 0.8, 0.7, 0.8, 0.1);
  person(g, 0.6, -0.6, 0.6, 'mop');
  person(g, 3.4, -3.4, -0.8, 'spray');
  tree(g, -6, 5.8, 0.9); plant(g, -5.2, 3.8, 0.8);
  sparkle(g, 0.4, 1.4, -2.2, 0.2); sparkle(g, 2.8, 1.9, -1.0, 0.18); sparkle(g, -2.0, 2.4, 0.6, 0.22);
})();

// 4 — Oficina
(() => {
  const g = island(...CENTERS[4]);
  floor(g, 12, 0xd7dbe0);
  backWalls(g, 12, 4.2, 0xf2efe8);
  windowOn(g, -1, 2.4, -5.75, 7, 1.8);
  // glass partition
  g.add(at(rbox(0.12, 2.8, 5, 0xcfe4ec, 0.04, { transparent: true, opacity: 0.45, roughness: 0.05 }), 2.6, 1.5, 2.6));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const x = -3.4 + c * 3.4, z = -3.0 + r * 3.1;
    put(g, rbox(2.6, 0.12, 1.3, C.white, 0.05), x, 1.05, z);
    [[-1.15, -0.5], [1.15, -0.5], [-1.15, 0.5], [1.15, 0.5]].forEach(([dx, dz]) => g.add(at(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), C.ink), x + dx, 0.6, z + dz)));
    g.add(at(rbox(1.1, 0.7, 0.08, 0x23293a, 0.04), x, 1.75, z - 0.35));
    g.add(at(rbox(0.12, 0.4, 0.12, 0x23293a, 0.03), x, 1.35, z - 0.35));
    put(g, rbox(0.8, 0.12, 0.8, C.sun, 0.06), x, 0.55, z + 0.95);
    put(g, rbox(0.8, 0.8, 0.12, C.sun, 0.06), x, 0.67, z + 1.3);
    g.add(at(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), C.ink), x, 0.35, z + 0.95));
  }
  plant(g, 4.8, -4.8, 1.3); plant(g, -5, 4.6, 1.1);
  // cleaning trolley
  const cart = new THREE.Group(); g.add(at(cart, 4.2, 0, 4.2, 0.4));
  cart.add(at(rbox(1.2, 0.9, 0.7, C.sun, 0.08), 0, 0.6, 0));
  cart.add(at(mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.45, 14), C.ink), 0.95, 0.38, 0));
  cart.add(at(rbox(0.16, 0.3, 0.14, C.sun, 0.04), -0.2, 1.2, 0)); cart.add(at(rbox(0.16, 0.3, 0.14, C.blue, 0.04), 0.1, 1.2, 0));
  person(g, 1.2, 1.4, -1.2, 'vac');
  tree(g, 6.2, -1, 0.7);
  sparkle(g, -3.4, 2.4, -3.0, 0.18); sparkle(g, 0.0, 2.2, 0.2, 0.2); sparkle(g, 3.8, 2.0, 3.2, 0.2);
})();

// 5 — Final: the bottle on a pedestal
let heroBottle;
(() => {
  const g = island(...CENTERS[5], 14);
  floor(g, 10, 0xfaf6ec);
  g.add(at(mesh(new THREE.CylinderGeometry(3, 3.3, 0.7, 40), C.ink), 0, 0.45, 0));
  g.add(at(mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 40), C.sun), 0, 0.95, 0));
  heroBottle = makeBottle(); heroBottle.scale.setScalar(1.15); g.add(at(heroBottle, 0, 1.1, 0));
  // ring of sparkles
  const ring = new THREE.Group(); g.add(ring);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; sparkle(ring, Math.cos(a) * 4.2, 2.2 + Math.sin(i * 1.7) * 1.6, Math.sin(a) * 4.2, 0.2 + (i % 3) * 0.08); }
  anim.push(t => { ring.rotation.y = t * 0.2; heroBottle.rotation.y = -0.5 + Math.sin(t * 0.6) * 0.35; heroBottle.position.y = 1.1 + Math.sin(t * 1.2) * 0.12; });
  // bucket + sponge
  const bk = new THREE.Group(); g.add(at(bk, -3.6, 0.1, 2.6));
  bk.add(at(mesh(new THREE.CylinderGeometry(0.75, 0.6, 1.1, 20), C.ink), 0, 0.55, 0));
  for (let i = 0; i < 6; i++) bk.add(at(mesh(new THREE.SphereGeometry(0.22 + Math.random() * 0.1, 12, 10), C.white), (Math.random() - 0.5) * 0.9, 1.15, (Math.random() - 0.5) * 0.9));
  const handle = mesh(new THREE.TorusGeometry(0.72, 0.04, 8, 24, Math.PI), C.sun); bk.add(at(handle, 0, 1.1, 0));
  put(g, rbox(1.1, 0.5, 0.7, C.sun, 0.14), 3.6, 0.1, 2.2, 0.4);
  put(g, rbox(1.1, 0.18, 0.7, C.green2, 0.06), 3.6, 0.6, 2.2, 0.4);
  plant(g, 4, -3.4, 1.1); tree(g, -4.8, -4, 0.8);
})();

/* ---------------- clouds ---------------- */
const clouds = [];
const cloudMat = mat(0xffffff, { roughness: 1 });
function cloud(x, y, z, s) {
  const c = new THREE.Group();
  [[0, 0, 0, 1.6], [1.6, -0.2, 0.3, 1.2], [-1.5, -0.3, -0.2, 1.1], [0.6, 0.7, -0.4, 1.0]].forEach(([dx, dy, dz, r]) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat); m.position.set(dx, dy, dz); c.add(m);
  });
  c.scale.set(s, s * 0.7, s); c.position.set(x, y, z); scene.add(c); clouds.push(c);
}
cloud(14, 5, 8, 1.1); cloud(38, 7, -18, 1.3); cloud(60, 4, 16, 1); cloud(84, 6, -16, 1.2); cloud(108, 5, 14, 1.1); cloud(-12, 6, -10, 1.2); cloud(25, -6, 10, 1.5); cloud(70, -7, 12, 1.4);
anim.push((t) => clouds.forEach((c, i) => { c.position.x += Math.sin(t * 0.2 + i) * 0.004; }));

/* ---------------- camera path ---------------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const keys = []; // {p, t, w}
const sceneStart = [];
CENTERS.forEach(([cx, cz], i) => {
  const last = i === CENTERS.length - 1;
  const c = V(cx, 0, cz);
  sceneStart[i] = keys.length;
  const estOff = i === 0 ? V(24, 22, 28) : V(21, 19, 24);
  keys.push({ p: c.clone().add(estOff), t: c.clone().add(V(0, 0.5, 0)), w: i === 0 ? 0 : 0.6, s: i });           // establishing
  const dive = last ? V(10, 7, 15) : V(10.5, 8.2, 12.5);
  keys.push({ p: c.clone().add(dive), t: c.clone().add(last ? V(0, 3.4, 0) : V(-0.8, 1.2, -1.0)), w: 1.15, s: i }); // dive in
  const hold = last ? V(6.5, 6, 15.5) : V(7.5, 7.6, 13.5);
  keys.push({ p: c.clone().add(hold), t: c.clone().add(last ? V(0, 3.6, 0) : V(-1.2, 1.2, -1.4)), w: 0.8, s: i }); // drift while copy reads
  if (!last) {
    const n = V(CENTERS[i + 1][0], 0, CENTERS[i + 1][1]);
    const mid = c.clone().lerp(n, 0.5).add(V(10, 24, 24));
    keys.push({ p: mid, t: c.clone().lerp(n, 0.6).add(V(0, -2, 0)), w: 0.6, s: i });                               // rise & hop
  }
});
const posCurve = new THREE.CatmullRomCurve3(keys.map(k => k.p), false, 'centripetal');
const tgtCurve = new THREE.CatmullRomCurve3(keys.map(k => k.t), false, 'centripetal');
const cum = []; let tot = 0; keys.forEach((k, i) => { tot += i ? k.w : 0; cum.push(tot); });
world.style.setProperty('--world-len', (tot * 42 + 100) + 'vh');

function kfAt(progress) { // progress 0..1 → fractional key index
  const w = progress * tot;
  let i = 0; while (i < cum.length - 2 && cum[i + 1] < w) i++;
  const f = cum[i + 1] === cum[i] ? 0 : (w - cum[i]) / (cum[i + 1] - cum[i]);
  const e = f * f * (3 - 2 * f);
  return i + (f + (e - f) * 0.7);
}

/* ---------------- copy + rail ---------------- */
const copies = [...document.querySelectorAll('.wc')];
const dots = [...document.querySelectorAll('.rail button')];
dots.forEach((d, i) => d.addEventListener('click', () => {
  const k = sceneStart[i] + 2;
  const p = cum[k] / tot, r = world.getBoundingClientRect();
  const top = r.top + scrollY + p * (world.offsetHeight - innerHeight);
  scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}));
const hint = document.querySelector('.whint');
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------------- sizing ---------------- */
let W = 0, H = 0, portrait = false;
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (w === W && Math.abs(h - H) < 120 && W) return;
  W = w; H = h; portrait = w / h < 0.9;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = portrait ? 46 : 32;
  // shift the world right on desktop so copy sits on the left, up on phones so copy sits below
  if (portrait) camera.setViewOffset(w, h, 0, h * 0.13, w, h);
  else if (w > 900) camera.setViewOffset(w, h, -w * 0.14, 0, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  needs = true;
}
addEventListener('resize', resize);

/* ---------------- loop ---------------- */
let needs = true, visible = true, kfS = 0, last = performance.now();
const pTmp = V(0, 0, 0), tTmp = V(0, 0, 0);
new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) needs = true; }).observe(world);

function progress() {
  const r = world.getBoundingClientRect();
  const span = world.offsetHeight - innerHeight;
  return Math.min(1, Math.max(0, -r.top / span));
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!visible) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const target = kfAt(progress());
  kfS += (target - kfS) * (reduce ? 1 : 1 - Math.pow(0.0009, dt));
  if (Math.abs(target - kfS) < 0.0005) kfS = target;
  const u = kfS / (keys.length - 1);
  posCurve.getPoint(u, pTmp); tgtCurve.getPoint(u, tTmp);
  if (portrait) { pTmp.sub(tTmp).multiplyScalar(1.15).add(tTmp); }
  camera.position.copy(pTmp); camera.lookAt(tTmp);
  sun.position.copy(tTmp).add(V(10, 22, 9)); sun.target.position.copy(tTmp);

  // casa opens as we dive
  sceneOpen[0](ss(0.15, 0.95, kfS));

  // copy blocks: 0 = intro, 1..6 = scenes
  const intro = 1 - ss(0.12, 0.55, kfS);
  copies.forEach((el, i) => {
    let a;
    if (i === 0) a = intro;
    else { const s = sceneStart[i - 1]; a = i === 1 ? ss(0.75, 1.15, kfS) * (1 - ss(2.2, 2.75, kfS)) : ss(s + 0.7, s + 1.15, kfS) * (i === copies.length - 1 ? 1 : 1 - ss(s + 2.2, s + 2.75, kfS)); }
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 18).toFixed(1)}px)`;
    el.style.visibility = a < 0.01 ? 'hidden' : 'visible';
    el.inert = a < 0.5;
  });
  const cur = Math.min(CENTERS.length - 1, keys[Math.min(keys.length - 1, Math.round(kfS))].s);
  dots.forEach((d, i) => d.setAttribute('aria-current', i === cur ? 'step' : 'false'));
  if (hint) hint.style.opacity = (1 - ss(0.05, 0.3, kfS)).toFixed(2);

  if (!reduce) anim.forEach(f => f(now / 1000, dt));
  renderer.render(scene, camera);
}
resize();
requestAnimationFrame(frame);
document.body.classList.add('world-on');
window.dispatchEvent(new Event('world:ready'));
