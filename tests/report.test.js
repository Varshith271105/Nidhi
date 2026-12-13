const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const R = require('../app/report.js');

const tx = (type, date, amount, extra) => Object.assign({ id: S.uid(), type, date, amount, accountId: 'bank', categoryId: 'food', note: '', desc: '' }, extra);

test('report covers only the chosen dates, with balances as at the end date', () => {
  const d = S.defaults();
  d.tx = [tx('income', '2026-11-01', 1000, { categoryId: 'salary' }), tx('expense', '2026-11-30', 300), tx('expense', '2026-12-01', 200)];
  const r = R.build(d, '2026-11-01', '2026-11-30');
  assert.deepStrictEqual(r.totals, { income: 1000, expense: 300, saved: 0, total: 700, left: 700 });
  assert.strictEqual(r.list.length, 2);
  assert.strictEqual(r.accounts.find((a) => a.name === 'Accounts').balance, 700);
});

test('workbook is a zip with all sheets, real dates, and typed text kept as text', () => {
  const d = S.defaults();
  d.tx = [tx('expense', '2026-12-08', 12345, { note: '=1+1 <b>&' })];
  const bytes = R.xlsx(d, '2026-01-01', '2026-12-31');
  const text = Buffer.from(bytes).toString('utf8');
  assert.strictEqual(text.slice(0, 2), 'PK');
  assert.ok(text.includes('xl/worksheets/sheet7.xml'));
  assert.ok(text.includes('<v>46364</v>'), 'date serial for 8 Dec 2026');
  assert.ok(text.includes('<v>123.45</v>'));
  assert.ok(text.includes('<t xml:space="preserve">=1+1 &lt;b&gt;&amp;</t>'));
  assert.ok(!text.includes('<f>'));
});

test('crc32 matches the standard check value', () => {
  assert.strictEqual(R.crc32(Buffer.from('123456789')), 0xcbf43926);
});
