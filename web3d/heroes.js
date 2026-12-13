// The first seventeen original little heroes, built from code. One shared chibi body (big head, small armoured body, two arms,
// two boots); each hero then gets its own head, hair or helmet, cape, props and effects. Feet stand at y = -0.95.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mesh, std, glow, coin, paint } from './kit.js';

const R = 0.62;                       // head radius
const PI = Math.PI;

/* ---------- materials and shapes ---------- */
const gloss = (color, metal = 0.62, rough = 0.24, extra) => new THREE.MeshPhysicalMaterial({ color, metalness: metal, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.18, ...extra });
const soft = (color, rough = 0.65) => std(color, 0.05, rough);
const sph = (r, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 28, 20), mat, parent, x, y, z); m.scale.set(sx, sy, sz); return m; };
const box = (w, h, d, r, mat, parent, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat, parent, x, y, z);
const cyl = (rt, rb, h, mat, parent, x, y, z, seg = 24) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, x, y, z);
const cone = (r, h, mat, parent, x, y, z, seg = 20) => mesh(new THREE.ConeGeometry(r, h, seg), mat, parent, x, y, z);
const tor = (r, t, mat, parent, x, y, z, arc = PI * 2) => mesh(new THREE.TorusGeometry(r, t, 10, 40, arc), mat, parent, x, y, z);
const cap = (r, len, mat, parent, x, y, z) => mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat, parent, x, y, z);
const rot = (m, x = 0, y = 0, z = 0) => { m.rotation.set(x, y, z); return m; };
function extrude(points, depth, mat, parent, x, y, z, bevel = 0.018) {
  const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  return mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }), mat, parent, x, y, z - depth / 2);
}
const star = (r, k = 5, inner = 0.45) => Array.from({ length: k * 2 }, (_, i) => { const a = i * PI / k + PI / 2, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const poly = (r, k, turn = PI / 2) => Array.from({ length: k }, (_, i) => { const a = i * 2 * PI / k + turn; return [Math.cos(a) * r, Math.sin(a) * r]; });

/* ---------- faces: painted on a canvas and wrapped round the front of the head ---------- */
function facePainter(kind, eye, brow) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  let shown = '';
  const draw = (m) => {
    if (m === shown) return; shown = m;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 256); g.shadowBlur = 0; g.lineCap = g.lineJoin = 'round';
    if (m === 'wail') {
      // crying out loud: eyes squeezed shut and an open mouth
      if (kind === 'visor') { g.fillStyle = '#0b0920'; g.beginPath(); g.roundRect(40, 36, 432, 180, 80); g.fill(); }
      g.strokeStyle = g.shadowColor = kind === 'skin' ? '#2a1220' : eye; g.shadowBlur = kind === 'skin' ? 0 : 26; g.lineWidth = 20;
      for (const s of [-1, 1]) { const x = 256 + s * 86; g.beginPath(); g.moveTo(x + s * 34, 96); g.lineTo(x - s * 24, 126); g.lineTo(x + s * 34, 154); g.stroke(); }
      g.fillStyle = kind === 'skin' ? '#7a2438' : eye; g.beginPath(); g.ellipse(256, 196, 34, 26, 0, 0, 7); g.fill();
      tex.needsUpdate = true; return;
    }
    if (kind === 'visor') { g.fillStyle = '#0b0920'; g.beginPath(); g.roundRect(40, 36, 432, 180, 80); g.fill(); }
    for (const s of [-1, 1]) {
      const x = 256 + s * 86, y = 128;
      if (kind === 'skin') {
        if (m === 'happy' || m === 'blink') { g.strokeStyle = '#2a1220'; g.lineWidth = 13; g.beginPath(); if (m === 'happy') g.arc(x, y + 16, 32, PI * 1.12, PI * 1.88); else { g.moveTo(x - 32, y + 4); g.lineTo(x + 32, y + 4); } g.stroke(); }
        else {
          g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 40, 45, 0, 0, 7); g.fill();
          g.fillStyle = eye; g.beginPath(); g.ellipse(x - s * 4, y + 4, 27, 33, 0, 0, 7); g.fill();
          g.fillStyle = '#160a1e'; g.beginPath(); g.ellipse(x - s * 4, y + 6, 14, 18, 0, 0, 7); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s * 4 + 9, y - 9, 9, 0, 7); g.fill();
          g.strokeStyle = '#2a1220'; g.lineWidth = 9; g.beginPath(); g.ellipse(x, y, 41, 46, 0, PI * 1.08, PI * 1.92); g.stroke();
        }
        g.strokeStyle = brow; g.lineWidth = 15; g.beginPath();
        const tilt = m === 'sad' ? -s * 16 : m === 'happy' ? 0 : -s * 4;
        g.moveTo(x - 36, y - 68 - tilt); g.lineTo(x + 36, y - 68 + tilt); g.stroke();
      } else {
        g.fillStyle = g.strokeStyle = g.shadowColor = eye; g.shadowBlur = 30;
        g.beginPath();
        if (m === 'happy') { g.lineWidth = 24; g.arc(x, y + 18, 38, PI * 1.12, PI * 1.88); g.stroke(); }
        else if (m === 'blink') { g.lineWidth = 16; g.moveTo(x - 38, y); g.lineTo(x + 38, y); g.stroke(); }
        else {
          if (m === 'sad') {   // drooping lids, only when it is sad
            g.moveTo(x - 46, y - 12 + s * 24); g.lineTo(x + 46, y - 12 - s * 24);
            g.quadraticCurveTo(x + 40, y + 46, x, y + 44); g.quadraticCurveTo(x - 40, y + 46, x - 46, y - 12 + s * 24);
          } else g.ellipse(x, y, 37, 46, 0, 0, 7);   // wide open and awake
          g.fill(); g.shadowBlur = 6; g.fillStyle = '#fff';
          g.beginPath(); g.arc(x + 13, y - (m === 'sad' ? -4 : 17), m === 'sad' ? 9 : 14, 0, 7); g.fill();
          g.beginPath(); g.arc(x - 13, y + 19, 7, 0, 7); g.fill();
        }
      }
    }
    if (kind !== 'skin') {
      // a small glowing smile, so a resting face never looks blank
      g.shadowColor = g.strokeStyle = eye; g.shadowBlur = 18; g.lineWidth = 9; g.beginPath();
      if (m === 'sad') g.arc(256, 232, 20, PI * 1.2, PI * 1.8); else g.arc(256, 186, m === 'happy' ? 30 : 24, PI * 0.2, PI * 0.8);
      g.stroke();
    }
    g.shadowBlur = 0;
    if (kind === 'skin') {
      g.strokeStyle = '#7a2438'; g.lineWidth = 9; g.beginPath();
      if (m === 'happy') { g.fillStyle = '#7a2438'; g.arc(256, 196, 22, 0, PI); g.fill(); } else if (m === 'sad') g.arc(256, 228, 20, PI * 1.2, PI * 1.8); else g.arc(256, 184, 28, PI * 0.18, PI * 0.82);
      g.stroke();
      g.fillStyle = 'rgba(255,110,130,.34)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(256 + s * 152, 178, 26, 15, 0, 0, 7); g.fill(); }
    }
    tex.needsUpdate = true;
  };
  return { tex, draw };
}
function addFace(hero, kind, eye, brow = '#2a1220', radius = R * 1.012, stretch = 1) {
  const f = facePainter(kind, eye, brow);
  const m = mesh(new THREE.SphereGeometry(radius, 40, 28, PI / 2 - 0.98, 1.96, PI / 2 - 0.42, 0.98), new THREE.MeshBasicMaterial({ map: f.tex, transparent: true, depthWrite: false, toneMapped: false }), hero.head);
  m.renderOrder = 2; m.scale.x = stretch;
  hero.face = f.draw; f.draw('open');
}

