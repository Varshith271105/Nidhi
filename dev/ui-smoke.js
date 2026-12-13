// Click-through check. Paste into the preview's console (it REPLACES the preview's data with sample data).
(async () => {
  const out = [], errors = [];
  addEventListener('error', (e) => errors.push(e.message));
  addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const $ = (s) => document.querySelector(s);
  const click = (s) => { const el = $(s); if (!el) throw new Error('missing ' + s); el.click(); };
  const set = (name, value) => { const el = $(`#sheet [name="${name}"]`); el.value = value; el.dispatchEvent(new Event('input')); };
  const data = () => JSON.parse(localStorage.getItem('mymoney.v1'));
  const submit = () => click('#sheet [type=submit]');
  const ok = (name, cond) => out.push((cond ? 'PASS ' : 'FAIL ') + name);

  click('[data-tab=more]'); click('[data-act=demo]');
  if (!$('#dialog').hidden) click('[data-yes]');
  click('[data-tab=trans]'); click('[data-sub=daily]');

  let n = data().tx.length;
  click('#fab'); set('amount', '123.45'); click('[data-open=categoryId]'); click('[data-pick=food]');
  set('note', '<img src=x onerror=alert(1)>'); submit();
  ok('add expense', data().tx.length === n + 1 && data().tx.at(-1).amount === 12345);
  ok('typed HTML stays text', !$('#main img'));

  const id = data().tx.at(-1).id;
  click(`[data-tx="${id}"]`); set('amount', '200'); submit();
  ok('edit', data().tx.find((t) => t.id === id).amount === 20000);
  click(`[data-tx="${id}"]`); click('#sheet [data-delete]'); click('[data-yes]');
  ok('delete', data().tx.length === n);

  click('#fab'); click('[data-k=transfer]'); set('amount', '500');
  click('[data-open=accountId]'); click('[data-pick=bank]'); click('[data-open=toAccountId]'); click('[data-pick=cash]'); submit();
  ok('transfer', data().tx.at(-1).type === 'transfer');

  click('#fab'); set('amount', '99'); click('[data-open=categoryId]'); click('[data-pick=bills]');
  ok('no repeat or description fields', !$('#sheet [name=repeat]') && !$('#sheet [name=desc]'));
  click('#sheet [aria-label="Save as bookmark"]'); submit();
  click('[data-act=bookmarks]'); click('#sheet [data-use]');
  ok('bookmark pre-fills', $('#sheet [name=amount]').value === '99');
  window.onBack();

  for (const sub of ['calendar', 'monthly', 'total', 'note', 'daily']) { click(`[data-sub=${sub}]`); ok('tab ' + sub, $('#main').textContent.trim().length > 20); }
  click('[data-act=search]'); const box = $('#sheet .search'); box.value = 'netflix'; box.oninput();
  ok('search', document.querySelectorAll('#sheet [data-tx]').length > 0); window.onBack();
  click('[data-act=filter]'); set('categoryId', 'food'); submit();
  ok('filter', [...document.querySelectorAll('#main .catcol')].every((e) => e.textContent.includes('Food')));
  click('[data-act=clearFilter]');

  click('[data-sub=total]'); click('[data-act=budget]'); click('#sheet [data-budget=health]'); set('amount', '1000'); submit();
  await new Promise((r) => setTimeout(r, 30));
  ok('budget', data().budgets.health === 100000); window.onBack();

  click('[data-tab=stats]');
  for (const p of ['weekly', 'annually', 'monthly']) { const s = $('#period'); s.value = p; s.onchange(); ok('stats ' + p, !!$('#main')); }
  click('[data-act=insights]'); ok('insights', $('#main').textContent.includes('Savings rate'));
  click('[data-act=insights]');

  click('[data-tab=accounts]'); click('#fab'); set('name', 'Wallet'); set('opening', '50'); submit();
  ok('new account', data().accounts.some((a) => a.name === 'Wallet' && a.opening === 5000));

  click('[data-tab=planner]'); click('[data-sub=bills]'); n = data().tx.length;
  click('[data-pay]'); click('[data-yes]'); ok('mark bill paid', data().tx.length === n + 1);
  click('[data-sub=tasks]'); click('#fab'); set('title', 'Call bank'); submit();
  const task = data().tasks.find((t) => t.title === 'Call bank');
  click(`[data-toggle="${task.id}"]`); ok('task done', data().tasks.find((t) => t.id === task.id).done);

  click('[data-tab=more]'); click('[data-act=catExpense]'); click('#sheet [data-new]'); set('name', 'Pets'); submit();
  ok('new category', data().categories.expense.some((c) => c.name === 'Pets')); window.onBack();
  click('[data-act=pin]'); set('a', '1234'); set('b', '1234'); submit();
  await new Promise((r) => setTimeout(r, 200));
  ok('PIN saved as a salted hash', /^v2:[0-9a-f]{32}:[0-9a-f]{64}$/.test(data().settings.pin));
  click('[data-act=pin]'); click('[data-yes]');

  // add, edit, reorder and delete from the lists; move entries when deleting something in use
  click('[data-tab=more]'); click('[data-act=catExpense]');
  const cats = () => data().categories.expense;
  const food = cats()[0].id, second = cats()[1].id;
  click(`#sheet [data-move="0:1"]`); ok('reorder category', cats()[0].id === second && cats()[1].id === food);
  click(`#sheet [data-item="${food}"]`); set('name', 'Snacks'); submit(); ok('rename category', cats()[1].name === 'Snacks');
  click(`#sheet [data-delitem="${food}"]`); $('#dialog [data-target]').value = 'other'; click('#dialog [data-yes]');
  ok('delete used category', !cats().some((c) => c.id === food) && !data().tx.some((t) => t.categoryId === food));
  window.onBack(); click('[data-act=accounts]'); click('#sheet [data-delitem="cash"]'); $('#dialog [data-target]').value = 'bank'; click('#dialog [data-yes]');
  ok('delete used account', !data().accounts.some((a) => a.id === 'cash') && !data().tx.some((t) => t.accountId === 'cash'));
  window.onBack();

  click('[data-tab=trans]'); click('#fab'); set('amount', '77'); click('[data-open=categoryId]'); click('#sheet [data-addnew]');
  set('name', 'Travel'); submit();
  ok('add category while entering keeps amount', $('#sheet [name=amount]').value === '77' && $('#sheet [data-open=categoryId]').textContent.includes('Travel'));
  click('[data-open=categoryId]'); click('#sheet [data-manage]'); window.onBack();
  ok('back from category list returns to entry', $('#sheet [name=amount]')?.value === '77');
  window.onBack();

  click('[data-tab=planner]'); click('[data-sub=tasks]');
  let count = data().tasks.length;
  click('#main [data-deltask]'); click('[data-yes]'); ok('delete task from list', data().tasks.length === count - 1);
  click('[data-sub=bills]'); count = data().bills.length;
  click('#main [data-delbill]'); click('[data-yes]'); ok('delete bill from list', data().bills.length === count - 1);

  click('[data-tab=stats]');
  const slice = $('#main .slice');
  slice.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  ok('hover pops slice', slice.style.transform.startsWith('translate') && !$('#main .tip').hidden && /%.*₹/.test($('#main .tip').textContent));
  slice.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
  ok('leaving puts it back', !slice.style.transform && $('#main .tip').hidden);
  const tap = () => slice.dispatchEvent(new PointerEvent('click', { pointerType: 'touch', bubbles: true }));
  tap(); const popped = !!slice.style.transform; tap(); ok('tap toggles slice', popped && !slice.style.transform);

  click('[data-tab=more]'); click('[data-act=demo]'); click('[data-yes]'); click('[data-tab=trans]');
  return out.concat(errors.map((e) => 'ERROR ' + e)).join('\n');
})();
