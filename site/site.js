(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const cfg = window.SITE || {};

  /* ---------- loader: the app's own launch animation ---------- */
  const loader = $('#loader');
  setTimeout(() => {
    loader.classList.add('out');
    document.body.classList.remove('loading');
    document.body.classList.add('ready');
    setTimeout(() => loader.remove(), 400);
  }, calm ? 300 : 2700);

  /* ---------- every phone gets a body with real thickness ---------- */
  for (const p of $$('.phone')) {
    const add = (cls, style) => { const i = document.createElement('i'); i.className = cls; if (style) i.style.cssText = style; p.appendChild(i); };
    for (let k = 1; k <= 10; k++) add('slice', `--z:${-k * 1.6}px`);
    add('key', '--y:20%;--h:7%;--x:-3px'); add('key', '--y:29%;--h:12%;--x:-3px'); add('key', '--y:24%;--h:13%;--x:calc(100% - 1px)');
    add('lens'); add('glare');
  }

  /* ---------- hero: coins, a live bot, and a phone that leans toward the pointer ---------- */
  const coins = $('#coins');
  [[-18, 8, 58], [104, 16, 42], [96, 66, 70], [-30, 46, 30], [70, -6, 34], [112, 44, 24]].forEach(([x, y, s], i) => {
    const c = document.createElement('i');
    c.style.cssText = `--x:${x}%;--y:${y}%;--s:${s}px;--d:${5 + i}s;--z:${(i % 3) * 45 - 40}px`;
    coins.appendChild(c);
  });

  // A bot canvas that only draws while it is on screen. Falls back to its still picture without WebGL.
  function liveBot(host, id) {
    const flat = () => { host.style.background = `url("${(window.BOT_STILLS || {})[id] || ''}") center / contain no-repeat`; };
    let ctl = null;
    ctl = window.Nidhi3D ? window.Nidhi3D.create(host, id, () => {}, flat) : null;
    if (!ctl) { flat(); return null; }
    const seen = new IntersectionObserver(([e]) => ctl.play(e.isIntersecting));
    seen.observe(host);
    return Object.assign(ctl, { drop() { seen.disconnect(); ctl.destroy(); } });
  }
  const HERO = 'bamboo';
  liveBot($('#heroBot'), HERO);

  const rig = $('#rig');
  let px = 0, py = 0, x = 0, y = 0;
  addEventListener('pointermove', (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; }, { passive: true });

  /* ---------- the live app ---------- */
  const frame = $('#app'), phone = $('#livePhone');
  const inApp = (s) => frame.contentDocument && frame.contentDocument.querySelector(s);
  const tap = (s) => { const el = inApp(s); if (el) el.click(); return !!el; };
  // Sample data lives only in this site's own storage; a phone's data is never touched.
  function seed() {
    const d = window.demoComplete();
    d.game.coins = 420;
    d.game.owned = window.Roster.ROSTER.map((b) => b.id);   // the app only accepts bots unlocked in order
    d.game.active = HERO;
    try { localStorage.setItem('mymoney.v1', JSON.stringify(d)); } catch (e) { /* private mode: the app opens empty */ }
  }
  let appReady = null, settle = null;
  function loadApp() {
    seed();
    if (settle) settle();   // a reload replaces the pending one, so nobody waits for it forever
    appReady = new Promise((resolve) => {
      settle = resolve;
      frame.onload = () => {
        const splash = frame.contentDocument.getElementById('splash');
        if (splash && want !== 'launch') splash.remove();
        resolve();
      };
      back = false;
      frame.src = 'app/index.html';
    });
    return appReady;
  }

  // Closes whatever is open, the way the phone's back button would.
  async function home() {
    const w = frame.contentWindow;
    for (let i = 0; i < 6; i++) {
      const x = inApp('#stories:not([hidden]) .st-x');
      if (x) x.click(); else if (!(w.onBack && w.onBack())) break;
      await wait(60);
    }
    tap('#nav [data-tab=trans]');
    if (back) { tap('[data-act=next]'); back = false; }
  }
  let back = false;
  const entry = async (kind) => { tap('#fab'); await wait(350); tap(`#quick [data-q=${kind}]`); };
  const STEPS = {
    home: async () => { tap('[data-sub=daily]'); },
    spent: () => entry('expense'),
    earned: () => entry('income'),
    saved: () => entry('save'),
    // last month, because a month that has only just begun makes a thin chart
    stats: async () => { tap('#nav [data-tab=stats]'); await wait(120); back = tap('[data-act=prev]'); },
    journey: async () => {
      if (!tap('#nav [data-tab=journey]')) tap('.ministrip');
      await wait(700);
      const m = inApp('#main'); if (m) m.scrollBy({ top: 420, behavior: 'smooth' });
    },
    planner: async () => { tap('#nav [data-tab=planner]'); },
    accounts: async () => { tap('#nav [data-tab=accounts]'); },
  };
  let want = '', running = false;
  async function show(step) {
    want = step;
    if (running) return;
    running = true;
    let done = '';
    try {
      while (done !== want) {
        done = want;
        if (done === 'launch') await loadApp();
        else {
          await (appReady || loadApp());
          const s = frame.contentDocument.getElementById('splash'); if (s) s.remove();
          await home(); await wait(80); await STEPS[done]();
        }
        await wait(200);
      }
    } finally { running = false; }
  }

  // The section is pinned: how far you have scrolled through it picks the step.
  const walk = $('#walk'), items = $$('.steps li'), dots = $('#dots');
  let at = -1;
  items.forEach((li, i) => {
    const d = document.createElement('button');
    d.type = 'button'; d.setAttribute('aria-label', $('h3', li).textContent);
    d.onclick = () => scrollTo({ top: walk.offsetTop + (walk.offsetHeight - innerHeight) * (i + 0.5) / items.length, behavior: 'smooth' });
    dots.appendChild(d);
  });
  function follow() {
    const r = walk.getBoundingClientRect();
    if (r.top > innerHeight * 0.4 || r.bottom < innerHeight * 0.6) return;
    const i = Math.min(items.length - 1, Math.floor(clamp(-r.top / (r.height - innerHeight)) * items.length));
    if (i === at) return;
    at = i;
    items.forEach((li, k) => li.classList.toggle('on', k === i));
    $$('button', dots).forEach((d, k) => d.setAttribute('aria-current', k === i));
    show(items[i].dataset.step);
  }
  items[0].classList.add('on');
  addEventListener('scroll', follow, { passive: true });
  follow();

  function fit() {
    const narrow = innerWidth <= 860;
    const room = innerHeight - (narrow ? $('.walk-words').offsetHeight + 64 + 24 : 110) - 38;
    const wide = narrow ? innerWidth - 80 : innerWidth * 0.5 - 100;
    phone.style.setProperty('--k', Math.max(0.25, Math.min(0.9, room / 844, wide / 390)).toFixed(3));
  }
  fit(); addEventListener('resize', fit); document.fonts.ready.then(fit);

  /* ---------- scroll-driven jar ---------- */
  const rail = $('#rail'), gallery = $('#features'), figures = $$('figure', rail), jar = $('#jar'), jarImg = $('#jarImg'), jarPct = $('#jarPct');
  const progress = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const color = window.Store.JAR_COLORS[0][0];
  let shownFill = -1;
  function fillJar(k) {
    const step = Math.round(k * 25) / 25;
    if (step === shownFill || !window.Nidhi3D) return;
    shownFill = step;
    const url = window.Nidhi3D.jarStill(color, step);
    if (url) jarImg.src = url; else jarImg.hidden = true;
    jarPct.textContent = Math.round(step * 100) + '%';
  }
  const near = (el) => { const r = el.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; };
  let slide = 0, fill = 0;
  function tick() {
    requestAnimationFrame(tick);
    if (calm) return;
    x += (px - x) * 0.05; y += (py - y) * 0.05;
    if (near($('#hero'))) rig.style.transform = `rotateY(${-18 + x * 28}deg) rotateX(${6 - y * 18}deg)`;
    if (near(walk)) phone.style.transform = `perspective(1600px) rotateY(${14 + x * 10}deg) rotateX(${3 - y * 6}deg)`;
    if (near(gallery)) {
      slide += (progress(gallery) - slide) * 0.08;
      const travel = rail.scrollWidth - innerWidth;
      rail.style.transform = `translateX(${-slide * travel}px)`;
      for (const f of figures) {
        const off = (f.offsetLeft + f.offsetWidth / 2 - slide * travel - innerWidth / 2) / innerWidth;
        f.style.transform = `perspective(1200px) translateZ(${-Math.abs(off) * 120}px) rotateY(${-14 - off * 30}deg)`;
      }
    }
    if (near(jar)) { fill += (clamp(progress(jar) * 1.15) - fill) * 0.07; fillJar(fill); }
  }
  if (calm) fillJar(0.72);
  tick();

  /* ---------- bots ---------- */
  const roster = $('#roster'), stage = $('#stage');
  let star = null, pending = null;
  function pick(bot) {
    pending = bot;
    $('#botName').textContent = bot.name;
    $('#botRole').textContent = bot.role;
    $$('button', roster).forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === bot.id));
    if (star) star.drop();
    stage.textContent = ''; stage.removeAttribute('style');
    star = liveBot(stage, bot.id);
  }
  const bots = window.Roster.ROSTER.filter((b) => b.id !== 'lucy');
  for (const bot of bots) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = bot.id; b.setAttribute('aria-label', bot.name);
    const img = new Image(); img.loading = 'lazy'; img.alt = ''; img.src = (window.BOT_STILLS || {})[bot.id] || '';
    b.appendChild(img); b.onclick = () => pick(bot);
    roster.appendChild(b);
  }
  // Made only when the section is close, to keep the first load light.
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!pending) pick(bots.find((b) => b.id === HERO)); } }, { rootMargin: '300px' }).observe($('#bots'));
  $$('[data-mood]').forEach((b) => { b.onclick = () => { if (star) { star.mood(b.dataset.mood); star.hop(); } }; });

  /* ---------- download and contact ---------- */
  const apk = $('#apk');
  function noApk() {
    apk.removeAttribute('href'); apk.setAttribute('aria-disabled', 'true'); apk.textContent = 'APK coming soon';
  }
  if (!cfg.apk) noApk();
  else {
    apk.href = cfg.apk;
    if (location.protocol.startsWith('http') && !/^https?:/.test(cfg.apk)) fetch(cfg.apk, { method: 'HEAD' }).then((r) => { if (!r.ok) noApk(); }).catch(noApk);
  }

  const send = $('#send'), links = $('#links');
  const button = (label, value) => { const b = document.createElement('button'); b.className = 'btn'; b.value = value; b.textContent = label; send.appendChild(b); };
  if (cfg.email) button('Send by email', 'email');
  if (cfg.whatsapp) button('Send on WhatsApp', 'whatsapp');
  if (!cfg.email && !cfg.whatsapp) { $('#form').hidden = true; $('#contact .lead').textContent = 'Contact details are being added.'; }
  for (const [label, url] of cfg.links || []) {
    const a = document.createElement('a'); a.className = 'btn ghost'; a.href = url; a.textContent = label; a.rel = 'noopener'; a.target = '_blank';
    links.appendChild(a);
  }
  $('#form').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target), text = `${f.get('message')}\n\nFrom ${f.get('name')}`;
    if (e.submitter && e.submitter.value === 'whatsapp') open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    else location.href = `mailto:${cfg.email}?subject=${encodeURIComponent('Nidhi: ' + f.get('name'))}&body=${encodeURIComponent(text)}`;
    $('#formNote').textContent = 'Your message is ready in the app that opened. Press send there.';
  };
})();