/* ---------- shared parts ---------- */
function body(hero, p) {
  const main = gloss(p.main), dark = gloss(p.dark, 0.5, 0.35), trim = gloss(p.trim, 0.9, 0.22);
  const g = hero.root;
  box(0.54, 0.42, 0.4, 0.17, main, g, 0, -0.36, 0);
  sph(0.2, dark, g, 0, -0.55, 0, 1.3, 0.75, 1);
  tor(0.235, 0.036, trim, g, 0, -0.52, 0).rotation.x = PI / 2;
  box(0.13, 0.1, 0.06, 0.02, trim, g, 0, -0.52, 0.225);
  for (const s of [-1, 1]) {
    cap(0.095, 0.14, dark, g, s * 0.15, -0.7, 0);
    box(0.24, 0.2, 0.32, 0.09, main, g, s * 0.165, -0.86, 0.035);
    tor(0.11, 0.022, trim, g, s * 0.155, -0.77, 0.01).rotation.x = PI / 2;
    box(0.06, 0.26, 0.04, 0.018, trim, g, s * 0.2, -0.36, 0.19).rotation.z = s * 0.45;
    const arm = new THREE.Group(); arm.position.set(s * 0.33, -0.24, 0); g.add(arm);
    sph(0.125, trim, arm, s * 0.01, 0.01, 0, 1.1, 0.85, 1.05);
    cap(0.075, 0.17, dark, arm, s * 0.07, -0.13, 0);
    sph(0.125, main, arm, s * 0.13, -0.3, 0.02);
    tor(0.092, 0.024, trim, arm, s * 0.11, -0.23, 0.01).rotation.x = PI / 2;
    const hand = new THREE.Group(); hand.position.set(s * 0.14, -0.31, 0.06); arm.add(hand);
    arm.rotation.z = s * 0.16;
    hero.arms.push(arm); hero.hands.push(hand);
  }
  // layered chest and shoulder plates, belt guards and knee caps, edged in the trim colour
  extrude([[-0.22, 0.1], [0, 0.04], [0.22, 0.1], [0.14, -0.1], [0, -0.15], [-0.14, -0.1]], 0.05, main, g, 0, -0.32, 0.19, 0.02);
  for (const s of [-1, 1]) {
    rot(box(0.24, 0.03, 0.04, 0.012, trim, g, s * 0.11, -0.245, 0.235), 0, 0, s * 0.26);
    rot(extrude([[-0.07, 0.07], [0.07, 0.07], [0, -0.1]], 0.04, main, g, s * 0.2, -0.6, 0.2), 0, s * 0.4, 0);
    sph(0.06, trim, g, s * 0.165, -0.75, 0.13, 1, 1.2, 0.7);
    box(0.16, 0.03, 0.04, 0.012, trim, g, s * 0.165, -0.86, 0.205);
    const pad = hero.arms[s < 0 ? 0 : 1];
    rot(cone(0.07, 0.19, trim, pad, s * 0.1, 0.11, 0, 8), 0, 0, -s * 0.75);
    tor(0.13, 0.022, main, pad, s * 0.01, -0.01, 0).rotation.x = PI / 2;
  }
  // everything below the knee moves as one leg, so a hero can walk
  hero.feet = [-1, 1].map((s) => {
    const leg = new THREE.Group();
    for (const m of [...g.children]) if (m.isMesh && m.position.y < -0.65 && m.position.x * s > 0.05) leg.add(m);
    g.add(leg);
    return leg;
  });
  return { main, dark, trim };
}
/** An armoured helmet round a masked or open face: brow ridge, centre crest, cheek guards and ear discs. */
function warHelm(hero, main, trim, glowColor, { chin = null, eye = glowColor, horns = 0, crest = true } = {}) {
  const shell = mesh(new THREE.SphereGeometry(R * 1.05, 44, 30), main, hero.head);
  shell.scale.set(1.04, 0.98, 1);
  if (chin) mesh(new THREE.SphereGeometry(R * 1.062, 32, 20, PI / 2 - 0.62, 1.24, PI * 0.63, PI * 0.2), soft(chin, 0.55), hero.head).scale.set(1.04, 0.98, 1);
  for (const s of [-1, 1]) {
    rot(box(0.34, 0.06, 0.09, 0.028, trim, hero.head, s * 0.215, 0.235, 0.62), 0.34, s * 0.36, s * 0.1);
    rot(extrude([[0, 0.2], [0.1, 0.12], [0.02, -0.2], [-0.07, -0.02]], 0.07, trim, hero.head, s * 0.5, -0.24, 0.4), 0, s * 0.85, 0).scale.x = s;
    cyl(0.2, 0.2, 0.14, trim, hero.head, s * 0.67, -0.02, 0).rotation.z = PI / 2;
    cyl(0.13, 0.13, 0.16, main, hero.head, s * 0.69, -0.02, 0).rotation.z = PI / 2;
    tor(0.08, 0.02, glow(glowColor, 1.8), hero.head, s * 0.775, -0.02, 0).rotation.y = PI / 2;
    for (let i = 0; i < horns; i++) rot(extrude([[-0.07, 0], [0.07, 0.02], [0.2 - i * 0.04, 0.46 - i * 0.12], [0.04, 0.24]], 0.05, trim, hero.head, s * (0.36 + i * 0.16), 0.46 - i * 0.14, 0.14 - i * 0.04), 0, 0, -s * (0.2 + i * 0.35)).scale.x = s;
  }
  if (crest) {
    rot(extrude([[-0.075, 0.1], [0, 0.32], [0.075, 0.1], [0.04, -0.13], [0, -0.19], [-0.04, -0.13]], 0.06, trim, hero.head, 0, 0.42, 0.55), -0.52, 0, 0);
    mesh(new THREE.OctahedronGeometry(0.065), glow(glowColor, 1.8), hero.head, 0, 0.44, 0.625).scale.y = 1.6;
    const ridge = tor(R * 1.045, 0.035, trim, hero.head, 0, 0, 0, PI * 0.62); ridge.rotation.set(0, PI / 2, PI * 0.28);
  }
  addFace(hero, 'mask', eye, '#000', R * 1.085, 1.04);
}
function emblem(hero, points, color, k = 1) {
  const m = extrude(points, 0.025, glow(color, 1.5), hero.root, 0, -0.33, 0.215, 0.008);
  m.scale.set(k, k, 1); tor(0.11 * k, 0.018, gloss('#ffc53d', 0.9, 0.2), hero.root, 0, -0.33, 0.205);
}
function helmetHead(hero, mat) { return sph(R, mat, hero.head, 0, 0, 0, 1.06, 0.97, 1); }
function ears(hero, mat, color) {
  for (const s of [-1, 1]) {
    cyl(0.19, 0.19, 0.14, mat, hero.head, s * 0.66, -0.02, 0).rotation.z = PI / 2;
    tor(0.11, 0.022, glow(color, 1.6), hero.head, s * 0.737, -0.02, 0).rotation.y = PI / 2;
  }
}
function cape(hero, color, length = 0.78) {
  const geo = new THREE.PlaneGeometry(0.62, length, 8, 8); geo.translate(0, -length / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = -pos.getY(i) / length, x = pos.getX(i) * (1 + v * 0.95);
    pos.setXYZ(i, x, pos.getY(i), -v * 0.24 - Math.cos(x * 9) * 0.035 * v + Math.abs(x) * 0.16);
  }
  geo.computeVertexNormals();
  const m = mesh(geo, gloss(color, 0.2, 0.5, { side: THREE.DoubleSide }), hero.root, 0, -0.17, -0.2);
  hero.cape = m;
  for (const s of [-1, 1]) sph(0.055, gloss('#ffc53d', 0.9, 0.2), hero.root, s * 0.24, -0.19, 0.14);
}
/** Little things that circle or bob around the hero. */
function floater(hero, build, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.y = y; hero.root.add(g); build(g); hero.floats.push(g); return g; }
const orb = (hero, color, x, y, z, r = 0.11) => floater(hero, (g) => {
  sph(r * 0.6, glow(color, 2), g, 0, 0, 0);
  sph(r, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }), g, 0, 0, 0);
  tor(r * 1.25, 0.008, glow(color, 1.5), g, 0, 0, 0).rotation.x = 1.2;
}, x, y, z);
/** A rounded tuft, used to build hair and beards. */
function tufts(parent, mat, list) { for (const [x, y, z, r, sx = 1, sy = 1, sz = 1] of list) sph(r, mat, parent, x, y, z, sx, sy, sz); }
function hairCap(hero, mat, back = 1) {
  const m = mesh(new THREE.SphereGeometry(R * 1.05, 36, 24, 0, PI * 2, 0, PI * 0.33), mat, hero.head);
  m.rotation.x = -0.28;
  mesh(new THREE.SphereGeometry(R * 1.045, 36, 24, PI * 0.82, PI * 1.36, 0, PI * (0.55 + 0.15 * back)), mat, hero.head);
}

