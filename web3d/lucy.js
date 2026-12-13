// Lucy, the first friend: a cream little robot with coral pincers and a glass screen for a face, as she was first drawn,
// with a few changes of her own: an indigo screen, lagoon-green eyes, a violet collar and a coin on her chest.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mesh, coin } from './kit.js';

const PI = Math.PI;
const paintMat = (color, rough = 0.34, extra) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0.04, clearcoat: 0.8, clearcoatRoughness: 0.25, ...extra });
const box = (w, h, d, r, mat, parent, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 5, r), mat, parent, x, y, z);
const ball = (r, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 26, 18), mat, parent, x, y, z); m.scale.set(sx, sy, sz); return m; };

/** A curved pincer finger: a tube along a hook, rounded at the tip. */
function hook(mat, parent, points, thick) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  mesh(new THREE.TubeGeometry(curve, 20, thick, 12), mat, parent);
  const tip = curve.getPointAt(1);
  ball(thick, mat, parent, tip.x, tip.y, tip.z);
}

function screenFace() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 372;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  let shown = '';
  const draw = (m) => {
    if (m === shown) return; shown = m;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 372); g.lineCap = g.lineJoin = 'round';
    const line = (color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); };
    for (const s of [-1, 1]) {
      const x = 256 + s * 112, y = 170;
      // brows
      line('#ffe0b0', 13);
      if (m === 'sad' || m === 'wail') { g.moveTo(x - s * 40, y - 112); g.quadraticCurveTo(x, y - 92, x + s * 40, y - 84); } else { g.moveTo(x - 38, y - 90); g.quadraticCurveTo(x, y - 118, x + 38, y - 92); }
      g.stroke();
      if (m === 'happy' || m === 'blink') { line('#8ff7e4', 16); if (m === 'happy') g.arc(x, y + 22, 44, PI * 1.12, PI * 1.88); else g.arc(x, y - 18, 44, PI * 0.2, PI * 0.8); g.stroke(); } else if (m === 'wail') {
        line('#8ff7e4', 18); g.moveTo(x + s * 36, y - 30); g.lineTo(x - s * 28, y); g.lineTo(x + s * 36, y + 28); g.stroke();
      } else {
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 52, 60, 0, 0, 7); g.fill();
        const iris = g.createLinearGradient(0, y - 46, 0, y + 52); iris.addColorStop(0, '#0b4a55'); iris.addColorStop(1, '#36e0c0');
        g.fillStyle = iris; g.beginPath(); g.ellipse(x - s * 3, y + 4, 41, 50, 0, 0, 7); g.fill();
        g.fillStyle = '#05121a'; g.beginPath(); g.ellipse(x - s * 3, y + 4, 20, 25, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 14, y - 20, 16, 0, 7); g.fill(); g.beginPath(); g.arc(x - 15, y + 24, 8, 0, 7); g.fill();
        // lashes
        line('#05030f', 14); g.ellipse(x, y, 54, 62, 0, PI * 1.12, PI * 1.88); g.stroke();
        line('#05030f', 9); g.moveTo(x + s * 46, y - 32); g.lineTo(x + s * 72, y - 48); g.stroke();
        if (m === 'sad') { g.fillStyle = '#1a1446'; g.beginPath(); g.moveTo(x - 62, y - 70); g.lineTo(x + 62, y - 70); g.lineTo(x + 62, y - 30 + s * 26); g.lineTo(x - 62, y - 30 - s * 26); g.fill(); }
      }
      // freckle stars
      g.fillStyle = '#ffb38a'; for (const [dx, dy] of [[-18, 82], [2, 92], [22, 82]]) { g.beginPath(); g.arc(x + dx, y + dy, 6, 0, 7); g.fill(); }
    }
    line('#ffb38a', 12);
    if (m === 'happy') { g.fillStyle = '#ff8a7a'; g.arc(256, 268, 36, 0, PI); g.closePath(); g.fill(); } else if (m === 'wail') { g.fillStyle = '#ff8a7a'; g.ellipse(256, 300, 30, 28, 0, 0, 7); g.fill(); } else { if (m === 'sad') g.arc(256, 316, 30, PI * 1.2, PI * 1.8); else g.arc(256, 252, 34, PI * 0.2, PI * 0.8); g.stroke(); }
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

export function drawLucy(hero) {
  const cream = paintMat('#f6e8c4'), shade = paintMat('#e3cd9a', 0.45), coral = paintMat('#ff6a4d', 0.22), coralDark = paintMat('#d9432f', 0.3);
  const violet = paintMat('#7a55ff', 0.28), glass = paintMat('#1a1446', 0.08, { metalness: 0.35 });
  const g = hero.root, h = hero.head;
  hero.noSculpt = true;

  // head: a soft square shell, the screen, side pads and the two claw horns
  box(1.34, 1.08, 1.04, 0.4, cream, h, 0, 0.02, -0.02);
  box(1.08, 0.82, 0.14, 0.069, shade, h, 0, -0.02, 0.45);
  box(0.98, 0.72, 0.12, 0.059, glass, h, 0, -0.02, 0.48);
  const f = screenFace();
  const face = mesh(new THREE.PlaneGeometry(0.93, 0.675), new THREE.MeshBasicMaterial({ map: f.tex, transparent: true, depthWrite: false, toneMapped: false }), h, 0, -0.02, 0.546);
  face.renderOrder = 2; hero.face = f.draw; f.draw('open');
  for (const s of [-1, 1]) {
    ball(0.22, shade, h, s * 0.66, -0.08, -0.02, 0.45, 1.25, 1);
    const horn = new THREE.Group(); horn.position.set(s * 0.58, 0.4, 0.02); horn.scale.x = s; h.add(horn);
    ball(0.16, coral, horn, 0.08, 0.02, 0, 1, 1.05, 0.9);
    hook(coral, horn, [[0.1, 0.08], [0.2, 0.3], [0.1, 0.44], [-0.05, 0.4]], 0.075);
    hook(coralDark, horn, [[0.02, 0.1], [-0.04, 0.22], [0.02, 0.3]], 0.05);
  }

  // body: an egg of a tummy, a violet collar and the coin she carries
  ball(0.34, cream, g, 0, -0.46, 0, 1, 1.12, 0.94);
  mesh(new THREE.TorusGeometry(0.22, 0.05, 12, 40), violet, g, 0, -0.14, 0).rotation.x = PI / 2;
  const badge = coin(0.24); badge.position.set(0, -0.43, 0.33); g.add(badge);

  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.3, -0.27, 0.02); arm.rotation.z = s * 0.16; g.add(arm);
    ball(0.13, cream, arm, s * 0.02, 0, 0);
    ball(0.135, coral, arm, s * 0.11, -0.22, 0.03);
    const hand = new THREE.Group(); hand.position.set(s * 0.14, -0.33, 0.05); hand.scale.x = s; arm.add(hand);
    hook(coral, hand, [[0.02, 0], [0.1, -0.09], [0.08, -0.2], [-0.02, -0.23]], 0.055);
    hook(coralDark, hand, [[-0.02, -0.02], [-0.08, -0.1], [-0.04, -0.17]], 0.045);
    hero.arms.push(arm); hero.hands.push(hand);

    const leg = new THREE.Group(); g.add(leg);
    box(0.25, 0.19, 0.36, 0.09, cream, leg, s * 0.17, -0.855, 0.07);
    ball(0.09, shade, leg, s * 0.17, -0.855, 0.24, 1, 0.85, 0.35);
    hero.feet.push(leg);
  }
}
