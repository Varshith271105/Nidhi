/* Shows every bot live, so each one can be looked at and made to react without waiting for coins.
   Browsers allow only about 16 WebGL canvases at once, so a bot is created when it scrolls into view and released when it leaves. */
(function () {
  'use strict';
  const R = window.Roster.ROSTER;
  const grid = document.getElementById('grid'), moodsEl = document.getElementById('moods');
  let mood = 'calm';
  const live = new Map();
  grid.innerHTML = R.map((b, i) => `<article class="cell"><div class="live" data-i="${i}"></div><b>${b.name}</b><small>${b.role}</small></article>`).join('');
  moodsEl.innerHTML = [['calm', 'Calm'], ['joy', 'Happy'], ['sad', 'Crying']].map(([m, t]) => `<button type="button" data-m="${m}" aria-pressed="${m === mood}">${t}</button>`).join('');

  function start(host) {
    const i = Number(host.dataset.i), b = R[i];
    if (live.has(i)) return;
    live.set(i, null);
    window.Load3D.glb(b.id).then((glb) => {
      if (!live.has(i)) return;
      const c = window.Lucy3D.create(host, glb, () => { c.mood(mood); c.play(true); }, () => { host.textContent = 'Needs WebGL'; }, { plain: b.id !== 'lucy' });
      if (c) { live.set(i, c); host.onclick = () => c.hop(); }
    }).catch(() => { host.textContent = 'Could not load'; live.delete(i); });
  }
  function stop(host) {
    const i = Number(host.dataset.i), c = live.get(i);
    live.delete(i);
    if (c) c.destroy();
  }
  window.Load3D.core().then(() => {
    const io = new IntersectionObserver((entries) => { for (const e of entries) (e.isIntersecting ? start : stop)(e.target); }, { rootMargin: '200px' });
    grid.querySelectorAll('.live').forEach((h) => io.observe(h));
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-m]'); if (!b) return;
    mood = b.dataset.m; live.forEach((x) => x && x.mood(mood));
    moodsEl.querySelectorAll('[data-m]').forEach((k) => k.setAttribute('aria-pressed', k.dataset.m === mood));
  });
})();
