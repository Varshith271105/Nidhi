// The ranked heroes, put together from parts: headgear, what each hand holds, and the riches of its rank.
// A row in app/roster.js says which parts; higher ranks get brighter metal, longer capes, crowns, wings and auras.
import * as THREE from 'three';
import { glow } from './kit.js';
import { R, gloss, soft, sph, box, cyl, cone, tor, rot, extrude, star, poly, addFace, body, warHelm, emblem, helmetHead, cape, floater, tufts, hairCap } from './heroes.js';

const PI = Math.PI;
// by rank: the metal of the edging. Ninja steel, knight silver, war bronze, royal gold, mythic white gold.
const TRIM = [null, '#8c93ad', '#dfe6f7', '#d8923a', '#ffc53d', '#ffe27a'];
const SKIN = ['#f2bf98', '#d9a075', '#b9855f', '#f6cbb0', '#c98a62'];
const HAIR = ['#2a1a18', '#7a3b14', '#d8b25a', '#e9e6f2', '#8f1f20', '#1c2450'];
const BOTH = ['dual', 'daggers', 'shuriken'];

const glass = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
function mesh(geo, mat, parent, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
const gem = (c, parent, x, y, z, r = 0.08) => mesh(new THREE.OctahedronGeometry(r), glow(c.glow, 1.7), parent, x, y, z);

/** A group in one hand, leaning away from the big head. side: -1 left, 1 right. */
function grip(c, side, lean = 0.5) {
  const g = new THREE.Group();
  g.position.set(side * 0.07, 0, 0.09); g.rotation.z = -side * lean;
  c.hero.hands[side > 0 ? 1 : 0].add(g);
  return g;
}
function shield(c, side) {
  const g = new THREE.Group(); g.position.set(side * 0.11, 0.04, 0.2); g.rotation.y = side * 0.32;
  c.hero.hands[side > 0 ? 1 : 0].add(g);
  return g;
}
function hilt(c, g, guard = 0.24) {
  cyl(0.035, 0.035, 0.2, c.cloth, g, 0, -0.02, 0);
  box(guard, 0.055, 0.09, 0.02, c.trim, g, 0, 0.11, 0);
  sph(0.05, c.trim, g, 0, -0.14, 0);
}
const blade = (c, g, len, wide) => extrude([[-wide, 0.13], [-wide * 0.9, len], [0, len + wide * 2.4], [wide * 0.9, len], [wide, 0.13]], 0.035, c.steel, g, 0, 0, 0, 0.012);

const ITEMS = {
  sword(c, side) { const g = grip(c, side); hilt(c, g); blade(c, g, 0.7, 0.065); box(0.022, 0.55, 0.05, 0.008, glow(c.glow, 1.4), g, 0, 0.44, 0); },
  greatsword(c, side) { const g = grip(c, side, 0.58); hilt(c, g, 0.4); blade(c, g, 0.8, 0.115); box(0.035, 0.66, 0.06, 0.012, glow(c.glow, 1.5), g, 0, 0.5, 0); gem(c, g, 0, 0.11, 0.07, 0.065); },
  katana(c, side) {
    const g = grip(c, side, 0.6);
    cyl(0.032, 0.032, 0.24, c.cloth, g, 0, -0.04, 0); cyl(0.1, 0.1, 0.03, c.trim, g, 0, 0.1, 0);
    extrude([[-0.038, 0.12], [-0.01, 0.6], [0.09, 1.04], [0.075, 0.72], [0.045, 0.12]], 0.028, c.steel, g, 0, 0, 0, 0.008);
  },
  dual(c, side) { ITEMS.katana(c, -side); ITEMS.katana(c, side); },
  daggers(c, side) { for (const s of [-side, side]) { const g = grip(c, s, 0.75); hilt(c, g, 0.18); blade(c, g, 0.34, 0.055); gem(c, g, 0, 0.11, 0.06, 0.04); } },
  shuriken(c, side) {
    for (const [x, y] of [[0.86, -0.3], [-0.86, -0.05], [0.8, 0.5]]) floater(c.hero, (g) => { extrude(star(0.17, 4, 0.34), 0.035, c.steel, g, 0, 0, 0); sph(0.04, glow(c.glow, 1.8), g, 0, 0, 0.03); }, x * side, y, 0.2);
  },
  axe(c, side) {
    const g = grip(c, side, 0.55);
    cyl(0.038, 0.038, 1.0, c.wood, g, 0, 0.26, 0);
    for (const s of [-1, 1]) extrude([[0.02 * s, 0.56], [0.27 * s, 0.46], [0.32 * s, 0.66], [0.27 * s, 0.86], [0.02 * s, 0.76]], 0.045, c.steel, g, 0, 0, 0, 0.012);
    cone(0.05, 0.16, c.trim, g, 0, 0.86, 0, 8); gem(c, g, 0, 0.66, 0.06, 0.055);
  },
  hammer(c, side) {
    const g = grip(c, side, 0.55);
    cyl(0.04, 0.04, 0.9, c.wood, g, 0, 0.22, 0);
    box(0.48, 0.27, 0.27, 0.06, c.steel, g, 0, 0.72, 0);
    for (const s of [-1, 1]) box(0.07, 0.31, 0.31, 0.025, c.trim, g, s * 0.21, 0.72, 0);
    gem(c, g, 0, 0.72, 0.15, 0.07);
  },
  spear(c, side) {
    const g = grip(c, side, 0.42);
    cyl(0.028, 0.028, 1.35, c.wood, g, 0, 0.24, 0);
    extrude([[0, 1.18], [0.09, 0.98], [0, 0.9], [-0.09, 0.98]], 0.04, c.steel, g, 0, 0, 0, 0.012);
    tor(0.05, 0.02, c.trim, g, 0, 0.88, 0).rotation.x = PI / 2;
    extrude([[0.02, 0.86], [0.26, 0.76], [0.02, 0.66]], 0.015, c.cloth, g, 0, 0, 0, 0.004);
  },
  trident(c, side) {
    const g = grip(c, side, 0.45);
    cyl(0.03, 0.03, 1.25, c.trim, g, 0, 0.22, 0);
    box(0.36, 0.055, 0.06, 0.02, c.trim, g, 0, 0.84, 0);
    for (const x of [-0.16, 0, 0.16]) { cyl(0.022, 0.022, 0.24, c.trim, g, x, 0.96, 0); cone(0.055, 0.15, glow(c.glow, 1.6), g, x, 1.15, 0, 8); }
  },
  sceptre(c, side) {
    const g = grip(c, side, 0.45);
    cyl(0.032, 0.032, 0.82, c.trim, g, 0, 0.2, 0);
    tor(0.15, 0.026, c.trim, g, 0, 0.76, 0); gem(c, g, 0, 0.76, 0, 0.115);
    sph(0.2, glass(c.glow, 0.2), g, 0, 0.76, 0);
  },
  staff(c, side) {
    const g = grip(c, side, 0.42);
    cyl(0.035, 0.035, 1.3, c.wood, g, 0, 0.24, 0);
    for (const y of [-0.36, 0.84]) cyl(0.052, 0.052, 0.14, c.trim, g, 0, y, 0);
    sph(0.085, glow(c.glow, 1.8), g, 0, 0.98, 0);
  },
  bow(c, side) {
    const g = grip(c, side, 0.3);
    tor(0.46, 0.038, c.trim, g, -side * 0.24, 0.12, 0, PI * 0.95).rotation.z = side > 0 ? -PI * 0.47 : PI * 0.53;
    cyl(0.008, 0.008, 0.9, glow(c.glow, 1.6), g, -side * 0.17, 0.12, 0);
  },
  round(c, side) {
    const g = shield(c, side);
    cyl(0.31, 0.31, 0.06, c.trim, g, 0, 0, 0, 36).rotation.x = PI / 2; cyl(0.24, 0.24, 0.07, c.main, g, 0, 0, 0.01, 36).rotation.x = PI / 2;
    sph(0.085, c.trim, g, 0, 0, 0.05, 1, 1, 0.6); gem(c, g, 0, 0, 0.11, 0.055);
  },
  kite(c, side) {
    const g = shield(c, side), shape = [[-0.27, 0.3], [0.27, 0.3], [0.25, -0.02], [0, -0.38], [-0.25, -0.02]];
    extrude(shape, 0.05, c.trim, g, 0, 0, 0); extrude(shape.map(([x, y]) => [x * 0.77, y * 0.77]), 0.03, c.cloth, g, 0, 0, 0.045);
    extrude(star(0.11, 4, 0.34), 0.02, glow(c.glow, 1.6), g, 0, 0.02, 0.09);
  },
  tower(c, side) {
    const g = shield(c, side);
    box(0.48, 0.7, 0.07, 0.03, c.trim, g, 0, -0.02, 0); box(0.37, 0.59, 0.06, 0.028, c.main, g, 0, -0.02, 0.035);
    box(0.05, 0.5, 0.03, 0.012, c.trim, g, 0, -0.02, 0.075); gem(c, g, 0, 0.08, 0.11, 0.085);
  },
};

/* ---------- headgear ---------- */
/** A bare face in the chosen skin and hair colour. */
function person(c, hairy = true) {
  helmetHead(c.hero, soft(c.skin, 0.55)); addFace(c.hero, 'skin', c.glow, c.hair);
  const hair = soft(c.hair, 0.6);
  if (hairy) hairCap(c.hero, hair, 0.8);
  return hair;
}
/** Pieces in their own group keep their shape when the head is sculpted. */
function keep(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
/** A pointed beard with a moustache over it. */
function beard(c, mat) {
  const g = keep(c.hero.head);
  extrude([[-0.34, -0.3], [-0.17, -0.41], [0, -0.37], [0.17, -0.41], [0.34, -0.3], [0.25, -0.57], [0.11, -0.66], [0, -0.77], [-0.11, -0.66], [-0.25, -0.57]], 0.09, mat, g, 0, 0, 0.53, 0.035);
  for (const s of [-1, 1]) rot(sph(0.07, mat, g, s * 0.11, -0.335, 0.6, 1.8, 0.55, 0.6), 0, 0, -s * 0.28);
}
function crown(c, top, r, points, tall) {
  const head = keep(c.hero.head, 0, top), y = 0;
  mesh(new THREE.CylinderGeometry(r * 1.06, r * 0.94, 0.17, 36, 1, true), gloss(c.gold, 1, 0.2, { side: THREE.DoubleSide }), head, 0, y, 0);
  tor(r * 0.95, 0.028, c.trim, head, 0, y - 0.085, 0).rotation.x = PI / 2;
  const gold = gloss(c.gold, 1, 0.2);
  for (let i = 0; i < points; i++) {
    const a = i * 2 * PI / points, h = i % 2 ? tall * 0.68 : tall, x = Math.sin(a) * r, z = Math.cos(a) * r;
    cone(0.07, h, gold, head, x, y + 0.08 + h / 2, z, 8);
    sph(0.035, glow(c.glow, 1.6), head, x, y + 0.09 + h, z);
  }
  gem(c, head, 0, y, r + 0.02, 0.075).scale.y = 1.3;
}
const HEADS = {
  hood(c) {
    const h = c.hero.head, cloth = gloss(c.mainHex, 0.15, 0.6, { side: THREE.DoubleSide });
    helmetHead(c.hero, soft('#14121c', 0.7)); addFace(c.hero, 'mask', c.glow);
    mesh(new THREE.SphereGeometry(R * 1.065, 28, 16, PI / 2 - 0.62, 1.24, PI * 0.625, PI * 0.2), soft(c.clothHex, 0.55), h, 0, 0, 0).scale.set(1.06, 0.97, 1);
    mesh(new THREE.SphereGeometry(R * 1.14, 40, 30, PI * 0.82, PI * 1.36, 0, PI * 0.8), cloth, h, 0, 0, 0);
    mesh(new THREE.SphereGeometry(R * 1.14, 40, 16, PI * 0.18, PI * 0.64, 0, PI * 0.25), cloth, h, 0, 0, 0);
    box(0.36, 0.12, 0.06, 0.02, c.trim, h, 0, 0.36, 0.64).rotation.x = -0.5;
    gem(c, h, 0, 0.37, 0.69, 0.045);
  },
  band(c) {
    const h = c.hero.head, hair = person(c), tie = gloss(c.clothHex, 0.2, 0.5);
    const b = tor(R * 1.02, 0.075, tie, h, 0, 0.27, 0); b.rotation.x = PI / 2 - 0.1; b.scale.set(1.05, 1.02, 1);
    box(0.26, 0.14, 0.05, 0.02, c.trim, h, 0, 0.33, 0.66).rotation.x = -0.25; gem(c, h, 0, 0.335, 0.7, 0.045);
    for (const [x, y, z, rz] of [[0, 0.7, -0.05, 0], [-0.24, 0.63, 0, 0.5], [0.24, 0.63, 0, -0.5]]) rot(cone(0.17, 0.4, hair, h, x, y, z, 10), 0, 0, rz);
    for (const s of [-1, 1]) floater(c.hero, (g) => extrude([[0, 0.04], [0.46, 0.13 * s], [0.4, -0.02 + 0.08 * s], [0, -0.05]], 0.02, tie, g, 0, 0, 0, 0.006), 0.6, 0.62 + s * 0.06, -0.4);
  },
  helm(c) {
    const h = c.hero.head;
    warHelm(c.hero, c.main, c.trim, c.glow, { crest: false, chin: c.tier < 3 ? c.skin : null });
    mesh(new THREE.SphereGeometry(R * 1.072, 36, 20, PI / 2 - 0.82, 1.64, PI * 0.39, PI * 0.23), gloss('#0f1230', 0.4, 0.14), h, 0, 0, 0).scale.set(1.04, 0.98, 1);   // a dark visor, so the eyes stand out
    box(0.12, 0.09, 0.8, 0.035, c.trim, h, 0, 0.6, -0.02);
    const plume = gloss(c.clothHex, 0.2, 0.45), style = c.seed % 3;
    if (style === 0) for (let i = 0; i < 4; i++) sph(0.19 - i * 0.024, plume, h, 0, 0.79 - i * i * 0.028, 0.14 - i * 0.2, 0.55, 1, 1.15);   // a plume
    else if (style === 1) extrude([[0.34, 0], [0.24, 0.3], [-0.06, 0.42], [-0.42, 0.24], [-0.5, -0.06]], 0.08, plume, h, 0, 0.6, -0.06, 0.02).rotation.y = -PI / 2;   // a tall fin
    else for (const s of [-1, 1]) for (let i = 0; i < 3; i++) extrude([[0, 0], [s * 0.1, 0.06], [s * (0.34 - i * 0.07), 0.44 - i * 0.1], [s * 0.02, 0.18]], 0.025, plume, h, s * (0.62 + i * 0.03), 0.14 - i * 0.1, -0.04 - i * 0.05, 0.008);   // wings
    gem(c, h, 0, 0.45, 0.62, 0.06).scale.y = 1.5;
  },
  horns(c) { warHelm(c.hero, c.main, c.trim, c.glow, { horns: c.tier > 2 ? 3 : 2 }); },
  kabuto(c) {
    const h = c.hero.head;
    warHelm(c.hero, c.main, c.trim, c.glow, { crest: false, chin: c.clothHex });
    cyl(0.62, 0.9, 0.26, gloss(c.clothHex, 0.5, 0.35, { side: THREE.DoubleSide }), h, 0, 0.13, -0.3, 30).rotation.x = -0.35;
    tor(0.34, 0.05, gloss(c.gold, 1, 0.2), h, 0, 0.86, 0.34, PI * 1.25).rotation.z = PI * 0.875;
    gem(c, h, 0, 0.54, 0.56, 0.085);
    for (const s of [-1, 1]) rot(extrude([[0, 0], [0.3 * s, 0.16], [0.2 * s, -0.1]], 0.05, c.trim, h, s * 0.6, 0.22, 0.2), 0, s * 0.5, 0);
  },
  viking(c) {
    const h = c.hero.head;
    person(c, false);
    mesh(new THREE.SphereGeometry(R * 1.09, 40, 24, 0, PI * 2, 0, PI * 0.34), c.steel, h, 0, 0.02, -0.01);
    tor(R * 0.96, 0.06, c.trim, h, 0, 0.32, -0.01).rotation.x = PI / 2;
    box(0.09, 0.22, 0.07, 0.025, c.trim, h, 0, 0.3, 0.62);
    const ivory = soft('#f1e6cc', 0.45);
    const horns = keep(h);
    for (const s of [-1, 1]) { rot(cone(0.16, 0.5, ivory, horns, s * 0.74, 0.54, 0.04, 14), 0, 0, -s * 0.95); rot(cone(0.09, 0.34, ivory, horns, s * 0.97, 0.79, 0.04, 12), 0, 0, -s * 0.15); }
    beard(c, soft(c.hair, 0.8));
  },
  wild(c) {
    const h = c.hero.head, hair = person(c);
    for (let i = 0; i < 11; i++) { const a = -PI * 0.62 + i * PI * 0.124; rot(cone(0.14, 0.42 + (i % 3) * 0.07, hair, h, Math.sin(a) * 0.62, Math.cos(a) * 0.62, -0.08, 10), 0, 0, -a); }
    tor(R * 1.01, 0.045, c.trim, h, 0, 0.3, 0).rotation.x = PI / 2 - 0.1; gem(c, h, 0, 0.36, 0.66, 0.065);
    for (const s of [-1, 1]) box(0.16, 0.035, 0.02, 0.008, soft(c.clothHex), h, s * 0.34, -0.17, 0.57).rotation.set(0, s * 0.55, s * 0.3);
  },
  crown(c) {
    const h = c.hero.head, hair = person(c);
    tufts(h, hair, [[-0.56, -0.08, -0.04, 0.19, 0.8, 1.6], [0.56, -0.08, -0.04, 0.19, 0.8, 1.6]]);
    beard(c, hair);
    crown(c, 0.64, 0.4, 8, 0.28);
  },
  queen(c) {
    const h = c.hero.head, hair = person(c);
    tufts(h, hair, [[-0.56, -0.04, -0.06, 0.21, 0.8, 2.1], [0.56, -0.04, -0.06, 0.21, 0.8, 2.1], [-0.25, 0.48, 0.34, 0.2, 1.5, 0.7], [0.25, 0.48, 0.34, 0.2, 1.5, 0.7], [0, 0.66, -0.28, 0.27], [0, -0.1, -0.46, 0.42, 1.3, 1.4, 0.8]]);
    crown(c, 0.68, 0.3, 10, 0.3);
    for (const s of [-1, 1]) { sph(0.06, c.trim, h, s * 0.63, -0.16, 0.18); gem(c, h, s * 0.64, -0.27, 0.18, 0.05).scale.y = 1.5; }
  },
  turban(c) {
    const h = c.hero.head, hair = person(c, false), cloth = gloss(c.clothHex, 0.2, 0.55);
    const g = keep(h);
    sph(0.56, cloth, g, 0, 0.5, -0.05, 1.16, 0.64, 1.08);
    for (const s of [-1, 1]) { const band = tor(0.54, 0.08, cloth, g, 0, 0.47, -0.04); band.rotation.set(PI / 2 - 0.1, s * 0.16, 0); band.scale.set(1.12, 1.03, 1); }
    gem(c, g, 0, 0.55, 0.6, 0.11).scale.y = 1.35; tor(0.13, 0.025, c.trim, g, 0, 0.55, 0.58);
    rot(cone(0.09, 0.42, glow(c.glow, 1.4), g, 0.02, 0.94, 0.3, 8), -0.3, 0, -0.15);
    beard(c, hair);
  },
  strawhat(c) {
    person(c);
    const g = keep(c.hero.head);
    cone(1.04, 0.46, soft('#d9b25e', 0.85), g, 0, 0.74, -0.02, 40);
    tor(0.56, 0.035, gloss(c.clothHex, 0.2, 0.5), g, 0, 0.73, -0.02).rotation.x = PI / 2;
    sph(0.07, c.trim, g, 0, 0.98, -0.02);
  },
  skull(c) {
    const h = c.hero.head, bone = soft('#e9e2cc', 0.5);
    helmetHead(c.hero, soft('#100d18', 0.7)); addFace(c.hero, 'mask', c.glow);
    mesh(new THREE.SphereGeometry(R * 1.07, 40, 24, 0, PI * 2, 0, PI * 0.34), bone, h, 0, 0, -0.01);
    const g = keep(h);
    for (let i = -3; i <= 3; i++) box(0.075, 0.13, 0.06, 0.018, bone, g, i * 0.09, -0.43 - (i % 2 ? 0.015 : 0), 0.51 - Math.abs(i) * 0.02);
    box(0.62, 0.09, 0.2, 0.04, bone, g, 0, -0.54, 0.39);
    for (const s of [-1, 1]) { tor(0.25, 0.085, bone, g, s * 0.68, 0.24, -0.02, PI * 1.45).rotation.z = s > 0 ? -PI * 0.35 : PI * 0.9; }
  },
  wolf(c) {
    person(c);
    const g = keep(c.hero.head), fur = soft(c.mainHex, 0.95), pale = soft('#d8dce8', 0.95);
    mesh(new THREE.SphereGeometry(R * 1.16, 36, 24, PI * 0.8, PI * 1.4, 0, PI * 0.78), gloss(c.mainHex, 0.05, 0.9, { side: THREE.DoubleSide }), g, 0, 0, 0);
    sph(0.5, fur, g, 0, 0.55, 0.04, 1.2, 0.62, 1.05);
    sph(0.22, pale, g, 0, 0.5, 0.56, 1, 0.75, 1.2); sph(0.07, soft('#16121c'), g, 0, 0.55, 0.82);
    for (const s of [-1, 1]) {
      sph(0.055, glow(c.glow, 1.8), g, s * 0.2, 0.66, 0.5);
      rot(cone(0.2, 0.46, fur, g, s * 0.42, 1.0, -0.02, 4), 0, 0, -s * 0.3);
      rot(cone(0.1, 0.28, pale, g, s * 0.42, 0.98, 0.07, 4), 0, 0, -s * 0.3);
      rot(cone(0.11, 0.3, pale, g, s * 0.5, 0.3, 0.42, 8), 0, 0, PI);
    }
  },
  panda(c) {
    const h = c.hero.head, black = soft('#17151d', 0.8);
    helmetHead(c.hero, soft('#f4f1ea', 0.75)); addFace(c.hero, 'skin', c.glow, '#17151d');
    const g = keep(h);
    for (const s of [-1, 1]) { sph(0.27, black, g, s * 0.54, 0.62, -0.04, 1, 1, 0.7); rot(sph(0.13, black, g, s * 0.3, 0.05, 0.43, 1.25, 1.6, 0.25), 0, s * 0.5, s * 0.5); }
    sph(0.075, black, g, 0, -0.14, 0.56, 1.3, 0.8, 0.8);
    tor(R * 1.0, 0.05, gloss(c.clothHex === '#14141c' ? '#c8a03a' : c.clothHex, 0.6, 0.35), h, 0, 0.3, 0).rotation.x = PI / 2 - 0.1;
  },
  pharaoh(c) {
    person(c, false);
    const g = keep(c.hero.head), gold = gloss(c.gold, 1, 0.22), blue = gloss(c.mainHex, 0.4, 0.35, { side: THREE.DoubleSide });
    mesh(new THREE.SphereGeometry(R * 1.14, 40, 24, PI * 0.8, PI * 1.4, 0, PI * 0.72), blue, g, 0, 0, 0);
    mesh(new THREE.SphereGeometry(R * 1.14, 40, 16, 0, PI * 2, 0, PI * 0.26), blue, g, 0, 0.01, 0);
    for (let i = 1; i < 5; i++) { const a = i * 0.13 * PI; tor(Math.sin(a) * R * 1.15, 0.022, gold, g, 0, Math.cos(a) * R * 1.14, 0).rotation.x = PI / 2; }
    for (const s of [-1, 1]) {
      rot(box(0.3, 0.86, 0.14, 0.05, blue, g, s * 0.68, -0.34, 0.14), 0, s * 0.25, s * 0.17);
      for (let i = 0; i < 4; i++) rot(box(0.32, 0.055, 0.16, 0.02, gold, g, s * (0.62 + i * 0.033), -0.06 - i * 0.19, 0.15), 0, s * 0.25, s * 0.17);
    }
    tor(R * 0.9, 0.045, gold, g, 0, 0.4, 0.02).rotation.x = PI / 2;
    rot(cone(0.09, 0.3, gold, g, 0, 0.62, 0.62, 10), 0.35, 0, 0); sph(0.07, gold, g, 0, 0.78, 0.66, 1.3, 1, 0.7); gem(c, g, 0, 0.79, 0.72, 0.035);
  },
  dragon(c) {
    helmetHead(c.hero, c.main); addFace(c.hero, 'mask', '#ffd23a');
    const g = keep(c.hero.head), horn = soft('#f0dfb8', 0.45), scale = c.main;
    sph(0.24, scale, g, 0, 0.43, 0.5, 1.25, 0.6, 1.1);
    for (const s of [-1, 1]) {
      sph(0.035, soft('#14060a'), g, s * 0.1, 0.5, 0.74);
      rot(cone(0.14, 0.72, horn, g, s * 0.5, 0.86, -0.2, 12), -0.45, 0, -s * 0.55);
      rot(cone(0.08, 0.34, horn, g, s * 0.66, 0.5, -0.1, 10), -0.3, 0, -s * 1.05);
      for (let i = 0; i < 3; i++) rot(cone(0.09, 0.34 - i * 0.05, gloss(c.clothHex === '#2a0a10' ? '#ff7a1f' : c.clothHex, 0.3, 0.45), g, s * (0.72 - i * 0.03), 0.04 - i * 0.2, -0.06, 4), 0, 0, -s * (1.45 + i * 0.3));
    }
    for (let i = 0; i < 4; i++) rot(cone(0.1, 0.3 - i * 0.03, horn, g, 0, 0.72 - i * i * 0.05, 0.2 - i * 0.24, 4), -0.2 - i * 0.35, 0, 0);
  },
  phoenix(c) {
    helmetHead(c.hero, c.main); addFace(c.hero, 'mask', '#fff3a0');
    const g = keep(c.hero.head), red = gloss('#ff3d1f', 0.2, 0.35, { emissive: '#9a1600', emissiveIntensity: 0.5 }), gold = gloss('#ffc53d', 1, 0.22, { emissive: '#7a4a00', emissiveIntensity: 0.4 });
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.34, h = 0.82 - Math.abs(i) * 0.09;
      rot(extrude([[0, 0], [0.1, h * 0.55], [0, h], [-0.1, h * 0.55]], 0.04, i % 2 ? gold : red, g, Math.sin(a) * 0.5, 0.42 + Math.cos(a) * 0.16, -0.12, 0.014), 0, 0, -a);
    }
    cone(0.09, 0.24, gloss('#ffc53d', 0.7, 0.3), g, 0, -0.14, 0.62, 4).rotation.x = PI * 0.6;
    gem(c, g, 0, 0.42, 0.56, 0.07).scale.y = 1.5;
  },
  jelly(c) {
    helmetHead(c.hero, soft('#bfeee6', 0.55)); addFace(c.hero, 'skin', c.glow, '#0f5a58');
    const g = keep(c.hero.head), skin = gloss('#8a4fd8', 0.1, 0.2, { transparent: true, opacity: 0.85, emissive: '#3a1a8a', emissiveIntensity: 0.5, side: THREE.DoubleSide });
    mesh(new THREE.SphereGeometry(R * 1.3, 40, 24, 0, PI * 2, 0, PI * 0.36), skin, g, 0, 0.04, -0.02);
    for (let i = 0; i < 9; i++) sph(0.1, glass(c.glow, 0.8), g, Math.sin(i * PI / 4.5) * 0.73, 0.4, Math.cos(i * PI / 4.5) * 0.73 - 0.02);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 7; i++) sph(0.085 - i * 0.008, i % 2 ? glass(c.glow, 0.75) : skin, g, s * (0.7 + k * 0.14 + Math.sin(i * 1.3 + k * 2) * 0.06), 0.3 - i * 0.14, -0.06 - k * 0.2);
  },
  imperial(c) {
    warHelm(c.hero, c.main, c.trim, c.glow, { horns: 1, crest: false });
    crown(c, 0.64, 0.36, 8, 0.34);
  },
};

