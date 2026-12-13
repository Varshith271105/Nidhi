// The little heroes on screen: the rig and animation, a live canvas for one, and still pictures for lists.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mesh, std, dispose, calm } from './kit.js';
import { HEROES, footGlow, sculpt } from './heroes.js';
import { legend } from './legends.js';

const roster = () => window.Roster.ROSTER;
const entry = (id) => roster().find((b) => b.id === id) || roster()[0];

/** Builds one hero. Returns its group, with face(mood) and the parts that move. */
export function makeBot(id) {
  const who = entry(id);
  const bot = new THREE.Group(), head = new THREE.Group(), root = new THREE.Group();
  head.position.y = 0.4; root.add(head); bot.add(root);
  const hero = { root, head, arms: [], hands: [], feet: [], floats: [], spin: [], cape: null, face: () => {} };
  if (who.look) legend(hero, who); else HEROES[who.id](hero);
  if (!hero.noSculpt) sculpt(head);
  footGlow(hero, who.color);
  const tear = std('#6cc4ff', 0.1, 0.15, { emissive: '#2a7fd0', emissiveIntensity: 0.6 });
  const tears = Array.from({ length: 8 }, (_, i) => { const d = mesh(new THREE.SphereGeometry(0.05, 10, 10), tear, head); d.userData = { side: i % 2 ? 1 : -1, offset: Math.floor(i / 2) / 4 }; d.visible = false; return d; });
  bot.hero = Object.assign(hero, { tears });
  return bot;
}

/** One frame of life. s = {t, mood: 'calm'|'joy'|'sad', hop (seconds since asked), walk: -1|0|1, air}. Returns how high it has risen. */
export function animateBot(bot, s) {
  const h = bot.hero, t = s.t, joy = s.mood === 'joy' || s.hop < 0.75, sad = s.mood === 'sad' && !(s.hop < 0.75);
  const jump = s.hop < 0.75 ? Math.sin((s.hop / 0.75) * Math.PI) : 0;
  const calmNow = !joy && !sad;
  // Every few seconds a calm hero waves hello for a moment, smiling with its eyes.
  const beat = (t + 4.6) % 6.5, wave = calmNow && beat < 1.5 ? Math.sin((beat / 1.5) * Math.PI) : 0;
  const walking = !!s.walk && !s.air, step = t * 8;
  h.face(sad ? (Math.sin(t * 2.4) > 0.35 ? 'wail' : 'sad') : joy || wave > 0.55 ? 'happy' : t % 2.9 > 2.77 ? 'blink' : 'open');
  h.head.rotation.z = joy ? Math.sin(t * 9) * 0.07 : sad ? Math.sin(t * 2) * 0.06 : Math.sin(t * 1.3) * 0.07 + wave * 0.1;
  h.head.rotation.y = calmNow ? Math.sin(t * 0.8) * 0.22 : 0;
  h.head.rotation.x = sad ? 0.2 : calmNow ? Math.sin(t * 2.4) * 0.03 : 0;
  h.head.position.y = 0.4 + Math.sin(t * 2.4 + 1) * 0.022;
  h.root.rotation.y = calmNow ? Math.sin(t * 0.55) * 0.14 : 0;
  // feet take turns when it walks, tuck up when it leaps between lines, and patter when it is overjoyed
  h.feet.forEach((leg, i) => {
    const side = i ? 1 : -1, swing = step + (i ? Math.PI : 0);
    leg.position.y = walking ? Math.max(0, Math.sin(swing)) * 0.17 : s.air ? 0.13 : joy ? Math.max(0, Math.sin(t * 7 + side)) * 0.1 : jump * 0.1;
    leg.position.z = walking ? Math.cos(swing) * 0.17 : 0;
  });
  h.arms.forEach((a, i) => {
    const side = i ? 1 : -1, up = i ? 0 : wave;
    a.rotation.z = side * (0.16 + Math.sin(t * 2.4 + i * 2) * 0.1 + up * (1.9 + Math.sin(t * 13) * 0.35) + (joy ? 1.5 + Math.sin(t * 10 + i) * 0.22 : 0));
    if (sad) a.rotation.z = side * (0.16 + Math.max(0, Math.sin(t * 4 + side)) * 0.3);   // wiping the tears
    if (sad && s.air) a.rotation.z = side * 1.8;
    a.rotation.x = sad ? (s.air ? -0.5 : -1.5) : calmNow ? Math.sin(t * 2.4 + i * 3.1) * 0.12 : 0;
    a.rotation.y = sad ? -side * 0.55 : 0;
  });
  if (h.cape) h.cape.rotation.x = 0.04 + Math.sin(t * 2.2) * 0.05 + (joy ? 0.2 : 0) + jump * 0.4;
  h.floats.forEach((f, i) => { f.position.y = f.userData.y + Math.sin(t * 2.6 + i * 1.9) * 0.06; });
  h.spin.forEach((m) => { m.rotation.y = t * 1.8; });
  h.tears.forEach((d) => {
    d.visible = sad;
    if (!sad) return;
    const k = (t * 1.1 + d.userData.offset) % 1;
    d.position.set(d.userData.side * (0.22 + k * 0.3), -0.08 - k * k * 0.85, 0.66);
    d.scale.setScalar(0.6 + Math.sin(k * Math.PI) * 0.8);
  });
  if (walking) return Math.abs(Math.sin(step)) * 0.09 + jump * 0.3;
  return Math.abs(Math.sin(t * 2.2)) * 0.055 + jump * 0.3 + (s.mood === 'joy' ? Math.abs(Math.sin(t * 7)) * 0.12 : 0);
}

