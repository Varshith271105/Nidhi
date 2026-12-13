const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const Remind = require('../app/remind.js');

const plan = (d, n) => Remind.plan(d, n).filter((x) => !x.id.startsWith('recap-'));   // recap notifications are tested in recap.test.js
const now = new Date(2026, 11, 8, 12, 0);   // 8 Dec 2026, noon
const when = (r) => { const d = new Date(r.at); return `${S.ymd(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function withBill(extra) {
  const d = S.defaults();
  d.settings.reminders = { daily: false };
  d.bills = [Object.assign({ id: 'r', name: 'Rent', amount: 2200000, due: '2027-01-05', day: 5, repeat: 'monthly', categoryId: 'other', accountId: 'bank' }, extra)];
  return d;
}

test('nightly reminder rings every evening, starting today', () => {
  const list = plan(S.defaults(), now);
  assert.strictEqual(when(list[0]), '2026-12-08 21:00');
  assert.strictEqual(when(list[1]), '2026-12-09 21:00');
});

test('skip-if-logged drops only today', () => {
  const d = S.defaults();
  d.settings.reminders = { skipIfLogged: true };
  d.tx = [{ id: 'a', type: 'expense', date: '2026-12-08', amount: 1, categoryId: 'food', accountId: 'cash' }];
  assert.strictEqual(when(plan(d, now)[0]), '2026-12-09 21:00');
});

test('a bill on the 5th rings the day before and on the day, every month', () => {
  const list = plan(withBill(), now);
  assert.deepStrictEqual(list.slice(0, 2).map((r) => [when(r), r.title]), [['2027-01-04 09:00', 'Bill due tomorrow'], ['2027-01-05 09:00', 'Bill pending today']]);
  assert.ok(list.some((r) => when(r) === '2027-02-04 09:00'));
  assert.ok(list.some((r) => when(r) === '2027-11-05 09:00'));
  assert.match(list[0].text, /Rent · ₹ 22,000/);
});

test('paying moves reminders to next month; unpaid bills get overdue nudges', () => {
  const d = withBill({ due: '2026-12-07', day: 7 });
  assert.deepStrictEqual(plan(d, now).filter((r) => r.title === 'Bill overdue').map(when), ['2026-12-08 09:00', '2026-12-09 09:00', '2026-12-10 09:00'].slice(1));
  S.payBill(d, 'r', '2026-12-08');
  const list = plan(d, now);
  assert.strictEqual(when(list[0]), '2027-01-06 09:00');
  assert.ok(!list.some((r) => r.title === 'Bill overdue' && when(r) < '2027-01-07'));
});

test('reminders can be turned off per bill or entirely', () => {
  assert.strictEqual(plan(withBill({ remind: 'off' }), now).length, 0);
  assert.ok(plan(withBill({ remind: 'day' }), now).every((r) => r.title !== 'Bill due tomorrow'));
  const d = withBill();
  d.settings.reminders = { daily: false, bills: false, tasks: false };
  assert.strictEqual(plan(d, now).length, 0);
});
