const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/store.js');
const D = require('./demo-data.js');
const G = require('../app/game.js');

const entry = (d, type, date, amount, categoryId) => d.tx.push({ id: S.uid(), type, date, amount, categoryId: categoryId || (type === 'income' ? 'salary' : 'food'), accountId: 'bank', note: '', desc: '' });

test('levels grow with XP and never go backwards', () => {
  assert.strictEqual(G.level(0).level, 1);
  assert.strictEqual(G.level(50).level, 2);
  assert.strictEqual(G.level(199).level, 2);
  assert.strictEqual(G.level(200).level, 3);
  assert.deepStrictEqual([G.level(120).into, G.level(120).span], [70, 150]);
});

test('rewards are paid once, with a daily cap on entry XP', () => {
  const d = S.defaults();
  for (let i = 0; i < 6; i++) entry(d, 'expense', '2026-12-08', 100);
  const first = G.update(d, '2026-12-08');
  const xp = first.filter((e) => e.type === 'xp').reduce((a, e) => a + e.amount, 0);
  assert.strictEqual(d.game.xp, xp);
  assert.strictEqual(d.game.xp, 10 + 15); // first of day, three capped entries
  assert.deepStrictEqual(G.update(d, '2026-12-08'), []);
});

test('weekly challenges complete from real actions', () => {
  const d = S.defaults();
  entry(d, 'income', '2026-12-08', 100000);
  entry(d, 'expense', '2026-12-08', 20000, 'savings');
  const byId = Object.fromEntries(G.challenges(d, '2026-12-08').map((c) => [c.id, c]));
  assert.ok(byId.earn.done && byId.save.done && !byId.rest.done && !byId.log5.done);
  G.update(d, '2026-12-08');
  assert.strictEqual(Object.keys(d.game.done).length, 2);
});

test('a goal pays out when reached and the level-up is reported', () => {
  const d = S.defaults();
  d.goals = [{ id: 'g1', name: 'Phone', target: 100000, saved: 0, doneAt: '' }];
  d.tx.push({ id: S.uid(), type: 'save', date: '2026-12-08', amount: 100000, goalId: 'g1', accountId: 'bank', note: '', desc: '' });
  const events = G.update(d, '2026-12-08');
  assert.ok(events.some((e) => e.type === 'goal'));
  assert.ok(events.some((e) => e.type === 'level'));
});

test('the impact strip works out budget room and savings rate', () => {
  const d = S.defaults();
  d.budgets = { food: 100000 };
  entry(d, 'income', '2026-12-01', 1000000);
  entry(d, 'expense', '2026-12-02', 60000, 'food');
  const i = G.impact(d, { type: 'expense', amount: 50000, categoryId: 'food', date: '2026-12-08' });
  assert.deepStrictEqual([i.spentCat, i.afterCat, i.budget], [60000, 110000, 100000]);
  const inc = G.impact(d, { type: 'income', amount: 500000, date: '2026-12-08' });
  assert.ok(inc.after > inc.before);
});

test('Lucy worries when spending jumps, and is proud on a good run', () => {
  const d = S.defaults();
  entry(d, 'income', '2026-12-01', 1000000);
  for (const day of ['2026-12-06', '2026-12-07', '2026-12-08']) d.game.visits[day] = true;   // three calm days
  assert.strictEqual(G.mood(d, '2026-12-08').key, 'proud');
  for (const day of ['2026-11-28', '2026-11-29']) entry(d, 'expense', day, 100);
  for (const day of ['2026-12-05', '2026-12-04']) entry(d, 'expense', day, 5000);
  assert.strictEqual(G.mood(d, '2026-12-08').key, 'worried');
});

test('game data survives a backup and a tampered file is cleaned', () => {
  const d = S.defaults();
  d.game.xp = 120; d.game.coins = 250; d.game.owned = ['lucy', 'ironclad']; d.game.active = 'ironclad';
  d.goals = [{ id: 'g1', name: 'Trip', target: 5000, saved: 100, doneAt: '' }];
  const back = S.normalize(JSON.parse(JSON.stringify(S.backup(d))));
  assert.strictEqual(back.game.xp, 120);
  assert.deepStrictEqual([back.game.coins, back.game.owned, back.game.active], [250, ['lucy', 'ironclad'], 'ironclad']);
  assert.strictEqual(back.goals[0].name, 'Trip');
  const bad = S.normalize(JSON.parse(JSON.stringify(Object.assign({}, d, { game: { xp: '<b>', coins: -9, owned: ['jade', 'x'], active: 'jade', box: { put: '<i>' } }, goals: [{ id: '<i>', target: 5 }, { id: 'ok', name: 'N', target: -4 }] }))));
  assert.strictEqual(bad.game.xp, 0);
  assert.deepStrictEqual([bad.game.coins, bad.game.owned, bad.game.active, bad.game.box.put], [0, ['lucy'], 'lucy', 0]);   // bots only come in order, so a tampered list falls back to Lucy
  assert.deepStrictEqual(bad.goals, []);
});

test('jar deposits are not expenses, and they move money out of the account', () => {
  const d = S.defaults();
  d.goals = [{ id: 'g1', name: 'Phone', icon: 'x', target: 50000, saved: 0, doneAt: '' }];
  entry(d, 'income', '2026-12-01', 100000);
  entry(d, 'expense', '2026-12-02', 20000);
  d.tx.push({ id: S.uid(), type: 'save', date: '2026-12-03', amount: 30000, goalId: 'g1', accountId: 'bank', note: '', desc: '' });
  const t = S.totals(d.tx);
  assert.deepStrictEqual([t.expense, t.saved, t.left], [20000, 30000, 50000]);
  assert.strictEqual(S.jarSaved(d, 'g1'), 30000);
  const i = G.impact(d, { type: 'save', amount: 20000, goalId: 'g1', date: '2026-12-08' });
  assert.ok(i.fills && i.after === 50000);
  S.normalize(JSON.parse(JSON.stringify(d))); // a save has no category and must still pass the file check
});

