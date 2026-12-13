// A savings jar in 3D: thick glass with a lit edge, a metal lid, glowing liquid with a moving surface,
// coins settled at the bottom and bubbles rising. Small jars are still pictures; the big one is alive.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mesh, std, glow, coin, dispose, calm } from './kit.js';

const PI = Math.PI;
const PROFILE = [[0.02, -1.0], [0.56, -1.0], [0.68, -0.92], [0.72, -0.78], [0.72, 0.42], [0.68, 0.6], [0.5, 0.76], [0.47, 0.86], [0.52, 0.9], [0.52, 0.94]];
const BOTTOM = -0.94, FULL = 0.56;

const rimGlass = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { c: { value: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45) } },
  vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); gl_Position = projectionMatrix*p; }',
  fragmentShader: 'uniform vec3 c; varying vec3 n; varying vec3 v; void main(){ float f = pow(1.0 - abs(dot(n, v)), 2.4); gl_FragColor = vec4(c, f * 0.95 + 0.03); }',
});

export function makeJar(color, fill) {
  const g = new THREE.Group(), points = PROFILE.map(([x, y]) => new THREE.Vector2(x, y));
  const tone = new THREE.Color(color), pale = tone.clone().lerp(new THREE.Color('#ffffff'), 0.45);
  const level = BOTTOM + (FULL - BOTTOM) * Math.min(1, Math.max(0, fill));
  const bubbles = [];
  let surface = null;

  if (fill > 0) {
    const h = level - BOTTOM;
    const liquid = new THREE.MeshPhysicalMaterial({ color: tone, emissive: tone, emissiveIntensity: 0.34, roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.82, depthWrite: false });
    const body = mesh(new THREE.CylinderGeometry(0.66, 0.66, h, 40, 1, true), liquid, g, 0, BOTTOM + h / 2, 0); body.renderOrder = 1;
    mesh(new THREE.CircleGeometry(0.66, 40), liquid, g, 0, BOTTOM, 0).rotation.x = PI / 2;
    const geo = new THREE.RingGeometry(0.001, 0.66, 40, 8); geo.rotateX(-PI / 2);
    surface = mesh(geo, new THREE.MeshPhysicalMaterial({ color: pale, emissive: tone, emissiveIntensity: 0.45, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.93, side: THREE.DoubleSide }), g, 0, level, 0);
    surface.renderOrder = 2;
    const spot = [[-0.3, 0.2, 0.5], [0.26, 0.28, -0.3], [0.02, 0.4, 0.15], [-0.12, -0.2, 0.9], [0.36, -0.08, -0.7], [-0.38, -0.12, -0.2]];
    spot.slice(0, Math.max(1, Math.ceil(fill * spot.length))).forEach(([x, z, turn], i) => {
      const c = coin(0.42); c.position.set(x, BOTTOM + 0.07 + (i % 3) * 0.055, z); c.rotation.set(-PI / 2 + 0.55 + turn * 0.2, 0, turn); g.add(c);
    });
    for (let i = 0; i < 12; i++) {
      const b = mesh(new THREE.SphereGeometry(0.016 + (i % 3) * 0.01, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }), g);
      const a = i * 2.39996, q = 0.16 + (i % 4) * 0.12;
      b.userData = { x: Math.cos(a) * q, z: Math.sin(a) * q, offset: (i * 0.618) % 1, h }; b.renderOrder = 2; bubbles.push(b);
    }
  }

  const glassA = mesh(new THREE.LatheGeometry(points, 56), new THREE.MeshPhysicalMaterial({ color: pale, transparent: true, opacity: 0.1, roughness: 0.02, clearcoat: 1, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }), g);
  glassA.renderOrder = 3;
  const edge = mesh(new THREE.LatheGeometry(points, 56), rimGlass(color), g); edge.scale.set(1.006, 1, 1.006); edge.renderOrder = 4;
  for (const [a, w, y, h] of [[-0.72, 0.075, -0.15, 1.05], [-0.5, 0.028, 0.02, 0.72], [0.82, 0.035, -0.28, 0.7]]) {
    const s = mesh(new THREE.CylinderGeometry(0.728, 0.728, h, 8, 1, true, a, w), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }), g, 0, y, 0);
    s.renderOrder = 5;
  }

  const metal = new THREE.MeshPhysicalMaterial({ color: tone.clone().multiplyScalar(0.75), metalness: 0.85, roughness: 0.24, clearcoat: 1 });
  const gold = std('#ffc53d', 0.95, 0.2);
  mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.2, 48), metal, g, 0, 1.03, 0);
  mesh(new THREE.CylinderGeometry(0.5, 0.57, 0.06, 48), metal, g, 0, 1.16, 0);
  for (const y of [0.94, 1.12]) mesh(new THREE.TorusGeometry(0.575, 0.022, 10, 64), gold, g, 0, y, 0).rotation.x = PI / 2;
  mesh(new THREE.BoxGeometry(0.46, 0.02, 0.09), std('#140a20', 0.2, 0.6), g, 0, 1.192, 0);
  mesh(new THREE.TorusGeometry(0.66, 0.03, 10, 64), glow(color, 1.1), g, 0, -1.0, 0).rotation.x = PI / 2;

  let extra = null;
  if (fill >= 1) { extra = coin(0.55); extra.position.y = 1.55; g.add(extra); }

  g.userData.update = (t) => {
    if (surface) {
      const p = surface.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, (Math.sin(x * 6 + t * 2.6) + Math.cos(z * 7 + t * 2.1)) * 0.022); }
      p.needsUpdate = true; surface.geometry.computeVertexNormals();
    }
    bubbles.forEach((b) => { const k = (t * 0.28 + b.userData.offset) % 1; b.position.set(b.userData.x + Math.sin(t * 2 + k * 9) * 0.025, BOTTOM + k * b.userData.h, b.userData.z); b.visible = k < 0.96; });
    if (extra) { extra.rotation.y = t * 1.8; extra.position.y = 1.55 + Math.sin(t * 2) * 0.07; }
  };
  g.userData.update(1.3);
  return g;
}

