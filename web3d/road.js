// The Journey road in 3D: glowing platforms joined by light cables, your bot standing on the last one you reached.
// One renderer is kept for the life of the app and moved into whatever container the screen draws.
// The page's own scroll moves the camera: scrolling down walks forward, from the start of the road to its end.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mesh, std, glow, paint, coin, dispose, calm, CYAN, GOLD } from './kit.js';
import { makeBot, animateBot, botStill } from './bot.js';

const BG = '#0a0822';
const GAP = 3, STEP_PX = 150;                       // distance between platforms, in the scene and in scrolling
const xOf = (i) => (i % 2 ? 1.3 : -1.3);
const zOf = (i) => -i * GAP;
const tint = { earned: GOLD, start: GOLD, current: CYAN, locked: '#5b4db0' };

function chest(open) {
  const g = new THREE.Group(), wood = std(open ? '#8a4a1e' : '#4a3a70', 0.4, 0.4), band = std(open ? GOLD : '#7a6cc0', 0.85, 0.3);
  mesh(new RoundedBoxGeometry(0.95, 0.5, 0.62, 3, 0.07), wood, g, 0, 0, 0);
  const lid = mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.95, 24, 1, false, 0, Math.PI), wood, g, 0, 0.27, 0);
  lid.rotation.z = Math.PI / 2;
  if (open) { lid.rotation.x = -1.1; lid.position.set(0, 0.45, -0.3); mesh(new THREE.SphereGeometry(0.22, 16, 12), glow(GOLD, 1.3), g, 0, 0.2, 0).scale.set(1.6, 0.6, 1); }
  for (const x of [-0.3, 0.3]) mesh(new THREE.BoxGeometry(0.1, 0.53, 0.65), band, g, x, 0, 0);
  return g;
}
function padlock() {
  const g = new THREE.Group();
  mesh(new RoundedBoxGeometry(0.5, 0.42, 0.24, 4, 0.08), std('#6a5cc0', 0.8, 0.3), g);
  mesh(new THREE.TorusGeometry(0.15, 0.045, 10, 24, Math.PI), std('#a79cf0', 0.9, 0.25), g, 0, 0.22, 0);
  return g;
}
function flag() {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 10), std('#c9d2e8', 0.8, 0.3), g, -0.28, 0.1, 0);
  mesh(new RoundedBoxGeometry(0.6, 0.38, 0.05, 2, 0.02), glow(CYAN, 1.1), g, 0.05, 0.45, 0);
  return g;
}

