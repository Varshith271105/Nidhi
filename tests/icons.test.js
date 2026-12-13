const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const Ic = require('../app/icons.js');

test('every built-in category and picker choice has a drawn icon', () => {
  const d = S.defaults();
  for (const c of [...d.categories.expense, ...d.categories.income]) assert.ok(Ic.isName(c.icon), c.id);
  for (const set of Object.values(Ic.PICK)) for (const n of set) assert.ok(Ic.names.includes(n), n);
});

test('old emoji data turns into icons, the person’s own emoji stay', () => {
  const d = S.defaults();
  d.categories.expense.find((c) => c.id === 'food').icon = '🍜';
  d.categories.expense.find((c) => c.id === 'transport').icon = '🚲';
  d.categories.expense.find((c) => c.id === 'appu').icon = '😶‍🌫️';
  d.categories.expense.push({ id: 'pets', icon: '🐶', name: 'Pets' });
  d.goals = [{ id: 'g1', name: 'Trip', icon: '✈️', target: 100, steps: 5 }];
  const out = S.normalize(JSON.parse(JSON.stringify(d)));
  const icon = (id) => out.categories.expense.find((c) => c.id === id).icon;
  assert.deepStrictEqual([icon('food'), icon('transport'), icon('appu'), icon('pets'), out.goals[0].icon], ['i:food', '🚲', 'i:sparkle', '🐶', 'i:plane']);
  assert.strictEqual(S.normalize(JSON.parse(JSON.stringify(out))).categories.expense.find((c) => c.id === 'food').icon, 'i:food');
});

test('text from a restored file cannot become markup', () => {
  assert.strictEqual(Ic.of('<img>'), '<span class="emo">&lt;img&gt;</span>');
  assert.ok(!Ic.of('i:"><img>').includes('<img'));
  const d = S.defaults();
  d.accounts[0].name = { toString: null, a: 1 } && 'x'.repeat(500);
  assert.strictEqual(S.normalize(JSON.parse(JSON.stringify(d))).accounts[0].name.length, 60);
});

test('no screen prints a stored icon name as text', () => {
  const ui = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/ui.js'), 'utf8');
  assert.deepStrictEqual(ui.match(/esc\([a-z]\.icon[^)]*\)/g), null);
});
