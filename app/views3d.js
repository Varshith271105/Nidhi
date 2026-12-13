/* Turns placeholders into 3D pictures: each roadmap or shop bot is drawn once by the 3D engine and shown as an image.
   Watches the page, so anything the app draws later is picked up without extra calls. */
(function () {
  'use strict';
  const img = (url, alt) => { const i = new Image(); i.src = url; i.alt = alt || ''; i.draggable = false; return i; };
  function bot(el) {
    el.dataset.done = '1';
    const id = el.dataset.bot;
    // The pictures are shipped pre-drawn, so they show at once; the live 3D engine only steps in if a file is missing.
    const still = new Image(); still.alt = ''; still.draggable = false;
    still.onload = () => { if (el.isConnected) { el.appendChild(still); el.classList.add('ready'); } };
    still.onerror = live;
    still.src = 'vendor/stills/' + id + '.webp';
    return;
    function live() { drawLive(); }
    function drawLive() {
    window.Load3D.core().then(() => window.Load3D.glb(id)).then((glb) => window.Lucy3D.botStill(id, glb))
      .then((url) => { if (url && el.isConnected) { el.appendChild(img(url)); el.classList.add('ready'); } else el.classList.add('flat'); }).catch(() => el.classList.add('flat'));
    }
  }
  function sweep() { document.querySelectorAll('.botsnap:not([data-done])').forEach(bot); }
  let pending = 0;
  new MutationObserver(() => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; sweep(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  sweep();
})();