export function createRoad() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });   // throws without WebGL: the caller falls back
  let pixel = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pixel);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 14, 30);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  scene.add(new THREE.HemisphereLight('#b9b0ff', '#1a0f33', 0.6));
  const key = new THREE.DirectionalLight('#fff1e0', 1.1); key.position.set(5, 10, 7); scene.add(key);
  const rim = new THREE.DirectionalLight('#7a5cff', 1.4); rim.position.set(-8, 4, -6); scene.add(rim);

  // The floor and stars travel with the camera, so the road can be any length.
  const world = new THREE.Group(); scene.add(world);
  const stars = [];
  for (let i = 0; i < 400; i++) { const a = i * 2.39996, v = (i * 0.618) % 1, r = 22 + ((i * 0.37) % 1) * 8; stars.push(Math.cos(a) * r, v * 14, Math.sin(a) * r); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  world.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfc8ff', size: 0.07, fog: false })));

  const halo = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

  // Glows are soft additive sprites: they look like bloom and cost almost nothing, so scrolling stays smooth.
  const spriteMats = new Map();
  function glowSprite(color, size, opacity, parent, x = 0, y = 0, z = 0) {
    const id = color + opacity;
    if (!spriteMats.has(id)) spriteMats.set(id, new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    const sp = new THREE.Sprite(spriteMats.get(id)); sp.scale.setScalar(size); sp.position.set(x, y, z); parent.add(sp); return sp;
  }
  const beamTex = paint(8, 128, (g) => { const r = g.createLinearGradient(0, 128, 0, 0); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 8, 128); });
  // Motes drifting past at many depths, so moving along the road feels like flying.
  const motes = [];
  for (let i = 0; i < 46; i++) {
    const m = glowSprite(['#8b6cff', '#35e0ff', '#ffc53d', '#ff5ce1'][i % 4], 0.12 + (i % 5) * 0.05, 0.55, scene);
    m.userData = { x: ((i * 0.618) % 1) * 13 - 6.5, y: ((i * 0.377) % 1) * 4.5, z: (i * 0.791) % 1, speed: 0.12 + (i % 4) * 0.05 };
    motes.push(m);
  }

  const stageEl = document.createElement('div');
  stageEl.className = 'road-stage';
  stageEl.appendChild(canvas);

  let host = null, scroller = null, nodes = [], stations = [], pulses = [], drops = [], road = null, tags = [];
  let guide = null, guideId = '', at = 0, hopT = 99, focus = 0, want = 0, raf = 0, last = 0, t = 0, shape = '';
  const textures = new Map();
  function botTexture(id) {
    if (!textures.has(id)) { const url = botStill(id); const tex = new THREE.TextureLoader().load(url); tex.colorSpace = THREE.SRGBColorSpace; textures.set(id, tex); }
    return textures.get(id);
  }

  function clear() {
    if (road) { scene.remove(road); road.traverse((o) => { if (!o.isSprite) { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map && m.map !== halo && m.map !== beamTex) m.map.dispose(); m.dispose(); } } }); }
    for (const d of drops) { scene.remove(d.c); dispose(d.c); }
    road = null; stations = []; pulses = []; drops = [];
  }

  function build(sign) {
    clear();
    road = new THREE.Group(); scene.add(road);
    const hex = (r, h) => new THREE.CylinderGeometry(r, r * 1.12, h, 6);
    nodes.forEach((n, i) => {
      const g = new THREE.Group(); g.position.set(xOf(i), 0, zOf(i)); road.add(g);
      const lit = n.state !== 'locked';
      mesh(hex(0.92, 0.22), std('#1d1850', 0.7, 0.35), g, 0, 0.11);
      mesh(hex(0.72, 0.12), std('#2c2668', 0.6, 0.3), g, 0, 0.27);
      const ring = mesh(new THREE.TorusGeometry(0.93, 0.022, 8, 6), lit ? glow(tint[n.state], 1.15) : std(tint.locked, 0.5, 0.4), g, 0, 0.23);
      ring.rotation.x = -Math.PI / 2;
      const sparks = [];
      let beam = null;
      if (lit) {
        glowSprite(tint[n.state], 3.4, 0.2, g, 0, 0.45, -0.35);
        for (let k = 0; k < 5; k++) sparks.push(glowSprite(tint[n.state], 0.17, 0.95, g));
        if (n.state === 'current') beam = mesh(new THREE.CylinderGeometry(0.62, 0.86, 2.6, 6, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, color: CYAN, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), g, 0, 1.6);
        const pool = mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: halo, color: tint[n.state], transparent: true, opacity: 0.17, depthWrite: false, blending: THREE.AdditiveBlending }), g, 0, 0.015);
        pool.rotation.x = -Math.PI / 2;
      }
      let prize = null, baseY = 1;
      if (n.kind === 'bot') {
        prize = new THREE.Sprite(new THREE.SpriteMaterial({ color: n.state === 'earned' || n.state === 'start' ? '#ffffff' : n.state === 'current' ? '#8f86c8' : '#453c82', alphaTest: 0.05 }));
        prize.scale.set(1.5, 1.7, 1); prize.material.visible = false; baseY = 1.12;
      } else if (n.kind === 'chest') { prize = chest(n.state === 'earned'); baseY = 0.62; }
      else if (n.kind === 'flag') { prize = flag(); baseY = 0.9; }
      else if (n.state === 'earned') prize = coin(n.big ? 1.2 : 0.85, sign);
      else if (n.state === 'current') {
        prize = coin(n.big ? 1.2 : 0.85, sign);
        const ghost = new THREE.MeshStandardMaterial({ color: CYAN, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.3, emissive: CYAN, emissiveIntensity: 0.5 });
        prize.traverse((o) => { if (o.isMesh) { for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); } o.material = ghost; } });
      } else { prize = padlock(); baseY = 0.72; }
      prize.position.y = baseY; g.add(prize);
      stations.push({ g, prize, baseY, ring, n, sparks, beam, rise: 0 });
    });
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = { x: xOf(i), z: zOf(i) }, b = { x: xOf(i + 1), z: zOf(i + 1) }, next = nodes[i + 1].state, lit = next !== 'locked';
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(a.x, 0.09, a.z - 0.5), new THREE.Vector3(a.x * 0.75, 0.09, (a.z + b.z) / 2 - 0.2),
        new THREE.Vector3(b.x * 0.75, 0.09, (a.z + b.z) / 2 + 0.2), new THREE.Vector3(b.x, 0.09, b.z + 0.5)]);
      const color = lit ? (next === 'current' ? CYAN : GOLD) : '#3d3488';
      mesh(new THREE.TubeGeometry(curve, 32, 0.055, 6), lit ? glow(color, 1.05) : std(color, 0.4, 0.5), road);
      if (lit) for (let c = 0; c < 2; c++) pulses.push({ curve, i, offset: (i * 0.37 + c * 0.5) % 1, dots: [0.5, 0.38, 0.28, 0.2].map((size, k) => glowSprite(k ? color : '#ffffff', size, 0.95 - k * 0.18, road)) });
    }
  }

  function burst(sign) {
    for (let i = 0; i < 12; i++) {
      const c = coin(0.32, sign); c.position.set(xOf(at), 3.6 + i * 0.22, zOf(at)); scene.add(c);
      const a = i * 2.39996;
      drops.push({ c, vy: 0, vx: Math.cos(a) * 0.55, vz: Math.sin(a) * 0.55, life: 2.6, spin: 4 + (i % 4) });
    }
    hopT = 0;
  }

  function size() {
    if (!host || !scroller) return;
    const h = Math.max(320, scroller.clientHeight);
    stageEl.style.height = h + 'px';
    host.style.height = h + Math.max(0, nodes.length - 1) * STEP_PX + 'px';
    const w = Math.max(1, stageEl.clientWidth);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const range = () => Math.max(1, (nodes.length - 1) * STEP_PX);
  const top = () => host.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  // The platform the camera looks at: scrolling down walks forward along the road.
  const scrolled = () => (nodes.length - 1) * Math.min(1, Math.max(0, (scroller.scrollTop - top()) / range()));

  const p = new THREE.Vector3();
  let slow = 0, frames = 0;
  function draw(dt) {
    const still = calm();
    if (!still) t += dt;
    hopT += dt;
    want = scrolled();
    focus += (want - focus) * (still ? 1 : 1 - Math.exp(-dt * 6.5));
    const z = -focus * GAP;
    camera.position.set(0, 8.4, z + 9.4);
    camera.lookAt(0, 0.3, z - 0.2);
    world.position.z = z - 5;
    motes.forEach((m) => {
      const u = m.userData, ahead = ((u.z + focus * 0.045) % 1) * 22;
      m.position.set(u.x + Math.sin(t * 0.6 + u.y * 3) * 0.25, (u.y + t * u.speed) % 4.5, z - 17 + ahead);
    });

    const lift = animateBot(guide, { t, mood: 'calm', hop: hopT });
    guide.position.set(xOf(at), 1.32 + (still ? 0 : lift), zOf(at) + 0.15);
    guide.rotation.y = Math.atan2(camera.position.x - guide.position.x, camera.position.z - guide.position.z) * 0.7;
    let drew = false;                        // at most one new bot picture a frame, so scrolling never stalls
    stations.forEach((s, i) => {
      const d = i - focus;
      s.g.visible = d > -3 && d < 7;          // far platforms are not drawn at all
      if (!s.g.visible) { s.rise = 0; return; }
      // Each platform floats up into place as it comes into view.
      s.rise += (1 - s.rise) * (still ? 1 : 1 - Math.exp(-dt * 7));
      s.g.position.y = (s.rise - 1) * 1.1; s.g.scale.setScalar(0.7 + s.rise * 0.3);
      s.prize.visible = i !== at;
      if (s.n.kind === 'bot' && !s.prize.material.map && !drew) { drew = true; const m = s.prize.material; m.map = botTexture(s.n.bot); m.visible = true; m.needsUpdate = true; }
      if (s.n.kind === 'bot') s.prize.position.y = s.baseY + Math.sin(t * 2 + i) * 0.06;
      else { s.prize.rotation.y = s.n.state === 'locked' || s.n.kind ? Math.sin(t * 1.2 + i) * 0.3 : t * 1.6 + i; s.prize.position.y = s.baseY + Math.sin(t * 2 + i) * 0.07; }
      if (s.n.state === 'current') s.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
      if (s.beam) { s.beam.rotation.y = t * 0.6; s.beam.material.opacity = 0.24 + Math.sin(t * 3) * 0.08; }
      s.sparks.forEach((sp, k) => {
        const u = (t * 0.35 + k / s.sparks.length + i * 0.13) % 1, a = k * 2.39996 + t * 0.5;
        sp.position.set(Math.cos(a) * 0.82, 0.3 + u * 1.7, Math.sin(a) * 0.82);
        sp.scale.setScalar(0.2 * Math.sin(u * Math.PI) + 0.01);
      });
    });
    pulses.forEach((u) => {
      const show = u.i - focus > -3 && u.i - focus < 6, head = (t * 0.3 + u.offset) % 1;
      u.dots.forEach((dot, k) => { dot.visible = show && head - k * 0.035 > 0; if (dot.visible) { u.curve.getPointAt(head - k * 0.035, dot.position); dot.position.y += 0.05; } });
    });
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy -= 9 * dt; d.c.position.x += d.vx * dt; d.c.position.y += d.vy * dt; d.c.position.z += d.vz * dt;
      d.c.rotation.x += d.spin * dt; d.c.rotation.y += d.spin * dt * 0.7;
      if (d.c.position.y < 0.45 && d.vy < 0) { d.c.position.y = 0.45; d.vy *= -0.42; d.spin *= 0.6; }
      d.life -= dt;
      if (d.life < 0.4) d.c.scale.setScalar(Math.max(0.001, d.life / 0.4) * 0.32);
      if (d.life <= 0) { scene.remove(d.c); dispose(d.c); drops.splice(i, 1); }
    }
    renderer.render(scene, camera);

    const w = stageEl.clientWidth, h = stageEl.clientHeight;
    tags.forEach((el, i) => {
      p.set(xOf(i), 0, zOf(i) + 1.05).project(camera);
      const x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h;
      const on = p.z < 1 && y > 4 && y < h - 30 && i > focus - 2 && i < focus + 4;
      el.classList.toggle('off', !on);   // tags fade in and out instead of popping
      if (on) el.style.transform = `translate(-50%,0) translate(${x}px,${y}px)`;
    });
  }

  function frame(now) {
    if (!host || !host.isConnected) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    if (document.hidden) return;
    // A phone that cannot keep up gives up the extra sharpness.
    if (pixel > 1 && raw < 0.5) { slow += Math.max(0, raw); if (++frames === 90) { if (slow / frames > 1 / 34) { pixel = 1; renderer.setPixelRatio(1); size(); } frames = 0; slow = 0; } }
    draw(Math.max(0, Math.min(raw, 0.05)));   // the first frame can be stamped before attach()
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (host) host.dispatchEvent(new CustomEvent('roadlost')); });

  return {
    /** Show the road in `el`, which scrolls inside `scrollEl`.
        o = {nodes:[{state, kind, bot, title, sub, key, label}], bot, sign, id, focusCurrent, celebrate} */
    attach(el, scrollEl, o) {
      const first = o.id !== shape;
      host = el; scroller = scrollEl; nodes = o.nodes; shape = o.id;
      el.textContent = ''; el.appendChild(stageEl);
      tags.forEach((x) => x.remove());
      tags = nodes.map((n) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'road-tag off ' + n.state;
        if (n.key) b.dataset.node = n.key;
        const name = document.createElement('b'), sub = document.createElement('span');
        name.textContent = n.title; sub.textContent = n.sub; b.append(name, sub);
        stageEl.appendChild(b); return b;
      });
      if (guideId !== o.bot) { if (guide) { scene.remove(guide); dispose(guide); } guideId = o.bot; guide = makeBot(o.bot); guide.scale.setScalar(0.74); scene.add(guide); }
      // The bot stands on the last platform you reached.
      let reached = 0;
      nodes.forEach((n, i) => { if (n.state === 'earned' || n.state === 'start') reached = i; });
      at = reached;
      build(o.sign);
      size();
      if (o.focusCurrent) scroller.scrollTop = top() + range() * at / Math.max(1, nodes.length - 1);
      if (first || o.focusCurrent) focus = scrolled();
      if (o.celebrate) burst(o.sign);
      last = performance.now();
      draw(0);
      if (!raf) raf = requestAnimationFrame(frame);
    },
    detach() { host = null; cancelAnimationFrame(raf); raf = 0; },
    resize: size,
  };
}
