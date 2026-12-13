/* Loads the 3D code once, when something first needs it: the engine, and each bot's model only when that bot is shown (about 250 KB each). */
(function () {
  'use strict';
  const once = {};
  const script = (src) => new Promise((resolve, reject) => { const el = document.createElement('script'); el.src = src; el.onload = resolve; el.onerror = () => reject(new Error(src)); document.head.appendChild(el); });
  window.Load3D = {
    core() { return once.core || (once.core = script('vendor/lucy3d.js')); },
    /** The base64 model of a bot, as a promise. Lucy's is the big one; every other bot is a file of its own. */
    glb(id) {
      const k = 'glb:' + id;
      if (!once[k]) once[k] = (id === 'lucy' ? script('vendor/lucy-model.js').then(() => window.LUCY_GLB) : script('vendor/bots/' + id + '.js').then(() => window.BOT_GLB[id]));
      return once[k];
    },
  };
})();
