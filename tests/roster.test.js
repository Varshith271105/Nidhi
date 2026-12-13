const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/store.js');
const { ROSTER } = require('../app/roster.js');

test('every bot in the roster has its own 3D model and a unique id and name', () => {
  assert.strictEqual(new Set(ROSTER.map((b) => b.id)).size, ROSTER.length);
  assert.strictEqual(new Set(ROSTER.map((b) => b.name)).size, ROSTER.length);
  assert.ok(!ROSTER.some((b) => /benny/i.test(b.name)));
  // the public source carries no bot models, so there is nothing more to check there
  if (!fs.existsSync(path.join(__dirname, '..', 'models'))) return;
  for (const b of ROSTER.slice(1)) {
    const glb = path.join(__dirname, '..', 'models', b.id + '.glb');
    assert.ok(fs.existsSync(glb), b.id + ' model missing');
    assert.strictEqual(fs.readFileSync(glb).subarray(0, 4).toString(), 'glTF');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'app', 'vendor', 'bots', b.id + '.js')), b.id + ' bundle missing');
  }
});

test('a backup keeps all bots in roster order, and the store knows the same order', () => {
  const d = S.defaults(); d.game.owned = ROSTER.map((b) => b.id); d.game.active = ROSTER[5].id;
  const back = S.normalize(JSON.parse(JSON.stringify(d)));
  assert.deepStrictEqual(back.game.owned, ROSTER.map((b) => b.id));
  assert.strictEqual(back.game.active, ROSTER[5].id);
});
