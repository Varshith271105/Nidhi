/* Your 3D bot. It lives in one corner and idles there (breathing, blinking, hopping now and then). While you type
   an expense it walks along the line you are filling, crying; while you type income or a jar deposit it bounces
   along happily; when you save, it pops up big (confetti for income and savings, tears for spending). The same bot
   Drawn by nidhi3d.js (source in web3d/). It never blocks a tap, except on the bot itself. */
(function () {
  'use strict';
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FEET = 0.84;                              // where the feet are, as a fraction of the drawing's height
  const ruler = document.createElement('canvas').getContext('2d');

  let stage, who, caption, confetti;
  let body, bot3d = null;
  let cfg = { bot: 'lucy', on: true };
  let mode = '', draftMood = 'sad', drafting = false, hideTimer = 0, moveRaf = 0, idleTimer = 0, tapTimer = 0;
  let loading = null, failed = false;

  function build() {
    if (stage) return;
    stage = document.createElement('div');
    stage.id = 'lucy';
    stage.hidden = true;
    stage.innerHTML = '<div class="burst"></div><div class="who"><div class="say"></div><button class="body" type="button" aria-label="Your bot"></button></div>';
    document.body.appendChild(stage);
    confetti = stage.querySelector('.burst');
    who = stage.querySelector('.who');
    caption = stage.querySelector('.say');
    body = stage.querySelector('.body');
    body.onclick = tap;
    stage.onclick = (e) => { if (mode !== 'joy' && mode !== 'sad') return; e.stopPropagation(); e.preventDefault(); finish(); };
  }

  // The 3D code is loaded once, after the app is on screen.
  function load() {
    if (loading) return loading;
    build();
    loading = window.Load3D.core().catch(fallback);
    return loading;
  }
  function waiting(host, id) {
    const url = window.BOT_STILLS && window.BOT_STILLS[id];
    if (url) Object.assign(host.style, { backgroundImage: 'url("' + url + '")', backgroundSize: 'auto 100%', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' });
  }
  let botLoading = null, loadedId = '';
  function loadBot() {
    if (botLoading && loadedId === cfg.bot) return botLoading;
    if (bot3d) { bot3d.destroy(); bot3d = null; }
    const id = loadedId = cfg.bot;
    botLoading = new Promise((resolve) => {
      if (id !== cfg.bot) return resolve();
      const c = window.Nidhi3D.create(body, id, () => { bot3d = c; resolve(); sync(); }, (e) => { fallback(e); resolve(); });
    }).catch(fallback);
    return botLoading;
  }
  // No emoji stand-in: if the 3D bot cannot load, the mascot stays hidden and tries again a moment later.
  let tries = 0;
  function fallback(error) {
    failed = true;
    if (window.console) console.warn('3D bot unavailable:', error && error.message);
    if (stage) { stage.classList.add('flat'); if (body) body.textContent = ''; }
    if (tries++ < 5) setTimeout(() => {
      failed = false; loading = null; botLoading = null; loadedId = '';
      if (bot3d) { try { bot3d.destroy(); } catch (e) { /* already gone */ } bot3d = null; }
      if (stage) stage.classList.remove('flat');
      ensure();
    }, 1500 * tries);
  }

  const bot = () => bot3d;

  // Makes the bot exist, with the right colours and costume.
  function ensure() {
    build();
    if (!bot3d && !failed) waiting(body, cfg.bot);
    return load().then(() => {
      if (failed || !window.Nidhi3D) return;
      if (!bot3d || loadedId !== cfg.bot) return loadBot();
    }).then(sync);
  }

  function sync() {
    if (!stage) return;
    const b = bot();
    if (failed) return;
    if (!b || !mode) return;
    const m = mode === 'sad' || (mode === 'draft' && draftMood === 'sad') ? 'sad' : mode === 'joy' || mode === 'draft' ? 'joy' : 'calm';
    b.mood(m);
    b.play(true);
  }

  /* ---- the corner ---- */
  function idle() {
    clearTimeout(hideTimer); cancelAnimationFrame(moveRaf);
    if (!cfg.on) { off(); return; }
    mode = 'idle';
    stage.className = 'idle';
    stage.hidden = false;
    who.style.transform = ''; who.style.visibility = '';
    caption.textContent = ''; confetti.innerHTML = '';
    sync();
    if (bot()) bot().walk(0, false);
    clearInterval(idleTimer);
    idleTimer = setInterval(() => {
      const b = bot();
      if (mode !== 'idle' || !b || document.hidden) return;
      if (Math.random() < 0.6) b.hop();
      else if (b.gesture) b.gesture('wave');
    }, 6500);
  }

  function tap() {
    if (mode !== 'idle') return;
    const b = bot();
    if (b) { b.mood('joy'); b.hop(); }
    speak(window.Mascot.tapLine ? window.Mascot.tapLine() : 'Hi!', 2200);
  }

  // Says a line for a moment, then settles.
  function speak(text, ms) {
    caption.textContent = text;
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => { caption.textContent = ''; if (mode === 'idle' && bot()) bot().mood('calm'); }, ms);
  }

  function off() {
    clearInterval(idleTimer); clearTimeout(hideTimer); cancelAnimationFrame(moveRaf);
    mode = '';
    if (!stage) return;
    stage.hidden = true; confetti.innerHTML = '';
    if (bot3d) bot3d.play(false);
  }

  /* ---- walking along the form line being filled ---- */
  function valueEnd(row) {
    const els = row.querySelectorAll('input, select, .pick');
    const el = els[els.length - 1];
    if (!el) return Infinity;
    const box = el.getBoundingClientRect(), style = getComputedStyle(el);
    if (el.type === 'date' || el.type === 'time') return box.right;
    const value = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.tagName === 'INPUT' ? el.value || el.placeholder : el.textContent.trim();
    ruler.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return box.left + parseFloat(style.paddingLeft) + ruler.measureText(value).width;
  }

  // Where it walks: never on the line being filled. The line just above it, or just below when there is no room above
  // (always so for the top line), and clear of the keypad and pickers. Returns {key, spot, left, right, floor}; null = nowhere.
  function lane(lastKey, width) {
    const form = document.querySelector('#sheet:not([hidden]) form');
    if (!form || !form.elements.amount) return null;
    const rows = [...form.querySelectorAll('.field')];
    const name = (r) => r.querySelector('label').textContent;
    const focused = rows.find((r) => r.contains(document.activeElement));
    const picking = rows.find((r) => r.querySelector('.pick.active'));
    const active = focused || picking || rows.find((r) => name(r) === lastKey) || rows.find((r) => name(r) === 'Amount');
    if (!active) return null;
    const covers = [...document.querySelectorAll('#keypad:not([hidden]), #sheet .picker')].map((el) => el.getBoundingClientRect().top);
    const limit = Math.min(window.innerHeight, ...covers);
    const at = rows.indexOf(active);
    for (const step of [-1, 1, -2, 2, -3, 3]) {
      const row = rows[at + step];
      if (!row) continue;
      const box = row.getBoundingClientRect();
      const left = valueEnd(row) + 6, right = box.right - width;
      if (right - left >= 24 && box.bottom <= limit) return { key: name(active), spot: name(row), left, right, floor: box.bottom - 5 };
    }
    const under = (form.querySelector('.actions') || form).getBoundingClientRect();
    const floor = Math.min(under.bottom + 80, limit - 4);
    if (floor - under.bottom < 60) return null;
    return { key: name(active), spot: 'under', left: under.left + 10, right: under.right - width - 10, floor };
  }

  function walkLine() {
    let x = 0, y = 0, dir = 1, key = '', spot = '', hop = null, before = performance.now();
    const step = (now) => {
      if (mode !== 'draft') return;
      moveRaf = requestAnimationFrame(step);
      const dt = Math.min((now - before) / 1000, 0.05);
      before = now;
      const b = bot();
      const w = who.offsetWidth, h = body.offsetHeight;
      const to = lane(key, w);
      who.style.visibility = to ? '' : 'hidden';
      if (!to) return;
      const ground = to.floor - h * FEET;
      key = to.key;
      if (to.spot !== spot) {
        if (spot && !calm()) hop = { x, y, t: 0 };
        else x = to.right;
        spot = to.spot;
        dir = -1;
      }
      let drawX, drawY;
      if (hop) {
        hop.t = Math.min(1, hop.t + dt / 0.55);
        const end = (to.left + to.right) / 2;
        drawX = hop.x + (end - hop.x) * hop.t;
        drawY = hop.y + (ground - hop.y) * hop.t - Math.sin(hop.t * Math.PI) * 46;
        if (b) b.walk(Math.sign(end - hop.x), true);
        if (hop.t === 1) { x = end; y = ground; hop = null; }
      } else {
        if (!calm()) x += dir * (draftMood === 'sad' ? 26 : 34) * dt;
        if (x <= to.left) { x = to.left; dir = 1; }
        if (x >= to.right) { x = to.right; dir = -1; }
        drawX = x; drawY = y = ground;
        if (b) b.walk(calm() ? 0 : dir, false);
      }
      who.style.transform = `translate(${drawX}px, ${drawY}px)`;
    };
    moveRaf = requestAnimationFrame(step);
  }

  /* ---- the big pop after saving ---- */
  function boom(sad) {
    const colors = sad ? ['#4ab8ff', '#8fd3ff', '#2f86d6'] : ['#ff6157', '#ffd340', '#72d36b', '#4ab8ff', '#e46fd0', '#ffffff'];
    let html = '<i class="ring"></i>';
    for (let i = 0; i < (calm() ? 0 : 70); i++) {
      const a = Math.random() * Math.PI * 2, far = 90 + Math.random() * 260;
      const turn = sad ? 0 : Math.random() * 900 - 450;
      html += `<b style="--x:${(Math.cos(a) * far).toFixed(0)}px;--y:${(Math.sin(a) * far).toFixed(0)}px;--r:${turn.toFixed(0)}deg;background:${colors[i % colors.length]};animation-delay:${(Math.random() * 0.15).toFixed(2)}s"></b>`;
    }
    confetti.innerHTML = html;
  }

  function show(next, text) {
    build();
    clearTimeout(hideTimer); clearInterval(idleTimer); cancelAnimationFrame(moveRaf);
    mode = next;
    stage.className = next === 'draft' ? 'draft draft-' + draftMood : next; // never 'joy'/'sad': those cover the screen
    stage.hidden = false;
    caption.textContent = text || '';
    confetti.innerHTML = '';
    who.style.transform = '';
    who.style.visibility = next === 'draft' ? 'hidden' : '';
    ensure();
    sync();
    if (bot()) bot().walk(0, false);
    if (next === 'draft') walkLine(); else boom(next === 'sad');
  }

  function finish() { if (drafting) show('draft'); else idle(); }

  window.Mascot = {
    preload() { if (cfg.on) ensure(); },
    /** Which bot is in the corner, and whether it is on. */
    set(next) {
      build();
      const changed = next.bot !== cfg.bot;
      Object.assign(cfg, next);
      if (!cfg.on) return off();
      if (changed || !stage || stage.hidden) { ensure().then(() => { if (mode === '' || mode === 'idle') idle(); }); }
    },
    /** While a new entry is typed: expenses are walked along crying, income and jar deposits are bounced along happily. */
    drafting(on, type) {
      drafting = on && cfg.on;
      draftMood = type === 'expense' ? 'sad' : 'joy';
      if (drafting) { if (mode !== 'draft' && mode !== 'sad' && mode !== 'joy') show('draft'); else if (mode === 'draft') show('draft'); }
      else if (mode === 'draft') idle();
    },
    /** A saved transaction: 'income' celebrates big, 'expense' cries big. */
    react(type, text) {
      if (!cfg.on || (type !== 'expense' && type !== 'income')) return;
      show(type === 'income' ? 'joy' : 'sad', text);
      hideTimer = setTimeout(finish, 3500);
    },
    say(text, ms) { if (stage && mode === 'idle') speak(text, ms || 2500); },
    hop() { const b = bot(); if (b && mode === 'idle') b.hop(); },
    /** Puts a 3D bot into any element (the reveal, the hero screen, the collection). Resolves to a controller with play() and destroy(), or null. */
    mount(host, opts) {
      waiting(host, opts.bot);
      build();
      return load().then(() => {
        if (failed || !window.Nidhi3D || !host.isConnected) return null;
        return new Promise((resolve) => {
          const c = window.Nidhi3D.create(host, opts.bot, () => { c.mood(opts.mood || 'calm'); c.play(true); resolve(c); }, () => resolve(null));
          if (!c) resolve(null);
        });
      });
    },
    tapLine: null,
    off() { cfg.on = false; drafting = false; off(); },
  };
})();
