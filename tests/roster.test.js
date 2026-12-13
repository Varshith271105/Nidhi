const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/store.js');
const { ROSTER } = require('../app/roster.js');

test('every bot has a unique id, name and colour', () => {
  assert.strictEqual(new Set(ROSTER.map((b) => b.id)).size, ROSTER.length);
  assert.strictEqual(new Set(ROSTER.map((b) => b.name)).size, ROSTER.length);
  for (const b of ROSTER) assert.match(b.color, /^#[0-9a-f]{6}$/i, b.id);
});

test('every bot has its own hero drawn in the 3D code, and the built file is in the app', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'heroes.js'), 'utf8');
  const parts = fs.readFileSync(path.join(__dirname, '..', 'web3d', 'legends.js'), 'utf8');
  for (const b of ROSTER) {
    if (!b.look) { assert.ok(source.includes('\n  ' + b.id + '(hero) {'), b.id + ' is not drawn'); continue; }
    assert.ok(parts.includes('\n  ' + b.look.head + '(c) {'), b.id + ': no headgear ' + b.look.head);
    for (const item of [b.look.right, b.look.left].filter(Boolean)) assert.ok(parts.includes('\n  ' + item + '(c, side) {'), b.id + ': no item ' + item);
  }
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'app', 'nidhi3d.js')));
});

test('a backup keeps all bots in roster order, and the store knows the same order', () => {
  const d = S.defaults(); d.game.owned = ROSTER.map((b) => b.id); d.game.active = ROSTER[5].id;
  const back = S.normalize(JSON.parse(JSON.stringify(d)));
  assert.deepStrictEqual(back.game.owned, ROSTER.map((b) => b.id));
  assert.strictEqual(back.game.active, ROSTER[5].id);
});

test('after the first seventeen the ranks rise in order, and every bot has a head of its own', () => {
  assert.strictEqual(ROSTER.length, 36);
  const ranked = ROSTER.filter((b) => b.look), tiers = ROSTER.map((b) => (b.look ? b.look.tier : 0));
  assert.deepStrictEqual(tiers, [...tiers].sort((a, b) => a - b));
  assert.strictEqual(new Set(ranked.map((b) => b.look.head)).size, ranked.length);
});

test('every bot has a picture drawn ahead of time, so lists never wait for the 3D engine', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app', 'bot-stills.js'), 'utf8');
  for (const b of ROSTER) assert.ok(source.includes('"' + b.id + '":"data:image/webp;base64,'), b.id + ' has no picture: run web3d/stills.mjs');
});
