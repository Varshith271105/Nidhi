'use strict';
// Sample data for the tests only. It is not part of the app.
const S = require('../app/store.js');
const { defaults, uid, ymd, nextJarColor } = S;
const ROSTER_IDS = ['lucy','ironclad','sentinel','thunder','jade','prowler','webranger','mystic','tinytitan','scarlet','archer','witch','synth','trickster','steelguard','starcaptain','violettitan'];

function demo() {
  const data = defaults();
  data.accounts[0].opening = 500000;
  data.accounts[1].opening = 8500000;
  const now = new Date();
  const add = (monthsAgo, day, type, rupees, categoryId, accountId, note) => {
    const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
    if (d > now) return;
    data.tx.push({ id: uid(), type, date: ymd(d), amount: rupees * 100, categoryId, accountId, note, desc: '' });
  };
  for (let m = 5; m >= 0; m--) {
    add(m, 1, 'income', 95000, 'salary', 'bank', 'Salary');
    add(m, 2, 'expense', 22000, 'household', 'bank', 'House rent');
    add(m, 2, 'expense', 20, 'food', 'cash', 'Lays');
    add(m, 2, 'expense', 42, 'food', 'cash', 'Chicken puff');
    add(m, 3, 'expense', 649, 'bills', 'card', 'Netflix');
    add(m, 4, 'expense', 5000, 'emi', 'bank', 'Bike EMI');
    add(m, 5, 'expense', 2032 + m * 150, 'transport', 'bank', 'Fuel');
    add(m, 6, 'expense', 1850, 'household', 'bank', 'Electricity');
    add(m, 7, 'expense', 320, 'food', 'cash', 'Lunch');
    add(m, 11, 'expense', 1450 + m * 90, 'food', 'card', 'Dinner out');
    add(m, 14, 'expense', 1000, 'apparel', 'card', 'T-shirt');
    add(m, 18, 'expense', 485, 'social', 'cash', 'Friends');
    add(m, 24, 'expense', 780, 'health', 'cash', 'Pharmacy');
  }
  const jar = (name, icon, target, steps) => { const g = { id: uid(), color: nextJarColor(data.goals), name, icon, target: target * 100, saved: 0, doneAt: '', steps, got: 0, dates: [] }; data.goals.push(g); return g.id; };
  const phone = jar('New phone', '\uD83D\uDCF1', 60000, 5), safety = jar('Safety net', '\uD83D\uDEE1\uFE0F', 300000, 10), trip = jar('Goa trip', '\uD83C\uDF34', 20000, 4);
  for (let m = 5; m >= 0; m--) for (const [goalId, rupees] of [[phone, 8000], [safety, 12000], [trip, 4000]]) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 2);
    if (d <= now) data.tx.push({ id: uid(), type: 'save', date: ymd(d), amount: rupees * 100, goalId, accountId: 'bank', note: '', desc: '' });
  }
  data.budgets = { total: 8000000, food: 600000, transport: 300000, apparel: 200000 };
  const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
  const bill = (name, rupees, n, repeat, categoryId, accountId) => ({ id: uid(), name, amount: rupees * 100, due: inDays(n), day: Number(inDays(n).slice(8)), repeat, categoryId, accountId });
  data.bills = [bill('Internet', 999, 2, 'monthly', 'bills', 'bank'), bill('Netflix', 649, 12, 'monthly', 'bills', 'card'), bill('Phone recharge', 299, -1, 'monthly', 'bills', 'bank'), bill('Insurance premium', 12000, 40, 'yearly', 'other', 'bank')];
  data.tasks = [{ id: uid(), title: 'Submit expense claim', due: inDays(0), done: false }, { id: uid(), title: 'Check credit card statement', due: inDays(3), done: false }, { id: uid(), title: 'Cancel unused subscription', due: '', done: false }];
  return data;
}

/* The sample month with the journey well along: two jars done and a third underway, a long calm streak, six bots unlocked
   and the treasure box open with money in it. For looking at everything without waiting weeks. */
function demoComplete() {
  const data = demo(), now = new Date(), day = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return ymd(d); };
  const phone = data.goals[0], safety = data.goals[1], trip = data.goals[2];
  data.tx.push({ id: uid(), type: 'save', date: day(0), amount: 1200000, goalId: phone.id, accountId: 'bank', note: '', desc: '' });
  const g = data.game;
  for (const jar of [phone, trip]) {
    jar.saved = jar.target; jar.got = jar.steps; jar.doneAt = day(2);
    jar.dates = Array.from({ length: jar.steps }, (_, i) => day(40 - i * 7));
  }
  safety.saved = Math.round(safety.target * 0.45); safety.got = 4; safety.dates = [day(50), day(40), day(25), day(10)];
  // the sample month has spending on most days; clear the recent ones so the streak is real
  data.tx = data.tx.filter((t) => t.type !== 'expense' || t.date < day(23));
  g.xp = 9000; g.level = 14; g.entries = data.tx.length;
  for (let i = 0; i < 23; i++) g.visits[day(i)] = true;
  g.best = 23; g.p3 = 7; g.p7 = 3; g.coins = 260; g.earned = 2900;
  g.owned = ROSTER_IDS.slice(0, 7); g.active = 'sentinel'; g.box = { put: 100000, used: 22000, opened: 1 };
  data.tx.push({ id: uid(), type: 'expense', date: day(6), amount: 22000, categoryId: 'food', accountId: 'cash', note: 'Treasure box: pizza night', desc: '', free: true });
  return data;
}

  module.exports = { demo, demoComplete };
