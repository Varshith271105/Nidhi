/* Tap test: presses every button on every screen the way a finger would and reports blocked, dead or failing ones.
   To run: copy to app/_sweep.js, load it in the preview, await sweepAll(), then delete the copy. */
(() => {
  const s = (ms) => new Promise((r) => setTimeout(r, ms)), q = (x) => document.querySelector(x);
  const errs = []; let fx = 0;
  HTMLAnchorElement.prototype.click = () => { fx++; };
  const oc = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file') { fx++; return; } return oc.call(this); };
  navigator.share = async () => { fx++; }; navigator.canShare = () => false; window.print = () => { fx++; };
  addEventListener('error', (e) => errs.push(e.message + ' @' + String(e.filename).split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', (e) => errs.push(String(e.reason)));
  const vis = (el) => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !el.disabled; };
  const who = (el) => (el.tagName + ' ' + Object.entries(el.dataset).map(([k, v]) => k + '=' + v).join(',') + ' "' + (el.textContent || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 24) + '"');
  const tap = async (el) => {
    el.scrollIntoView({ block: 'center', inline: 'center' }); await s(15);
    const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!hit || !(el === hit || el.contains(hit) || (hit.closest('label') && hit.closest('label').contains(el)))) return 'BLOCKED by ' + (hit ? who(hit) : 'nothing');
    hit.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return '';
  };
  const reset = async () => {
    if (window.Stories && Stories.isOpen()) Stories.close();
    for (let i = 0; i < 6; i++) {
      const d = q('#dialog');
      if (d && !d.hidden) { d.hidden = true; continue; }
      if (q('#quick') && !q('#quick').hidden) { q('#fab').click(); await s(40); continue; }
      const c = q('#sheet:not([hidden]) [data-close]'); if (c) { c.click(); await s(40); continue; }
      break;
    }
    const l = q('#lucy'); if (l && (l.classList.contains('joy') || l.classList.contains('sad'))) { l.click(); await s(60); }
  };
  const sig = () => fx + '|' + [...document.body.children].map((e) => (e.id === 'lucy' || e.tagName === 'SCRIPT' ? e.className : e.outerHTML)).join('') + JSON.stringify(localStorage) + [...document.querySelectorAll('input')].map((i) => i.value + i.checked).join() + (document.activeElement && document.activeElement.name || '');
  const go = async (tab) => { q('#nav [data-tab=' + tab + ']').click(); await s(60); };
  const t = async (sel) => { const el = q(sel); if (!el) return; el.click(); await s(90); };
  const report = window.report = {};
  const sweep = async (label, open, scope) => {
    const get = () => [...document.querySelectorAll(scope.split(',').map((x) => x + ' button, ' + x + ' [role=button], ' + x + ' select, ' + x + ' input').join(', '))].filter(vis);
    await reset(); await open(); await s(60);
    const n = get().length, bad = [];
    for (let i = 0; i < n; i++) {
      await reset(); await open(); await s(30);
      const el = get()[i]; if (!el) continue;
      const name = who(el), had = errs.length;
      const toast = q('#toast'); if (toast) { toast.className = ''; toast.textContent = ''; }
      const before = sig(), blocked = await tap(el); await s(50);
      if (blocked) bad.push(name + ' -> ' + blocked);
      else if (errs.length > had) bad.push(name + ' -> ERROR ' + errs.slice(had).join(' ; '));
      else if (before === sig() && !['SELECT', 'INPUT'].includes(el.tagName) && !el.classList.contains('on') && el.getAttribute('aria-selected') !== 'true') bad.push(name + ' -> nothing happened');
    }
    report[label] = { n, bad };
  };
  const add = async (kind, amt, note) => {
    await reset(); await go('trans'); await t('#fab'); await t('[data-q=' + kind + ']');
    if (kind === 'save') { await t('[data-open=goalId]'); await t('[data-pick]'); } else { await t('[data-open=categoryId]'); await t('[data-pick]'); }
    if (!q('.picker')) await t('[data-open=accountId]'); await t('[data-pick=cash]');
    const f = q('#sheet form'); f.elements.amount.value = amt; f.elements.note.value = note; f.requestSubmit(); await s(300); await reset();
  };
  window.seed = async () => {
    await go('trans'); await t('[data-newjar]'); let f = q('#sheet form');
    if (f) { f.elements.name.value = 'Trip'; f.elements.target.value = '5000'; f.requestSubmit(); await s(300); }
    await reset(); await add('income', '50000', 'Pay'); await add('expense', '80', 'Coffee'); await add('save', '500', 'For trip');
    await go('planner'); await t('[data-sub=bills]'); await t('#fab'); f = q('#sheet form'); if (f) { f.elements.name.value = 'Rent'; f.elements.amount.value = '900'; f.requestSubmit(); await s(200); } await reset();
    await t('[data-sub=tasks]'); await t('#fab'); f = q('#sheet form'); if (f) { f.elements.title.value = 'Pay tax'; f.requestSubmit(); await s(200); } await reset();
    await go('trans');
  };
  const form = (k) => async () => { await go('trans'); await t('[data-sub=daily]'); await t('#fab'); await t('[data-q=' + k + ']'); };
  const more = (a) => async () => { await go('more'); await t('[data-act=' + a + ']'); };
  window.sweepAll = async () => {
    window.done = false;
    try {
      for (const sub of ['daily', 'calendar', 'monthly', 'total', 'note']) await sweep(sub, async () => { await go('trans'); await t('[data-sub=' + sub + ']'); }, '#main');
      for (const tab of ['stats', 'journey', 'accounts']) await sweep(tab, () => go(tab), '#main');
      for (const sub of ['bills', 'tasks']) await sweep(sub, async () => { await go('planner'); await t('[data-sub=' + sub + ']'); }, '#main');
      await sweep('nav', () => go('trans'), '#nav');
      await sweep('header', () => go('trans'), '#header');
      await sweep('quick', async () => { await go('trans'); await t('#fab'); }, '#quick');
      for (const k of ['income', 'expense', 'save']) await sweep('form ' + k, form(k), '#sheet');
      await sweep('form transfer', async () => { await form('income')(); await t('[data-k=transfer]'); }, '#sheet');
      for (const [k, p] of [['income', 'categoryId'], ['expense', 'categoryId'], ['expense', 'accountId'], ['save', 'goalId']]) await sweep('picker ' + k + ' ' + p, async () => { await form(k)(); await t('[data-open=' + p + ']'); }, '.picker');
      await go('more');
      const acts = [...document.querySelectorAll('#main [data-act]')].map((b) => b.dataset.act);
      await sweep('more rows', () => go('more'), '#main');
      for (const a of acts) if (!['reset', 'lucy', 'restore'].includes(a)) await sweep('more ' + a, more(a), '#sheet');
      await sweep('edit entry', async () => { await go('trans'); await t('[data-sub=daily]'); await t('[data-tx]'); }, '#sheet');
      await sweep('jar sheet', async () => { await go('trans'); await t('[data-jar]'); }, '#sheet');
      await sweep('category form', async () => { await more('catExpense')(); await t('[data-new]'); }, '#sheet');
      await sweep('jar form', async () => { await go('trans'); await t('[data-newjar]'); }, '#sheet');
      await sweep('account form', async () => { await more('catExpense')(); await t('[data-list=accounts]'); await t('[data-new]'); }, '#sheet');
      await sweep('bill form', async () => { await go('planner'); await t('[data-sub=bills]'); await t('[data-bill]'); }, '#sheet');
      await sweep('task form', async () => { await go('planner'); await t('[data-sub=tasks]'); await t('[data-task]'); }, '#sheet');
      await sweep('filters', async () => { await go('stats'); await t('[data-act=vzfilter]'); }, '#sheet');
      for (const c of ['bars', 'treemap', 'trend', 'stacked', 'columns', 'heat', 'pie']) await sweep('chart ' + c, async () => { await go('stats'); await t('[data-vzchart=' + c + ']'); }, '#main');
    } catch (e) { errs.push('harness ' + e.stack); }
    await reset(); window.done = true; window.errs = errs;
  };
})();
