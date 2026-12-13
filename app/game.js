/* The game layer: XP and levels, a calm-day streak that earns gold coins, weekly challenges, the bot roster you unlock with
   those coins, the guilt-free treasure box, savings goals, and the figures behind the "what does this do to my month" strip.
   A calm day is a day you open the app and record no spending. 3 calm days in a row pay a few coins, 7 pay 100. 100 coins
   unlock the next bot, and every 4th bot opens the treasure box: money that is yours to spend with no guilt. No DOM access, so it is testable. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const S = node ? require('./store.js') : root.Store;

  const TITLES = ['Starter', 'Tracker', 'Saver', 'Planner', 'Strategist', 'Wealth Builder', 'Money Master'];
  const R = node ? require('./roster.js') : root.Roster;
  const ROSTER = R.ROSTER;
  const COINS = { three: 15, week: 100, unlock: 100, boxEvery: 4 };
  const XP = { milestone: 20, entry: 5, entriesPerDay: 3, firstOfDay: 10, calm: 10, streak: 30, challenge: 50, goal: 100 };

  const addDays = (date, n) => { const d = S.parseDate(date); d.setDate(d.getDate() + n); return S.ymd(d); };
  const daysBetween = (a, b) => Math.round((S.parseDate(a) - S.parseDate(b)) / 86400000);
  const weekStart = (date) => addDays(date, -((S.parseDate(date).getDay() + 6) % 7)); // Monday

  /* ---- level ---- */
  const levelOf = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  const floorXp = (level) => 50 * (level - 1) ** 2;
  function level(xp) {
    const l = levelOf(xp), from = floorXp(l), to = floorXp(l + 1);
    return { level: l, title: TITLES[Math.min(l - 1, TITLES.length - 1)], into: xp - from, span: to - from, next: to };
  }

  /* ---- streak: consecutive calm days. A day counts when you opened the app (or recorded something) and spent nothing.
     Money from the treasure box is guilt free, so it does not break a streak. ---- */
  function loggedDays(data) {
    const days = new Set(data.tx.map((t) => t.date));
    Object.keys(data.game.noSpend).forEach((d) => days.add(d));
    Object.keys(data.game.visits).forEach((d) => days.add(d));
    return days;
  }
  const spentOn = (data, day) => data.tx.some((t) => t.date === day && t.type === 'expense' && !t.free);
  function streak(data, today) {
    const days = loggedDays(data);
    let d = today, count = 0;
    while (days.has(d) && !spentOn(data, d)) { count++; d = addDays(d, -1); }
    return count;
  }

  /** The seven days of this week (Monday first) and how each one went. */
  function week(data, today) {
    const days = loggedDays(data), start = weekStart(today);
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      const state = date > today ? 'future' : spentOn(data, date) ? 'spent' : days.has(date) ? 'calm' : date === today ? 'today' : 'missed';
      return { date, state };
    });
  }

  /* ---- weekly challenges, worked out from the data; each pays out once ---- */
  function challenges(data, today) {
    const start = weekStart(today), end = addDays(start, 6);
    const inWeek = data.tx.filter((t) => t.date >= start && t.date <= end);
    const days = loggedDays(data);
    const loggedDaysThisWeek = [...days].filter((d) => d >= start && d <= end).length;
    const rest = Object.keys(data.game.calm).filter((d) => d >= start && d <= end).length;
    const saved = inWeek.filter((t) => t.type === 'save' || (t.type === 'expense' && S.kindOf(data, t.categoryId) === 'saving')).length;
    const earned = inWeek.filter((t) => t.type === 'income').length;
    const make = (id, title, progress, goal, xp) => ({ id, title, progress: Math.min(progress, goal), goal, xp, done: progress >= goal, key: start + ':' + id });
    return [
      make('log5', 'Record your money on 5 days', loggedDaysThisWeek, 5, XP.challenge),
      make('rest', 'Have a calm day with no spending', rest, 1, XP.challenge),
      make('save', 'Put money in a savings jar', saved, 1, XP.challenge),
      make('earn', 'Record some income', earned, 1, 30),
    ];
  }

  /**
   * Brings the game up to date after any change. Safe to call as often as you like: it pays each reward once.
   * Returns what just happened: [{type:'xp'|'level'|'badge'|'challenge'|'goal', ...}].
   */
  function update(data, today) {
    const g = data.game, events = [];
    const give = (amount, why) => { g.xp += amount; events.push({ type: 'xp', amount, why }); };

    const count = data.tx.length;
    if (count > g.entries) {
      const added = count - g.entries, before = g.days[today] || 0;
      g.days[today] = before + added;
      const paid = Math.max(0, Math.min(added, XP.entriesPerDay - before));
      if (before === 0) give(XP.firstOfDay, 'First entry today');
      if (paid) give(paid * XP.entry, paid === 1 ? 'Entry recorded' : paid + ' entries recorded');
    }
    g.entries = count;
    for (const key of Object.keys(g.days)) if (key < addDays(today, -60)) delete g.days[key];

    // Showing up counts. A day you open the app and spend nothing is a calm day: it keeps the streak and pays XP.
    g.visits[today] = true;
    for (const key of Object.keys(g.visits)) if (key < addDays(today, -60)) delete g.visits[key];
    for (let n = 1; n <= 7; n++) {
      const day = addDays(today, -n);
      if ((g.visits[day] || g.noSpend[day]) && !g.calm[day] && !spentOn(data, day)) { g.calm[day] = today; give(XP.calm, 'Calm day'); events.push({ type: 'calm', date: day }); }
    }
    for (const key of Object.keys(g.calm)) if (key < addDays(today, -60)) delete g.calm[key];

    const run = streak(data, today);
    if (run > g.best) g.best = run;
    // coins: a small reward every 3 calm days, 100 every 7. The counters fall back when a streak breaks, so the next run pays again.
    g.p3 = Math.min(g.p3, Math.floor(run / 3)); g.p7 = Math.min(g.p7, Math.floor(run / 7));
    while (Math.floor(run / 3) > g.p3) { g.p3++; if (g.p3 * 3 % 7 !== 0) { g.coins += COINS.three; g.earned += COINS.three; events.push({ type: 'coins', amount: COINS.three, days: g.p3 * 3 }); } }
    while (Math.floor(run / 7) > g.p7) { g.p7++; g.coins += COINS.week; g.earned += COINS.week; give(XP.streak, g.p7 * 7 + ' day streak'); events.push({ type: 'coins', amount: COINS.week, days: g.p7 * 7, week: true }); }

    for (const c of challenges(data, today)) {
      if (c.done && !g.done[c.key]) { g.done[c.key] = today; give(c.xp, c.title); events.push({ type: 'challenge', title: c.title }); }
    }
    for (const key of Object.keys(g.done)) if (key.slice(0, 10) < addDays(today, -60)) delete g.done[key];

    for (const goal of data.goals) {
      goal.saved = S.jarSaved(data, goal.id);
      goal.steps = goal.steps || 5; goal.got = goal.got || 0; goal.dates = goal.dates || [];
      // An installment badge for every slice of the target: with 10 milestones on a 1 lakh jar, one per 10,000.
      const reached = Math.min(goal.steps, Math.floor(goal.saved * goal.steps / goal.target));
      while (goal.got < reached) {
        goal.got++; goal.dates.push(today);
        if (goal.got < goal.steps) {
          give(XP.milestone, goal.name + ' milestone ' + goal.got);
          events.push({ type: 'milestone', key: 'jar:' + goal.id + ':' + goal.got, goalId: goal.id, name: goal.name, index: goal.got, steps: goal.steps, amount: Math.round(goal.target * goal.got / goal.steps) });
        }
      }
      if (!goal.doneAt && goal.saved >= goal.target) { goal.doneAt = today; give(XP.goal, goal.name + ' reached'); events.push({ type: 'goal', key: 'jar:' + goal.id + ':done', name: goal.name, goalId: goal.id }); }
    }

    const now = levelOf(g.xp);
    if (now > g.level) { g.level = now; events.push({ type: 'level', level: now, title: level(g.xp).title }); }

    return events;
  }

  /* ---- the roster: bots are bought in order with coins; every 4th opens the treasure box ---- */
  const botAt = (g) => ROSTER[g.owned.length] || null;
  function unlock(data) {
    const g = data.game, next = botAt(g);
    if (!next || g.coins < COINS.unlock) return [];
    g.coins -= COINS.unlock; g.owned.push(next.id); g.active = next.id;
    const events = [{ type: 'unlock', id: next.id, name: next.name, cost: COINS.unlock }];
    if ((g.owned.length - 1) % COINS.boxEvery === 0) { g.box.put += g.treat; g.box.opened++; events.push({ type: 'box', amount: g.treat, n: g.box.opened }); }
    return events;
  }
  function equip(data, id) { if (data.game.owned.includes(id)) { data.game.active = id; return true; } return false; }
  const boxBalance = (g) => Math.max(0, g.box.put - g.box.used);
  /** Spend from the treasure box: a normal expense, marked as guilt free. Returns the entry, or null if the box is short. */
  function spendFree(data, amount, entry) {
    const g = data.game;
    if (!(Number.isSafeInteger(amount) && amount > 0) || amount > boxBalance(g)) return null;
    g.box.used += amount;
    const tx = Object.assign({ type: 'expense', amount, free: true, desc: '' }, entry);
    data.tx.push(tx); g.entries = data.tx.length;
    return tx;
  }

  /* ---- Lucy's mood: how the recent days look, not one entry ---- */
  function mood(data, today) {
    const month = S.totals(S.inMonth(data, S.monthKey(today)));
    const sum = (from, to) => data.tx.filter((x) => x.type === 'expense' && x.date >= from && x.date <= to).reduce((a, x) => a + x.amount, 0);
    const recent = sum(addDays(today, -6), today), before = sum(addDays(today, -13), addDays(today, -7));
    const budget = data.budgets.total || 0;
    if (budget && month.expense > budget) return { key: 'worried', over: month.expense - budget };
    if (before > 0 && recent > before * 1.3) return { key: 'worried', rise: Math.round((recent / before - 1) * 100) };
    if (month.income > 0 && month.income >= month.expense && streak(data, today) >= 3) return { key: 'proud' };
    return { key: 'calm' };
  }

  /* ---- what an entry does to the month, for the strip under the amount ---- */
  const rate = (income, expense) => (income > 0 ? (income - expense) / income : null);
  function impact(data, d) {
    const others = S.inMonth(data, d.date.slice(0, 7)).filter((t) => t.id !== d.id);
    const totals = S.totals(others);
    if (d.type === 'income') {
      return { type: 'income', amount: d.amount, income: totals.income + d.amount, before: rate(totals.income, totals.expense), after: rate(totals.income + d.amount, totals.expense) };
    }
    if (d.type === 'save') {
      const goal = data.goals.find((g) => g.id === d.goalId);
      if (!goal) return { type: 'save', amount: d.amount };
      const before = S.jarSaved(data, goal.id) - (data.tx.find((t) => t.id === d.id && t.goalId === goal.id) || { amount: 0 }).amount;
      return { type: 'save', amount: d.amount, name: goal.name, target: goal.target, before, after: before + d.amount, fills: before + d.amount >= goal.target };
    }
    if (d.type !== 'expense') return { type: 'transfer', amount: d.amount };
    const spentCat = others.filter((t) => t.type === 'expense' && t.categoryId === d.categoryId).reduce((a, t) => a + t.amount, 0);
    const budget = (d.categoryId && data.budgets[d.categoryId]) || 0, total = data.budgets.total || 0;
    return {
      type: 'expense', amount: d.amount, categoryId: d.categoryId, spentCat, afterCat: spentCat + d.amount, budget,
      spentTotal: totals.expense, afterTotal: totals.expense + d.amount, total,
    };
  }

  /* ---- the tone of the whole app: how this month is going, from savings and spending together ---- */
  function tone(data, today) {
    const t = S.totals(S.inMonth(data, S.monthKey(today))), budget = data.budgets.total || 0;
    const spend = t.income > 0 ? t.expense / t.income : budget ? t.expense / budget : null;
    const rate = t.income > 0 ? t.saved / t.income : 0;
    let key = 'steady';
    if ((budget && t.expense > budget) || (spend != null && spend > 0.9)) key = 'stretch';
    else if (rate >= 0.15 || (t.income > 0 && spend != null && spend < 0.6)) key = 'thrive';
    return { key, spend, rate, saved: t.saved };
  }

  /** What you can spend each remaining day and still finish inside the monthly budget. */
  function allowance(data, today) {
    const budget = data.budgets.total || 0;
    if (!budget) return null;
    const mk = S.monthKey(today), days = S.daysInMonth(mk) - Number(today.slice(8)) + 1;
    const left = budget - S.totals(S.inMonth(data, mk)).expense;
    return { left, days, perDay: left > 0 ? Math.floor(left / days) : 0 };
  }

  const api = { tone, allowance, TITLES, ROSTER, COINS, botAt, unlock, equip, boxBalance, spendFree, spentOn, XP, level, levelOf, streak, week, weekStart, addDays, challenges, update, mood, impact };
  if (node) module.exports = api; else root.Game = api;
})(typeof window !== 'undefined' ? window : globalThis);
