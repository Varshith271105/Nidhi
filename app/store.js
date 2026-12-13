/* Data model and calculations. No DOM access here, so it can be tested with Node.
   Money is stored as whole paise/cents (integers) to avoid rounding errors.
   Dates are local 'YYYY-MM-DD' strings. */
(function (root) {
  'use strict';

  const KEY = 'mymoney.v1';
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => ymd(new Date());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const monthKey = (s) => s.slice(0, 7);
  const addMonths = (mk, n) => { const [y, m] = mk.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const Ic = typeof module !== 'undefined' && module.exports ? require('./icons.js') : root.Icons;
  const daysInMonth = (mk) => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };

  function defaults() {
    const cat = (id, icon, name) => ({ id, icon, name });
    return {
      version: 1,
      settings: { currency: '₹', pin: '' },
      accounts: [
        { id: 'cash', group: 'Cash', name: 'Cash', opening: 0 },
        { id: 'bank', group: 'Accounts', name: 'Accounts', opening: 0 },
        { id: 'card', group: 'Card', name: 'Card', opening: 0 },
      ],
      categories: {
        expense: [
          cat('food', 'i:food', 'Food'), cat('social', 'i:people', 'Social Life'), cat('transport', 'i:car', 'Transport'),
          cat('household', 'i:home', 'Household'), cat('apparel', 'i:shirt', 'Apparel'), cat('health', 'i:health', 'Health'),
          cat('edu', 'i:book', 'Education'), cat('gift', 'i:gift', 'Gift'), cat('other', 'i:tag', 'Other'),
          cat('emi', 'i:card', 'EMI'), cat('savings', 'i:piggy', 'Savings'), cat('appu', 'i:sparkle', 'Appu'),
          cat('invest', 'i:trend', 'Investment'), cat('bills', 'i:phone', 'Apps & Bills'),
        ],
        income: [
          cat('allowance', 'i:wallet', 'Allowance'), cat('salary', 'i:briefcase', 'Salary'), cat('petty', 'i:cash', 'Petty cash'),
          cat('bonus', 'i:award', 'Bonus'), cat('iother', 'i:tag', 'Other'),
        ],
        save: [],
      },
      tx: [],
      budgets: {},
      bills: [],
      tasks: [],
      bookmarks: [],
      drafts: [],
      seen: [],
      game: { xp: 0, level: 1, best: 0, entries: 0, days: {}, done: {}, noSpend: {}, visits: {}, calm: {}, p3: 0, p7: 0, coins: 0, earned: 0, owned: ['lucy'], active: 'lucy', treat: 100000, box: { put: 0, used: 0, opened: 0 } },
      goals: [],
    };
  }

  // Rejects damaged or tampered files: ids, dates and amounts end up in the page and in sums.
  function check(data) {
    const bad = () => { throw new Error('This backup file is damaged.'); };
    const id = (v) => typeof v === 'string' && /^[\w-]+$/.test(v) || bad();
    const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) || bad();
    const int = (v) => Number.isSafeInteger(v) || bad();
    const accounts = new Set(data.accounts.map((a) => (id(a.id), int(a.opening || 0), a.id)));
    const known = (v) => accounts.has(v) || bad();
    for (const a of data.accounts) { a.name = cleanText(a.name, 60); a.group = cleanText(a.group, 40); }
    const clock = (v) => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : '');
    const texts = (list, fields) => { for (const x of list || []) { for (const [k, max] of fields) if (x[k] !== undefined) x[k] = cleanText(x[k], max); if (x.time !== undefined) x.time = clock(x.time); } };
    texts(data.tx, [['note', 500], ['desc', 2000]]);
    texts(data.bookmarks, [['note', 500], ['desc', 2000]]);
    texts(data.drafts, [['note', 500], ['desc', 2000], ['text', 1000]]);
    texts(data.bills, [['name', 60]]);
    texts(data.tasks, [['title', 200]]);
    for (const t of data.tx) {
      id(t.id); date(t.date); int(t.amount); known(t.accountId);
      if (t.type === 'transfer') known(t.toAccountId);
      else if (t.type === 'income' || t.type === 'expense') id(t.categoryId);
      else if (t.type !== 'save') bad(); // a jar deposit has no category
    }
    for (const b of data.bills || []) {
      id(b.id); date(b.due); int(b.amount); id(b.categoryId); known(b.accountId);
      if (!['monthly', 'weekly', 'yearly', 'none'].includes(b.repeat)) b.repeat = 'monthly';
      if (!(Number.isInteger(b.day) && b.day >= 1 && b.day <= 31)) delete b.day;
    }
    const type = (v) => ['income', 'expense', 'transfer', 'save'].includes(v) || bad();
    for (const m of data.bookmarks || []) { type(m.type); id(m.id); int(m.amount); id(m.accountId); if (m.categoryId) id(m.categoryId); }
    for (const x of data.drafts || []) { type(x.type); id(x.id); date(x.date); int(x.amount); known(x.accountId); if (x.type === 'transfer') known(x.toAccountId); else if (x.type !== 'save') id(x.categoryId); }
    for (const k of data.tasks || []) { id(k.id); if (k.due) date(k.due); }
    for (const [key, v] of Object.entries(data.budgets || {})) { id(key); int(v); }
    if (data.categories) for (const list of [data.categories.expense || [], data.categories.income || []]) {
      for (const c of list) { id(c.id); c.name = cleanText(c.name, 60); c.icon = Ic.upgradeCategory({ id: c.id, icon: cleanIcon(c.icon) }); }
    }
  }
  const cleanIcon = (v) => (/^i:[a-z]{2,16}$/.test(v) ? v : String(v || '').replace(/[<>&"']/g, '').slice(0, 8));
  const cleanText = (v, max) => String(v == null ? '' : v).slice(0, max);
  const cleanCurrency = (v) => String(v || '').replace(/[<>&"']/g, '').slice(0, 3) || '₹';

  const ROSTER_IDS = ['lucy', 'ironclad', 'sentinel', 'thunder', 'jade', 'prowler', 'webranger', 'mystic', 'tinytitan', 'scarlet', 'archer', 'witch', 'synth', 'trickster', 'steelguard', 'starcaptain', 'violettitan'];
  /* ---- game progress and savings goals ---- */
  function cleanGame(game) {
    const g = game && typeof game === 'object' ? game : {};
    const int = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
    const map = (obj, valid) => {
      const out = {};
      for (const [k, v] of Object.entries(obj && typeof obj === 'object' ? obj : {})) if (/^[\w:-]{1,40}$/.test(k) && valid(v)) out[k] = v;
      return out;
    };
    const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
    const order = ROSTER_IDS, have = Array.isArray(g.owned) ? g.owned : [];
    let n = 1; while (n < order.length && have.includes(order[n])) n++;   // Lucy, then each bot in turn; anything out of order is ignored
    const owned = order.slice(0, n);
    return {
      xp: int(g.xp), level: Math.max(1, int(g.level)), best: int(g.best), entries: int(g.entries),
      days: map(g.days, (v) => Number.isSafeInteger(v) && v >= 0), done: map(g.done, date),
      noSpend: map(g.noSpend, (v) => v === true),
      visits: map(g.visits, (v) => v === true), calm: map(g.calm, date),
      p3: Math.min(400, int(g.p3)), p7: Math.min(400, int(g.p7)), coins: Math.min(1e7, int(g.coins)), earned: Math.min(1e7, int(g.earned)),
      owned, active: owned.includes(g.active) ? g.active : 'lucy', treat: Math.min(1e10, int(g.treat) || 100000),
      box: { put: Math.min(1e12, int(g.box && g.box.put)), used: Math.min(1e12, int(g.box && g.box.used)), opened: Math.min(10, int(g.box && g.box.opened)) },
    };
  }
  /* every jar gets its own colour so they can be told apart at a glance */
  const JAR_COLORS = [['#ff4d5e', 'Red'], ['#3ea0ff', 'Blue'], ['#3ddc97', 'Green'], ['#b57bff', 'Purple'], ['#ff9a3d', 'Orange'], ['#2fd4e6', 'Cyan'], ['#ff6fb5', 'Pink'], ['#c8e04a', 'Lime']];
  const nextJarColor = (goals) => { const used = new Set(goals.map((g) => g.color)); return (JAR_COLORS.find(([c]) => !used.has(c)) || JAR_COLORS[goals.length % JAR_COLORS.length])[0]; };
  function cleanGoals(list) {
    return (Array.isArray(list) ? list : []).filter((g) => g && typeof g.id === 'string' && /^[\w-]+$/.test(g.id) && Number.isSafeInteger(g.target) && g.target > 0).slice(0, 20).map((g) => {
      const steps = Number.isInteger(g.steps) && g.steps >= 1 && g.steps <= 20 ? g.steps : 5;
      const dates = (Array.isArray(g.dates) ? g.dates : []).filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, steps);
      return {
        steps, got: Math.min(steps, dates.length && Number.isInteger(g.got) && g.got >= 0 ? g.got : 0), dates,
      color: /^#[0-9a-f]{6}$/i.test(g.color) ? g.color.toLowerCase() : '', id: g.id, name: String(g.name || 'Goal').slice(0, 40), icon: Ic.upgradeJar(cleanIcon(g.icon)) || 'i:jar', target: g.target, saved: Number.isSafeInteger(g.saved) && g.saved >= 0 ? g.saved : 0,
      doneAt: typeof g.doneAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.doneAt) ? g.doneAt : '',
      };
    }).map((g, i, all) => { if (!g.color) g.color = nextJarColor(all.slice(0, i)); return g; });
  }

  function normalize(data) {
    const base = defaults();
    if (!data || typeof data !== 'object' || !Array.isArray(data.tx) || !Array.isArray(data.accounts)) {
      throw new Error('This is not a Nidhi backup file.');
    }
    check(data);
    const settings = Object.assign(base.settings, data.settings);
    settings.currency = cleanCurrency(settings.currency);
    const goals = cleanGoals(data.goals), jarIds = new Set(goals.map((g) => g.id));
    for (const t of data.tx) if (t.type === 'save') { t.goalId = jarIds.has(t.goalId) ? t.goalId : ''; delete t.categoryId; delete t.toAccountId; } else delete t.goalId;
    const cats = data.categories && data.categories.expense && data.categories.income ? data.categories : base.categories;
    return {
      version: 1,
      settings,
      accounts: data.accounts,
      categories: Object.assign({}, cats, { save: [] }),
      tx: data.tx,
      budgets: data.budgets || {},
      bills: data.bills || [],
      tasks: data.tasks || [],
      bookmarks: data.bookmarks || [],
      drafts: data.drafts || [],
      seen: data.seen || [],
      bin: liveBin(data.bin),
      game: cleanGame(data.game),
      goals,
    };
  }

  /* ---- recycle bin: what is deleted waits 30 days before it is gone ---- */
  const BIN_DAYS = 30, DAY_MS = 864e5;
  const liveBin = (list, now) => (Array.isArray(list) ? list : []).filter((b) => b && typeof b.id === 'string' && b.data && typeof b.at === 'number' && (now || Date.now()) - b.at < BIN_DAYS * DAY_MS);
  const daysLeft = (entry, now) => Math.max(1, Math.ceil(BIN_DAYS - ((now || Date.now()) - entry.at) / DAY_MS));
  function binTx(data, t) {
    const entry = { id: uid(), at: Date.now(), kind: 'tx', data: Object.assign({}, t) };
    data.bin = liveBin(data.bin).concat(entry);
    return entry.id;
  }
  // Everything goes into the bin; the app starts again empty. The PIN stays, so the bin stays protected.
  function eraseAll(data) {
    const snapshot = JSON.parse(JSON.stringify(backup(data)));
    delete snapshot.bin;
    const fresh = normalize(defaults());
    for (const k of ['pin', 'lockAfter', 'currency']) if (data.settings[k] !== undefined) fresh.settings[k] = data.settings[k];
    fresh.bin = liveBin(data.bin).concat({ id: uid(), at: Date.now(), kind: 'all', data: snapshot });
    return fresh;
  }
  const purge = (data, id) => { data.bin = id ? liveBin(data.bin).filter((b) => b.id !== id) : []; };
  // Returns the data to use from now on. Nothing already in the app is overwritten.
  function unbin(data, id) {
    const entry = liveBin(data.bin).find((b) => b.id === id);
    if (!entry) return data;
    const rest = liveBin(data.bin).filter((b) => b !== entry);
    if (entry.kind === 'tx') {
      try { check({ tx: [entry.data], accounts: data.accounts.map((a) => Object.assign({}, a)) }); } catch (e) { data.bin = rest; return data; }
      if (!data.tx.some((t) => t.id === entry.data.id)) data.tx.push(entry.data);
      data.bin = rest;
      return data;
    }
    const old = normalize(JSON.parse(JSON.stringify(entry.data)));
    if (!data.tx.length && !data.bills.length && !data.tasks.length && !data.goals.length) {
      for (const k of ['pin', 'lockAfter']) if (data.settings[k] !== undefined) old.settings[k] = data.settings[k];
      old.bin = rest;
      return old;
    }
    const merge = (into, from) => { const have = new Set(into.map((x) => x.id)); for (const x of from) if (!have.has(x.id)) into.push(x); };
    for (const k of ['tx', 'accounts', 'bills', 'tasks', 'goals', 'bookmarks', 'drafts']) merge(data[k], old[k]);
    for (const k of ['expense', 'income']) merge(data.categories[k], old.categories[k]);
    data.budgets = Object.assign({}, old.budgets, data.budgets);
    data.bin = rest;
    return data;
  }

  /* ---- suggestions while typing, taken from the person's own earlier entries ---- */
  const newestFirst = (list) => list.slice().sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  function suggestNotes(data, type, typed, limit) {
    const q = String(typed || '').trim().toLowerCase(), seen = new Set(), out = [];
    for (const t of newestFirst(data.tx.filter((x) => x.type === type))) {
      const note = String(t.note || '').trim(), key = note.toLowerCase();
      if (!note || key === 'yts' || key === q || seen.has(key) || !key.includes(q)) continue;
      seen.add(key); out.push(t);
      if (out.length === (limit || 4)) break;
    }
    return out;
  }
  // typed is the text in the amount box; the chosen category's amounts come first.
  function suggestAmounts(data, type, categoryId, typed, limit) {
    const q = String(typed || '').replace(/,/g, ''), out = [];
    const list = newestFirst(data.tx.filter((x) => x.type === type));
    list.sort((a, b) => (b.categoryId === categoryId) - (a.categoryId === categoryId));
    for (const t of list) {
      const text = String(t.amount / 100);
      if (text === q || out.includes(t.amount) || !text.startsWith(q)) continue;
      out.push(t.amount);
      if (out.length === (limit || 4)) break;
    }
    return out;
  }

  /* ---- persistence: the Android app writes a private file; the browser uses localStorage ---- */
  function load() {
    let raw = null;
    try { raw = root.Android ? root.Android.loadData() : root.localStorage && root.localStorage.getItem(KEY); } catch (e) { /* first run */ }
    if (!raw) return defaults();
    try { return normalize(JSON.parse(raw)); } catch (e) {
      // Keep the unreadable copy instead of silently overwriting it with an empty one.
      try { if (root.Android) root.Android.keepCorrupt(raw); else root.localStorage.setItem(KEY + '.corrupt', raw); } catch (e2) { /* ignore */ }
      return defaults();
    }
  }
  function save(data) {
    const raw = JSON.stringify(data);
    if (root.Android) return root.Android.saveData(raw);
    if (root.localStorage) root.localStorage.setItem(KEY, raw);
    return true;
  }

  // A backup file can travel, so it carries no PIN, and no captured messages.
  function backup(data) {
    const settings = Object.assign({}, data.settings, { pin: '' });
    delete settings.pinFails; delete settings.lockedUntil;
    const drafts = (data.drafts || []).map((d) => { const copy = Object.assign({}, d); delete copy.text; return copy; });
    return Object.assign({}, data, { settings, drafts, seen: [], bin: [] });
  }

  /* ---- queries ---- */
  const inMonth = (data, mk) => data.tx.filter((t) => monthKey(t.date) === mk);
  const inRange = (data, from, to) => data.tx.filter((t) => t.date >= from && t.date <= to);

  function totals(list) {
    let income = 0, expense = 0, saved = 0;
    for (const t of list) {
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') expense += t.amount;
      else if (t.type === 'save') saved += t.amount;
    }
    // Money put into a jar is neither spending nor lost: it has its own total.
    return { income, expense, saved, total: income - expense, left: income - expense - saved };
  }

  const jarSaved = (data, goalId) => data.tx.filter((t) => t.type === 'save' && t.goalId === goalId).reduce((a, t) => a + t.amount, 0);
  const jarName = (data, goalId) => (data.goals.find((g) => g.id === goalId) || {}).name || 'Savings';

  function byCategory(list, type) {
    const sums = new Map();
    for (const t of list) if (t.type === type) sums.set(t.categoryId, (sums.get(t.categoryId) || 0) + t.amount);
    const total = [...sums.values()].reduce((a, b) => a + b, 0);
    return [...sums].map(([categoryId, amount]) => ({ categoryId, amount, share: total ? amount / total : 0 }))
      .sort((a, b) => b.amount - a.amount);
  }

  function balances(data) {
    const bal = {};
    for (const a of data.accounts) bal[a.id] = a.opening || 0;
    for (const t of data.tx) {
      if (t.type === 'income') bal[t.accountId] += t.amount;
      else if (t.type === 'expense' || t.type === 'save') bal[t.accountId] -= t.amount;
      else { bal[t.accountId] -= t.amount; bal[t.toAccountId] += t.amount; }
    }
    return bal;
  }

  /* ---- bills ---- */
  function nextDue(bill) {
    if (bill.repeat === 'weekly') { const d = parseDate(bill.due); d.setDate(d.getDate() + 7); return ymd(d); }
    const mk = addMonths(monthKey(bill.due), bill.repeat === 'yearly' ? 12 : 1);
    // 'day' remembers the original day so 31 Jan -> 28 Feb -> 31 Mar.
    return mk + '-' + pad(Math.min(bill.day || Number(bill.due.slice(8)), daysInMonth(mk)));
  }

  function payBill(data, billId, date) {
    const b = data.bills.find((x) => x.id === billId);
    if (!b || b.done) return null;
    const tx = { id: uid(), type: 'expense', date: date || today(), amount: b.amount, categoryId: b.categoryId, accountId: b.accountId, note: b.name, desc: '' };
    data.tx.push(tx);
    if (b.repeat === 'none') b.done = true; else b.due = nextDue(b);
    return tx;
  }

  const monthlyCost = (b) => b.repeat === 'weekly' ? Math.round(b.amount * 52 / 12) : b.repeat === 'monthly' ? b.amount : b.repeat === 'yearly' ? Math.round(b.amount / 12) : 0;

  /* ---- removing things that are in use ---- */
  function removeCategory(data, type, id, moveTo) {
    const used = [...data.tx, ...data.bills, ...data.bookmarks, ...data.drafts];
    for (const x of used) {
      const isBill = data.bills.includes(x);
      if (x.categoryId === id && (isBill ? type === 'expense' : x.type === type)) {
        if (!moveTo) throw new Error('Category is in use');
        x.categoryId = moveTo;
      }
    }
    data.categories[type] = data.categories[type].filter((c) => c.id !== id);
    if (type === 'expense') delete data.budgets[id];
  }

  const accountInUse = (data, id) => [...data.tx, ...data.bills, ...data.bookmarks, ...data.drafts].some((x) => x.accountId === id || x.toAccountId === id);

  function removeAccount(data, id, moveTo) {
    const gone = data.accounts.find((a) => a.id === id);
    if (accountInUse(data, id) || gone.opening) {
      const target = data.accounts.find((a) => a.id === moveTo && a.id !== id);
      if (!target) throw new Error('Account is in use');
      target.opening = (target.opening || 0) + (gone.opening || 0);
      for (const x of [...data.tx, ...data.bills, ...data.bookmarks, ...data.drafts]) {
        if (x.accountId === id) x.accountId = moveTo;
        if (x.toAccountId === id) x.toAccountId = moveTo;
      }
      // A transfer from an account to itself changes nothing, so drop it.
      const real = (x) => !(x.type === 'transfer' && x.accountId === x.toAccountId);
      data.tx = data.tx.filter(real);
      data.bookmarks = data.bookmarks.filter(real);
      data.drafts = data.drafts.filter(real);
    }
    data.accounts = data.accounts.filter((a) => a.id !== id);
  }

  /* ---- analysis ---- */
  // 'saving' is money set aside, 'fixed' is a commitment; both can be chosen per category.
  const DEFAULT_KINDS = { savings: 'saving', invest: 'saving', emi: 'fixed' };
  const kindOf = (data, id) => (data.categories.expense.find((c) => c.id === id) || {}).kind || DEFAULT_KINDS[id] || 'everyday';
  function insights(data, mk, now) {
    now = now || today();
    const cur = inMonth(data, mk), prev = inMonth(data, addMonths(mk, -1));
    const t = totals(cur), p = totals(prev);
    const dim = daysInMonth(mk);
    const isCurrent = monthKey(now) === mk;
    const elapsed = isCurrent ? Number(now.slice(8)) : dim;
    const perDay = elapsed ? Math.round(t.expense / elapsed) : 0;

    const prevCats = new Map(byCategory(prev, 'expense').map((c) => [c.categoryId, c.amount]));
    const cats = byCategory(cur, 'expense').map((c) => Object.assign(c, { prev: prevCats.get(c.categoryId) || 0, change: c.amount - (prevCats.get(c.categoryId) || 0) }));

    // Forecast: fixed costs (rent, EMI, bill payments) happen once, so only day-to-day spending is extrapolated.
    const billNames = new Set(data.bills.map((b) => b.name));
    const isSaving = (id) => kindOf(data, id) === 'saving';
    const isFixed = (x) => kindOf(data, x.categoryId) !== 'everyday' || billNames.has(x.note);
    const fixed = cur.filter((x) => x.type === 'expense' && isFixed(x)).reduce((a, x) => a + x.amount, 0);
    const upcoming = data.bills.filter((b) => !b.done && monthKey(b.due) === mk && b.due >= now).reduce((a, b) => a + b.amount, 0);
    // With history, add what earlier months typically spent after this day, so rent paid on the 2nd is not repeated.
    const later = [1, 2, 3].map((n) => inMonth(data, addMonths(mk, -n))).filter((list) => list.some((x) => x.type === 'expense'))
      .map((list) => totals(list.filter((x) => Number(x.date.slice(8)) > elapsed)).expense);
    let forecast = t.expense;
    if (isCurrent && later.length) forecast = t.expense + Math.max(upcoming, Math.round(later.reduce((a, b) => a + b, 0) / later.length));
    else if (isCurrent) forecast = Math.round(fixed + (t.expense - fixed) / elapsed * dim + upcoming);

    const setAside = cur.filter((x) => x.type === 'expense' && isSaving(x.categoryId)).reduce((a, x) => a + x.amount, 0) + t.saved;

    return {
      setAside, totals: t, previous: p, perDay, forecast, isCurrent,
      savingsRate: t.income > 0 ? (t.income - t.expense + setAside) / t.income : null,
      cuttable: cats.filter((c) => kindOf(data, c.categoryId) === 'everyday'),
      categories: cats,
      rising: cats.filter((c) => c.prev > 0 && c.change > 0 && !isSaving(c.categoryId)).sort((a, b) => b.change - a.change).slice(0, 3),
      biggest: cur.filter((x) => x.type === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5),
      recurringMonthly: data.bills.filter((b) => !b.done).reduce((a, b) => a + monthlyCost(b), 0),
    };
  }

  /* Insights for any custom date range, compared with the equally long stretch just before it. */
  function rangeInsights(data, from, to) {
    const A = parseDate(from), B = parseDate(to), days = Math.max(1, Math.round((B - A) / 864e5) + 1);
    const shiftDay = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return ymd(x); };
    const pTo = shiftDay(A, -1), pFrom = shiftDay(A, -days);
    const cur = inRange(data, from, to), prev = inRange(data, pFrom, pTo), t = totals(cur), p = totals(prev);
    const isSaving = (id) => kindOf(data, id) === 'saving';
    const prevCats = new Map(byCategory(prev, 'expense').map((c) => [c.categoryId, c.amount]));
    const cats = byCategory(cur, 'expense').map((c) => Object.assign(c, { prev: prevCats.get(c.categoryId) || 0, change: c.amount - (prevCats.get(c.categoryId) || 0) }));
    const setAside = cur.filter((x) => x.type === 'expense' && isSaving(x.categoryId)).reduce((a, x) => a + x.amount, 0) + t.saved;
    // bars: one per day up to 31 days, then one per week, then one per month
    const step = days <= 31 ? 1 : days <= 190 ? 7 : 30, series = [];
    for (let i = 0; i < days; i += step) {
      const a = shiftDay(A, i), b = shiftDay(A, Math.min(days - 1, i + step - 1)), tt = totals(cur.filter((x) => x.date >= a && x.date <= b));
      series.push({ from: a, to: b, income: tt.income, expense: tt.expense });
    }
    return {
      days, setAside, totals: t, previous: p, perDay: Math.round(t.expense / days), series, step, prevFrom: pFrom, prevTo: pTo,
      savingsRate: t.income > 0 ? (t.income - t.expense + setAside) / t.income : null,
      categories: cats, cuttable: cats.filter((c) => kindOf(data, c.categoryId) === 'everyday'),
      rising: cats.filter((c) => c.prev > 0 && c.change > 0 && !isSaving(c.categoryId)).sort((a, b) => b.change - a.change).slice(0, 3),
      biggest: cur.filter((x) => x.type === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5),
    };
  }

  function trend(data, mk, n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) { const k = addMonths(mk, -i); out.push(Object.assign({ month: k }, totals(inMonth(data, k)))); }
    return out;
  }

  function toCSV(data) {
    const name = (list, id) => (list.find((x) => x.id === id) || {}).name || '';
    const cell = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheets running typed text as a formula
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const rows = [['Date', 'Type', 'Amount', 'Category', 'Account', 'To account', 'Note', 'Description']];
    for (const t of [...data.tx].sort((a, b) => a.date.localeCompare(b.date))) {
      rows.push([t.date, t.type, (t.amount / 100).toFixed(2),
        t.type === 'transfer' ? '' : t.type === 'save' ? 'Jar: ' + jarName(data, t.goalId) : name(data.categories[t.type], t.categoryId),
        name(data.accounts, t.accountId), t.type === 'transfer' ? name(data.accounts, t.toAccountId) : '', t.note, t.desc]);
    }
    return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
  }

  const api = { binTx, eraseAll, unbin, purge, liveBin, daysLeft, suggestNotes, suggestAmounts, rangeInsights, JAR_COLORS, nextJarColor, removeCategory, removeAccount, accountInUse, kindOf, cleanIcon, defaults, normalize, backup, cleanGoals, cleanCurrency, load, save, uid, ymd, parseDate, today, monthKey, addMonths, daysInMonth, inMonth, inRange, totals, jarSaved, jarName, byCategory, balances, nextDue, payBill, monthlyCost, insights, trend, toCSV };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Store = api;
})(typeof window !== 'undefined' ? window : globalThis);
