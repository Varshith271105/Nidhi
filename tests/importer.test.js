const test = require('node:test');
const assert = require('node:assert');
const zlib = require('node:zlib');
const S = require('../app/store.js');
const R = require('../app/report.js');
const Im = require('../app/importer.js');

let n = 0;
const uid = () => 'id' + (++n);
const opts = { uid, now: new Date(2026, 11, 13, 9, 5) };
const rows = (csv) => Im.readCsv(csv);

test('date and amount are required, the rest get defaults', () => {
  const data = S.defaults();
  const p = Im.plan(data, rows('Date,Amount\n31/12/2025,"1,250.50"\n,40\n2026-01-02,\n2026-13-40,5\n2026-01-03,abc\n'), opts);
  assert.strictEqual(p.ok.length, 1);
  const t = p.ok[0];
  assert.deepStrictEqual([t.date, t.time, t.type, t.amount, t.note, t.accountId], ['2025-12-31', '09:05', 'expense', 125050, 'YTS', data.accounts[0].id]);
  assert.strictEqual(data.categories.expense.find((c) => c.id === t.categoryId).name, 'Other');
  assert.deepStrictEqual(p.bad.map((b) => b.row), [3, 4, 5, 6]);
  assert.strictEqual(data.tx.length, 0, 'planning changes nothing');
});

test('importing the same file twice adds nothing the second time', () => {
  const data = S.defaults();
  const csv = 'Date,Time,Type,Amount,Category,Account,Note\n2026-02-01,8:00 PM,Expense,50,Food,Wallet,Tea\n2026-02-01,8:00 PM,Expense,50,Food,Wallet,Tea\n2026-02-02,,Income,900,Salary,Wallet,Pay\n';
  const first = Im.plan(data, rows(csv), opts);
  assert.strictEqual(first.ok.length, 3, 'two identical rows in one file are two entries');
  assert.strictEqual(first.newAccounts.length, 1);
  Im.apply(data, first);
  const again = Im.plan(data, rows(csv), opts);
  assert.strictEqual(again.ok.length, 0);
  assert.strictEqual(again.dupes, 3);
  assert.doesNotThrow(() => S.normalize(JSON.parse(JSON.stringify(data))));
});

test('reads the template as Excel saves it, with real date numbers and compression', async () => {
  const data = S.defaults();
  const sheets = Im.template(data);
  sheets[0].rows.push([46022, 0.5, 'Expense', 99.5, 'Food', 'Cash', 'Lunch & tea', '']);
  const plain = R.workbook(sheets);
  const p = Im.plan(data, await Im.read('a.xlsx', plain), opts);
  assert.deepStrictEqual([p.ok.length, p.ok[0].date, p.ok[0].time, p.ok[0].amount, p.ok[0].note, p.ok[0].categoryId], [1, '2025-12-31', '12:00', 9950, 'Lunch & tea', 'food']);
  // the same parts, deflated and with shared strings, the way Excel writes them
  const part = (name, text) => ({ name, body: zlib.deflateRawSync(Buffer.from(text)) });
  const parts = [
    part('xl/sharedStrings.xml', '<sst><si><t>Date</t></si><si><t>Amount</t></si></sst>'),
    part('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2" spans="1:2"><c r="A2" s="1"><v>46023</v></c><c r="B2"><v>12</v></c></row><row r="3"/></sheetData></worksheet>'),
  ];
  const locals = [], central = [];
  let offset = 0;
  for (const { name, body } of parts) {
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(body.length, 18); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(body.length, 20); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    locals.push(h, Buffer.from(name), body); central.push(c, Buffer.from(name)); offset += 30 + name.length + body.length;
  }
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(2, 10); end.writeUInt32LE(offset, 16);
  const q = Im.plan(data, await Im.read('b.xlsx', new Uint8Array(Buffer.concat([...locals, ...central, end]))), opts);
  assert.deepStrictEqual([q.ok[0].date, q.ok[0].amount], ['2026-01-01', 1200]);
});

test('reads another money app: Period and Income/Expense columns', () => {
  const data = S.defaults();
  const p = Im.plan(data, rows('Period,Accounts,Category,Note,INR,Income/Expense\n12/25/2025 18:30:00,Cash,🍜 Food,Cake,300,Exp.\n'), opts);
  assert.deepStrictEqual([p.ok[0].date, p.ok[0].time, p.ok[0].categoryId, p.ok[0].type], ['2025-12-25', '18:30', 'food', 'expense']);
});

test('erase goes to the recycle bin and can be brought back or purged', () => {
  let data = S.defaults();
  data.settings.pin = 'x';
  data.tx.push({ id: 't1', type: 'expense', date: '2026-01-01', amount: 100, categoryId: 'food', accountId: 'cash' });
  data = S.eraseAll(data);
  assert.strictEqual(data.tx.length, 0);
  assert.strictEqual(data.settings.pin, 'x');
  assert.strictEqual(S.backup(data).bin.length, 0, 'a backup file carries no deleted data');
  data = S.normalize(JSON.parse(JSON.stringify(data)));
  const back = S.unbin(data, data.bin[0].id);
  assert.deepStrictEqual([back.tx.length, back.bin.length], [1, 0]);
  const id = S.binTx(back, back.tx.pop());
  S.purge(back, id);
  assert.strictEqual(back.bin.length, 0);
  back.bin = [{ id: 'old', at: Date.now() - 31 * 864e5, kind: 'tx', data: {} }];
  assert.strictEqual(S.liveBin(back.bin).length, 0, 'gone after 30 days');
});

test('suggestions come from earlier entries', () => {
  const data = S.defaults();
  const add = (note, amount, date, categoryId) => data.tx.push({ id: uid(), type: 'expense', note, amount, date, categoryId, accountId: 'cash' });
  add('Coffee', 5000, '2026-01-01', 'food'); add('Cab', 12000, '2026-01-02', 'transport'); add('coffee', 5500, '2026-01-03', 'food');
  assert.deepStrictEqual(S.suggestNotes(data, 'expense', 'co').map((t) => t.amount), [5500]);
  assert.deepStrictEqual(S.suggestAmounts(data, 'expense', 'food', '5'), [5500, 5000]);
});

test('a crafted backup cannot break the app, and bank messages stay out of backups', () => {
  const data = S.defaults();
  data.tx.push({ id: 'a', type: 'expense', date: '2026-01-01', time: 5, amount: 1, categoryId: 'food', accountId: 'cash', note: { a: 1 } });
  data.drafts.push({ id: 'd', type: 'expense', date: '2026-01-01', amount: 1, categoryId: 'food', accountId: 'cash', text: 'A/c XX1234 debited' });
  const out = S.normalize(JSON.parse(JSON.stringify(data)));
  assert.deepStrictEqual([out.tx[0].time, typeof out.tx[0].note], ['', 'string']);
  assert.strictEqual(S.backup(out).drafts[0].text, undefined);
});
