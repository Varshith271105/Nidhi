const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const D = require('./demo-data.js');

const tx = (type, date, amount, extra) => Object.assign({ id: S.uid(), type, date, amount, accountId: 'bank', categoryId: 'food', note: '', desc: '' }, extra);

test('totals ignore transfers and balances move money between accounts', () => {
  const d = S.defaults();
  d.tx = [tx('income', '2026-12-01', 100000), tx('expense', '2026-12-02', 2550), tx('transfer', '2026-12-03', 40000, { toAccountId: 'cash' })];
  assert.deepStrictEqual(S.totals(d.tx), { income: 100000, expense: 2550, saved: 0, total: 97450, left: 97450 });
  assert.deepStrictEqual(S.balances(d), { cash: 40000, bank: 57450, card: 0 });
});

test('monthly bill keeps its day across short months', () => {
  const b = { due: '2027-01-31', day: 31, repeat: 'monthly' };
  b.due = S.nextDue(b); assert.strictEqual(b.due, '2027-02-28');
  b.due = S.nextDue(b); assert.strictEqual(b.due, '2027-03-31');
});

test('paying a bill records one expense; a one-time bill cannot be paid twice', () => {
  const d = S.defaults();
  d.bills = [{ id: 'b1', name: 'Fee', amount: 500, due: '2026-12-10', repeat: 'none', categoryId: 'other', accountId: 'bank' }];
  S.payBill(d, 'b1', '2026-12-08');
  assert.strictEqual(S.payBill(d, 'b1', '2026-12-08'), null);
  assert.strictEqual(d.tx.length, 1);
});

test('forecast does not multiply EMI, and savings count as saved', () => {
  const d = S.defaults();
  d.tx = [tx('expense', '2026-12-01', 2200000, { categoryId: 'emi' }), tx('expense', '2026-12-05', 80000)];
  assert.strictEqual(S.insights(d, '2026-12', '2026-12-08').forecast, 2200000 + 310000);
  d.tx = [tx('income', '2026-12-01', 1000), tx('expense', '2026-12-01', 400, { categoryId: 'savings' }), tx('expense', '2026-12-02', 100)];
  assert.strictEqual(S.insights(d, '2026-12', '2026-12-08').savingsRate, 0.9);
});

test('backup round trip, and tampered files are rejected', () => {
  const d = D.demo();
  assert.strictEqual(S.normalize(JSON.parse(JSON.stringify(d))).tx.length, d.tx.length);
  d.tx[0].id = '"><img src=x onerror=alert(1)>';
  assert.throws(() => S.normalize(JSON.parse(JSON.stringify(d))));
  assert.throws(() => S.normalize({ hello: 1 }));
});

test('CSV neutralises formulas', () => {
  const d = S.defaults();
  d.tx = [tx('expense', '2026-12-01', 100, { note: '=HYPERLINK("x")' })];
  assert.match(S.toCSV(d), /"'=HYPERLINK\(""x""\)"/);
});

test('with history, forecast adds the usual rest-of-month spend and does not repeat rent', () => {
  const d = S.defaults();
  d.tx = [tx('expense', '2026-11-02', 2200000), tx('expense', '2026-11-20', 300000), tx('expense', '2026-12-02', 2200000)];
  assert.strictEqual(S.insights(d, '2026-12', '2026-12-08').forecast, 2500000);
});

test('deleting a used category or account moves its entries and keeps the total balance', () => {
  const d = S.defaults();
  d.accounts[0].opening = 1000;
  d.tx = [tx('expense', '2026-12-01', 300, { accountId: 'cash' }), tx('transfer', '2026-12-02', 200, { accountId: 'cash', toAccountId: 'bank' })];
  d.bills = [{ id: 'b1', name: 'Old', amount: 1, due: '2026-01-01', repeat: 'none', done: true, categoryId: 'food', accountId: 'cash' }];
  const sum = () => Object.values(S.balances(d)).reduce((a, b) => a + b, 0);
  const before = sum();
  assert.throws(() => S.removeCategory(d, 'expense', 'food'));
  S.removeCategory(d, 'expense', 'food', 'other');
  S.removeAccount(d, 'cash', 'bank');
  assert.strictEqual(sum(), before);
  assert.strictEqual(d.tx.length, 1);
  assert.strictEqual(d.bills[0].categoryId, 'other');
  S.normalize(JSON.parse(JSON.stringify(d)));
});

test('a tampered recycle-bin entry cannot come back into the app', () => {
  const S2 = require('../app/store.js');
  const d = S2.defaults();
  d.bin = [{ id: 'b1', at: Date.now(), kind: 'tx', data: { id: '"><img src=x>', type: 'expense', date: '2026-01-01', amount: 1, categoryId: 'food', accountId: 'cash' } }];
  S2.unbin(d, 'b1');
  assert.deepStrictEqual([d.tx.length, d.bin.length], [0, 0]);
  d.bin = [{ id: 'b2', at: Date.now(), kind: 'tx', data: { id: 'ok1', type: 'expense', date: '2026-01-01', amount: 1, categoryId: 'food', accountId: 'cash' } }];
  S2.unbin(d, 'b2');
  assert.strictEqual(d.tx.length, 1);
});