export { R, gloss, soft, sph, box, cyl, cone, tor, cap, rot, extrude, star, poly, facePainter, addFace, body, warHelm, emblem, helmetHead, cape, floater, orb, tufts, hairCap };

/* ---------- the first seventeen, each drawn by hand ---------- */
export const HEROES = {
  // the first friend: white and violet armour, a coin for an antenna
  lucy(hero) {
    const m = body(hero, { main: '#e9e6ff', dark: '#2c2270', trim: '#7a55ff' });
    warHelm(hero, m.main, m.trim, '#35e0ff', { crest: false });
    cyl(0.026, 0.026, 0.32, m.trim, hero.head, 0, 0.74, 0);
    const c = coin(0.36); c.position.y = 1.04; hero.head.add(c); hero.spin.push(c);
    emblem(hero, poly(0.075, 12), '#ffd34d');
  },
  // the forge engineer: copper and gold, goggles pushed up, a great wrench
  ironclad(hero) {
    const m = body(hero, { main: '#c2560f', dark: '#0d474f', trim: '#ffbe3d' });
    warHelm(hero, m.main, m.trim, '#ffc53d', { chin: '#d9a075', crest: false });
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 0.22, 0.5, 0.48); g.rotation.x = -0.75; hero.head.add(g); cyl(0.16, 0.16, 0.1, m.trim, g, 0, 0, 0).rotation.x = PI / 2; sph(0.12, gloss('#35e0ff', 0.2, 0.05, { emissive: '#35e0ff', emissiveIntensity: 0.9 }), g, 0, 0, 0.04, 1, 1, 0.5); }
    const w = hero.hands[1], steel = gloss('#c9d6e8', 1, 0.2);
    cyl(0.055, 0.055, 0.74, steel, w, 0.06, 0.18, 0);
    tor(0.17, 0.07, steel, w, 0.06, 0.68, 0, PI * 1.5).rotation.z = PI * 0.75;
    box(0.36, 0.36, 0.2, 0.07, m.dark, hero.root, 0, -0.32, -0.3);
    for (const s of [-1, 1]) cyl(0.055, 0.055, 0.32, m.trim, hero.root, s * 0.25, -0.12, -0.32);
    emblem(hero, poly(0.08, 6), '#ffd34d');
  },
  // the lantern knight: deep azure and silver, a lamp on the helm, a crystal shield
  sentinel(hero) {
    const m = body(hero, { main: '#1346c4', dark: '#0c1c52', trim: '#d9e4ff' });
    warHelm(hero, m.main, m.trim, '#5fe0ff', { chin: '#e8b58c', crest: false });
    box(0.17, 0.13, 0.86, 0.055, m.trim, hero.head, 0, 0.62, -0.04);
    cyl(0.1, 0.13, 0.12, m.dark, hero.head, 0, 0.74, 0.1); sph(0.12, glow('#bff4ff', 2.2), hero.head, 0, 0.87, 0.1); cone(0.14, 0.12, m.trim, hero.head, 0, 1.01, 0.1, 6);
    const sh = new THREE.Group(); sh.position.set(-0.1, 0.06, 0.2); sh.rotation.y = -0.3; hero.hands[0].add(sh);
    extrude(poly(0.37, 6), 0.06, m.trim, sh, 0, 0, 0);
    extrude(poly(0.29, 6), 0.02, new THREE.MeshPhysicalMaterial({ color: '#1e9bff', emissive: '#0a66c0', emissiveIntensity: 1.1, roughness: 0.08, clearcoat: 1 }), sh, 0, 0, 0.055);
    extrude(poly(0.13, 4), 0.02, glow('#e6fbff', 1.8), sh, 0, 0, 0.09);
    cape(hero, '#0f2f8f', 0.72);
    emblem(hero, poly(0.085, 4), '#9fefff');
  },
  // the storm runner: black and gold, a winged helm, lightning in both hands
  thunder(hero) {
    const m = body(hero, { main: '#17151f', dark: '#0c0b14', trim: '#ffc21f' });
    warHelm(hero, m.main, m.trim, '#8fe6ff', { chin: '#e8b08a', horns: 2 });
    const bolt = [[0.02, 0.26], [0.16, 0.26], [0.05, 0.05], [0.15, 0.05], [-0.09, -0.3], [-0.02, -0.04], [-0.13, -0.04]];
    for (const s of [-1, 1]) floater(hero, (g) => { extrude(bolt, 0.06, glow('#6fe0ff', 2), g, 0, 0, 0); sph(0.17, new THREE.MeshBasicMaterial({ color: '#3aa8ff', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }), g, 0, 0, 0); }, s * 0.82, -0.28, 0.2);
    cape(hero, '#9a1220', 0.76);
    emblem(hero, bolt, '#ffe45c', 0.55);
  },
  // the grove keeper: a mossy stone friend with big fists and leaves for hair
  jade(hero) {
    const m = body(hero, { main: '#2f8f3c', dark: '#4a3420', trim: '#d9a441' });
    helmetHead(hero, soft('#5fbf4a', 0.55)); addFace(hero, 'skin', '#1f9e6e', '#245b34');
    const leaf = gloss('#2f9e44', 0.1, 0.45), pale = gloss('#8be04e', 0.1, 0.45);
    hairCap(hero, leaf, 0.4);
    for (let i = 0; i < 22; i++) { const a = i * 2.39996, q = 0.2 + (i % 5) * 0.09, x = Math.cos(a) * q, z = Math.sin(a) * q - 0.06; const l = sph(0.17, i % 3 ? leaf : pale, hero.head, x, Math.sqrt(Math.max(0, R * R - x * x - z * z)) + 0.08, z, 1.2, 0.4, 0.75); l.rotation.set(z * 0.9, a, -x * 1.2); }
    for (const [x, z, c] of [[-0.3, 0.3, '#ff8ad0'], [0.36, 0.1, '#ffd34d']]) floater(hero, (g) => { extrude(star(0.09, 6, 0.6), 0.03, gloss(c, 0.2, 0.3), g, 0, 0, 0); sph(0.035, soft('#7a4a10'), g, 0, 0, 0.04); }, x * 2.2, 0.85, z);
    for (const h of hero.hands) sph(0.18, m.main, h, 0, 0, 0, 1, 0.95, 1.05);
    emblem(hero, [[0, 0.11], [0.08, 0], [0, -0.11], [-0.08, 0]], '#b4ff8f');
  },
  // the night owl: indigo feathers, great amber eyes, a feathered cloak
  prowler(hero) {
    const m = body(hero, { main: '#14121f', dark: '#0b0a14', trim: '#8b6cff' });
    helmetHead(hero, m.main); addFace(hero, 'mask', '#ffb52e');
    for (const s of [-1, 1]) {
      tor(0.2, 0.038, m.trim, hero.head, s * 0.225, 0.0, 0.565).rotation.y = s * 0.33;
      for (let i = 0; i < 3; i++) rot(cone(0.09 - i * 0.015, 0.42 - i * 0.07, i ? m.trim : m.main, hero.head, s * (0.4 + i * 0.1), 0.6 - i * 0.12, 0, 8), 0, 0, -s * (0.55 + i * 0.3));
    }
    cone(0.075, 0.16, gloss('#ffb52e', 0.6, 0.3), hero.head, 0, -0.16, 0.64, 4).rotation.x = PI * 0.82;
    cape(hero, '#3b2f87', 0.74);
    for (let i = -3; i <= 3; i++) rot(cone(0.075, 0.2, m.trim, hero.root, i * 0.17, -0.9, -0.43 + Math.abs(i) * 0.02, 4), PI, 0, i * 0.08);
    emblem(hero, [[-0.1, 0.06], [0, -0.01], [0.1, 0.06], [0, -0.11]], '#ffd34d');
  },
  // the express courier: black and crimson racer, a swept fin, jet boots
  webranger(hero) {
    const m = body(hero, { main: '#d61f34', dark: '#14121c', trim: '#2a2838' });
    warHelm(hero, m.main, m.trim, '#ff5a5a', { crest: false, eye: '#ff3b3b' });
    extrude([[-0.42, 0], [0.12, 0], [-0.66, 0.5]], 0.09, m.main, hero.head, 0, 0.55, 0).rotation.y = PI / 2;
    for (const s of [-1, 1]) floater(hero, (g) => cone(0.09, 0.26, new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), g, 0, 0, 0).rotation.x = PI, s * 0.17, -1.07, 0);
    for (const s of [-1, 1]) floater(hero, (g) => { box(0.22, 0.22, 0.03, 0.01, new THREE.MeshBasicMaterial({ color: '#2fb8ff', transparent: true, opacity: 0.45, depthWrite: false }), g, 0, 0, 0); tor(0.06, 0.012, glow('#c8f4ff', 1.5), g, 0, 0, 0.03); }, s * 0.82, -0.42, 0.3);
    emblem(hero, [[-0.09, 0.02], [0.02, 0.02], [0.02, 0.08], [0.11, -0.01], [0.02, -0.1], [0.02, -0.04], [-0.09, -0.04]], '#ffffff');
  },
  // the star-gazer: tall starry hat, long beard, little planets going round
  mystic(hero) {
    const m = body(hero, { main: '#2c1878', dark: '#160c48', trim: '#ffbe2e' });
    helmetHead(hero, soft('#e8b58c', 0.55)); addFace(hero, 'skin', '#9b4dff', '#e9e4ff');
    const hat = gloss('#4b2fb0', 0.2, 0.45), white = soft('#f1eeff', 0.8);
    cyl(0.86, 0.86, 0.06, hat, hero.head, 0, 0.42, 0, 40).rotation.x = -0.12;
    rot(cone(0.5, 0.8, hat, hero.head, 0, 0.84, -0.06, 32), -0.12, 0, 0);
    rot(cone(0.17, 0.34, hat, hero.head, 0.12, 1.3, -0.14, 20), 0, 0, -0.6);
    tor(0.49, 0.04, m.trim, hero.head, 0, 0.5, -0.02).rotation.x = PI / 2 - 0.12;
    for (const [x, y, z] of [[-0.2, 0.74, 0.3], [0.22, 0.94, 0.2], [-0.02, 1.08, 0.15]]) extrude(star(0.07), 0.02, glow('#ffe45c', 1.5), hero.head, x, y, z);
    tufts(hero.head, white, [[0, -0.55, 0.4, 0.17, 1.3, 1, 0.8], [-0.24, -0.46, 0.4, 0.13], [0.24, -0.46, 0.4, 0.13], [0, -0.73, 0.38, 0.12, 1, 1.35, 0.7], [-0.14, -0.32, 0.57, 0.075, 1.6, 0.7, 0.7], [0.14, -0.32, 0.57, 0.075, 1.6, 0.7, 0.7]]);
    cape(hero, '#5a2fc0');
    ['#c37bff', '#35e0ff', '#ffb43a'].forEach((c, i) => orb(hero, c, Math.cos(i * 2.1 + 0.3) * 0.86, -0.1 + i * 0.16, Math.sin(i * 2.1 + 0.3) * 0.5, 0.085));
    emblem(hero, star(0.09, 4, 0.35), '#e0b0ff');
  },
  // the pebble knight: small and solid, a crystal on the helm, a stone hammer of a fist
  tinytitan(hero) {
    const m = body(hero, { main: '#e2683a', dark: '#4a4358', trim: '#ffd9a0' });
    helmetHead(hero, gloss('#7d758f', 0.7, 0.42)); ears(hero, m.main, '#ffb199'); addFace(hero, 'visor', '#ffa07a');
    const rim = tor(R * 1.02, 0.07, m.trim, hero.head, 0, 0.24, 0); rim.rotation.x = PI / 2; rim.scale.set(1.02, 0.96, 1);
    const gem = gloss('#ff7a4d', 0.1, 0.05, { emissive: '#c8401a', emissiveIntensity: 0.8, flatShading: true });
    for (const [x, y, s, rz] of [[0, 0.72, 1, 0], [-0.22, 0.64, 0.66, 0.4], [0.22, 0.64, 0.66, -0.4]]) { const c = mesh(new THREE.OctahedronGeometry(0.16 * s), gem, hero.head, x, y, 0); c.scale.y = 1.8; c.rotation.z = rz; }
    for (const h of hero.hands) mesh(new THREE.DodecahedronGeometry(0.19), gloss('#8d86a0', 0.5, 0.55, { flatShading: true }), h, 0, 0, 0);
    emblem(hero, poly(0.085, 5), '#ffc09f');
  },
  // the ember spirit: hair of living flame, red and gold, two fire sparks
  scarlet(hero) {
    const m = body(hero, { main: '#b51220', dark: '#24070c', trim: '#ffa81f' });
    helmetHead(hero, soft('#f2bf98', 0.55)); addFace(hero, 'skin', '#ff5a1f', '#a81f10');
    const red = gloss('#ff3d22', 0.15, 0.35, { emissive: '#9a1600', emissiveIntensity: 0.55 }), orange = gloss('#ff9a1f', 0.15, 0.35, { emissive: '#b04a00', emissiveIntensity: 0.6 });
    hairCap(hero, red);
    tufts(hero.head, red, [[-0.34, 0.46, 0.3, 0.2, 1.1, 0.85], [0.06, 0.56, 0.34, 0.23, 1.35, 0.75], [0.4, 0.4, 0.26, 0.19], [-0.58, 0.02, -0.1, 0.22, 0.8, 1.5], [0.58, 0.02, -0.1, 0.22, 0.8, 1.5], [0, -0.05, -0.46, 0.42, 1.2, 1.3, 0.8]]);
    for (const [x, y, z, rz, h] of [[0, 0.82, -0.05, -0.2, 0.5], [-0.3, 0.72, -0.1, 0.45, 0.42], [0.32, 0.72, -0.1, -0.55, 0.42], [-0.6, -0.4, -0.12, 2.6, 0.34], [0.6, -0.4, -0.12, -2.6, 0.34]]) rot(cone(0.16, h, orange, hero.head, x, y, z, 12), 0, 0, rz);
    for (const s of [-1, 1]) orb(hero, '#ff7a1f', s * 0.82, -0.25, 0.25, 0.12);
    emblem(hero, [[0, 0.13], [0.07, 0], [0.04, -0.09], [-0.04, -0.09], [-0.07, -0.01], [-0.02, 0.03]], '#ffcf4a');
  },
  // the ranger: wide feathered hat, green cloak, a light crossbow
  archer(hero) {
    const m = body(hero, { main: '#1f6b34', dark: '#10301c', trim: '#c9a24a' });
    helmetHead(hero, gloss('#101a14', 0.4, 0.4)); addFace(hero, 'mask', '#9dff5a');
    mesh(new THREE.SphereGeometry(R * 1.065, 28, 16, PI / 2 - 0.55, 1.1, PI * 0.66, PI * 0.17), soft('#d9a075', 0.55), hero.head).scale.set(1.06, 0.97, 1);
    const hood = gloss('#1c5a2c', 0.15, 0.6, { side: THREE.DoubleSide });
    mesh(new THREE.SphereGeometry(R * 1.2, 40, 30, PI * 0.82, PI * 1.36, 0, PI * 0.8), hood, hero.head);
    mesh(new THREE.SphereGeometry(R * 1.2, 40, 16, PI * 0.18, PI * 0.64, 0, PI * 0.24), hood, hero.head);
    rot(cone(0.24, 0.5, hood, hero.head, 0, 0.72, -0.2), -0.75, 0, 0);
    const bow = new THREE.Group(); bow.position.set(-0.08, 0.1, 0.14); hero.hands[0].add(bow);
    tor(0.46, 0.038, m.trim, bow, 0.2, 0, 0, PI * 0.95).rotation.z = PI * 0.53;
    cyl(0.008, 0.008, 0.9, glow('#d8ffb0', 1.6), bow, 0.14, 0, 0);
    cape(hero, '#174a26');
    cyl(0.11, 0.09, 0.46, gloss('#6a4424', 0.2, 0.55), hero.root, 0.24, -0.06, -0.34).rotation.z = -0.5;
    for (let i = 0; i < 3; i++) cone(0.045, 0.14, glow('#b4ff8f', 1.5), hero.root, 0.36 + i * 0.08, 0.24 - i * 0.03, -0.34, 6).rotation.z = -0.5;
    emblem(hero, [[0, 0.12], [0.08, -0.08], [0, -0.04], [-0.08, -0.08]], '#c8ff9a');
  },
  // the dream caster: rose hair in two buns, a star wand
  witch(hero) {
    const m = body(hero, { main: '#d6298f', dark: '#5a1650', trim: '#ffd6f2' });
    helmetHead(hero, soft('#f6cbb0', 0.55)); addFace(hero, 'skin', '#d02fc0', '#9a1f70');
    const pink = gloss('#ff62c6', 0.2, 0.32);
    hairCap(hero, pink);
    tufts(hero.head, pink, [[-0.56, 0.5, -0.04, 0.27], [0.56, 0.5, -0.04, 0.27], [-0.26, 0.5, 0.33, 0.2, 1.5, 0.7], [0.26, 0.5, 0.33, 0.2, 1.5, 0.7], [-0.6, -0.12, 0.02, 0.18, 0.8, 1.9], [0.6, -0.12, 0.02, 0.18, 0.8, 1.9]]);
    for (const s of [-1, 1]) tor(0.18, 0.035, m.trim, hero.head, s * 0.48, 0.42, 0.02).rotation.set(0.9, s * 0.6, 0);
    extrude(star(0.12), 0.05, glow('#ffe45c', 1.5), hero.head, 0, 0.66, 0.34).rotation.x = -0.6;
    mesh(new THREE.CylinderGeometry(0.24, 0.47, 0.3, 28, 1, true), gloss('#b01f78', 0.3, 0.35, { side: THREE.DoubleSide }), hero.root, 0, -0.62, 0);
    const w = hero.hands[1]; cyl(0.028, 0.028, 0.66, m.trim, w, 0.05, 0.18, 0);
    extrude(star(0.17), 0.07, glow('#ff9ae6', 1.6), w, 0.05, 0.62, 0); tor(0.22, 0.012, m.trim, w, 0.05, 0.62, 0);
    cape(hero, '#8f1f78', 0.7);
    for (const s of [-1, 1]) floater(hero, (g) => extrude(star(0.075), 0.03, glow('#ffc4f0', 1.6), g, 0, 0, 0), s * 0.86, 0.3 * s + 0.3, 0.1);
    emblem(hero, [[0, -0.1], [0.1, 0.02], [0.06, 0.08], [0, 0.04], [-0.06, 0.08], [-0.1, 0.02]], '#ffd0f4');
  },
  // the little android: a screen for a head, two square antennae, holograms
  synth(hero) {
    const m = body(hero, { main: '#cfd6ea', dark: '#3b4260', trim: '#7df3ff' });
    box(1.26, 1.04, 1.02, 0.3, m.main, hero.head, 0, 0.02, -0.02);
    box(1.08, 0.82, 0.1, 0.045, gloss('#10142c', 0.3, 0.12), hero.head, 0, 0, 0.47);
    const f = facePainter('mask', '#7df3ff', '#000');
    const scr = mesh(new THREE.PlaneGeometry(1.04, 0.52), new THREE.MeshBasicMaterial({ map: f.tex, transparent: true, toneMapped: false }), hero.head, 0, 0.02, 0.53);
    scr.renderOrder = 2; hero.face = f.draw; f.draw('open');
    for (const s of [-1, 1]) {
      rot(cyl(0.022, 0.022, 0.34, m.dark, hero.head, s * 0.33, 0.66, 0), 0, 0, -s * 0.3);
      const q = box(0.15, 0.15, 0.15, 0.03, glow('#7df3ff', 1.5), hero.head, s * 0.4, 0.88, 0); hero.spin.push(q);
      box(0.14, 0.42, 0.42, 0.06, m.dark, hero.head, s * 0.68, 0, 0);
    }
    for (const s of [-1, 1]) floater(hero, (g) => { box(0.3, 0.24, 0.02, 0.008, new THREE.MeshBasicMaterial({ color: '#2fd8ff', transparent: true, opacity: 0.38, depthWrite: false }), g, 0, 0, 0); for (let i = 0; i < 3; i++) box(0.2 - i * 0.04, 0.025, 0.02, 0.008, glow('#c8fbff', 1.3), g, -i * 0.02, 0.06 - i * 0.06, 0.02); g.rotation.y = -s * 0.4; }, s * 0.82, -0.42, 0.3);
    emblem(hero, poly(0.085, 4, 0), '#7df3ff');
  },
  // the lucky druid: green top hat, ginger beard, a gold coin and clover
  trickster(hero) {
    const m = body(hero, { main: '#0f7a3c', dark: '#07301c', trim: '#ffc53d' });
    helmetHead(hero, soft('#f3c29c', 0.55)); addFace(hero, 'skin', '#1fbf6a', '#c4601c');
    const hat = gloss('#168a48', 0.15, 0.5), ginger = soft('#e8782a', 0.75);
    hairCap(hero, ginger, 0.6);
    cyl(0.72, 0.72, 0.06, hat, hero.head, 0, 0.5, 0, 36).rotation.z = -0.08;
    cyl(0.4, 0.46, 0.5, hat, hero.head, 0.02, 0.78, 0, 36).rotation.z = -0.08;
    cyl(0.466, 0.47, 0.12, m.dark, hero.head, 0, 0.6, 0, 36).rotation.z = -0.08;
    box(0.18, 0.14, 0.06, 0.02, m.trim, hero.head, 0, 0.61, 0.47);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; sph(0.085, gloss('#4dff8a', 0.1, 0.35), hero.head, 0.28 + Math.cos(a) * 0.085, 0.86 + Math.sin(a) * 0.085, 0.43, 1, 1, 0.35); }
    tufts(hero.head, ginger, [[-0.4, -0.3, 0.4, 0.15], [0.4, -0.3, 0.4, 0.15], [-0.22, -0.48, 0.42, 0.17], [0.22, -0.48, 0.42, 0.17], [0, -0.57, 0.42, 0.19]]);
    const c = coin(0.46); c.position.set(-0.08, 0.08, 0.16); hero.hands[0].add(c); hero.spin.push(c);
    emblem(hero, star(0.09, 4, 0.55), '#8dffbb');
  },
  // the deep diver: brass helmet with a round window, an anchor
  steelguard(hero) {
    const m = body(hero, { main: '#233e72', dark: '#111d38', trim: '#e0a02c' });
    const brass = gloss('#c8922f', 0.95, 0.26);
    helmetHead(hero, brass);
    sph(R * 0.86, gloss('#0d1630', 0.4, 0.08), hero.head, 0, -0.01, 0.13, 1.02, 0.93, 0.93);
    const f = facePainter('mask', '#8fd0ff', '#000');
    const eyes = mesh(new THREE.PlaneGeometry(0.82, 0.41), new THREE.MeshBasicMaterial({ map: f.tex, transparent: true, depthWrite: false, toneMapped: false }), hero.head, 0, -0.02, 0.7);
    eyes.renderOrder = 2; hero.face = f.draw; f.draw('open');
    tor(0.47, 0.085, brass, hero.head, 0, -0.01, 0.5);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; sph(0.038, gloss('#ffe0a0', 1, 0.2), hero.head, Math.cos(a) * 0.47, Math.sin(a) * 0.47 - 0.01, 0.585); }
    cyl(0.13, 0.17, 0.14, brass, hero.head, 0, 0.66, 0); tor(0.11, 0.035, brass, hero.head, 0, 0.77, 0).rotation.x = PI / 2;
    for (const s of [-1, 1]) { cyl(0.19, 0.19, 0.14, brass, hero.head, s * 0.66, 0, 0).rotation.z = PI / 2; sph(0.11, glow('#8fd0ff', 1.4), hero.head, s * 0.73, 0, 0, 0.4, 1, 1); }
    const iron = gloss('#b8c4da', 1, 0.28), h = hero.hands[1];
    cyl(0.045, 0.045, 0.66, iron, h, 0.08, 0.1, 0); tor(0.085, 0.032, iron, h, 0.08, 0.49, 0); box(0.3, 0.07, 0.07, 0.025, iron, h, 0.08, 0.3, 0);
    tor(0.23, 0.045, iron, h, 0.08, -0.03, 0, PI).rotation.z = PI;
    for (const s of [-1, 1]) cone(0.085, 0.16, iron, h, 0.08 + s * 0.23, 0.02, 0, 4);
    for (const s of [-1, 1]) cyl(0.095, 0.095, 0.44, brass, hero.root, s * 0.13, -0.3, -0.29);
    emblem(hero, poly(0.085, 8), '#bfe0ff');
  },
  // the sky voyager: midnight blue and red, a star-crested helm, a comet in tow
  starcaptain(hero) {
    const m = body(hero, { main: '#1d2f9e', dark: '#0e1550', trim: '#ffc53d' });
    warHelm(hero, m.main, m.trim, '#eaf6ff', { chin: '#c98a62', crest: false });
    extrude(star(0.2), 0.06, m.trim, hero.head, 0, 0.45, 0.58).rotation.x = -0.6;
    extrude(star(0.09), 0.03, glow('#ff5a4d', 1.8), hero.head, 0, 0.47, 0.63).rotation.x = -0.6;
    for (let i = 0; i < 3; i++) rot(cone(0.1, 0.44 - i * 0.07, i % 2 ? m.trim : gloss('#e0243a'), hero.head, 0, 0.66 - i * 0.07, 0.05 - i * 0.24, 8), -0.5 - i * 0.35, 0, 0);
    cape(hero, '#c01830', 0.84);
    floater(hero, (g) => { extrude(star(0.14), 0.06, glow('#ffe08a', 1.8), g, 0, 0, 0); for (let i = 1; i < 4; i++) sph(0.045 - i * 0.008, glow('#ffb43a', 1.6), g, i * 0.11, -i * 0.07, 0); }, 0.9, 0.66, 0);
    emblem(hero, star(0.095), '#ffe08a');
  },
  // the treasure keeper: royal violet and gold, a crown, a jewelled sceptre
  violettitan(hero) {
    const m = body(hero, { main: '#54189e', dark: '#20084a', trim: '#ffbb24' });
    helmetHead(hero, soft('#b9855f', 0.55)); addFace(hero, 'skin', '#b266ff', '#f0ecff');
    const gold = gloss('#ffc53d', 1, 0.2), silver = soft('#eeeafc', 0.6);
    hairCap(hero, silver);
    tufts(hero.head, silver, [[-0.24, 0.5, 0.33, 0.2, 1.5, 0.65], [0.26, 0.5, 0.33, 0.2, 1.5, 0.65], [0, -0.57, 0.4, 0.16, 1.5, 0.9, 0.8], [-0.14, -0.33, 0.57, 0.07, 1.7, 0.6, 0.7], [0.14, -0.33, 0.57, 0.07, 1.7, 0.6, 0.7]]);
    mesh(new THREE.CylinderGeometry(0.42, 0.37, 0.2, 36, 1, true), gloss('#ffc53d', 1, 0.2, { side: THREE.DoubleSide }), hero.head, 0, 0.66, 0);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; cone(0.085, 0.26, gold, hero.head, Math.sin(a) * 0.39, 0.86, Math.cos(a) * 0.39, 8); sph(0.042, glow(i % 2 ? '#ff5ce1' : '#35e0ff', 1.5), hero.head, Math.sin(a) * 0.39, 1.0, Math.cos(a) * 0.39); }
    mesh(new THREE.OctahedronGeometry(0.09), glow('#ff5ce1', 1.5), hero.head, 0, 0.66, 0.42);
    tor(0.3, 0.09, silver, hero.root, 0, -0.17, -0.02).rotation.x = PI / 2;
    cape(hero, '#8a1f5c', 0.82);
    const h = hero.hands[1]; cyl(0.03, 0.03, 0.72, gold, h, 0.06, 0.18, 0);
    tor(0.13, 0.028, gold, h, 0.06, 0.64, 0); mesh(new THREE.OctahedronGeometry(0.1), glow('#d69bff', 1.8), h, 0.06, 0.64, 0);
    emblem(hero, poly(0.09, 4), '#ff8cea');
  },
};

