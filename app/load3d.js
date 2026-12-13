/* Loads the 3D code once, when something first needs it. */
(function () {
  'use strict';
  let core = null;
  window.Load3D = {
    core() {
      return core || (core = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = 'nidhi3d.js'; el.onload = resolve; el.onerror = () => { core = null; reject(new Error('nidhi3d.js')); };
        document.head.appendChild(el);
      }));
    },
  };
})();
