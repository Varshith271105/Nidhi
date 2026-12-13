// Small helpers and the gold coin, shared by the bot and the journey road.
import * as THREE from 'three';

export const CYAN = '#35e0ff', GOLD = '#ffc53d';
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const neon = (hex, power = 2.2) => new THREE.Color(hex).multiplyScalar(power);
export const glow = (hex, power) => new THREE.MeshBasicMaterial({ color: neon(hex, power), toneMapped: false });
export const std = (color, metalness = 0.3, roughness = 0.35, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); parent.add(m); return m;
}
export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Frees everything a scene or group holds on the graphics card. */
export function dispose(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); }
  });
}

/** A thick gold coin with the currency sign on both faces. */
export function coin(scale = 1, sign = '₹') {
  const face = paint(256, 256, (g) => {
    g.fillStyle = GOLD; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#a8690a'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 98, 0, 7); g.stroke();
    g.font = `900 ${sign.length > 1 ? 100 : 150}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#8a5200'; g.fillText(sign, 128, 138);
    g.fillStyle = '#fff3c4'; g.fillText(sign, 122, 132);
  });
  const side = std(GOLD, 0.95, 0.28);
  const front = std('#ffffff', 0.75, 0.3, { map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.16 });
  const g = new THREE.Group(), body = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 40), [side, front, front], body).rotation.set(Math.PI / 2, Math.PI / 2, 0);
  const rim = new THREE.TorusGeometry(0.47, 0.055, 10, 40);
  mesh(rim, side, body, 0, 0, 0.055); mesh(rim, side, body, 0, 0, -0.055);
  g.add(body); g.scale.setScalar(scale); return g;
}
