/* A stories player: full-screen slides with progress bars on top. Tap right or left to move, press and hold to pause,
   it also moves on by itself. The slides themselves are made by the caller; this only plays them. */
(function () {
  'use strict';
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function open(slides, opts) {
    opts = opts || {};
    close();
    const el = document.createElement('div');
    el.className = 'st'; el.id = 'stories'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', opts.label || 'Story');
    el.innerHTML = `<div class="st-bars">${slides.map(() => '<i><b></b></i>').join('')}</div>
      <button class="st-x" aria-label="Close">${window.Icons.svg('close')}</button><button class="st-pause" aria-label="Pause" aria-pressed="false">${window.Icons.svg('pause')}</button>
      <div class="st-stage" aria-live="polite"></div>
      <button class="st-zone st-prev" aria-label="Previous"></button><button class="st-zone st-next" aria-label="Next"></button>`;
    document.body.appendChild(el);
    const stage = el.querySelector('.st-stage'), bars = [...el.querySelectorAll('.st-bars b')], pauseBtn = el.querySelector('.st-pause');
    let i = -1, started = 0, elapsed = 0, dur = 6000, paused = false, held = false, raf = 0, holdTimer = 0, gone = false;

    function show(n) {
      if (n < 0) n = 0;
      if (n >= slides.length) return finish(true);
      i = n; elapsed = 0; started = performance.now();
      const s = slides[i]; dur = s.ms || 6000;
      stage.dataset.theme = s.theme || 'iron';
      stage.innerHTML = `<section class="st-slide">${s.html}</section>`;
      bars.forEach((b, k) => { b.style.width = k < i ? '100%' : '0%'; b.parentNode.classList.toggle('done', k < i); });
      requestAnimationFrame(() => stage.classList.add('in'));
      stage.classList.remove('in'); void stage.offsetWidth; stage.classList.add('in');
      stage.querySelectorAll('[data-count]').forEach(count);
      if (opts.onSlide) opts.onSlide(i, stage, el);
      cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    }
    function count(node) {
      const to = Number(node.dataset.count), fmt = node.hasAttribute('data-plain') ? String : (opts.format || String);
      if (!isFinite(to)) return;
      if (reduce() || to === 0) { node.textContent = fmt(to); return; }
      const t0 = performance.now(), ms = 1100;
      const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); node.textContent = fmt(Math.round(to * e)); if (k < 1 && node.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    function tick(now) {
      if (gone) return;
      if (!paused && !held) {
        elapsed += now - started;
        bars[i].style.width = Math.min(100, elapsed / dur * 100) + '%';
        if (elapsed >= dur) return show(i + 1);
      }
      started = now; raf = requestAnimationFrame(tick);
    }
    function finish(completed) { if (gone) return; close(); if (opts.onClose) opts.onClose(completed); }
    function setPaused(v) { paused = v; pauseBtn.setAttribute('aria-pressed', String(v)); pauseBtn.innerHTML = window.Icons.svg(v ? 'play' : 'pause'); pauseBtn.setAttribute('aria-label', v ? 'Play' : 'Pause'); el.classList.toggle('paused', v || held); }

    el.querySelector('.st-x').onclick = () => finish(false);
    pauseBtn.onclick = () => setPaused(!paused);
    const hold = (on) => { held = on; el.classList.toggle('paused', on || paused); };
    for (const z of el.querySelectorAll('.st-zone')) {
      let moved = false, long = false;
      z.addEventListener('pointerdown', (e) => { moved = false; long = false; holdTimer = setTimeout(() => { long = true; hold(true); }, 220); z.setPointerCapture && z.setPointerCapture(e.pointerId); z._y = e.clientY; });
      z.addEventListener('pointermove', (e) => { if (Math.abs(e.clientY - z._y) > 12) moved = true; });
      const up = (e) => {
        clearTimeout(holdTimer); hold(false);
        if (e.type === 'pointercancel') return;
        if (e.clientY - z._y > 90) return finish(false);      // swipe down to close
        if (long || moved) return;
        show(z.classList.contains('st-next') ? i + 1 : i - 1);
      };
      z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
      z.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(z.classList.contains('st-next') ? i + 1 : i - 1); } });
    }
    const onKey = (e) => { if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'Escape') finish(false); };
    const onVis = () => { if (document.hidden) hold(true); else hold(false); };
    document.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onVis);
    el._cleanup = () => { gone = true; cancelAnimationFrame(raf); clearTimeout(holdTimer); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); };
    el.querySelector('.st-next').focus({ preventScroll: true });
    show(0);
    return { next: () => show(i + 1), close: () => finish(false), el };
  }
  function close() { const el = document.getElementById('stories'); if (el) { if (el._cleanup) el._cleanup(); el.remove(); } }
  window.Stories = { open, close, isOpen: () => !!document.getElementById('stories') };
})();
