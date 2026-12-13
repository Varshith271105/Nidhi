/* A guided walk through the real app, start to end. Each step loads the app in the phone with the right data and opens the right screen. */
(function () {
  'use strict';
  const frame = document.getElementById('phone');
  const $ = (sel) => frame.contentDocument.querySelector(sel);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const click = (find) => { const el = typeof find === 'function' ? find() : $(find); if (el) el.click(); return !!el; };
  const byText = (sel, re) => () => [...frame.contentDocument.querySelectorAll(sel)].find((b) => re.test(b.textContent));

  // What the app holds at each step: nothing, a month of sample data, or the finished sample (long streak, coins, bots, treasure box).
  function seed(kind, opts) {
    const w = frame.contentWindow;
    if (kind === 'page') return;
    if (kind === 'fresh') { w.localStorage.removeItem('mymoney.v1'); return; }
    const d = opts && opts.full ? w.Store.demoComplete() : w.Store.demo();
    if (opts && opts.coins != null) d.game.coins = opts.coins;
    w.localStorage.setItem('mymoney.v1', JSON.stringify(d));
  }
  const journey = async () => { click('#nav [data-tab=journey]'); await wait(500); };
  const scrollMain = (y) => { const m = $('#main'); if (m) m.scrollTop = y; };

  const STEPS = [
    { title: 'Open the app', text: 'A night sky. Lucy waits in the corner and a calm streak starts. Nothing to set up and nothing leaves your phone.', seed: ['fresh'] },
    { title: 'Your month at a glance', text: 'Earned, spent, saved and left, your calm streak with its gold coins, and your savings jars.', seed: ['demo'] },
    { title: 'Money goes out', text: 'The screen turns haunted: dark red, a heartbeat, fog. Lucy walks the form, crying. Spending should feel heavy.', seed: ['demo'], act: async () => { click('#fab'); await wait(400); click(byText('#quick button', /I spent/)); } },
    { title: 'Money comes in', text: 'Sunrise over treasure. Lucy bounces along, then the screen bursts with confetti when you save.', seed: ['demo'], act: async () => { click('#fab'); await wait(400); click(byText('#quick button', /I earned/)); } },
    { title: 'Money goes into a jar', text: 'A warm gold vault. Saving is its own thing, never counted as spending, and it fills your jars.', seed: ['demo'], act: async () => { click('#fab'); await wait(400); click(byText('#quick button', /I saved/)); } },
    { title: 'A calm day earns coins', text: 'A day with no spending is a calm day. Every 3 in a row pays 15 gold coins, every 7 pays 100. Spend and the streak resets; money from the treasure box never does.', seed: ['demo', { full: true }], act: async () => { await journey(); scrollMain(180); } },
    { title: 'Coins unlock new bots', text: '400 coins unlock the next bot: a whole new 3D character, not a costume. Here the next one is ready to unlock.', seed: ['demo', { full: true, coins: 400 }], act: async () => { await journey(); scrollMain(180); await wait(400); click('[data-unlock]'); } },
    { title: 'The road of bots', text: 'Seventeen bots wait along the road. The ones you have not met yet are dark silhouettes, and a treasure box sits after every fourth bot.', seed: ['demo', { full: true }], act: async () => { await journey(); scrollMain(1100); } },
    { title: 'The treasure box', text: 'Every fourth bot opens the box. The money inside is yours to spend on anything, no guilt, and it never breaks your streak.', seed: ['demo', { full: true }], act: async () => { await journey(); click('.treasury [data-act=treasury]'); } },
    { title: 'Every bot, live', text: 'All seventeen bots as real 3D models. Tap one to make it jump, or switch their mood.', page: 'collection.html' },
    { title: 'A jar, step by step', text: 'Each jar is a road of milestones, so a long goal feels like a trip, not a wait.', seed: ['demo', { full: true }], act: async () => { await journey(); const jars = [...frame.contentDocument.querySelectorAll('#header .chip[data-jv]')]; if (jars[0] && jars[0].dataset.jv !== 'levels') jars[0].click(); else if (jars[1]) jars[1].click(); } },
  ];

  let at = -1, token = 0;
  const steps = document.getElementById('steps'), words = document.getElementById('words');
  steps.innerHTML = STEPS.map((s, i) => `<button type="button" data-i="${i}"><b>${i + 1}</b>${s.title}</button>`).join('');

  async function go(i) {
    i = Math.max(0, Math.min(STEPS.length - 1, i));
    const mine = ++token, s = STEPS[i];
    at = i;
    for (const b of steps.children) b.toggleAttribute('aria-current', Number(b.dataset.i) === i), b.setAttribute('aria-current', Number(b.dataset.i) === i ? 'step' : 'false');
    words.innerHTML = `<h1>${s.title}</h1><p>${s.text}</p><div class="nav"><button type="button" data-d="-1">Back</button><button type="button" class="go" data-d="1">${i === STEPS.length - 1 ? 'Start over' : 'Next'}</button></div>`;
    if (s.page) frame.src = s.page; else { if (!frame.contentWindow.location.pathname.endsWith('index.html')) { frame.src = 'index.html'; await new Promise((r) => frame.addEventListener('load', r, { once: true })); } seed(...s.seed); frame.contentWindow.location.reload(); }
    await new Promise((r) => frame.addEventListener('load', r, { once: true }));
    await wait(2600);
    if (mine === token && s.act) await s.act();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i], button[data-d]');
    if (!b) return;
    if (b.dataset.i != null) go(Number(b.dataset.i));
    else go(at + Number(b.dataset.d) > STEPS.length - 1 ? 0 : at + Number(b.dataset.d));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1); });
  frame.addEventListener('load', () => {}, { once: true });
  go(0);
})();
