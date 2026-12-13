'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const Rc = require('../app/recap.js');
const Rm = require('../app/remind.js');

function sample() {
  const d = S.defaults();
  const food = d.categories.expense[0].id, other = d.categories.expense[1].id;
  const add = (date, amount, categoryId, note) => d.tx.push({ id: S.uid(), type: 'expense', date, amount, categoryId, accountId: d.accounts[0].id, note: note || '' });
  add('2026-11-03', 10000, food); add('2026-11-10', 30000, other);
  add('2026-12-02', 50000, food, 'Big dinner'); add('2026-12-02', 5000, other); add('2026-12-09', 20000, food);
  d.tx.push({ id: S.uid(), type: 'income', date: '2026-12-01', amount: 400000, categoryId: d.categories.income[0].id, accountId: d.accounts[0].id, note: '' });
  return { d, food, other };
}

test('recap numbers for a month', () => {
  const { d, food } = sample();
  const r = Rc.build(d, '2026-12', new Date(2026, 11, 31, 21));
  assert.strictEqual(r.spent, 75000);
  assert.strictEqual(r.earned, 400000);
  assert.strictEqual(r.top.categoryId, food);
  assert.strictEqual(r.biggest.note, 'Big dinner');
  assert.strictEqual(r.busiest.date, '2026-12-02');
  assert.strictEqual(r.calmDays, 31 - 2);
  assert.ok(r.change > 0.8 && r.change < 0.9);   // 75,000 vs 40,000 last month
});

test('recap is due on the last evening, once, and stays for a week', () => {
  const { d } = sample();
  assert.deepStrictEqual(Rc.due(d, new Date(2026, 11, 31, 19, 59)), []);
  assert.deepStrictEqual(Rc.due(d, new Date(2026, 11, 31, 20, 0)), ['2026-12']);
  assert.deepStrictEqual(Rc.due(d, new Date(2027, 0, 5, 9)), ['2026-12']);
  assert.deepStrictEqual(Rc.due(d, new Date(2027, 0, 9, 9)), []);
  d.settings.recapSeen = ['2026-12'];
  assert.deepStrictEqual(Rc.due(d, new Date(2026, 11, 31, 22)), []);
});

test('no recap for a month with nothing recorded', () => {
  const d = S.defaults();
  assert.deepStrictEqual(Rc.due(d, new Date(2026, 11, 31, 22)), []);
  assert.strictEqual(Rc.build(d, '2026-12').empty, true);
});

test('the reminder plan carries a recap notification with no amounts, and can be switched off', () => {
  const { d } = sample();
  const now = new Date(2026, 11, 10, 12);
  const rec = Rm.plan(d, now).filter((x) => x.id.startsWith('recap-'));
  assert.strictEqual(rec[0].id, 'recap-2026-12');
  assert.strictEqual(new Date(rec[0].at).getHours(), 20);
  assert.ok(!/\d/.test(rec[0].text) && /December/.test(rec[0].title));
  d.settings.reminders = { recap: false };
  assert.strictEqual(Rm.plan(d, now).filter((x) => x.id.startsWith('recap-')).length, 0);
});