test('the app tone follows savings and spending together', () => {
  const d = S.defaults();
  entry(d, 'income', '2026-12-01', 100000);
  assert.strictEqual(G.tone(d, '2026-12-08').key, 'thrive');
  entry(d, 'expense', '2026-12-02', 95000);
  assert.strictEqual(G.tone(d, '2026-12-08').key, 'stretch');
  d.tx.length = 0; entry(d, 'income', '2026-12-01', 100000); entry(d, 'expense', '2026-12-02', 70000);
  assert.strictEqual(G.tone(d, '2026-12-08').key, 'steady');
  d.tx.push({ id: S.uid(), type: 'save', date: '2026-12-03', amount: 20000, goalId: '', accountId: 'bank', note: '', desc: '' });
  assert.strictEqual(G.tone(d, '2026-12-08').key, 'thrive');
});


const calm = (d, from, to) => { for (let n = from; n <= to; n++) d.game.visits['2026-12-' + String(n).padStart(2, '0')] = true; };

test('a calm day is a day with the app opened and no spending; spending resets the streak', () => {
  const d = S.defaults();
  calm(d, 1, 5);
  assert.strictEqual(G.streak(d, '2026-12-05'), 5);
  entry(d, 'expense', '2026-12-05', 100);
  assert.strictEqual(G.streak(d, '2026-12-05'), 0);
  assert.strictEqual(G.week(d, '2026-12-05').find((x) => x.date === '2026-12-05').state, 'spent');
  assert.strictEqual(G.streak(d, '2026-12-06'), 0);     // the 6th is not opened yet, so it cannot be calm
  entry(d, 'income', '2026-12-06', 500);                 // income is not spending
  assert.strictEqual(G.streak(d, '2026-12-06'), 1);
});

test('a day you never opened the app breaks the streak', () => {
  const d = S.defaults();
  calm(d, 1, 2); calm(d, 4, 5);
  assert.strictEqual(G.streak(d, '2026-12-05'), 2);
});

test('3 calm days pay a few coins, 7 pay 100, each once; a broken streak pays again', () => {
  const d = S.defaults();
  let coins = [];
  for (let n = 1; n <= 7; n++) { calm(d, n, n); coins.push(...G.update(d, '2026-12-0' + n).filter((e) => e.type === 'coins')); }
  assert.deepStrictEqual(coins.map((e) => [e.days, e.amount]), [[3, 15], [6, 15], [7, 100]]);
  assert.strictEqual(d.game.coins, 130);
  assert.deepStrictEqual(G.update(d, '2026-12-07').filter((e) => e.type === 'coins'), []);
  entry(d, 'expense', '2026-12-08', 100); G.update(d, '2026-12-08');
  assert.strictEqual(G.streak(d, '2026-12-08'), 0);
  assert.deepStrictEqual([d.game.p3, d.game.p7], [0, 0]);
});

test('100 coins unlock the next bot in order, and every 4th opens the treasure box', () => {
  const d = S.defaults(), g = d.game;
  assert.deepStrictEqual(G.unlock(d), []);               // not enough coins
  g.coins = 100 * 4 + 50; g.treat = 70000;
  const names = [];
  for (let i = 0; i < 4; i++) { const ev = G.unlock(d); names.push(ev[0].id); if (i < 3) assert.ok(!ev.some((e) => e.type === 'box')); else assert.ok(ev.some((e) => e.type === 'box' && e.amount === 70000)); }
  assert.deepStrictEqual(names, ['ironclad', 'sentinel', 'thunder', 'jade']);
  assert.deepStrictEqual([g.coins, g.owned.length, g.active, G.boxBalance(g)], [50, 5, 'jade', 70000]);
  assert.ok(G.equip(d, 'lucy') && g.active === 'lucy');
  assert.ok(!G.equip(d, 'prowler'));                       // not unlocked yet
});

test('treasure box money is guilt free: spending it is an expense that does not break the streak', () => {
  const d = S.defaults(), g = d.game;
  g.box = { put: 100000, used: 0, opened: 1 };
  calm(d, 1, 3);
  assert.strictEqual(G.spendFree(d, 150000, { date: '2026-12-03', categoryId: 'food', accountId: 'bank', note: 'x' }), null);   // more than the box holds
  const tx = G.spendFree(d, 40000, { date: '2026-12-03', categoryId: 'food', accountId: 'bank', note: 'Pizza', id: S.uid() });
  assert.ok(tx && tx.free && tx.type === 'expense');
  assert.strictEqual(G.boxBalance(g), 60000);
  assert.strictEqual(G.streak(d, '2026-12-03'), 3);
  assert.ok(S.normalize(JSON.parse(JSON.stringify(d))).tx.some((t) => t.free));
});

test('the finished sample is clean: a long streak, six bots and money in the treasure box', () => {
  const d = D.demoComplete(), today = S.today();
  assert.strictEqual(d.game.owned.length, 7);
  assert.ok(G.streak(d, today) >= 21);
  assert.ok(G.boxBalance(d.game) > 0);
  const back = S.normalize(JSON.parse(JSON.stringify(d)));
  assert.strictEqual(back.game.owned.length, 7);
  const events = G.update(back, today);
  assert.ok(!events.some((e) => e.type === 'coins' || e.type === 'unlock'), JSON.stringify(events.filter((e) => e.type !== 'xp' && e.type !== 'calm')));
});
