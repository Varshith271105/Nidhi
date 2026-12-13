/* Turns placeholders into 3D pictures: each roadmap or shop bot is drawn once by the 3D engine and shown as an image.
   Watches the page, so anything the app draws later is picked up without extra calls. */
(function () {
  'use strict';
  function bot(el) {
    el.dataset.done = '1';
    const ready = window.BOT_STILLS && window.BOT_STILLS[el.dataset.bot];
    (ready ? Promise.resolve() : window.Load3D.core()).then(() => {
      const url = ready || window.Nidhi3D.botStill(el.dataset.bot);
      if (!url || !el.isConnected) return el.classList.add('flat');
      const still = new Image(); still.alt = ''; still.draggable = false; still.src = url;
      el.appendChild(still); el.classList.add('ready');
    }).catch(() => el.classList.add('flat'));
  }
  // With a hundred bots, each picture waits until its placeholder is near the screen.
  const near = window.IntersectionObserver ? new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { near.unobserve(e.target); bot(e.target); } }, { rootMargin: '300px' }) : null;
  function sweep() { document.querySelectorAll('.botsnap:not([data-done]):not([data-seen])').forEach((el) => { if (!near) return bot(el); el.dataset.seen = '1'; near.observe(el); }); }
  let pending = 0;
  new MutationObserver(() => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; sweep(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  sweep();
})();