function world(renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture; scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight('#fff1e0', 1.6); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#8b6cff', 2); rim.position.set(-4, 2, -2); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(26, 216 / 280, 0.1, 30);
  camera.position.set(0, 1.5, 6.3); camera.lookAt(0, 0.14, 0);
  return { scene, camera, end() { env.dispose(); pmrem.dispose(); renderer.dispose(); } };
}

let studio = null;
const stills = new Map();
/** A still picture of a jar. fill is 0 to 1. Returns '' without WebGL. */
export function jarStill(color, fill) {
  const key = color + Math.round(fill * 50);
  if (stills.has(key)) return stills.get(key);
  if (!studio) {
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(216, 280, false);
      studio = { renderer, ...world(renderer) };
    } catch (e) { return ''; }
  }
  const jar = makeJar(color, fill);
  studio.scene.add(jar);
  studio.renderer.render(studio.scene, studio.camera);
  const url = studio.renderer.domElement.toDataURL('image/png');
  studio.scene.remove(jar); dispose(jar);
  stills.set(key, url);
  return url;
}

/** The big jar, alive, inside `host`. Returns {destroy} or null without WebGL. It stops itself once removed from the page. */
export function jarLive(host, color, fill) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(host.clientWidth || 180, host.clientHeight || 233, false);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  host.appendChild(renderer.domElement);
  const w = world(renderer), jar = makeJar(color, fill), still = calm();
  w.camera.aspect = (host.clientWidth || 180) / (host.clientHeight || 233); w.camera.updateProjectionMatrix();
  w.scene.add(jar);
  let raf = 0, seen = false, over = false;
  const destroy = () => { if (over) return; over = true; cancelAnimationFrame(raf); dispose(w.scene); w.end(); renderer.forceContextLoss(); renderer.domElement.remove(); };
  const frame = (ms) => {
    if (host.isConnected) seen = true; else if (seen) { destroy(); return; }
    const t = ms / 1000;
    jar.userData.update(t); jar.rotation.y = Math.sin(t * 0.55) * 0.45;
    renderer.render(w.scene, w.camera);
    if (!still) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return { destroy };
}
