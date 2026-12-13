const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/store.js');
const P = require('../app/parse.js');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('a tampered backup cannot put markup into the page', () => {
  const d = S.defaults();
  d.settings.currency = '<img src=x onerror=alert(1)>';
  d.bills = [{ id: 'b1', name: 'x', amount: 1, due: '2026-12-10', day: '<b>', repeat: '<img src=x>', categoryId: 'bills', accountId: 'bank' }];
  const clean = S.normalize(JSON.parse(JSON.stringify(d)));
  assert.doesNotMatch(clean.settings.currency, /[<>]/);
  assert.strictEqual(clean.bills[0].repeat, 'monthly');
  assert.strictEqual(clean.bills[0].day, undefined);
  d.bookmarks = [{ id: 'm1', type: '<i>', amount: 1, accountId: 'bank' }];
  assert.throws(() => S.normalize(JSON.parse(JSON.stringify(d))));
});

test('backup files carry no PIN and no captured message history', () => {
  const d = S.defaults();
  Object.assign(d.settings, { pin: 'abc123', pinFails: 3, lockedUntil: 5 });
  d.seen = [{ app: 'bank', text: 'private', at: 1 }];
  const out = JSON.stringify(S.backup(d));
  assert.doesNotMatch(out, /abc123|private|pinFails|lockedUntil/);
  assert.strictEqual(d.settings.pin, 'abc123');
});

test('one-time codes are never turned into drafts', () => {
  for (const text of ['123456 is your OTP for Rs 500 paid to Shop', 'Use security code 4411 to approve payment of Rs 900', 'Your passcode 778899. Rs 40 debited']) {
    assert.strictEqual(P.parse({ title: 'Bank', text }), null, text);
  }
});

test('the app cannot go online and asks for no sensitive permissions', () => {
  const manifest = read('android/AndroidManifest.xml');
  const asked = [...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1].split('.').pop());
  assert.deepStrictEqual(asked, ['POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED']);
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(read('app/index.html'), /default-src 'none'/);
  for (const file of fs.readdirSync(path.join(__dirname, '..', 'app')).filter((f) => f.endsWith('.js'))) {
    assert.doesNotMatch(read('app/' + file), /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\beval\(|new Function/, file);
  }
});

test('the app has no internet permission and cannot load network pages', () => {
  assert.doesNotMatch(read('android/AndroidManifest.xml'), /permission\.INTERNET/);
  assert.doesNotMatch(read('build-apk.ps1'), /INTERNET/);
  assert.match(read('android/java/com/mymoney/app/MainActivity.java'), /setBlockNetworkLoads\(true\)/);
  assert.match(read('app/index.html'), /connect-src data: blob:/);
});