/* ---------- a bot in its own small canvas ---------- */
function stage(renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture; scene.environmentIntensity = 0.62;
  scene.add(new THREE.HemisphereLight('#e8e4ff', '#4a3a8a', 1.15));
  const key = new THREE.DirectionalLight('#fff1e0', 2.1); key.position.set(3, 5, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#8b6cff', 2.4); rim.position.set(-4, 2, -3); scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#ff5ce1', 1.1); rim2.position.set(4, 1, -3); scene.add(rim2);
  // Framed so that the hover ring sits at 0.84 of the height: the mascot walks on that line.
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  camera.position.set(0, 0.11, 6.2); camera.lookAt(0, 0.11, 0);
  return { scene, camera, end() { env.dispose(); pmrem.dispose(); renderer.dispose(); } };
}

/** Draws a bot into `host`, alive. Returns {mood, walk, hop, play, destroy} or null when WebGL is missing. */
export function create(host, id, onReady, onFail) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { onFail(e); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
  host.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onFail(new Error('WebGL context lost')); });
  const world = stage(renderer), bot = makeBot(id);
  world.scene.add(bot);
  const s = { t: 0, mood: 'calm', hop: 99, walk: 0, air: false };
  let playing = false, raf = 0, last = 0, facing = 0;
  function draw() {
    const still = calm();
    const lift = animateBot(bot, still ? { t: 0, mood: s.mood, hop: 99 } : s);
    bot.position.y = still ? 0 : lift;
    facing += (s.walk * 0.7 - facing) * 0.2;   // turns toward where it is walking
    bot.rotation.y = s.walk || s.air ? facing : still ? 0.3 : facing + Math.sin(s.t * 0.9) * 0.22;
    bot.rotation.z = still || !s.walk || s.air ? 0 : Math.sin(s.t * 8) * 0.09;   // waddle
    renderer.render(world.scene, world.camera);
    if (host.style.backgroundImage) host.style.backgroundImage = '';   // the waiting picture has done its job
  }
  function size() {
    const w = Math.max(host.clientWidth, 1), h = Math.max(host.clientHeight, 1);
    renderer.setSize(w, h, false); world.camera.aspect = w / h; world.camera.updateProjectionMatrix();
  }
  function frame(now) {
    if (!playing) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05)); last = now; s.t += dt; s.hop += dt;
    if (!document.hidden) draw();
  }
  const ctl = {
    mood(name) { s.mood = name; },
    walk(direction, inAir) { s.walk = direction || 0; s.air = !!inAir; },
    hop() { s.hop = 0; },
    play(on) {
      cancelAnimationFrame(raf); playing = on;
      if (!on) return;
      size(); last = performance.now(); draw(); raf = requestAnimationFrame(frame);
    },
    destroy() { ctl.play(false); dispose(world.scene); world.end(); renderer.forceContextLoss(); renderer.domElement.remove(); },
  };
  Promise.resolve().then(onReady);
  return ctl;
}

/* ---------- still pictures, for the road and the shop: one hidden renderer for all of them ---------- */
let studio = null;
const stills = new Map();
export function botStill(id) {
  if (window.BOT_STILLS && window.BOT_STILLS[id]) return window.BOT_STILLS[id];   // drawn ahead of time by stills.mjs
  if (stills.has(id)) return stills.get(id);
  if (!studio) {
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(300, 340, false);
      studio = { renderer, ...stage(renderer) };
      studio.camera.aspect = 300 / 340; studio.camera.updateProjectionMatrix();
    } catch (e) { return ''; }
  }
  const bot = makeBot(id);
  bot.rotation.y = 0.35; studio.scene.add(bot);
  studio.renderer.render(studio.scene, studio.camera);
  const url = studio.renderer.domElement.toDataURL('image/png');
  studio.scene.remove(bot);
  // The first few are kept: throwing every one away would make the graphics card rebuild its shaders for each picture.
  if (stills.size >= 8) dispose(bot);
  stills.set(id, url);
  return url;
}
