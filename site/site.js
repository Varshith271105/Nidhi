(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const cfg = window.SITE || {};
  history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  scrollTo({ top: 0, behavior: 'instant' });

  /* ---------- loader: the app's own launch animation ---------- */
  const loader = $('#loader');
  setTimeout(() => {
    loader.classList.add('out');
    document.body.classList.remove('loading');
    document.body.classList.add('ready');
    setTimeout(() => loader.remove(), 500);
  }, calm ? 0 : Math.max(0, 1600 - performance.now()));

  /* ---------- every phone: a body with real thickness, a status bar and a gesture bar ---------- */
  for (const p of $$('.phone')) {
    const add = (to, cls, style, tag = 'i') => { const i = document.createElement(tag); i.className = cls; if (style) i.style.cssText = style; to.appendChild(i); return i; };
    const n = p.closest('#rail') ? 7 : 22;
    for (let k = 1; k <= n; k++) add(p, 'slice' + (k === 1 || k === n || (n > 7 && (k < 4 || k > n - 3)) ? ' edge' : ''), `--z:${(-k * 26.4) / n}px`);
    add(p, 'key', '--y:17%;--h:13%'); add(p, 'key', '--y:33%;--h:7%'); add(p, 'floor');
    const screen = $('.screen', p), bar = document.createElement('div');
    bar.className = 'status';
    bar.innerHTML = '<span>9:41</span><i class="punch"></i><span class="net"><i></i><b></b></span>';
    screen.prepend(bar);
    const pill = add(screen, 'gesture', '', p.id === 'livePhone' ? 'button' : 'div');
    if (p.id === 'livePhone') { pill.type = 'button'; pill.setAttribute('aria-label', 'Back'); }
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
  setTimeout(() => liveBot($('#heroBot'), HERO), calm ? 0 : 2100);

  const rig = $('#rig');
  let over = false, turn = -22;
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
    const ids = window.Roster.ROSTER.map((b) => b.id);
    d.game.owned = ids.slice(0, ids.indexOf(HERO) + 1);   // unlocked in order, up to the hero, so the road has somewhere to go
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
        // scrollIntoView inside the frame would drag this page along with it
        frame.contentWindow.Element.prototype.scrollIntoView = () => {};
        frame.contentWindow.addEventListener('wheel', (e) => {
          for (let el = e.target; el && el.nodeType === 1; el = el.parentElement) {
            const room = e.deltaY > 0 ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop;
            if (room > 1 && /auto|scroll/.test(frame.contentWindow.getComputedStyle(el).overflowY)) return;
          }
          onWheel(e);
        }, { passive: false });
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
      tap('#nav [data-tab=journey]');
      await wait(300);
      tap('[data-jv=levels]');
      await wait(300);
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
          await home(); await STEPS[done]();
        }
      }
    } finally { running = false; }
  }
  // loaded ahead, so the phone already shows the app when you reach it
  setTimeout(() => { if (!appReady) loadApp(); }, calm ? 0 : 2400);

  // The section is pinned: how far you have scrolled through it picks the chapter.
  const walk = $('#walk'), items = $$('.steps li');
  let at = -1, settling = 0;
  items.forEach((li, i) => {
    const h = $('h3', li), b = document.createElement('button');
    b.type = 'button'; b.textContent = h.textContent;
    b.onclick = () => scrollTo({ top: walk.offsetTop + (walk.offsetHeight - innerHeight) * (i + 0.5) / items.length, behavior: 'smooth' });
    h.textContent = ''; h.appendChild(b);
  });
  function follow() {
    const r = walk.getBoundingClientRect();
    if (r.top > innerHeight * 0.4 || r.bottom < innerHeight * 0.6) return;
    const i = Math.min(items.length - 1, Math.floor(clamp(-r.top / (r.height - innerHeight)) * items.length));
    if (i === at) return;
    at = i;
    items.forEach((li, k) => li.classList.toggle('on', k === i));
    items.forEach((li, k) => $('button', li).setAttribute('aria-current', k === i));
    $('#now').textContent = $('p', items[i]).textContent;
    const list = $('.steps'); if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: items[i].offsetLeft - list.clientWidth / 2 + items[i].offsetWidth / 2, behavior: 'smooth' });
    clearTimeout(settling);
    settling = setTimeout(() => show(items[i].dataset.step), 220);
  }
  // Inside the walkthrough one scroll is one chapter, however hard you flick, so each has time to be read.
  let moved = -1e4, wheeled = 0;
  const range = () => [walk.offsetTop, walk.offsetTop + walk.offsetHeight - innerHeight];
  const goTo = (i) => {
    const [top, end] = range();
    moved = performance.now();
    scrollTo({ top: top + (end - top) * (i + 0.5) / items.length, behavior: calm ? 'auto' : 'smooth' });
  };
  // true when the walkthrough takes this scroll over
  function paced(by, fresh) {
    const [top, end] = range(), y = scrollY, since = performance.now() - moved;
    const inside = y >= top - 2 && y <= end + 2;
    const entering = by > 0 ? y < top && y + by >= top : y > end && y + by <= end;
    // still settling on a chapter, or the tail of the same flick
    if (since < 1300 || (!fresh && since < 2400)) return inside || entering || since < 1300;
    if (entering) { goTo(by > 0 ? 0 : items.length - 1); return true; }
    if (!inside) return false;
    const next = Math.floor(clamp((y - top) / (end - top)) * items.length) + Math.sign(by);
    if (next < 0 || next >= items.length) return false;
    goTo(next);
    return true;
  }
  const onWheel = (e) => {
    if (e.ctrlKey || !e.deltaY) return;
    const now = performance.now(), fresh = now - wheeled > 180;
    wheeled = now;
    if (paced(e.deltaY * (e.deltaMode ? 40 : 1), fresh)) e.preventDefault();
  };
  addEventListener('wheel', onWheel, { passive: false });
  let touchY = null, swiped = false;
  addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; swiped = false; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (touchY === null || e.touches.length > 1 || e.target.closest('.steps')) return;
    const by = touchY - e.touches[0].clientY;
    const [top, end] = range(), inside = scrollY > top - 2 && scrollY < end + 2;
    const leaving = (scrollY <= top + (end - top) / items.length && by < 0) || (scrollY >= end - (end - top) / items.length && by > 0);
    if (!inside || leaving) return;
    e.preventDefault();
    if (!swiped && Math.abs(by) > 40) { swiped = true; paced(by, true); }
  }, { passive: false });
  items[0].classList.add('on');
  addEventListener('scroll', follow, { passive: true });
  follow();

  function fit() {
    const narrow = innerWidth <= 860;
    const room = innerHeight - (narrow ? $('.walk-words').offsetHeight + 64 + 24 : 102) - 12;
    const wide = narrow ? innerWidth - 80 : innerWidth * 0.5 - 100;
    phone.style.setProperty('--k', Math.max(0.25, Math.min(0.9, room / 892, wide / 390)).toFixed(3));
  }
  fit(); addEventListener('resize', fit); document.fonts.ready.then(fit);
  // While you are using the phone it turns to face you; the bar at the bottom goes back.
  phone.addEventListener('pointerenter', () => { over = true; });
  phone.addEventListener('pointerleave', () => { over = false; });
  $('.gesture', phone).onclick = () => { const w = frame.contentWindow; if (w.onBack) w.onBack(); };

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
  setTimeout(() => {
    if (!window.Nidhi3D) return;
    let n = 0;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    idle(function next() { window.Nidhi3D.jarStill(color, n / 25); if (++n <= 25) idle(next); });
  }, 2800);
  const near = (el) => { const r = el.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; };
  let slide = 0, fill = 0, spots = null;
  const remeasure = () => { spots = null; };
  addEventListener('resize', remeasure); addEventListener('load', remeasure); document.fonts.ready.then(remeasure);
  function tick() {
    requestAnimationFrame(tick);
    if (calm) return;
    x += (px - x) * 0.05; y += (py - y) * 0.05;
    if (near($('#hero'))) rig.style.transform = `rotateY(${-24 + x * 26}deg) rotateX(${6 - y * 18}deg)`;
    if (near(walk)) { turn += ((over ? -7 : -22 + x * 14) - turn) * 0.08; phone.style.transform = `perspective(1500px) rotateY(${turn}deg) rotateX(${over ? 1 : 4 - y * 8}deg)`; }
    if (near(gallery)) {
      const to = progress(gallery);
      if (Math.abs(to - slide) > 0.0002 || !spots) {
        slide += (to - slide) * 0.12;
        spots = spots || { travel: rail.scrollWidth - innerWidth, mid: figures.map((f) => f.offsetLeft + f.offsetWidth / 2) };
        rail.style.transform = `translate3d(${-slide * spots.travel}px,0,0)`;
        figures.forEach((f, i) => {
          const off = (spots.mid[i] - slide * spots.travel - innerWidth / 2) / innerWidth;
          if (Math.abs(off) < 1.2) f.style.transform = `perspective(1200px) translateZ(${-Math.abs(off) * 120}px) rotateY(${-20 - off * 30}deg)`;
        });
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
    const f = new FormData(e.target), reply = f.get('email') ? `\nReply to: ${f.get('email')}` : '';
    const text = `${f.get('message')}\n\nFrom ${f.get('name')}${reply}`;
    if (e.submitter && e.submitter.value === 'whatsapp') open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    else location.href = `mailto:${cfg.email}?subject=${encodeURIComponent('Nidhi: ' + f.get('name'))}&body=${encodeURIComponent(text)}`;
    $('#formNote').textContent = 'Your message is ready in the app that opened. Press send there.';
  };
})();