/* ---------- the head's shape ---------- */
const ease = (k) => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
/** Turns the ball every head starts as into a face: a squarer crown, full cheeks, a flatter front, a narrow jaw and a chin. */
function shapePoint(p) {
  const nx = p.x / R, ny = p.y / R, nz = p.z / R;
  const low = ease((-ny - 0.12) / 0.8), front = ease(nz);
  const corner = 1 + 0.55 * nx * nx * ny * ny * (ny > 0 ? 1 : 0.35);   // pushes the upper corners out
  const cheek = 1 + 0.085 * Math.exp(-Math.pow((ny + 0.22) / 0.24, 2));
  p.x *= corner * cheek * (1 - 0.16 * low);
  p.y *= corner * 0.96;
  if (p.z > R * 0.66) p.z = R * 0.66 + (p.z - R * 0.66) * 0.5;          // flat face, not a dome
  p.z *= 1 - 0.14 * low * (1 - front * 0.6);
  p.y -= R * 0.02 * low * front * Math.exp(-nx * nx / 0.14);           // the chin
  return p;
}
export function sculpt(head) {
  const v = new THREE.Vector3();
  for (const m of [...head.children]) {
    if (!m.isMesh) { shapePoint(m.position); continue; }
    m.updateMatrix(); m.geometry.computeBoundingSphere();
    const big = m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) > 0.45 && m.position.length() < 0.5;
    if (!big) { shapePoint(m.position); continue; }
    m.geometry.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
    const at = m.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) { shapePoint(v.fromBufferAttribute(at, i)); at.setXYZ(i, v.x, v.y, v.z); }
    m.geometry.computeVertexNormals();
  }
}

/** A soft round light on the floor under the hero. */
export function footGlow(hero, color) {
  const tex = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.55, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const m = mesh(new THREE.PlaneGeometry(1.35, 1.35), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }), hero.root, 0, -0.97, 0);
  m.rotation.x = -PI / 2;
}
