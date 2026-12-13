/* Works out which reminders should ring and when. Android only has to ring them. No DOM access. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const S = node ? require('./store.js') : root.Store;
  const Rc = node ? require('./recap.js') : root.Recap;

  const DEFAULTS = { recap: true, daily: true, dailyTime: '21:00', skipIfLogged: false, bills: true, tasks: true, billTime: '09:00' };
  const HORIZON = 365;   // days planned ahead; the plan is rebuilt whenever the app is used
  const OVERDUE = 3;     // extra daily nudges after an unpaid due date

  const settings = (data) => Object.assign({}, DEFAULTS, data.settings.reminders);

  function shift(date, days) {
    const d = S.parseDate(date);
    d.setDate(d.getDate() + days);
    return S.ymd(d);
  }

  function moment(date, time) {
    const [h, m] = time.split(':').map(Number);
    const d = S.parseDate(date);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  /** Returns [{id, at, title, text}] for every reminder after `now`, soonest first. */
  function plan(data, now) {
    now = now || new Date();
    const r = settings(data), today = S.ymd(now), end = shift(today, HORIZON), out = [];
    const add = (id, date, time, title, text) => {
      const at = moment(date, time);
      if (at > now.getTime() && date <= end) out.push({ id, at, title, text });
    };
    const money = (v) => (data.settings.pin ? 'amount hidden' : data.settings.currency + ' ' + (v / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 }));

    if (r.daily) {
      const logged = data.tx.some((t) => t.date === today);
      for (let i = r.skipIfLogged && logged ? 1 : 0; i <= HORIZON; i++) {
        const date = shift(today, i);
        add('daily-' + date, date, r.dailyTime, 'Did you track today’s spending?', 'Add anything you paid for today.');
      }
    }

    if (r.bills) {
      for (const b of data.bills) {
        const mode = b.remind || 'both';
        if (b.done || mode === 'off') continue;
        const what = `${b.name} · ${money(b.amount)}`;
        let due = b.due;
        // The current due date is unpaid until marked Paid; later dates follow the repeat rule.
        for (let first = true; due <= shift(end, 1); first = false) {
          if (mode === 'both') add(`bill-${b.id}-${due}-before`, shift(due, -1), r.billTime, 'Bill due tomorrow', what);
          add(`bill-${b.id}-${due}-day`, due, r.billTime, 'Bill pending today', what);
          if (first) for (let i = 1; i <= OVERDUE; i++) add(`bill-${b.id}-${due}-late${i}`, shift(due, i), r.billTime, 'Bill overdue', `${what} was due ${i} day${i > 1 ? 's' : ''} ago`);
          if (b.repeat === 'none') break;
          due = S.nextDue(Object.assign({}, b, { due }));
        }
      }
    }

    if (r.tasks) for (const k of data.tasks) if (!k.done && k.due) add('task-' + k.id, k.due, r.billTime, 'Task due today', k.title);

    // The monthly recap: one quiet notification on the last evening of each month, with no amounts in it.
    if (r.recap) {
      let mk = S.monthKey(today);
      for (let i = 0; i < 13; i++, mk = S.addMonths(mk, 1)) {
        const at = Rc.readyAt(mk);
        if (at > now.getTime()) out.push({ id: 'recap-' + mk, at, title: `Your ${S.parseDate(mk + '-01').toLocaleDateString('en-GB', { month: 'long' })} recap is ready`, text: 'Tap to see where your money went this month.' });
      }
    }

    return out.sort((a, b) => a.at - b.at);
  }

  const api = { plan, settings, DEFAULTS };
  if (node) module.exports = api; else root.Remind = api;
})(typeof window !== 'undefined' ? window : globalThis);
