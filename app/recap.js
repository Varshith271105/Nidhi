/* The monthly recap: works out the numbers behind the story slides, and when a recap is due. Pure, no DOM. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const S = node ? require('./store.js') : root.Store;

  const RECAP_HOUR = 20;      // the recap is ready at 8 pm on the last day of the month
  const WINDOW_DAYS = 7;      // and stays offered for a week into the next month

  const pad = (n) => String(n).padStart(2, '0');
  const lastDay = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  /** The moment a month's recap becomes available. */
  const readyAt = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m - 1, lastDay(mk), RECAP_HOUR, 0, 0, 0).getTime(); };

  /** Month keys whose recap is available now and has not been opened yet, newest first. */
  function due(data, now) {
    now = now || new Date();
    const seen = new Set(Array.isArray(data.settings.recapSeen) ? data.settings.recapSeen : []);
    const cur = S.monthKey(S.ymd(now)), prev = S.addMonths(cur, -1), out = [];
    if (now.getTime() >= readyAt(cur)) out.push(cur);
    if (now.getDate() <= WINDOW_DAYS && now.getTime() >= readyAt(prev)) out.push(prev);
    return out.filter((m) => !seen.has(m) && data.tx.some((t) => S.monthKey(t.date) === m));
  }

  /** Everything the story needs for one month. */
  function build(data, mk, now) {
    now = now || new Date();
    const today = S.ymd(now);
    const list = S.inMonth(data, mk), prevList = S.inMonth(data, S.addMonths(mk, -1));
    const t = S.totals(list), p = S.totals(prevList);
    const isSaving = (id) => S.kindOf(data, id) === 'saving';
    const spendList = list.filter((x) => x.type === 'expense' && !isSaving(x.categoryId));
    const cats = S.byCategory(spendList, 'expense');
    const spent = spendList.reduce((a, x) => a + x.amount, 0);
    const prevSpent = prevList.filter((x) => x.type === 'expense' && !isSaving(x.categoryId)).reduce((a, x) => a + x.amount, 0);
    const setAside = list.filter((x) => x.type === 'expense' && isSaving(x.categoryId)).reduce((a, x) => a + x.amount, 0) + t.saved;

    const dim = lastDay(mk), elapsed = S.monthKey(today) === mk ? Number(today.slice(8)) : dim;
    const byDay = new Map();
    for (const x of spendList) byDay.set(x.date, (byDay.get(x.date) || 0) + x.amount);
    let busiest = null; for (const [date, amount] of byDay) if (!busiest || amount > busiest.amount) busiest = { date, amount };
    const calmDays = Array.from({ length: elapsed }, (_, i) => `${mk}-${pad(i + 1)}`).filter((d) => !spendList.some((x) => x.date === d && !x.free)).length;

    // average spend by weekday, over the weeks that had that weekday
    const dow = Array.from({ length: 7 }, () => ({ total: 0, days: 0 }));
    for (let d = 1; d <= elapsed; d++) { const w = new Date(`${mk}-${pad(d)}T12:00:00`).getDay(); dow[w].days++; dow[w].total += byDay.get(`${mk}-${pad(d)}`) || 0; }
    let topDow = -1, topAvg = 0; dow.forEach((x, i) => { const avg = x.days ? x.total / x.days : 0; if (avg > topAvg) { topAvg = avg; topDow = i; } });

    const biggest = spendList.slice().sort((a, b) => b.amount - a.amount)[0] || null;
    const change = prevSpent > 0 ? (spent - prevSpent) / prevSpent : null;
    const jars = data.goals.map((g) => ({ id: g.id, name: g.name, icon: g.icon, color: g.color, put: list.filter((x) => x.type === 'save' && x.goalId === g.id).reduce((a, x) => a + x.amount, 0) })).filter((j) => j.put > 0).sort((a, b) => b.put - a.put);
    // the single category that grew the most
    const prevCats = new Map(S.byCategory(prevList.filter((x) => x.type === 'expense' && !isSaving(x.categoryId)), 'expense').map((c) => [c.categoryId, c.amount]));
    const grew = cats.map((c) => ({ categoryId: c.categoryId, change: c.amount - (prevCats.get(c.categoryId) || 0), prev: prevCats.get(c.categoryId) || 0 })).filter((c) => c.prev > 0 && c.change > 0).sort((a, b) => b.change - a.change)[0] || null;
    const shrank = cats.map((c) => ({ categoryId: c.categoryId, change: (prevCats.get(c.categoryId) || 0) - c.amount, prev: prevCats.get(c.categoryId) || 0 })).filter((c) => c.prev > 0 && c.change > 0).sort((a, b) => b.change - a.change)[0] || null;

    return {
      month: mk, days: elapsed, daysInMonth: dim, count: list.length,
      spent, earned: t.income, setAside, prevSpent, change,
      perDay: elapsed ? Math.round(spent / elapsed) : 0,
      savingsRate: t.income > 0 ? (t.income - spent) / t.income : null,
      cats, top: cats[0] || null, top3: cats.slice(0, 3), biggest, busiest, calmDays,
      topWeekday: topDow >= 0 ? { dow: topDow, avg: Math.round(topAvg) } : null,
      jars, grew, shrank,
      empty: !list.length,
    };
  }

  /** A line of encouragement that fits how the month went. */
  function verdict(r) {
    if (r.change != null && r.change <= -0.1) return { tone: 'win', line: 'You spent noticeably less than last month. That is real progress.' };
    if (r.savingsRate != null && r.savingsRate >= 0.3) return { tone: 'win', line: 'You kept more than a third of what you earned. That is a strong month.' };
    if (r.calmDays >= Math.ceil(r.days / 3)) return { tone: 'win', line: 'A lot of calm days. Small restraint adds up quietly.' };
    if (r.change != null && r.change >= 0.2) return { tone: 'steady', line: 'Spending climbed this month. One category usually explains most of it, and you can see which.' };
    return { tone: 'steady', line: 'A steady month. Knowing where it went is already half the work.' };
  }

  const api = { due, build, verdict, readyAt, RECAP_HOUR, WINDOW_DAYS };
  if (node) module.exports = api; else root.Recap = api;
})(typeof window !== 'undefined' ? window : globalThis);