/* ---------- what a rank wears on top of the armour ---------- */
function riches(c, seed) {
  const { hero, tier } = c;
  if (tier === 1) {
    for (const s of [-1, 1]) rot(cyl(0.028, 0.028, 0.66, c.trim, hero.root, 0, -0.14, -0.29), 0, 0, s * 0.8);   // sheathed blades across the back
    const tie = gloss(c.clothHex, 0.2, 0.5);
    tor(0.21, 0.075, tie, hero.root, 0, -0.17, 0).rotation.x = PI / 2;
    floater(hero, (g) => extrude([[0, 0.09], [-0.5, 0.2], [-0.42, 0.05], [-0.56, -0.06], [0, -0.07]], 0.025, tie, g, 0, 0, 0, 0.008), -0.18, -0.19, -0.24);
    return;
  }
  cape(hero, c.clothHex, [0, 0, 0.66, 0.74, 0.86, 0.9][tier]);
  if (tier >= 3) for (const s of [-1, 1]) {
    const pad = hero.arms[s < 0 ? 0 : 1];
    sph(0.15, c.main, pad, s * 0.02, 0.05, 0, 1.25, 0.75, 1.15);
    for (let i = 0; i < (tier > 3 ? 3 : 2); i++) rot(cone(0.045, 0.17 - i * 0.025, c.trim, pad, s * (0.02 + i * 0.075), 0.19 - i * 0.04, 0, 8), 0, 0, -s * (0.15 + i * 0.4));
  }
  if (tier >= 4) {
    const fur = soft('#f4efe6', 0.95);
    for (let i = -3; i <= 3; i++) sph(0.095, fur, hero.root, i * 0.095, -0.17 - Math.abs(i) * 0.008, 0.13 - Math.abs(i) * 0.04);
    box(0.6, 0.045, 0.04, 0.015, c.trim, hero.root, 0, -0.44, 0.21);
  }
  if (tier === 3 && seed % 2) {
    const g = new THREE.Group(); g.position.set(-0.36, 0.2, -0.42); g.rotation.z = 0.24; hero.root.add(g);
    cyl(0.022, 0.022, 1.3, c.wood, g, 0, 0, 0);
    extrude([[0, 0.66], [-0.4, 0.62], [-0.32, 0.4], [-0.4, 0.2], [0, 0.22]], 0.02, gloss(c.clothHex, 0.2, 0.5), g, 0, 0, 0, 0.006);
  }
  if (tier === 4) for (const s of [-1, 1]) floater(hero, (g) => extrude(star(0.11, 4, 0.3), 0.025, glow(c.glow, 1.6), g, 0, 0, 0), s * 0.95, 0.5, -0.1);
  if (tier === 5) {
    // wings of light, a ring under the feet, a sunburst behind the head and floating jewels
    for (const s of [-1, 1]) floater(hero, (g) => {
      for (let i = 0; i < 4; i++) rot(extrude([[0, 0], [s * 0.34, 0.1], [s * (0.86 - i * 0.1), 0.02], [s * 0.3, -0.07]], 0.015, i % 2 ? glass(c.glow, 0.55) : gloss(c.gold, 1, 0.2), g, 0, -i * 0.12, -i * 0.02, 0.006), 0, 0, s * (0.62 - i * 0.3));
    }, s * 0.3, -0.12, -0.4);
    const halo = keep(hero.head, 0, 0.14, -0.42);
    tor(0.82, 0.022, glow(c.glow, 1.5), halo, 0, 0, 0);
    for (let i = 0; i < 12; i++) { const a = i * PI / 6; rot(cone(0.035, 0.2, glow(c.glow, 1.3), halo, Math.sin(a) * 0.93, Math.cos(a) * 0.93, 0, 4), 0, 0, -a); }
    tor(0.66, 0.02, glow(c.glow, 1.4), hero.root, 0, -0.93, 0).rotation.x = PI / 2;
    for (let i = 0; i < 3; i++) floater(hero, (g) => { mesh(new THREE.OctahedronGeometry(0.075), glow(c.glow, 1.8), g, 0, 0, 0).scale.y = 1.7; }, [-1.02, 1.04, -0.9][i], [-0.5, -0.36, 0.3][i], 0.1);
  }
}

export function legend(hero, who) {
  const { tier, main, cloth, head, right, left } = who.look;
  const seed = [...who.id].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const parts = body(hero, { main, dark: '#' + new THREE.Color(cloth).multiplyScalar(0.4).getHexString(), trim: TRIM[tier] });
  const c = {
    hero, tier, seed, glow: who.color, mainHex: main, clothHex: cloth, gold: tier === 5 ? '#ffd75a' : '#ffc53d',
    main: parts.main, trim: parts.trim, cloth: parts.dark,
    steel: gloss(tier === 5 ? '#fff1c4' : '#c9d6e8', 1, 0.18), wood: gloss('#6a4424', 0.2, 0.55),
    skin: SKIN[seed % SKIN.length], hair: HAIR[(seed >> 2) % HAIR.length],
  };
  HEADS[head](c);
  if (right) ITEMS[right](c, 1);
  if (left && !BOTH.includes(right)) ITEMS[left](c, -1);
  riches(c, seed);
  emblem(hero, tier > 3 ? star(0.1, tier === 5 ? 8 : 5, 0.45) : poly(0.08, 3 + tier), who.color);
}
