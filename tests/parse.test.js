// Messages below are made up in the style of Indian bank SMS and UPI app notifications.
const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const P = require('../app/parse.js');

const read = (text, title) => { const p = P.parse({ title, text }); return p && [p.type, p.amount, p.merchant]; };

test('reads common payment messages', () => {
  assert.deepStrictEqual(read('ICICI Bank Acct XX123 debited for Rs 250.00 on 08-Dec-26; ZOMATO credited. UPI:4321'), ['expense', 25000, 'ZOMATO']);
  assert.deepStrictEqual(read('Rs.1,499.00 spent on HDFC Bank Credit Card XX99 at AMAZON on 2026-12-08. Avl Lmt Rs 50,000'), ['expense', 149900, 'AMAZON']);
  assert.deepStrictEqual(read('You paid ₹42 to Sri Sai Bakery', 'Payment successful'), ['expense', 4200, 'Sri Sai Bakery']);
  assert.deepStrictEqual(read('Rahul paid you ₹500.00'), ['income', 50000, 'Rahul']);
  assert.deepStrictEqual(read('INR 25,000.00 credited to your A/c XX12 on 01-12-26 by SALARY. Avl Bal INR 31,200.00'), ['income', 2500000, 'SALARY']);
  assert.deepStrictEqual(read('Rs 2000 withdrawn from A/c XX12 at ATM on 08-12-26'), ['transfer', 200000, 'Cash withdrawal']);
});

test('skips balance figures, OTPs, failures, requests, reminders and offers', () => {
  assert.strictEqual(read('A/c XX12 debited. Avl Bal Rs 900. Amount Rs 100 paid to Ravi')[1], 10000);
  for (const text of [
    '482913 is your OTP to pay Rs 500 to Amazon. Do not share it.',
    'Your payment of ₹300 to Uber failed',
    'Ravi has requested ₹200 from you',
    'Your bill of Rs 999 is due on 12 Dec',
    'Rs 5,000 will be debited on 10-12-26 for your SIP',
    'Get cashback up to ₹100 on your next recharge',
    'Your balance is Rs 4,000',
    'Meeting moved to 5 pm',
  ]) assert.strictEqual(read(text), null, text);
});

test('drafts wait for approval, and one payment reported twice is one draft', () => {
  const d = S.defaults(), at = Date.parse('2026-12-08T13:00:00');
  const sms = { app: 'messages', text: 'Acct XX1 debited for Rs 250.00; SWIGGY credited.', at };
  assert.strictEqual(P.ingest(d, [sms, { app: 'upi', text: 'You paid ₹250 to Swiggy', at: at + 20000 }, Object.assign({}, sms, { at: at + 1000 })]), 1);
  assert.strictEqual(d.tx.length, 0);
  assert.strictEqual(d.drafts[0].categoryId, 'food');
  P.approve(d, d.drafts[0].id);
  assert.strictEqual(d.tx.length, 1);
  assert.strictEqual(d.drafts.length, 0);
  assert.ok(!('text' in d.tx[0]));
});

test('two real payments of the same amount from one app are both kept', () => {
  const d = S.defaults(), at = Date.now();
  assert.strictEqual(P.ingest(d, [{ app: 'upi', text: 'You paid ₹20 to Tea Stall', at }, { app: 'upi', text: 'You paid ₹20 to Juice Shop', at: at + 60000 }]), 2);
});

test('remembers the category you chose for a merchant', () => {
  const d = S.defaults();
  d.tx = [{ id: 'a', type: 'expense', date: '2026-12-01', amount: 100, categoryId: 'appu', accountId: 'bank', note: 'Corner Store', desc: '' }];
  P.ingest(d, [{ app: 'upi', text: 'You paid ₹90 to Corner Store', at: Date.now() }]);
  assert.strictEqual(d.drafts[0].categoryId, 'appu');
});

test('drafts survive backup and follow a deleted category', () => {
  const d = S.defaults();
  P.ingest(d, [{ app: 'upi', text: 'You paid ₹90 to Zomato', at: Date.now() }]);
  S.removeCategory(d, 'expense', 'food', 'other');
  assert.strictEqual(S.normalize(JSON.parse(JSON.stringify(d))).drafts[0].categoryId, 'other');
});
