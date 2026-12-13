(function () {
  'use strict';
  const Ch = window.Charts, S = window.Store, P = window.Parse, R = window.Report, Im = window.Importer, Ic = window.Icons, Sh = window.Share, Rm = window.Remind, Gm = window.Game, Rc = window.Recap;
  let data = S.load();
  const view = { tab: 'trans', sub: { trans: 'daily', planner: 'bills' }, month: S.monthKey(S.today()), statType: 'expense', period: 'monthly', day: S.today(), from: '', to: '', vz: { chart: 'pie', group: 'category', cum: false, f: { cats: [], accts: [], min: 0, max: 0, q: '' } }, insights: false, journey: 'levels', jfocus: false, filter: { accountId: '', categoryId: '' } };
  const COLORS = ['#ff6b5e', '#ff9650', '#ffd340', '#ffea00', '#c3e545', '#72d36b', '#62e6d6', '#4ab8ff', '#8c7bff', '#e46fd0', '#a0a4ad'];
  const svg = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    trans: svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18M12 8h4M12 12h4"/>'),
    stats: svg('<path d="M3 20h18M6 16v-5M10 16V6M14 16v-8M18 16v-3"/>'),
    accounts: svg('<ellipse cx="14" cy="6" rx="6" ry="2.5"/><path d="M8 6v4m12-4v8c0 1.4-2.7 2.5-6 2.5"/><ellipse cx="9" cy="13" rx="6" ry="2.5"/><path d="M3 13v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5"/>'),
    planner: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 15l2.500 2.500L16 13"/>'),
    more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.8"/>'),
    star: svg('<path d="M10 3l2.200 4.600 5 .700-3.600 3.500.900 5-4.500-2.400-4.500 2.400.900-5L2.800 8.300l5-.700zM14 18h7M14 21h7"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
    filter: svg('<path d="M3 6h18M3 12h18M3 18h18M15 4v4M8 10v4M15 16v4"/>'),
    back: svg('<path d="M20 12H4M10 6l-6 6 6 6"/>'),
    edit: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
    up: svg('<path d="M6 14l6-6 6 6"/>'),
    down: svg('<path d="M6 10l6 6 6-6"/>'),
  };

  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => (v / 100).toLocaleString(data.settings.currency === '₹' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (v) => data.settings.currency + ' ' + num(v);
  const label = (c) => Ic.of(c.icon) + ' ' + esc(c.name);
  const toMinor = (str) => { const n = Number(String(str).replace(/,/g, '').trim()); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
  const fmtMonth = (mk, opts) => S.parseDate(mk + '-01').toLocaleDateString('en-GB', opts || { month: 'short', year: 'numeric' });
  const fmtDay = (s) => S.parseDate(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const cat = (type, id) => {
    if (String(id).startsWith('~jar:')) { const g = data.goals.find((x) => x.id === id.slice(5)); return { icon: g ? g.icon : 'i:jar', name: 'Saved: ' + (g ? g.name : 'jar') }; }
    return (data.categories[type] || []).find((c) => c.id === id) || { icon: '', name: 'Other' };
  };
  const acc = (id) => data.accounts.find((a) => a.id === id) || { name: '?' };

  function syncReminders() {
    if (window.Android && window.Android.setReminders) window.Android.setReminders(JSON.stringify(Rm.plan(data)));
  }

  // With the app lock on, the phone also blocks screenshots and hides the app in the recent-apps list.
  function syncPrivacy() {
    if (window.Android && window.Android.setSecure) window.Android.setSecure(!!data.settings.pin);
  }

  function commit() {
    const events = Gm.update(data, S.today());
    if (S.save(data) === false) toast('Could not save. Check phone storage.');
    syncReminders();
    syncPrivacy();
    render();
    celebrate(events);
  }
  let toastTimer;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms || 2600);
  }
  // A delete happens at once and can be taken back for a few seconds: faster than asking first, and just as safe.
  function toastUndo(msg, undo) {
    const t = $('#toast');
    t.textContent = msg + ' ';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.textContent = 'Undo';
    b.onclick = () => { clearTimeout(toastTimer); t.hidden = true; undo(); };
    t.appendChild(b); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6500);
  }
  function ask(message, onYes, yesLabel) {
    const d = $('#dialog');
    d.innerHTML = `<div class="dialog"><p>${esc(message)}</p><div class="actions"><button class="btn alt" data-no>Cancel</button><button class="btn" data-yes>${esc(yesLabel || 'OK')}</button></div></div>`;
    d.hidden = false;
    $('[data-no]', d).onclick = () => { d.hidden = true; };
    $('[data-yes]', d).onclick = () => { d.hidden = true; onYes(); };
  }

  function askMove(message, options, onYes) {
    const d = $('#dialog');
    d.innerHTML = `<div class="dialog"><p>${esc(message)}</p><select data-target aria-label="Move to">${options.map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`).join('')}</select><div class="actions"><button class="btn alt" data-no>Cancel</button><button class="btn" data-yes>Move and delete</button></div></div>`;
    d.hidden = false;
    $('[data-no]', d).onclick = () => { d.hidden = true; };
    $('[data-yes]', d).onclick = () => { d.hidden = true; onYes($('[data-target]', d).value); };
  }

  function deleteCategory(type, c, done) {
    const others = data.categories[type].filter((x) => x.id !== c.id);
    if (!others.length) return toast('Keep at least one category');
    const used = [...data.tx, ...data.bookmarks].some((t) => t.type === type && t.categoryId === c.id) || (type === 'expense' && data.bills.some((b) => b.categoryId === c.id));
    const run = (moveTo) => {
      S.removeCategory(data, type, c.id, moveTo);
      if (view.filter.categoryId === c.id) view.filter.categoryId = '';
      commit(); done();
    };
    if (used) askMove(`“${c.name}” has entries. Move them to which category before deleting it?`, others.map((x) => [x.id, x.name]), run);
    else ask(`Delete category “${c.name}”?`, () => run(), 'Delete');
  }

  function deleteAccount(a, done) {
    const others = data.accounts.filter((x) => x.id !== a.id);
    if (!others.length) return toast('Keep at least one account');
    const run = (moveTo) => {
      S.removeAccount(data, a.id, moveTo);
      if (view.filter.accountId === a.id) view.filter.accountId = '';
      commit(); done();
    };
    if (S.accountInUse(data, a.id) || a.opening) askMove(`“${a.name}” has money or entries. Move them to which account before deleting it?`, others.map((x) => [x.id, x.name]), run);
    else ask(`Delete account “${a.name}”?`, () => run(), 'Delete');
  }

  const rowTools = (kind, id, name) => `<button class="tool" data-${kind}="${id}" aria-label="Edit ${esc(name)}">${ICONS.edit}</button><button class="tool" data-del${kind}="${id}" aria-label="Delete ${esc(name)}">${ICONS.trash}</button>`;

  /* ================= shared pieces ================= */
  const iconBtn = (act, icon, name) => `<button class="icon" data-act="${act}" aria-label="${name}">${ICONS[icon]}</button>`;
  // The custom period starts as the last 30 days; the two date boxes then change it freely.
  function ensurePeriod() {
    if (view.from && view.to) return;
    const t = S.today(), d = S.parseDate(t); d.setDate(d.getDate() - 29);
    view.to = t; view.from = S.ymd(d);
  }
  function periodRange() {
    if (view.tab !== 'stats' || view.period === 'monthly') return { label: fmtMonth(view.month), from: view.month + '-01', to: view.month + '-31' };
    if (view.period === 'annually') { const y = view.month.slice(0, 4); return { label: y, from: y + '-01-01', to: y + '-12-31' }; }
    ensurePeriod();
    const short = (d) => S.parseDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: S.parseDate(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
    return { label: `${short(view.from)} – ${short(view.to)}`, from: view.from, to: view.to, custom: true };
  }
  const monthNav = () => view.tab === 'stats' && view.period === 'period' ? (ensurePeriod(), `<label class="dp"><span>From</span><input type="date" id="pfrom" value="${view.from}" max="${view.to}"></label><label class="dp"><span>To</span><input type="date" id="pto" value="${view.to}" min="${view.from}"></label><span class="spacer"></span>`)
    : `<button class="icon chev" data-act="prev" aria-label="Previous">‹</button><span class="month">${periodRange().label}</span><button class="icon chev" data-act="next" aria-label="Next">›</button><span class="spacer"></span>`;
  const tabs = (section, items) => `<div class="tabs">${items.map(([id, name]) => `<button data-sub="${id}" class="${view.sub[section] === id ? 'on' : ''}">${name}</button>`).join('')}</div>`;
  const summary = (items) => `<div class="summary">${items.map(([name, value, cls]) => `<div><span>${name}</span><b class="${cls || ''}">${num(value)}</b></div>`).join('')}</div>`;
  const empty = (text, extra) => `<div class="empty">${text}${extra || ''}</div>`;

  function txRow(t, showDate) {
    const transfer = t.type === 'transfer', jar = t.type === 'save', jg = jar ? data.goals.find((x) => x.id === t.goalId) : null;
    const c = transfer ? { icon: '', name: 'Transfer' } : jar ? { icon: jg ? jg.icon : 'i:jar', name: jg ? jg.name : 'Savings' } : cat(t.type, t.categoryId);
    const dot = jar ? 'k-save' : t.type === 'income' ? 'k-inc' : t.type === 'expense' ? 'k-' + S.kindOf(data, t.categoryId) : '';
    const account = transfer ? `${acc(t.accountId).name} → ${acc(t.toAccountId).name}` : acc(t.accountId).name;
    const sub = (showDate ? fmtDay(t.date) + ' · ' : '') + account;
    return `<button class="row tx" data-tx="${t.id}"><span class="catcol">${dot ? `<i class="kd ${dot}"></i>` : ''}${label(c)}</span><span class="grow">${esc(t.note)}<small>${esc(sub)}</small></span><span class="amt ${t.type === 'income' ? 'inc' : t.type === 'expense' ? 'exp' : jar ? 'sav' : ''}">${money(t.amount)}</span></button>`;
  }

  function dayGroups(list) {
    const days = new Map();
    [...list].reverse().sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || ''))
      .forEach((t) => { if (!days.has(t.date)) days.set(t.date, []); days.get(t.date).push(t); });
    return [...days].map(([date, items]) => {
      const d = S.parseDate(date), t = S.totals(items), wd = d.getDay();
      return `<div class="card"><button class="dayhead" data-newon="${date}" aria-label="Add entry on ${fmtDay(date)}"><span class="num">${String(d.getDate()).padStart(2, '0')}</span><span class="wd ${wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''}">${d.toLocaleDateString('en-GB', { weekday: 'short' })}</span><small class="muted">${date.slice(5, 7)}.${date.slice(0, 4)}</small><span class="spacer"></span><span class="inc">${money(t.income)}</span><span class="exp">${money(t.expense)}</span>${t.saved ? `<span class="sav">${money(t.saved)}</span>` : ''}<span class="plus">＋</span></button>${items.map((x) => txRow(x)).join('')}</div>`;
    }).join('');
  }

  /* ================= Transactions ================= */
  const filtered = () => view.filter.accountId || view.filter.categoryId;
  const passes = (t) => (!view.filter.accountId || t.accountId === view.filter.accountId || t.toAccountId === view.filter.accountId)
    && (!view.filter.categoryId || t.categoryId === view.filter.categoryId);

  function calendarBody() {
    const all = data.tx.filter(passes);
    const start = S.parseDate(view.month + '-01'); start.setDate(1 - start.getDay());
    let cells = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<div class="h ${i === 0 ? 'exp' : i === 6 ? 'inc' : ''}">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const date = S.ymd(d), outside = S.monthKey(date) !== view.month;
      const x = S.totals(all.filter((y) => y.date === date));
      cells += `<button data-day="${date}" class="${outside ? 'outside' : ''} ${date === S.today() ? 'today' : ''} ${d.getDay() === 0 ? 'sunday' : ''}"><b>${d.getDate() === 1 ? '1.' + (d.getMonth() + 1) : d.getDate()}</b><span class="vals">${x.income ? `<span class="inc">${num(x.income)}</span>` : ''}${x.expense ? `<span class="exp">${num(x.expense)}</span>` : ''}${x.income && x.expense ? `<span>${num(x.total)}</span>` : ''}</span></button>`;
    }
    return `<div class="cal">${cells}</div>`;
  }

  function totalBody(list) {
    const t = S.totals(list), budget = data.budgets.total || 0;
    const isCard = (id) => acc(id).group === 'Card';
    const sum = (fn) => list.filter(fn).reduce((a, x) => a + x.amount, 0);
    const prev = S.totals(S.inMonth(data, S.addMonths(view.month, -1)).filter(passes)).expense;
    const d = (day) => `${day}.${view.month.slice(5)}.${view.month.slice(2, 4)}`;
    const line = (name, hint, value) => `<div class="line"><span>${name} <em>(${hint})</em></span><b>${value}</b></div>`;
    return `<div class="card"><div class="head"><h3>${Ic.svg('file')} Budget</h3><button class="chip" data-act="budget">Budget Setting ›</button></div>${budget ? meterRow('Total budget', t.expense, budget) : ''}</div>
      <div class="card"><div class="head"><h3>${Ic.svg('wallet')} Accounts</h3><small class="muted">${d('01')} ~ ${d(S.daysInMonth(view.month))}</small></div>
        <div class="box">
          ${line('Compared Expenses', 'Last month', prev ? Math.round(t.expense / prev * 100) + '%' : '—')}
          ${line('Expenses', 'Cash, Accounts', money(sum((x) => x.type === 'expense' && !isCard(x.accountId))))}
          ${line('Expenses', 'Card', money(sum((x) => x.type === 'expense' && isCard(x.accountId))))}
          ${line('Transfer', 'Cash, Accounts →', money(sum((x) => x.type === 'transfer' && !isCard(x.accountId))))}
        </div>
        <button class="box wide" data-act="excel">${Ic.svg('table')} Export data to Excel</button>
        <button class="box wide" data-act="reports">${Ic.svg('file')} Reports &amp; downloads</button>
      </div>`;
  }

  function noteBody(list) {
    const groups = new Map();
    for (const t of list) {
      if (t.type === 'transfer') continue;
      const key = t.type + '|' + (t.note || '').toLowerCase();
      const g = groups.get(key) || { type: t.type, note: t.note, count: 0, amount: 0 };
      g.count++; g.amount += t.amount; groups.set(key, g);
    }
    const rows = [...groups.values()].sort((a, b) => b.amount - a.amount);
    return rows.length ? `<div class="card"><h2>Note · count · amount</h2>${rows.map((g) => `<div class="row"><span class="grow">${g.note ? esc(g.note) : '<span class="muted">(no note)</span>'}</span><span class="muted">${g.count}</span><span class="amt ${g.type === 'income' ? 'inc' : 'exp'}" style="min-width:110px">${money(g.amount)}</span></div>`).join('')}</div>` : empty('No data available.');
  }

  function transScreen() {
    const list = S.inMonth(data, view.month).filter(passes), t = S.totals(list), sub = view.sub.trans;
    const header = `<div class="bar">${monthNav()}${iconBtn('bookmarks', 'star', 'Bookmarks')}${iconBtn('search', 'search', 'Search')}${iconBtn('filter', 'filter', 'Filter')}</div>`
      + tabs('trans', [['daily', 'Daily'], ['calendar', 'Calendar'], ['monthly', 'Monthly'], ['total', 'Total'], ['note', 'Note']])
      + `<div class="summary tiles4"><div class="t inc"><span>Earned</span><b>${num(t.income)}</b></div><div class="t exp"><span>Spent</span><b>${num(t.expense)}</b></div><div class="t sav"><span>Saved</span><b>${num(t.saved)}</b></div><div class="t left"><span>Left</span><b>${num(t.left)}</b></div></div>`
      + (data.drafts.length ? `<button class="banner review" data-act="drafts">${data.drafts.length} captured transaction${data.drafts.length > 1 ? 's' : ''} to review ›</button>` : '')
      + (filtered() ? '<button class="banner" data-act="clearFilter">Filter is on — tap to clear ' + Ic.svg('close') + '</button>' : '');

    let body = '';
    if (sub === 'daily') {
      body = recapBanner() + miniStrip() + jarsStrip() + (list.length ? dayGroups(list) : empty('No transactions this month.<br>Tap + to add one.'));
    } else if (sub === 'calendar') {
      body = calendarBody();
    } else if (sub === 'monthly') {
      const year = view.month.slice(0, 4);
      let rows = '';
      for (let m = 12; m >= 1; m--) {
        const mk = year + '-' + String(m).padStart(2, '0'), x = S.totals(S.inMonth(data, mk).filter(passes));
        if (!x.income && !x.expense) continue;
        rows += `<button class="row" data-month="${mk}"><span class="grow">${fmtMonth(mk, { month: 'short' })}</span><span class="amt inc">${money(x.income)}</span><span class="amt exp" style="min-width:104px">${money(x.expense)}<small>${money(x.total)}</small></span></button>`;
      }
      body = rows ? `<div class="card"><h2>${year}</h2>${rows}</div>` : empty(`Nothing recorded in ${year}.`);
    } else if (sub === 'total') {
      body = totalBody(list);
    } else {
      body = noteBody(list);
    }
    return [header, body];
  }

  /* ================= Stats, budget, insights ================= */
  // Solid pie with curved leader lines, as in Money Manager: each line leaves its slice outwards and
  // levels off into its label. Labels follow the curve of the pie and are spread so they do not overlap.
  const labelRuler = document.createElement('canvas').getContext('2d');
  function pie(items, type) {
    const cx = 188, cy = 140, r = 82, ring = 106, gap = 29;
    const pt = (a, rad) => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
    const xy = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    let at = 0;
    const slices = items.map((it, i) => {
      const a0 = at * 2 * Math.PI, a1 = (at + it.share) * 2 * Math.PI;
      at += it.share;
      const color = COLORS[i % COLORS.length];
      const mid = (a0 + a1) / 2;
      const c = cat(type, it.categoryId);
      const full = it.share > 0.9999;
      const attrs = `class="slice" fill="${color}" tabindex="0" role="button" data-slice="${i}" data-dx="${full ? 0 : (Math.sin(mid) * 11).toFixed(1)}" data-dy="${full ? 0 : (-Math.cos(mid) * 11).toFixed(1)}" data-name="${esc(c.name)}" data-pct="${(it.share * 100).toFixed(1)}%" data-money="${esc(money(it.amount))}" aria-label="${esc(c.name)} ${(it.share * 100).toFixed(1)}% ${esc(money(it.amount))}"`;
      const shape = full ? `<circle ${attrs} cx="${cx}" cy="${cy}" r="${r}"/>`
        : `<path ${attrs} d="M${cx} ${cy}L${pt(a0, r)}A${r} ${r} 0 ${it.share > 0.5 ? 1 : 0} 1 ${pt(a1, r)}Z"/>`;
      // the side of the pie: the same slice, darker and a little lower, so it reads as a solid disc
      const side = full ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>` : `<path d="M${cx} ${cy}L${pt(a0, r)}A${r} ${r} 0 ${it.share > 0.5 ? 1 : 0} 1 ${pt(a1, r)}Z" fill="${color}"/>`;
      return { shape, side, mid, ly: pt(mid, ring)[1], right: Math.sin(mid) >= 0, color, it, c };
    });
    labelRuler.font = `600 11px ${getComputedStyle(document.body).fontFamily}`;
    let labels = '';
    for (const right of [true, false]) {
      const side = slices.filter((p) => p.right === right && p.it.share >= 0.005).sort((a, b) => a.ly - b.ly).slice(0, 9);
      side.forEach((p, i) => { p.ly = Math.max(p.ly, i ? side[i - 1].ly + gap : 16); });
      for (let i = side.length - 1, max = 262; i >= 0; i--) { side[i].ly = Math.min(side[i].ly, max); max = side[i].ly - gap; }
      const dir = right ? 1 : -1;
      for (const p of side) {
        const name = Ic.text(p.c.icon) + (p.c.name.length > 10 ? p.c.name.slice(0, 9) + '…' : p.c.name);
        const pct = `${(p.it.share * 100).toFixed(1)} %`;
        const width = Math.max(labelRuler.measureText(name).width, labelRuler.measureText(pct).width);
        // where the line ends: just outside the pie at this height
        const end = cx + dir * Math.max(16, Math.sqrt(Math.max(0, ring * ring - (p.ly - cy) ** 2)));
        const x = right ? Math.min(end + 5, 374 - width) : Math.max(end - 5 - width, 2);
        labels += `<path d="M${xy(pt(p.mid, r - 1))}C${xy(pt(p.mid, r + 24))} ${xy([end - dir * 16, p.ly])} ${xy([end, p.ly])}" fill="none" stroke="${p.color}" stroke-width="1.2" stroke-linecap="round"/>`
          + `<text x="${x.toFixed(1)}" y="${(p.ly - 1).toFixed(1)}">${esc(name)}<tspan x="${x.toFixed(1)}" dy="13">${pct}</tspan></text>`;
      }
    }
    return `<div class="chart"><svg viewBox="0 0 376 282" aria-label="Share by category"><g class="labels">${labels}</g><g class="pie-side" transform="translate(0 11)" aria-hidden="true">${slices.map((p) => p.side).join('')}</g>${slices.map((p) => p.shape).join('')}</svg><div class="tip" hidden></div></div>`;
  }

  // Mouse: hovering pops a slice out. Touch: tap to pop out, tap again (or elsewhere) to put it back.
  function wirePie() {
    const chart = $('#main .chart');
    if (!chart) return;
    const tip = $('.tip', chart), slices = chart.querySelectorAll('.slice');
    let active = null;
    const show = (slice) => {
      active = slice;
      slices.forEach((el) => {
        const on = el === slice;
        el.style.transform = on ? `translate(${el.dataset.dx}px, ${el.dataset.dy}px)` : '';
        el.classList.toggle('on', on);
        el.classList.toggle('dim', !!slice && !on);
      });
      tip.hidden = !slice;
      if (slice) tip.innerHTML = `<i style="background:${slice.getAttribute('fill')}"></i><span>${esc(slice.dataset.name)}</span><b>${slice.dataset.pct}</b><b>${esc(slice.dataset.money)}</b>`;
    };
    slices.forEach((el) => {
      el.onpointerenter = (e) => { if (e.pointerType === 'mouse') show(el); };
      el.onpointerleave = (e) => { if (e.pointerType === 'mouse') show(null); };
      el.onclick = (e) => { e.stopPropagation(); show(e.pointerType !== 'mouse' && active === el ? null : el); };
      el.onfocus = () => { if (el.matches(':focus-visible')) show(el); };
    });
    chart.onclick = () => show(null);
  }

  function meterRow(label, spent, budget, key) {
    const pct = budget ? Math.round(spent / budget * 100) : 0, left = budget - spent;
    const tag = key ? 'button' : 'div';
    return `<${tag} class="row" ${key ? `data-budget="${key}"` : ''}><span class="grow">${label}<div class="meter"><i class="${left < 0 ? 'over' : ''}" style="width:${Math.min(pct, 100)}%"></i></div><small>${money(spent)} of ${money(budget)} · ${pct}%</small></span><span class="amt ${left < 0 ? 'exp' : 'ok'}">${money(Math.abs(left))}<small>${left < 0 ? 'over' : 'left'}</small></span></${tag}>`;
  }

  const dashboardButtons = '<div class="actions"><button class="btn alt" data-act="imageSave">' + Ic.svg('download') + ' Save image</button><button class="btn alt" data-act="imageShare">' + Ic.svg('share') + ' Share image</button></div>';

  /* ---- Stats: many ways to look at the same money ---- */
  const CHARTS = [['pie', 'Pie', true], ['bars', 'Bars', true], ['treemap', 'Blocks', true], ['trend', 'Trend', false], ['stacked', 'Stacked', true], ['columns', 'In vs out', false], ['heat', 'Calendar', false]];
  const CHART_ICONS = { pie: 'M12 3a9 9 0 1 0 9 9h-9z M15 3.5a9 9 0 0 1 5.5 5.5H15z', bars: 'M4 6h16 M4 12h11 M4 18h7', treemap: 'M4 4h9v16H4z M16 4h4v8h-4z M16 15h4v5h-4z', trend: 'M3 17l6-6 4 4 8-9 M15 6h6v6', stacked: 'M5 20v-6h4v6z M5 14v-4h4v4 M15 20V10h4v10z M15 10V4h4v6', columns: 'M7 20V5 M12 20v-7 M17 20v-11', heat: 'M4 5h16v15H4z M4 10h16 M9 3v4 M15 3v4' };
  const GROUPS = [['category', 'Category'], ['account', 'Account'], ['weekday', 'Weekday'], ['month', 'Month'], ['note', 'Note / place']];
  const FULLDAY = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  const gname = (type) => (key, by) => {
    if (by === 'category') { const c = cat(type, key); return Ic.text(c.icon) + c.name; }
    if (by === 'account') return acc(key).name;
    if (by === 'weekday') return FULLDAY[Number(key)];
    if (by === 'month') return fmtMonth(key);
    return key;
  };
  const vizTools = () => Ch.make({ esc, money, compact, colors: COLORS });
  /** The rows the current Stats view is built from: this period, this type, after the filters. */
  function vzRows(range, type) {
    const all = S.inRange(data, range.from, range.to), rows = all.filter((t) => t.type === type);
    if (type === 'expense' && data.settings.showSaved) for (const t of all) if (t.type === 'save') rows.push(Object.assign({}, t, { type: 'expense', categoryId: '~jar:' + t.goalId }));
    return Ch.applyFilters(rows, view.vz.f);
  }
  // Chart rows can be stand-ins for savings; lists always show the real entries.
  const realTx = (rows) => rows.map((r) => data.tx.find((t) => t.id === r.id) || r);

  function statsScreen() {
    const range = periodRange(), list = S.inRange(data, range.from, range.to), t = S.totals(list);
    if (view.insights) return [`<div class="bar">${monthNav()}<button class="chip" data-act="insights">‹ Stats</button></div>`, insightsBody() + dashboardButtons];
    const type = view.statType, vz = view.vz, rows = vzRows(range, type), nf = Ch.activeFilters(vz.f);
    const header = `<div class="bar">${monthNav()}<button class="chip" data-act="insights">Insights</button><select id="period" class="chip" aria-label="Period">${[['period', 'Period'], ['monthly', 'Monthly'], ['annually', 'Annually']].map(([v, n]) => `<option value="${v}" ${view.period === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`
      + `<div class="tabs"><button data-type="income" class="${type === 'income' ? 'on' : ''}">Income ${money(t.income)}</button><button data-type="expense" class="${type === 'expense' ? 'on' : ''}">Expenses ${money(t.expense)}</button></div>`;
    const cur = CHARTS.find((c) => c[0] === vz.chart) || CHARTS[0];
    const tools = `<div class="vzbar"><div class="vzchips" role="tablist" aria-label="Chart type">${CHARTS.map(([id, name]) => `<button role="tab" aria-selected="${vz.chart === id}" class="chip ${vz.chart === id ? 'on' : ''}" data-vzchart="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${CHART_ICONS[id]}"/></svg><span>${name}</span></button>`).join('')}</div>
      <div class="vzcfg">${cur[2] ? `<label class="vzgrp"><span>Group by</span><select id="vzgroup" aria-label="Group by">${GROUPS.map(([v, n]) => `<option value="${v}" ${vz.group === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
      ${vz.chart === 'trend' ? `<button class="chip ${vz.cum ? 'on' : ''}" data-act="vzcum" aria-pressed="${vz.cum}">Running total</button>` : ''}
      ${type === 'expense' ? `<button class="chip ${data.settings.showSaved ? 'on' : ''}" data-act="vzsaved" aria-pressed="${!!data.settings.showSaved}">＋ Savings</button>` : ''}
      <button class="chip ${nf ? 'on' : ''}" data-act="vzfilter">Filters${nf ? ' · ' + nf : ''}</button>${nf ? '<button class="chip" data-act="vzreset" aria-label="Clear filters">Clear ' + Ic.svg('close') + '</button>' : ''}</div></div>`;
    if (!rows.length && !(vz.chart === 'columns')) return [header, tools + empty(nf ? 'Nothing matches these filters.' : 'No data available.', nf ? '<br><button class="btn alt" data-act="vzreset">Clear filters</button>' : '')];

    const T = vizTools(), by = vz.group, nameOf = gname(type);
    const items = Ch.group(rows, by, nameOf), total = rows.reduce((a, x) => a + x.amount, 0);
    const gAttr = (it) => `data-gkey="${esc(it.key)}"`;
    const bs = Ch.buckets(range.from, range.to);
    let chart = '', listBelow = true;
    if (vz.chart === 'pie') {
      if (by === 'category') chart = pie(S.byCategory(rows, type), type); else chart = T.donut(items, [money(total), type === 'income' ? 'earned' : 'spent']);
    } else if (vz.chart === 'bars') { chart = T.bars(items, gAttr); listBelow = false; }
    else if (vz.chart === 'treemap') chart = T.treemap(items, gAttr);
    else if (vz.chart === 'trend') { chart = T.trend(Ch.fill(rows, bs, (x) => x.amount), type === 'income' ? 'var(--income)' : 'var(--expense)', vz.cum); listBelow = false; }
    else if (vz.chart === 'columns') {
      const f = vz.f, all = S.inRange(data, range.from, range.to);
      chart = T.columns(Ch.fill(Ch.applyFilters(all.filter((x) => x.type === 'income'), f), bs, (x) => x.amount), Ch.fill(Ch.applyFilters(all.filter((x) => x.type === 'expense'), f), bs, (x) => x.amount)); listBelow = false;
    } else if (vz.chart === 'stacked') {
      const top = items.slice(0, 5).map((g) => g.key), keys = items.length > 5 ? top.concat('__other') : top;
      const cells = new Map(); // bucket index -> key -> amount
      bs.list.forEach((b, i) => cells.set(i, new Map()));
      for (const x of rows) { const i = bs.list.findIndex((b) => x.date >= b.from && x.date <= b.to); if (i < 0) continue; let k = Ch.keyOf(x, by); if (!top.includes(k)) k = '__other'; const m = cells.get(i); m.set(k, (m.get(k) || 0) + x.amount); }
      chart = T.stacked(bs.list, keys, (b, k) => (cells.get(bs.list.indexOf(b)).get(k) || 0), (k) => (k === '__other' ? 'Everything else' : nameOf(k, by))); listBelow = false;
    } else if (vz.chart === 'heat') {
      const byDay = new Map(); for (const x of rows) byDay.set(x.date, (byDay.get(x.date) || 0) + x.amount);
      chart = T.heat(byDay, range.from, range.to); listBelow = false;
    }
    // a one-line summary under time-based charts
    let summary = '';
    if (!listBelow && vz.chart !== 'bars') {
      const days = Math.max(1, Math.round((S.parseDate(range.to) - S.parseDate(range.from)) / 864e5) + 1), peak = Ch.fill(rows, bs, (x) => x.amount).sort((a, b) => b.v - a.v)[0];
      summary = `<div class="vz-sum"><div><span>Total</span><b>${money(total)}</b></div><div><span>Per day</span><b>${money(Math.round(total / days))}</b></div>${peak && peak.v ? `<div><span>Busiest</span><b>${esc(peak.label)}</b></div>` : ''}</div>`;
    }
    const rowsHtml = listBelow ? `<div class="card">${items.map((it, i) => `<button class="row" ${by === 'category' ? `data-cat="${esc(it.key)}"` : `data-gkey="${esc(it.key)}"`}><span class="pct" style="background:${COLORS[i % COLORS.length]}">${Math.round(it.share * 100)}%</span><span class="grow">${esc(it.label)}<small>${it.count} entr${it.count === 1 ? 'y' : 'ies'}</small></span><span class="amt">${money(it.amount)}</span></button>`).join('')}</div>` : '';
    return [header, tools + `<div class="vz">${chart}<div class="vz-tip" hidden></div></div>${summary}${rowsHtml}${dashboardButtons}`];
  }

  function wireViz() {
    const box = $('#main .vz');
    if (!box) return;
    const tipEl = $('.vz-tip', box);
    const show = (el) => {
      if (!el) { tipEl.hidden = true; return; }
      const link = el.dataset.gkey || el.dataset.key ? ' <button class="vz-go" data-vzgo>See entries ›</button>' : '';
      tipEl.innerHTML = `<b>${esc(el.dataset.tip)}</b> <span>${esc(el.dataset.val)}${el.dataset.extra ? ' · ' + esc(el.dataset.extra) : ''}</span>${link}`;
      tipEl.hidden = false;
      const go = $('[data-vzgo]', tipEl); if (go) go.onclick = (e) => { e.stopPropagation(); drillGroup(el.dataset.gkey || el.dataset.key); };
    };
    box.querySelectorAll('[data-tip]').forEach((el) => {
      el.addEventListener('click', (e) => { if (el.classList.contains('vz-row')) return; e.stopPropagation(); show(el); });
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(el); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(el); } });
    });
    box.querySelectorAll('.vz-row').forEach((el) => { el.onclick = () => drillGroup(el.dataset.gkey); });
  }
  function drillGroup(key) {
    const range = periodRange(), type = view.statType, by = view.vz.group;
    if (key === '__other') return;
    listSheet(gname(type)(key, by), realTx(Ch.rowsOf(vzRows(range, type), by, key)));
  }

  function vzFilterSheet() {
    const f = view.vz.f, type = view.statType, cats = data.categories[type] || [];
    const box = (name, id, text, on) => `<label class="opt"><input type="checkbox" name="${name}" value="${esc(id)}" ${on ? 'checked' : ''}> ${text}</label>`;
    openSheet('Filters', `<form novalidate>
      <div class="card"><h2>${type === 'income' ? 'Income' : 'Expense'} categories</h2><div class="optlist">${cats.map((c) => box('cats', c.id, label(c), f.cats.includes(c.id))).join('')}</div></div>
      <div class="card"><h2>Accounts</h2><div class="optlist">${data.accounts.map((a) => box('accts', a.id, esc(a.name), f.accts.includes(a.id))).join('')}</div></div>
      <div class="card"><h2>Amount and words</h2>${field('At least', amountInput('min', f.min))}${field('At most', amountInput('max', f.max))}${field('Note contains', input('q', f.q, 'maxlength="40" autocomplete="off" placeholder="e.g. coffee"'))}</div>
      <p class="note">Leave a section empty to include everything in it. Filters stay on while you switch charts.</p>
      <div class="actions"><button type="button" class="btn alt" data-clear>Clear all</button><button type="submit" class="btn">Show</button></div></form>`, (el) => {
      const form = $('form', el);
      form.onsubmit = (e) => {
        e.preventDefault();
        const pick = (n) => [...form.querySelectorAll(`input[name="${n}"]:checked`)].map((i) => i.value);
        const min = val(form, 'min') ? toMinor(val(form, 'min')) : 0, max = val(form, 'max') ? toMinor(val(form, 'max')) : 0;
        if (Number.isNaN(min) || Number.isNaN(max)) return toast('Amounts must be numbers');
        if (max && min > max) return toast('The lowest amount is above the highest');
        view.vz.f = { cats: pick('cats'), accts: pick('accts'), min, max, q: val(form, 'q') };
        closeSheet(); render();
      };
      $('[data-clear]', el).onclick = () => { view.vz.f = { cats: [], accts: [], min: 0, max: 0, q: '' }; closeSheet(); render(); };
    });
  }

  function budgetSheet() {
    const list = S.inMonth(data, view.month), t = S.totals(list);
    const spent = new Map(S.byCategory(list, 'expense').map((c) => [c.categoryId, c.amount]));
    const total = data.budgets.total || 0;
    const set = data.categories.expense.filter((c) => data.budgets[c.id]);
    const unset = data.categories.expense.filter((c) => !data.budgets[c.id]);
    let body = `<div class="card"><h2>${fmtMonth(view.month)}</h2>${total ? meterRow('Total', t.expense, total, 'total') : '<button class="row" data-budget="total"><span class="grow">Set a total monthly budget</span><span class="muted">›</span></button>'}</div>`;
    if (set.length) body += `<div class="card"><h2>By category</h2>${set.map((c) => meterRow(label(c), spent.get(c.id) || 0, data.budgets[c.id], c.id)).join('')}</div>`;
    body += `<div class="card"><h2>Add a category budget</h2>${unset.map((c) => `<button class="row" data-budget="${c.id}"><span class="grow">${label(c)}</span><span class="muted">${money(spent.get(c.id) || 0)} spent ›</span></button>`).join('')}</div>`;
    openSheet('Budget Setting', body, (el) => {
      el.querySelectorAll('[data-budget]').forEach((b) => { b.onclick = () => budgetForm(b.dataset.budget); });
    });
  }

  function insightFlags(x) {
    const c0 = x.cuttable[0];
    const flags = [];
    const budget = data.budgets.total;
    if (budget && x.totals.expense > budget) flags.push(['alert', `You are ${money(x.totals.expense - budget)} over your monthly budget.`]);
    else if (budget && x.isCurrent && x.forecast > budget) flags.push(['alert', `At this pace you may exceed your budget by about ${money(x.forecast - budget)}.`]);
    for (const c of x.rising) flags.push(['trend', `${cat('expense', c.categoryId).name} is up ${money(c.change)} from last month.`]);
    if (c0) flags.push(['search', `${cat('expense', c0.categoryId).name} is your biggest flexible cost at ${money(c0.amount)}. Cutting it by 10% saves ${money(Math.round(c0.amount * 0.1))} a month.`]);
    if (x.setAside) flags.push(['piggy', `${money(x.setAside)} went to savings and investments this month.`]);
    return flags;
  }

  function periodInsightsBody() {
    const r = periodRange(), x = S.rangeInsights(data, r.from, r.to);
    if (!x.totals.expense && !x.totals.income) return empty('No transactions between these dates.');
    const tile = (label, value, cls) => `<div class="tile"><span>${label}</span><b class="${cls || ''}">${value}</b></div>`;
    const diff = x.previous.expense ? x.totals.expense - x.previous.expense : null;
    let out = `<div class="tiles">${tile('Spent', money(x.totals.expense), 'exp')}${tile('Earned', money(x.totals.income), 'inc')}${tile('Savings rate', x.savingsRate == null ? '—' : Math.round(x.savingsRate * 100) + '%', x.savingsRate < 0 ? 'exp' : 'ok')}${tile('Average per day', money(x.perDay))}${tile('Days', String(x.days))}${tile('Vs the ' + x.days + ' days before', diff == null ? '—' : (diff > 0 ? '+' : '−') + money(Math.abs(diff)), diff > 0 ? 'exp' : 'ok')}</div>`;
    const flags = [];
    for (const c of x.rising) flags.push(['trend', `${cat('expense', c.categoryId).name} is up ${money(c.change)} on the ${x.days} days before.`]);
    const c0 = x.cuttable[0];
    if (c0) flags.push(['search', `${cat('expense', c0.categoryId).name} is your biggest flexible cost here at ${money(c0.amount)}. Cutting it by 10% saves ${money(Math.round(c0.amount * 0.1))}.`]);
    if (x.setAside) flags.push(['piggy', `${money(x.setAside)} went to savings and investments in this period.`]);
    if (flags.length) out += `<div class="card"><h2>What stands out</h2>${flags.map(([i, m]) => `<div class="row"><span class="emoji">${Ic.svg(i)}</span><span class="grow">${esc(m)}</span></div>`).join('')}</div>`;
    const max = Math.max(1, ...x.series.map((m) => Math.max(m.income, m.expense))), fmt = (d) => S.parseDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    out += `<div class="card"><h2>${x.step === 1 ? 'Day by day' : x.step === 7 ? 'Week by week' : 'Every 30 days'}</h2><div class="bars">${x.series.map((m) => `<div title="${fmt(m.from)}: in ${money(m.income)}, out ${money(m.expense)}"><i style="height:${m.income / max * 100}%;background:var(--income)"></i><i style="height:${m.expense / max * 100}%;background:var(--expense)"></i><span>${x.series.length <= 12 ? fmt(m.from) : ''}</span></div>`).join('')}</div></div>`;
    if (x.biggest.length) out += `<div class="card"><h2>Biggest expenses</h2>${x.biggest.map((b) => txRow(b, true)).join('')}</div>`;
    return out;
  }

  function insightsBody() {
    if (view.tab === 'stats' && view.period === 'period') return periodInsightsBody();
    const x = S.insights(data, view.month);
    if (!x.totals.expense && !x.totals.income) return empty('Add some transactions to see your analysis.');
    const diff = x.previous.expense ? x.totals.expense - x.previous.expense : null;
    const tile = (label, value, cls) => `<div class="tile"><span>${label}</span><b class="${cls || ''}">${value}</b></div>`;
    let out = `<div class="tiles">${tile('Spent', money(x.totals.expense), 'exp')}${tile('Savings rate', x.savingsRate == null ? '—' : Math.round(x.savingsRate * 100) + '%', x.savingsRate < 0 ? 'exp' : 'ok')}${tile('Average per day', money(x.perDay))}${tile(x.isCurrent ? 'Likely month total' : 'Month total', money(x.forecast))}${tile('vs last month', diff == null ? '—' : (diff > 0 ? '▲ ' : '▼ ') + money(Math.abs(diff)), diff > 0 ? 'exp' : 'ok')}${tile('Bills per month', money(x.recurringMonthly))}</div>`;

    const flags = insightFlags(x);
    if (flags.length) out += `<div class="card"><h2>What stands out</h2>${flags.map(([i, m]) => `<div class="row"><span class="emoji">${Ic.svg(i)}</span><span class="grow">${esc(m)}</span></div>`).join('')}</div>`;

    const tr = S.trend(data, view.month, 6), max = Math.max(1, ...tr.map((m) => Math.max(m.income, m.expense)));
    out += `<div class="card"><h2>Last 6 months</h2><div class="bars">${tr.map((m) => `<div title="${fmtMonth(m.month)}: in ${money(m.income)}, out ${money(m.expense)}"><i style="height:${m.income / max * 100}%;background:var(--income)"></i><i style="height:${m.expense / max * 100}%;background:var(--expense)"></i><span>${fmtMonth(m.month, { month: 'short' })}</span></div>`).join('')}</div><div class="legend"><span class="inc">■ Income</span><span class="exp">■ Expenses</span></div></div>`;
    if (x.biggest.length) out += `<div class="card"><h2>Biggest expenses</h2>${x.biggest.map((b) => txRow(b, true)).join('')}</div>`;
    if (x.isCurrent) out += '<p class="note">The month total is an estimate: spending so far, plus what you usually spend in the rest of the month (or your daily rate if there is no earlier month).</p>';
    return out;
  }

  /* ================= Accounts ================= */
  function accountsScreen() {
    const bal = S.balances(data);
    let assets = 0, debts = 0;
    Object.values(bal).forEach((v) => { if (v >= 0) assets += v; else debts -= v; });
    const header = '<div class="bar"><h1>Accounts</h1></div>' + summary([['Assets', assets, 'inc'], ['Liabilities', debts, 'exp'], ['Total', assets - debts]]);
    const groups = [...new Set(data.accounts.map((a) => a.group))];
    const body = groups.map((g) => `<div class="card"><h2>${esc(g)}</h2>${data.accounts.filter((a) => a.group === g).map((a) => `<button class="row" data-account="${a.id}"><span class="grow">${esc(a.name)}</span><span class="amt ${bal[a.id] < 0 ? 'exp' : 'inc'}">${money(bal[a.id])}</span></button>`).join('')}</div>`).join('') + '<p class="note">Tap an account to edit it. Tap + to add a new one.</p>';
    return [header, body];
  }

  /* ================= Planner: bills and tasks ================= */
  function dueLabel(date) {
    if (!date) return ['No date', 'muted'];
    const days = Math.round((S.parseDate(date) - S.parseDate(S.today())) / 86400000);
    if (days < 0) return [`Overdue by ${-days} day${days < -1 ? 's' : ''}`, 'exp'];
    if (days === 0) return ['Due today', 'warn'];
    if (days <= 3) return [`Due in ${days} day${days > 1 ? 's' : ''}`, 'warn'];
    return [fmtDay(date), 'muted'];
  }

  function plannerScreen() {
    const sub = view.sub.planner;
    const header = '<div class="bar"><h1>Planner</h1></div>' + tabs('planner', [['bills', 'Bills & subscriptions'], ['tasks', 'Tasks']]);
    let body;
    if (sub === 'bills') {
      const open = data.bills.filter((b) => !b.done).sort((a, b) => a.due.localeCompare(b.due));
      body = open.length ? `<div class="card">${open.map((b) => {
        const [due, cls] = dueLabel(b.due);
        return `<div class="row"><span class="emoji">${Ic.of(cat('expense', b.categoryId).icon, 'card')}</span><button class="grow" style="text-align:left" data-bill="${b.id}">${esc(b.name)} · ${money(b.amount)}<small class="${cls}">${due} · ${b.repeat === 'none' ? 'one time' : esc(b.repeat)}</small></button><button class="pay" data-pay="${b.id}">Paid</button>${rowTools('bill', b.id, b.name)}</div>`;
      }).join('')}</div><p class="note">“Paid” records the expense and moves the bill to its next date. The app does not send money.</p>` : empty('No bills yet.<br>Tap + to add rent, EMIs, recharges or app subscriptions.');
    } else {
      const tasks = [...data.tasks].sort((a, b) => (a.done - b.done) || (a.due || '9999').localeCompare(b.due || '9999'));
      body = tasks.length ? `<div class="card">${tasks.map((k) => {
        const [due, cls] = dueLabel(k.due);
        return `<div class="row ${k.done ? 'done' : ''}"><button class="check ${k.done ? 'on' : ''}" data-toggle="${k.id}" aria-label="Toggle done">${k.done ? Ic.svg('check') : ''}</button><button class="grow" style="text-align:left" data-task="${k.id}">${esc(k.title)}<small class="${k.done ? '' : cls}">${k.done ? 'Done' : due}</small></button>${rowTools('task', k.id, k.title)}</div>`;
      }).join('')}</div>${tasks.some((k) => k.done) ? '<div class="actions"><button class="btn alt" data-act="clearDone">Clear completed tasks</button></div>' : ''}` : empty('No tasks yet. Tap + to add one.');
    }
    return [header, body];
  }

  /* ================= More ================= */
  // The share edition of the Android app has no notification access at all.
  const canCapture = () => !(window.Android && window.Android.captureSupported && !window.Android.captureSupported());
  function moreScreen() {
    const row = (act, icon, title, hint) => `<button class="row" data-act="${act}"><span class="emoji">${icon === 'coin' ? '<i class="coin big" aria-hidden="true"></i>' : Ic.svg(icon)}</span><span class="grow">${title}<small>${hint}</small></span></button>`;
    return ['<div class="bar"><h1>More</h1></div>', `
      <div class="card"><h2>Settings</h2>
        ${row('catExpense', 'list', 'Categories & accounts', 'Expense, income and accounts')}
        ${row('currency', 'cash', 'Currency symbol', esc(data.settings.currency))}
        ${row('pin', 'lock', 'App lock PIN', data.settings.pin ? 'On' : 'Off')}
        ${data.settings.pin ? row('lockwhen', 'clock', 'Lock when I leave', LOCK_CHOICES.find(([v]) => v === (data.settings.lockAfter || 0))[1]) : ''}
        <button class="row" data-act="lucy" role="switch" aria-checked="${data.settings.lucy !== false}"><span class="emoji">${Ic.svg('bot')}</span><span class="grow">Bot in the corner<small>${data.settings.lucy === false ? 'Hidden' : esc(botById(data.game.active).name) + ' is on screen'}</small></span><span class="switch" aria-hidden="true"></span></button>
        ${row('heroes', 'coin', 'Bots & coins', `${data.game.coins} coins · ${data.game.owned.length} of ${Gm.ROSTER.length} bots`)}
        ${row('treasury', 'chest', 'Treasure box', money(Gm.boxBalance(data.game)) + ' to spend guilt free')}
      </div>
      <div class="card"><h2>Progress</h2>
        ${row('recap', 'film', 'Monthly recap', 'Your month as a story, ready on the last evening')}
        ${row('rewards', 'trophy', 'Jars & rewards', `Level ${Gm.level(data.game.xp).level} · ${data.goals.length} jar${data.goals.length === 1 ? '' : 's'}, calm streak, coins`)}
      </div>
      <div class="card"><h2>Automation</h2>
        ${row('reminders', 'clock', 'Reminders', 'Nightly check-in, bills and tasks')}
        ${canCapture() ? row('capture', 'bell', 'Auto-capture', 'Create drafts from payment notifications') : ''}
        ${row('drafts', 'inbox', 'To review', `${data.drafts.length} waiting`)}
      </div>
      <div class="card"><h2>Your data</h2>
        ${row('backup', 'disk', 'Back up', 'Save everything to a file')}
        ${row('restore', 'folder', 'Restore', 'Replace data from a backup file')}
        ${row('importx', 'upload', 'Import from Excel', 'Bring entries from .xlsx or CSV')}
        ${row('reports', 'table', 'Reports & downloads', 'Excel, PDF or CSV for any period')}
        ${row('reset', 'trash', 'Erase everything', 'Kept in the recycle bin for 30 days')}
        ${row('bin', 'recycle', 'Recycle bin', S.liveBin(data.bin).length ? S.liveBin(data.bin).length + ' to restore or delete' : 'Empty')}
      </div>
      <p class="note">Your data stays on this device unless you export or share it. The app has no internet access. Uninstalling it deletes the data, so back up regularly.</p>`];
  }

  /* ================= quick add: what happened? ================= */
  const quick = document.createElement('div');
  quick.id = 'quick'; quick.hidden = true;
  quick.innerHTML = '<button class="q income" data-q="income"><b>I earned</b><span>Money came in</span></button><button class="q expense" data-q="expense"><b>I spent</b><span>Money went out</span></button><button class="q save" data-q="save"><b>I saved</b><span>Into a jar</span></button>';
  $('#app').appendChild(quick);
  quick.addEventListener('click', (e) => { if (e.target === quick) toggleQuick(false); });
  function toggleQuick(on) {
    quick.hidden = on === undefined ? !quick.hidden : !on;
    $('#fab').setAttribute('aria-expanded', String(!quick.hidden));
  }

  /* ================= render ================= */
  let liveCtl = null, liveSheet = null;
  const SCREENS = { trans: transScreen, stats: statsScreen, journey: journeyScreen, accounts: accountsScreen, planner: plannerScreen, more: moreScreen };
  const TABS = [['trans', 'Trans.'], ['stats', 'Stats'], ['journey', 'Journey'], ['accounts', 'Accounts'], ['planner', 'Planner'], ['more', 'More']];
  // Swipe left for the next section, right for the one before. Anything that scrolls sideways itself keeps its own swipe.
  (function swipeTabs() {
    const main = $('#main');
    let start = null;
    const ownsSwipe = (el) => {
      for (; el && el !== main; el = el.parentElement) {
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return true;
        if (el.scrollWidth > el.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
      }
      return false;
    };
    main.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      // the outer edges belong to Android's own back gesture
      start = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24 && !ownsSwipe(e.target) ? { x: t.clientX, y: t.clientY, at: Date.now() } : null;
    }, { passive: true });
    main.addEventListener('touchcancel', () => { start = null; }, { passive: true });
    main.addEventListener('touchend', (e) => {
      if (!start) return;
      const t = e.changedTouches[0], dx = t.clientX - start.x, dy = t.clientY - start.y, quick = Date.now() - start.at < 700;
      start = null;
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      const next = TABS[TABS.findIndex(([id]) => id === view.tab) + (dx < 0 ? 1 : -1)];
      if (!next) return;
      view.tab = next[0]; view.jfocus = view.tab === 'journey'; main.scrollTop = 0; render();
      main.classList.remove('in-next', 'in-prev'); void main.offsetWidth; main.classList.add(dx < 0 ? 'in-next' : 'in-prev');
    }, { passive: true });
  })();

  function render() {
    document.documentElement.dataset.tone = Gm.tone(data, S.today()).key;
    document.documentElement.style.setProperty('--coin-sign', JSON.stringify(data.settings.currency));
    document.documentElement.dataset.hero = view.tab;   // each section wears a different hero's colours
    syncHero();
    quick.hidden = true;
    $('#fab').setAttribute('aria-expanded', 'false');
    if (liveCtl) { liveCtl.destroy(); liveCtl = null; }
    roadSpec = null;
    const [header, body] = SCREENS[view.tab]();
    $('#header').innerHTML = header;
    $('#main').innerHTML = body;
    $('#nav').innerHTML = TABS
      .map(([id, name]) => `<button data-tab="${id}" class="${view.tab === id ? 'on' : ''}">${ICONS[id]}${name}</button>`).join('');
    $('#fab').hidden = view.tab === 'more' || view.tab === 'stats' || view.tab === 'journey';
    wirePie();
    wireViz();
    const live = $('[data-live]');
    if (live && window.Mascot) window.Mascot.mount(live, { bot: live.dataset.bot, mood: 'calm' }).then((c) => { if (c && live.isConnected) liveCtl = c; else if (c) c.destroy(); });
    const focus = view.tab === 'journey' && view.jfocus;
    if (focus) view.jfocus = false;
    mountRoad(focus);
    const period = $('#period');
    if (period) period.onchange = () => { view.period = period.value; render(); };
    const vg = $('#vzgroup'); if (vg) vg.onchange = () => { view.vz.group = vg.value; render(); };
    const pf = $('#pfrom'), pt = $('#pto');
    if (pf && pt) {
      const set = () => { if (pf.value && pt.value) { view.from = pf.value; view.to = pt.value; if (view.from > view.to) [view.from, view.to] = [view.to, view.from]; render(); } };
      pf.onchange = set; pt.onchange = set;
    }
  }

  /* ================= Lucy ================= */
  const lucyOn = () => !!window.Mascot && data.settings.lucy !== false;
  // The bot in the corner is the one you chose (Lucy until you unlock more).
  const botById = (id) => Gm.ROSTER.find((b) => b.id === id) || Gm.ROSTER[0];
  function syncHero() {
    if (!window.Mascot) return;
    window.Mascot.set({ bot: data.game.active, on: data.settings.lucy !== false && view.tab !== 'journey' });
  }
  // Cries over money going out, celebrates money coming in. Transfers get no reaction.
  function lucyReact(list) {
    if (!lucyOn()) return;
    const put = list.filter((t) => t.type === 'save').reduce((n, t) => n + t.amount, 0);
    if (put) return window.Mascot.react('income', `Into the jar! +${money(put)}`);
    const type = list.some((t) => t.type === 'income') ? 'income' : 'expense';
    const sum = list.filter((t) => t.type === type).reduce((n, t) => n + t.amount, 0);
    if (!sum) return;
    window.Mascot.react(type, type === 'income' ? `Yay! +${money(sum)}` : `Ouch… −${money(sum)}`);
  }
  const lucyDrafting = (on, type) => { if (window.Mascot) window.Mascot.drafting(on && lucyOn(), type); };

  /* ================= sheets (full screen forms) ================= */
  const sheet = $('#sheet');
  function openSheet(title, html, onMount) {
    hideKeypad();
    delete sheet.dataset.theme;
    sheet.innerHTML = `<div class="inner"><div class="bar"><button class="icon" data-close aria-label="Back">${ICONS.back}</button><h1>${esc(title)}</h1></div>${html}</div>`;
    sheet.hidden = false;
    sheet.scrollTop = 0;
    $('[data-close]', sheet).onclick = closeSheet;
    if (onMount) onMount(sheet);
  }
  function closeSheet() { if (liveSheet) { liveSheet.destroy(); liveSheet = null; } hideKeypad(); delete sheet.dataset.mood; delete sheet.dataset.theme; sheet.hidden = true; sheet.innerHTML = ''; lucyDrafting(false); }

  const field = (label, control) => `<div class="field"><label>${label}</label>${control}</div>`;
  const input = (name, value, attrs) => `<input name="${name}" value="${esc(value)}" ${attrs || ''}>`;
  const amountInput = (name, value, attrs) => input(name, value ? value / 100 : '', 'inputmode="none" data-keypad placeholder="0" autocomplete="off" ' + (attrs || ''));
  const select = (name, options, value) => `<select name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const formButtons = (isEdit, more) => `<div class="actions">${isEdit ? '<button type="button" class="btn alt" data-delete>Delete</button>' : ''}${more || ''}<button type="submit" class="btn">Save</button></div>`;
  const accountOptions = () => data.accounts.map((a) => [a.id, a.name]);
  const val = (form, name) => (form.elements[name] ? form.elements[name].value.trim() : '');


  /* ================= Game: jars, progress, rewards ================= */
  const GLYPH = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.2 1 2 2 2-1-3 0-6 1-8z"/>',
    list: '<path d="M8 6h11M8 12h11M8 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>', rise: '<path d="M4 17l6-6 4 4 6-8M15 7h5v5"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.5 10c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.6-1 1.4-2.5 1.4-2.5.5-2.5 1.5 1 1.6 2.5 1.6 2.5-.6 2.5-1.6"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/>', target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  };
  const glyph = (name) => svg(GLYPH[name] || GLYPH.check);
  const todayStr = () => S.today();
  const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const pctOf = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0);
  const jarLabel = (id) => { const g = data.goals.find((x) => x.id === id); return g ? Ic.of(g.icon, 'jar') + ' ' + esc(g.name) : ''; };
  const openJar = () => data.goals.find((g) => !g.doneAt) || null;

  function celebrate(events) {
    const xp = events.filter((e) => e.type === 'xp').reduce((n, e) => n + e.amount, 0);
    const done = events.filter((e) => e.type === 'challenge').map((e) => 'Done: ' + e.title);
    const items = [];
    for (const e of events) {
      if (e.type === 'coins') items.push({ rank: e.week ? 0 : 1, coins: e.amount, kind: e.week ? 'A whole week' : 'Calm streak', title: `+${e.amount} gold coins`, sub: `${e.days} calm days in a row. ${data.game.coins >= Gm.COINS.unlock ? 'You can unlock a new bot now.' : `${Gm.COINS.unlock - data.game.coins} more coins for the next bot.`}` });
      else if (e.type === 'unlock') items.push({ rank: 0, bot: e.id, kind: 'New bot unlocked', title: `Meet ${e.name}`, sub: botById(e.id).role + '. Now in your corner.' });
      else if (e.type === 'box') items.push({ rank: 0, chest: true, kind: 'Treasure box opened', title: `${money(e.amount)} is yours`, sub: 'Spend it on anything, guilt free. Find the box in your journey.' });
      else if (e.type === 'goal') items.push({ rank: 2, jar: true, kind: 'Jar filled', title: `${e.name} filled`, sub: 'Every milestone reached. Well done.' });
    }
    items.sort((x, y) => x.rank - y.rank);
    const coins = events.filter((e) => e.type === 'coins').reduce((n, e) => n + e.amount, 0);
    const parts = [xp ? `+${xp} XP` : '', coins ? `+${coins} coins` : ''].concat(events.some((e) => e.type === 'calm') ? ['Calm day, nicely done'] : [], done).filter(Boolean);
    if (parts.length) toast(parts.join(' · '), done.length || coins ? 3600 : 2200);
    if (items.length) setTimeout(() => showUnlock(items), lucyOn() ? 1700 : 300);
  }

  const moodLine = () => {
    const m = Gm.mood(data, todayStr());
    if (m.key === 'worried' && m.over) return ['worried', `You are ${money(m.over)} over this month's budget. One lighter day helps. You can still finish well.`];
    if (m.key === 'worried') return ['worried', `Spending is ${m.rise}% above last week. Skip one thing today and it levels out.`];
    if (m.key === 'proud') return ['proud', 'Earning more than you spend, and showing up daily. That is how wealth gets built.'];
    return ['calm', data.tx.length ? 'Open the app daily. A day with no spending is a win too.' : 'Add your first entry, or just open the app daily, to start your streak.'];
  };

  /* The jar: glass that fills with gold as you save, green and complete when the goal is met. */
  function jarHtml(g, big) {
    const saved = S.jarSaved(data, g.id), done = !!g.doneAt, pc = done ? 100 : pctOf(saved, g.target);
    const fill = done ? 100 : saved > 0 ? Math.max(8, pc) : 0;   // any saving shows at least a little liquid
    return `<span class="jar ${done ? 'done' : ''} ${big ? 'big' : ''}" data-c="${esc(g.color || '#ffd34d')}" data-f="${fill}" style="--jc:${esc(g.color || '#ffd34d')};--fill:${fill}%"><span class="jar-lid"></span><span class="jar-glass"><span class="jar-liquid"><i></i><i></i><i></i></span><span class="jar-ico">${Ic.of(g.icon, 'jar')}</span></span></span>`;
  }

  // Every jar on screen is redrawn in 3D: a still picture for the small ones, a living one for the big one.
  // The flat CSS jar stays underneath for phones without WebGL.
  function dressJars() {
    const jars = [...document.querySelectorAll('.jar:not([data-3d])')];
    if (!jars.length || !window.Load3D) return;
    jars.forEach((el) => { el.dataset['3d'] = '1'; });
    window.Load3D.core().then(() => jars.forEach((el) => {
      if (!el.isConnected) return;
      const c = el.dataset.c, f = Number(el.dataset.f) / 100;
      if (el.classList.contains('big')) {
        el.classList.add('has3d');
        if (window.Nidhi3D.jarLive(el, c, f)) return;
      }
      const url = window.Nidhi3D.jarStill(c, f);
      el.classList.toggle('has3d', !!url);
      if (url) { const img = new Image(); img.className = 'j3'; img.alt = ''; img.src = url; el.appendChild(img); }
    })).catch(() => { });
  }
  let jarsDue = 0;
  new MutationObserver(() => { if (!jarsDue) jarsDue = requestAnimationFrame(() => { jarsDue = 0; dressJars(); }); })
    .observe(document.body, { childList: true, subtree: true });

  // The home screen keeps one slim row (level, calm streak, coins); the full month summary lives at the top of Journey.
  function recapBanner() {
    const mk = Rc.due(data)[0];
    if (!mk) return '';
    return `<button class="recapban" data-recap-open="${mk}"><span class="rb-ico" aria-hidden="true">${Ic.svg('film')}</span><span class="grow"><b>Your ${esc(fmtMonth(mk, { month: 'long' }))} recap is ready</b><small>See where your money went</small></span><span class="rb-go" aria-hidden="true">▶</span></button>`;
  }
  function miniStrip() {
    const g = data.game, lv = Gm.level(g.xp), run = Gm.streak(data, todayStr());
    return `<button class="ministrip" data-tab="journey" aria-label="Level ${lv.level}, ${run} calm days, ${g.coins} coins. Open journey"><span class="m-lv">Lv ${lv.level}</span><span class="xpbar"><i style="width:${pctOf(lv.into, lv.span)}%"></i></span><span class="streak">${glyph('flame')}${run}</span><span class="coins"><i class="coin" aria-hidden="true"></i>${g.coins}</span></button>`;
  }

  function heroCard() {
    const g = data.game, lv = Gm.level(g.xp), run = Gm.streak(data, todayStr()), tn = Gm.tone(data, todayStr());
    const [, line] = moodLine(), al = Gm.allowance(data, todayStr());
    const dots = Gm.week(data, todayStr()).map((d, i) => `<i class="d ${d.state}"><span>${WEEK_LETTERS[i]}</span></i>`).join('');
    const rate = Math.round(Math.max(0, tn.rate) * 100);
    const next = Gm.challenges(data, todayStr()).find((c) => !c.done);
    const head = { thrive: 'You are winning this month', steady: 'A steady month', stretch: 'A stretched month' }[tn.key];
    return `<section class="hero ${tn.key}">
      <button class="hero-top" data-act="rewards" aria-label="Open rewards">
        <span class="lv"><b>Level ${lv.level}</b><small>${lv.title}</small></span>
        <span class="xpbar"><i style="width:${pctOf(lv.into, lv.span)}%"></i></span>
        <span class="streak">${glyph('flame')}${run}</span>
        <span class="coins"><i class="coin" aria-hidden="true"></i>${g.coins}</span>
      </button>
      <h2 class="hero-h">${head}</h2>
      <p class="hero-line">${esc(line)}</p>
      ${al ? `<p class="allow"><b>${money(al.perDay)}</b> a day keeps you inside budget · ${al.days} day${al.days === 1 ? '' : 's'} left</p>` : ''}
      <div class="rate"><span>Saved <b>${rate}%</b> of income</span><span class="rate-bar" role="img" aria-label="Savings rate ${rate} percent, aim 20"><i style="width:${Math.min(100, rate / 20 * 100)}%"></i></span><span>aim 20%</span></div>
      <div class="g-week">${dots}</div>
      ${streakLine(run)}
      <button class="hero-next" data-act="rewards">${next ? `This week: ${esc(next.title)} (${next.progress}/${next.goal})` : 'All of this week’s challenges are done. Nice.'}</button>
    </section>`;
  }

  // What the streak is working toward: 3 calm days, then 7.
  function streakLine(run) {
    const to3 = 3 - (run % 3), to7 = 7 - (run % 7);
    const next = to3 < to7 ? `${to3} more calm day${to3 === 1 ? '' : 's'} for ${Gm.COINS.three} coins` : `${to7} more calm day${to7 === 1 ? '' : 's'} for ${Gm.COINS.week} coins`;
    return `<button class="hero-badge" data-act="heroes"><span class="hb-ico"><i class="coin big" aria-hidden="true"></i></span><span>${run ? `${run} calm day${run === 1 ? '' : 's'} in a row` : 'No spending today keeps a streak going'}: <b>${next}</b></span></button>`;
  }

  function jarsStrip() {
    if (!data.goals.length) return '<section class="jars"><button class="jar-cta" data-newjar="1"><span class="jar-ico-lg">' + Ic.svg('jar') + '</span><span><b>Start your first savings jar</b><small>Name what you want. Every deposit fills it, earns XP, and it never counts as spending.</small></span></button></section>';
    const open = !data.settings.jarsHidden, total = data.goals.reduce((a, g) => a + S.jarSaved(data, g.id), 0);
    const cards = data.goals.map((g) => {
      const saved = S.jarSaved(data, g.id), done = !!g.doneAt;
      return `<button class="jarcard ${done ? 'done' : ''}" data-jar="${g.id}" aria-label="${esc(g.name)}, ${pctOf(saved, g.target)} percent">${jarHtml(g)}<span class="jar-txt"><em class="jar-pc">${done ? 100 : pctOf(saved, g.target)}%</em><b>${esc(g.name)}</b><small>${done ? 'Filled' : money(Math.max(0, g.target - saved)) + ' to go'}</small></span></button>`;
    }).join('');
    return `<section class="jars ${open ? '' : 'shut'}"><button class="jars-h" data-act="togglejars" aria-expanded="${open}"><h2>Savings jars</h2><span>${data.goals.length} · ${money(total)} saved</span><i aria-hidden="true"></i></button>${open ? `<div class="jar-row">${cards}<button class="jarcard add" data-newjar="1"><span class="plus">＋</span><span class="jar-txt"><b>New jar</b></span></button></div>` : ''}</section>`;
  }

  function jarSheet(id) {
    const g = data.goals.find((x) => x.id === id);
    if (!g) return;
    const saved = S.jarSaved(data, g.id), done = !!g.doneAt;
    const deposits = data.tx.filter((t) => t.type === 'save' && t.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date));
    const months = new Set(deposits.map((t) => S.monthKey(t.date))).size;
    const pace = months ? Math.round(saved / months) : 0, left = Math.max(0, g.target - saved);
    const outlook = done ? `Filled on ${fmtDay(g.doneAt)}. That is a trophy.` : pace ? `${money(left)} to go. At ${money(pace)} a month you will fill it in about ${Math.max(1, Math.ceil(left / pace))} month${Math.ceil(left / pace) === 1 ? '' : 's'}.` : `${money(left)} to go. One deposit starts the jar.`;
    const rows = deposits.map((t) => `<button class="row" data-dtx="${t.id}"><span class="grow">${fmtDay(t.date)}<small>${esc(acc(t.accountId).name)}</small></span><span class="amt sav">${money(t.amount)}</span></button>`).join('');
    sheet.dataset.mood = 'save';
    openSheet(g.name, `<div class="card jarhero">${jarHtml(g, true)}<b class="jp">${done ? 'Filled' : pctOf(saved, g.target) + '%'}</b><p>${money(saved)} of ${money(g.target)}</p><p class="note">${esc(outlook)}</p>
      <div class="actions">${done ? '' : '<button class="btn" data-dep>Add to jar</button>'}<button class="btn alt" data-road>Roadmap</button><button class="btn alt" data-edit>Edit</button></div></div>
      <div class="card"><h2>Deposits</h2>${rows || '<p class="note">Nothing in this jar yet.</p>'}</div>`, (el) => {
      const dep = $('[data-dep]', el);
      if (dep) dep.onclick = () => { closeSheet(); txForm(null, { type: 'save', goalId: g.id }); };
      $('[data-road]', el).onclick = () => { closeSheet(); view.tab = 'journey'; view.journey = g.id; view.jfocus = true; render(); };
      $('[data-edit]', el).onclick = () => goalForm(g, () => { closeSheet(); jarSheet(g.id); });
      el.querySelectorAll('[data-dtx]').forEach((b) => { b.onclick = () => { closeSheet(); txForm(data.tx.find((t) => t.id === b.dataset.dtx)); }; });
    });
  }

  function rewardsSheet() {
    const g = data.game, lv = Gm.level(g.xp), run = Gm.streak(data, todayStr());
    const week = Gm.week(data, todayStr());
    const dots = week.map((d, i) => `<i class="d ${d.state}"><span>${WEEK_LETTERS[i]}</span></i>`).join('');
    const ch = Gm.challenges(data, todayStr()).map((c) => `<div class="row quest ${c.done ? 'won' : ''}"><span class="medal3d">${c.done ? Ic.svg('check') : ''}</span><span class="grow">${esc(c.title)}<small>${c.progress} of ${c.goal} · ${c.xp} XP</small></span></div>`).join('');
    const jars = data.goals.map((x) => `<button class="row" data-jar="${x.id}"><span class="emoji">${Ic.of(x.icon, 'jar')}</span><span class="grow">${esc(x.name)}<small>${money(S.jarSaved(data, x.id))} of ${money(x.target)}${x.doneAt ? ' · filled' : ''}</small><span class="meter gold"><i style="width:${x.doneAt ? 100 : pctOf(S.jarSaved(data, x.id), x.target)}%"></i></span></span></button>`).join('');
    openSheet('Rewards', `
      <div class="card"><div class="lvring" style="--p:${pctOf(lv.into, lv.span)}"><div><small>Level</small><b>${lv.level}</b></div></div>
        <div class="lvsub"><b>${lv.title}</b><span>${g.xp} XP · ${lv.next - g.xp} to level ${lv.level + 1}</span></div>
        <div class="g-week roomy">${dots}</div>
        <p class="note">${run} calm day${run === 1 ? '' : 's'} in a row · best ${Math.max(g.best, run)}. A calm day is a day you open the app and spend nothing: it earns 10 XP. Every 3 in a row pays ${Gm.COINS.three} gold coins and every 7 pays ${Gm.COINS.week}. Spending ends the streak, but money from your treasure box never does.</p></div>
      <div class="card"><h2>This week</h2>${ch}</div>
      <div class="card"><h2>Savings jars</h2>${jars || '<p class="note">Name something you are saving for and watch it fill up.</p>'}<div class="actions"><button class="btn" data-newgoal>New jar</button></div></div>
      <div class="card"><h2>Gold coins</h2><div class="wallet-line"><i class="coin big" aria-hidden="true"></i><b>${g.coins}</b><span>coins · ${Gm.COINS.unlock} unlocks the next bot</span></div><div class="actions"><button class="btn" data-journey>Open my journey</button></div></div>
      <p class="note">XP comes from recording, calm days, filling jars and weekly challenges. Coins come only from calm streaks and buy new bots. Spending never earns anything. This stays on your phone.</p>`, (el) => {
      sheet.dataset.theme = 'violet';
      $('[data-newgoal]', el).onclick = () => goalForm();
      $('[data-journey]', el).onclick = () => { closeSheet(); view.tab = 'journey'; view.journey = 'levels'; view.jfocus = true; render(); };
      el.querySelectorAll('[data-jar]').forEach((b) => { b.onclick = () => { closeSheet(); jarSheet(b.dataset.jar); }; });
    });
  }

  const STEP_CHOICES = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
  function goalForm(g, back) {
    simpleForm(g ? 'Edit jar' : 'New jar', field('Name', input('name', g ? g.name : '', 'maxlength="40" autocomplete="off" placeholder="New phone"'))
      + iconField(g ? g.icon : 'i:jar', 'jar')
      + field('Colour', select('color', S.JAR_COLORS.map(([c, n]) => [c, n]), g ? g.color : S.nextJarColor(data.goals)))
      + field('Target', `<span>${esc(data.settings.currency)}</span>` + amountInput('target', g ? g.target : 0))
      + field('Milestones', select('steps', STEP_CHOICES.map((n) => [String(n), n + ' milestones']), String(g ? g.steps : 5)))
      + '<p class="note" id="stepnote"></p>', (f) => {
      const name = val(f, 'name'), target = toMinor(val(f, 'target')), icon = S.cleanIcon(val(f, 'icon')) || 'i:jar';
      const steps = STEP_CHOICES.includes(Number(val(f, 'steps'))) ? Number(val(f, 'steps')) : 5;
      if (!name) return 'Give your jar a name';
      if (!(target > 0)) return 'Enter a target above 0';
      const color = S.JAR_COLORS.some(([c]) => c === val(f, 'color')) ? val(f, 'color') : S.nextJarColor(data.goals);
      if (g) { g.name = name; g.icon = icon; g.color = color; g.target = target; g.steps = steps; g.got = Math.min(g.got, steps); g.dates = g.dates.slice(0, g.got); if (S.jarSaved(data, g.id) < g.target) g.doneAt = ''; }
      else { const id = S.uid(); data.goals.push({ id, color, name, icon, target, saved: 0, doneAt: '', steps, got: 0, dates: [] }); f.dataset.saved = id; }
    }, g ? () => ask(`Delete jar “${g.name}”? Its deposits stay in your history.`, () => { data.tx.forEach((t) => { if (t.goalId === g.id) t.goalId = ''; }); data.goals = data.goals.filter((x) => x !== g); closeSheet(); commit(); }, 'Delete') : null, back || (() => rewardsSheet()), (form) => {
      wireIconField(form, 'i:jar');
      const note = $('#stepnote');
      const update = () => {
        const t = toMinor(val(form, 'target')), n = Number(val(form, 'steps'));
        note.textContent = t > 0 && n ? `A milestone on the road every ${money(Math.round(t / n))} you save. The last one is for filling the jar.` : 'Pick how many milestones you want on the way to your goal.';
      };
      form.elements.target.addEventListener('input', update);
      form.elements.steps.addEventListener('change', update);
      update();
    });
  }

  /* ================= Journey: the roadmap of levels and jar milestones ================= */
  ICONS.journey = svg('<path d="M5 20c0-5 7-3 7-8S6 9 9 4M17 4h3v3M9 4h0"/><circle cx="18" cy="18" r="2"/>');
  const compact = (v) => {
    const n = v / 100, trim = (x) => String(Math.round(x * 10) / 10).replace(/\.0$/, '');
    const body = data.settings.currency === '₹'
      ? (n >= 1e7 ? trim(n / 1e7) + 'Cr' : n >= 1e5 ? trim(n / 1e5) + 'L' : n >= 1e3 ? trim(n / 1e3) + 'K' : trim(n))
      : (n >= 1e6 ? trim(n / 1e6) + 'M' : n >= 1e3 ? trim(n / 1e3) + 'K' : trim(n));
    return data.settings.currency + body;
  };
  const stepAmount = (g, i) => Math.round(g.target * i / g.steps);

  /* A jar milestone: what it took and whether it is reached. */
  function jarStep(g, i) {
    const done = i === g.steps, earned = done ? !!g.doneAt : i <= g.got, amount = done ? g.target : stepAmount(g, i);
    return { earned, amount, left: Math.max(0, amount - S.jarSaved(data, g.id)), done, label: done ? 'Filled' : compact(amount) };
  }

  /* The winding road. Every node brings its own picture (a bot, a chest, a milestone coin), already drawn as HTML. */
  function pathHtml(nodes) {
    const tall = nodes.some((n) => n.tall);
    const XS = [50, 76, 50, 24], GAP = tall ? 236 : 170, TOP = 14, H = TOP + nodes.length * GAP + 10, DOWN = tall ? 126 : 62, UP = tall ? 54 : 56;
    const pos = nodes.map((n, i) => ({ x: XS[i % 4], y: TOP + i * GAP + 66 }));
    let segs = '';
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      segs += `<path class="seg ${nodes[i].state === 'earned' || nodes[i].state === 'start' ? 'on' : ''}" d="M${a.x} ${a.y + DOWN} C${a.x} ${a.y + DOWN + 44}, ${b.x} ${b.y - UP - 50}, ${b.x} ${b.y - UP}"/>`;
    }
    const items = nodes.map((n, i) => `<button class="node ${n.state}" style="left:${pos[i].x}%;top:${pos[i].y - 66}px" ${n.key ? `data-node="${esc(n.key)}"` : ''} aria-label="${esc(n.title)}">${n.face}<b>${esc(n.title)}</b><small>${esc(n.sub)}</small></button>`).join('');
    return `<div class="path" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${segs}</svg>${items}</div>`;
  }

  /* The 3D road: the screen leaves an empty box, and the one road is moved into it after drawing.
     Without WebGL the flat winding path is shown instead. */
  let roadSpec = null;
  const roadSaved = {};
  let roadHeight = 0;   // kept while redrawing, so the page does not jump back to the top
  function roadBox(id, nodes, extra) {
    roadSpec = Object.assign({ id, nodes }, extra);
    return '<div class="road3d" data-road3d></div>';
  }
  function mountRoad(focus) {
    const spec = view.tab === 'journey' ? roadSpec : null;
    if (!spec) { if (window.Nidhi3D) window.Nidhi3D.detachRoad(); return; }
    const box = $('[data-road3d]');
    if (roadHeight) box.style.height = roadHeight + 'px';
    const flat = () => { if (box.isConnected) { box.style.height = ''; box.innerHTML = pathHtml(spec.nodes); if (focus) { const cur = $('.node.current', box); if (cur) cur.scrollIntoView({ block: 'center' }); } } };
    window.Load3D.core().then(() => {
      if (!box.isConnected) return;
      box.addEventListener('roadlost', flat, { once: true });
      try {
        window.Nidhi3D.road().attach(box, $('#main'), { id: spec.id, nodes: spec.nodes, bot: data.game.active, sign: data.settings.currency, focusCurrent: focus || spec.celebrate, celebrate: spec.celebrate });
        spec.celebrate = false;
        roadHeight = box.offsetHeight;
      } catch (e) { flat(); }
    }).catch(flat);
  }
  window.addEventListener('resize', () => { if (window.Nidhi3D && view.tab === 'journey') window.Nidhi3D.road().resize(); });

  function markCurrent(nodes) {
    const i = nodes.findIndex((n) => n.state === 'locked');
    if (i >= 0) nodes[i].state = 'current';
    return nodes;
  }

  // A bot as a picture drawn in 3D once; locked ones are shown as a dark silhouette.
  const botFace = (id, locked) => `<span class="botsnap${locked ? ' locked' : ''}" data-bot="${id}" role="img" aria-label="${esc(botById(id).name)}"></span>`;
  const chestFace = (open) => `<span class="chest ${open ? 'open' : ''}" role="img" aria-label="Treasure box"><i class="lid"></i><i class="base"></i><i class="lock"></i><i class="glow"></i></span>`;

  // The wallet: coins, the calm streak, and how far the next bot is.
  function walletCard() {
    const g = data.game, run = Gm.streak(data, todayStr()), next = Gm.botAt(g);
    const have = Math.min(g.coins, Gm.COINS.unlock);
    const left = Math.max(0, Gm.COINS.unlock - g.coins);
    const weeks = Math.ceil(left / Gm.COINS.week);
    const days = (7 - (run % 7)) % 7 || 7;
    return `<div class="card wallet">
      <div class="w-top"><span class="w-coins"><i class="coin big" aria-hidden="true"></i><b>${g.coins}</b><small>gold coins</small></span><span class="w-fire">${glyph('flame')}<b>${run}</b><small>calm day${run === 1 ? '' : 's'}</small></span></div>
      <div class="w-bar" role="img" aria-label="${have} of ${Gm.COINS.unlock} coins for the next bot"><i style="width:${pctOf(have, Gm.COINS.unlock)}%"></i></div>
      <p class="note">${next ? (left ? `${left} more coins unlock <b>${esc(next.name)}</b>, about ${weeks} week${weeks === 1 ? '' : 's'} of calm days.` : `You can unlock <b>${esc(next.name)}</b> now.`) : 'Every bot is unlocked.'}</p>
      <p class="note rule">3 calm days in a row: ${Gm.COINS.three} coins · 7 days: ${Gm.COINS.week} coins. Your next big reward is in ${days} day${days === 1 ? '' : 's'}.</p>
      ${next && !left ? `<div class="actions"><button class="btn gold" data-unlock>Unlock ${esc(next.name)} · ${Gm.COINS.unlock} coins</button></div>` : ''}
    </div>`;
  }

  // The treasure box: money that is yours to spend, with no guilt.
  function boxCard() {
    const g = data.game, bal = Gm.boxBalance(g), n = Math.floor((g.owned.length - 1) / Gm.COINS.boxEvery), toNext = Gm.COINS.boxEvery - ((g.owned.length - 1) % Gm.COINS.boxEvery);
    return `<div class="card treasury ${bal ? 'has' : ''}"><button class="t-chest" data-act="treasury" aria-label="Open the treasure box">${chestFace(n > 0)}</button>
      <div class="t-info"><b>Treasure box</b><span class="t-bal">${bal ? money(bal) : 'Locked'}</span>
        <p class="note">${n ? `Opened ${n} time${n === 1 ? '' : 's'}. This money is yours to spend on anything, no guilt, and it never breaks a streak.` : `Unlock ${toNext} more bot${toNext === 1 ? '' : 's'} to open it. Inside: money you can spend with no guilt.`}</p>
        ${n ? '<button class="btn alt" data-act="treasury">Open the box</button>' : ''}</div></div>`;
  }

  function levelsPath() {
    const g = data.game, lv = Gm.level(g.xp), me = botById(g.active), R = Gm.ROSTER;
    const nodes = [];
    R.forEach((b, i) => {
      const owned = g.owned.includes(b.id), nextOne = i === g.owned.length;
      nodes.push({ key: 'bot:' + b.id, tall: true, kind: 'bot', bot: b.id, state: i === 0 ? 'start' : owned ? 'earned' : nextOne ? 'current' : 'locked', face: botFace(b.id, !owned), title: owned || nextOne ? b.name : 'Mystery bot', sub: owned ? (g.active === b.id ? 'In your corner' : b.role) : nextOne ? `${Gm.COINS.unlock} coins` : 'Locked' });
      if (i > 0 && i % Gm.COINS.boxEvery === 0 && i < R.length - 1) {
        const k = i / Gm.COINS.boxEvery, opened = g.box.opened >= k;
        nodes.push({ key: 'box:' + k, tall: true, kind: 'chest', state: opened ? 'earned' : 'locked', face: chestFace(opened), title: 'Treasure box', sub: opened ? 'Opened' : 'Opens here' });
      }
    });
    return heroCard() + `<div class="card herocard"><div class="hero-live" data-live data-bot="${me.id}"></div>
      <div class="hero-info"><b>${esc(me.name)}</b><span>${esc(me.role)} · ${g.owned.length} of ${R.length} bots</span>
        <p class="note">Tap the bot to make it jump. Choose any bot you own from the road below.</p>
        <a class="btn alt seeall" href="collection.html">See all ${R.length} bots</a></div></div>`
      + walletCard() + boxCard()
      + `<div class="card jhead"><b>Level ${lv.level} · ${lv.title}</b><span>${g.xp} XP · ${lv.next - g.xp} to level ${lv.level + 1}</span><div class="g-xp wide"><i style="width:${pctOf(lv.into, lv.span)}%"></i></div></div>`
      + roadBox('levels', nodes);
  }

  function jarPath(g) {
    const saved = S.jarSaved(data, g.id), got = g.doneAt ? g.steps : g.got;
    const nodes = [{ state: 'start', kind: 'flag', face: '<span class="flag">' + Ic.svg('flag') + '</span>', title: Ic.text(g.icon) + g.name, sub: 'Start saving' }];
    for (let i = 1; i <= g.steps; i++) {
      const st = jarStep(g, i);
      nodes.push({ key: 'jar:' + g.id + ':' + i, big: st.done, state: st.earned ? 'earned' : 'locked', face: `<span class="medal ${st.earned ? 'on' : ''}"><b>${esc(st.label)}</b></span>`, title: st.done ? 'Jar filled' : compact(st.amount), sub: st.earned ? 'Reached' : 'Locked', left: st.left });
    }
    markCurrent(nodes);
    for (const n of nodes) if (n.state === 'current') n.sub = `${money(n.left)} to go`;
    const next = nodes.find((n) => n.state === 'current');
    // Money added since the road was last drawn rains down as coins.
    const celebrate = roadSaved[g.id] !== undefined && saved > roadSaved[g.id];
    roadSaved[g.id] = saved;
    return `<div class="card jarhero">${jarHtml(g, true)}<b class="jp">${g.doneAt ? 'Filled' : pctOf(saved, g.target) + '%'}</b><p>${money(saved)} of ${money(g.target)}</p>
      <p class="note">${got} of ${g.steps} milestones · one every ${money(Math.round(g.target / g.steps))}${next ? `. Next in ${money(next.left)}.` : '.'}</p>
      <div class="actions">${g.doneAt ? '' : `<button class="btn" data-jdep="${g.id}">Add to jar</button>`}<button class="btn alt" data-jedit="${g.id}">Edit jar</button></div></div>` + roadBox('jar:' + g.id, nodes, { celebrate });
  }

  function journeyScreen() {
    if (view.journey !== 'levels' && !data.goals.some((g) => g.id === view.journey)) view.journey = 'levels';
    const chips = [['levels', 'Bots']].concat(data.goals.map((g) => [g.id, Ic.text(g.icon) + g.name]))
      .map(([id, text]) => `<button class="chip ${view.journey === id ? 'on' : ''}" data-jv="${id}">${esc(text)}</button>`).join('') + '<button class="chip" data-newjar="1">＋ New jar</button>';
    const header = `<div class="bar"><h1>Journey</h1></div><div class="chips">${chips}</div>`;
    return [header, view.journey === 'levels' ? levelsPath() : jarPath(data.goals.find((g) => g.id === view.journey))];
  }

  function nodeSheet(key) {
    if (key.startsWith('jar:')) {
      const [, id, i] = key.split(':'), g = data.goals.find((x) => x.id === id); if (!g) return;
      const st = jarStep(g, Number(i));
      return toast(st.earned ? `${g.name}: ${money(st.amount)} reached` : `${money(st.left)} more in ${g.name} to reach ${money(st.amount)}`, 2800);
    }
    if (key.startsWith('box:')) return boxSheet();
    if (key.startsWith('bot:')) return botSheet(key.slice(4));
  }

  /* One bot: live and playable if you own it, a silhouette if not, with the way to get it. */
  function botSheet(id) {
    const b = botById(id), g = data.game, i = Gm.ROSTER.indexOf(b), owned = g.owned.includes(id), isNext = i === g.owned.length, left = Math.max(0, Gm.COINS.unlock - g.coins);
    const status = owned ? (g.active === id ? 'In your corner now' : 'Yours') : isNext ? (left ? `${left} more coins to unlock` : 'Ready to unlock') : `Unlock ${Gm.ROSTER[g.owned.length].name} first`;
    sheet.dataset.mood = 'save';
    openSheet(owned || isNext ? b.name : 'Mystery bot', `<div class="card botbig"><div class="bb-stage" ${owned ? `data-live data-bot="${id}"` : ''}>${owned ? '' : botFace(id, true)}</div>
      <h2>${esc(owned || isNext ? b.name : '???')}</h2><p class="sub">${esc(owned || isNext ? b.role : 'A bot you have not met yet')}</p><p class="status ${owned ? 'on' : ''}">${esc(status)}</p>
      <div class="actions">${owned && g.active !== id ? '<button class="btn" data-equip>Put in my corner</button>' : ''}${isNext && !left ? `<button class="btn gold" data-unlock>Unlock · ${Gm.COINS.unlock} coins</button>` : ''}</div></div>`, (el) => {
      const eq = $('[data-equip]', el); if (eq) eq.onclick = () => { Gm.equip(data, id); closeSheet(); commit(); toast(b.name + ' is in your corner'); };
      const un = $('[data-unlock]', el); if (un) un.onclick = doUnlock;
      const live = $('[data-live]', el);
      if (live && window.Mascot) window.Mascot.mount(live, { bot: id, mood: 'joy' }).then((c) => { if (c && live.isConnected) { liveSheet = c; } else if (c) c.destroy(); });
    });
  }
  function doUnlock() {
    closeSheet();
    const events = Gm.unlock(data);
    if (!events.length) return toast('Not enough coins yet');
    commit();
    celebrate(events);
  }

  /* The treasure box: money you earned the right to spend without guilt. */
  function boxSheet() {
    const g = data.game, bal = Gm.boxBalance(g), cats = data.categories.expense;
    sheet.dataset.mood = 'save';
    openSheet('Treasure box', `<div class="card botbig tbox">${chestFace(g.box.opened > 0)}<h2>${bal ? money(bal) : 'Nothing inside yet'}</h2>
      <p class="note">${g.box.opened ? 'Every 4 bots you unlock, the box refills. Spend it on anything you like. It is recorded as an expense, but it never breaks your calm streak.' : `Unlock ${Gm.COINS.boxEvery} bots to open the box for the first time.`}</p>
      ${g.box.opened ? `<div class="actions"><button class="btn gold" data-spend ${bal ? '' : 'disabled'}>Spend some guilt free</button><button class="btn alt" data-treat>Set what each refill holds: ${money(g.treat)}</button></div>` : ''}</div>`, (el) => {
      const sp = $('[data-spend]', el); if (sp) sp.onclick = () => simpleForm('Spend from the box', field('Amount', `<span>${esc(data.settings.currency)}</span>` + amountInput('amount', 0)) + field('What for', input('note', '', 'maxlength="60" autocomplete="off" placeholder="Pizza night"')) + field('Category', select('cat', cats.map((c) => [c.id, c.icon + ' ' + c.name]), cats[0].id)) + `<p class="note">Up to ${money(bal)} is in the box.</p>`, (f) => {
        const amount = toMinor(val(f, 'amount'));
        if (!(amount > 0)) return 'Enter an amount';
        if (amount > Gm.boxBalance(data.game)) return 'That is more than the box holds';
        Gm.spendFree(data, amount, { id: S.uid(), date: S.today(), categoryId: val(f, 'cat') || cats[0].id, accountId: data.accounts[0].id, note: val(f, 'note') || 'Treasure box' });
        toast('Enjoy it. No guilt.', 2600);
      }, null, () => boxSheet());
      const tr = $('[data-treat]', el); if (tr) tr.onclick = () => simpleForm('Each refill holds', field('Amount', `<span>${esc(data.settings.currency)}</span>` + amountInput('amount', g.treat)) + '<p class="note">Applies to the next time the box opens. Pick what feels like a real treat for you.</p>', (f) => {
        const amount = toMinor(val(f, 'amount'));
        if (!(amount > 0)) return 'Enter an amount above 0';
        data.game.treat = amount;
      }, null, () => boxSheet());
    });
  }

  /* ---- reveal: a full-screen moment for coins, a new bot, an opened box ---- */
  const unlockEl = document.createElement('div');
  unlockEl.id = 'unlock'; unlockEl.hidden = true;
  document.body.appendChild(unlockEl);
  let unlockQueue = [];
  function showUnlock(items) {
    unlockQueue = items.slice(0, 3);
    nextUnlock();
  }
  let unlockCtl = null;
  function nextUnlock() {
    if (unlockCtl) { unlockCtl.destroy(); unlockCtl = null; }
    const it = unlockQueue.shift();
    if (!it) { unlockEl.hidden = true; unlockEl.innerHTML = ''; return; }
    const more = unlockQueue.length;
    const art = it.bot ? '<div class="u-hero"></div>' : it.chest ? `<div class="u-chest">${chestFace(true)}</div>` : it.coins ? `<div class="u-coins">${'<i class="coin huge"></i>'.repeat(it.coins >= 100 ? 5 : 3)}</div>` : '<div class="u-coins"><i class="coin huge"></i></div>';
    unlockEl.innerHTML = `<div class="u-card" role="dialog" aria-label="${esc(it.kind)}"><button class="u-x" data-u="close" aria-label="Close">${Ic.svg('close')}</button>
      <h2>${it.bot ? 'New bot!' : 'Congratulations!'}<span>${esc(it.title)}</span></h2><div class="u-shield">${art}</div><p class="u-sub">${esc(it.sub)}</p>
      <div class="actions"><button class="btn gold" data-u="next">${more ? 'Next' : 'Awesome'}</button><button class="btn alt" data-u="go">See my journey</button></div></div>`;
    unlockEl.hidden = false;
    if (it.bot && window.Mascot) window.Mascot.mount($('.u-hero', unlockEl), { bot: it.bot, mood: 'joy' }).then((c) => { if (c) unlockCtl = c; });
    $('[data-u=next]', unlockEl).onclick = nextUnlock;
    $('[data-u=close]', unlockEl).onclick = () => { unlockQueue = []; nextUnlock(); };
    $('[data-u=go]', unlockEl).onclick = () => {
      unlockQueue = []; unlockEl.hidden = true; unlockEl.innerHTML = '';
      view.tab = 'journey'; view.journey = 'levels'; view.jfocus = true; closeSheet(); render();
    };
    $('[data-u=next]', unlockEl).focus();
  }

  // What this entry does to the month, shown under the amount as you type. Honest, never scary.
  function impactHtml(draft, existing, amount) {
    if (draft.type === 'transfer' || !draft.date) return '';
    const i = Gm.impact(data, Object.assign({}, draft, { amount, id: existing ? existing.id : '' }));
    const pc = (x) => Math.round(x * 100) + '%';
    if (i.type === 'save') {
      if (!i.name) return '<p class="imp-hint">Pick a jar. Naming what you save for makes you far more likely to keep going.</p>';
      if (!amount) return `<p class="imp-hint">${money(i.before)} of ${money(i.target)} in ${esc(i.name)}. Every drop counts.</p>`;
      return `<p class="imp-line gold"><b>+${money(amount)}</b> in ${esc(i.name)}: ${pc(Math.min(1, i.after / i.target))} full${i.fills ? '. This fills the jar!' : ', ' + money(i.target - i.after) + ' to go.'}</p>`;
    }
    if (i.type === 'income') {
      if (!amount) return '<p class="imp-hint">Money in builds your level. Pay yourself first: a jar deposit right now keeps it yours.</p>';
      const rate = i.after == null ? '' : i.before == null ? ` You would keep ${pc(Math.max(0, i.after))} of this month's income.` : i.after > i.before ? ` Your savings rate rises from ${pc(Math.max(0, i.before))} to ${pc(Math.max(0, i.after))}.` : '';
      return `<p class="imp-line pos"><b>+${money(amount)}</b> this month's income becomes ${money(i.income)}.${rate}</p>`
        + (openJar() ? `<p class="imp-hint">Pay yourself first: ${money(Math.round(amount * 0.2))} into ${esc(openJar().name)} keeps your rate healthy.</p>` : '');
    }
    if (!amount) return '<p class="imp-hint">Take a second. Does this match what matters to you?</p>';
    const lines = [];
    if (i.budget) {
      const left = i.budget - i.afterCat;
      lines.push(left >= 0 ? `${money(left)} left in ${esc(cat('expense', i.categoryId).name)} after this (${money(i.afterCat)} of ${money(i.budget)}).` : `This takes ${esc(cat('expense', i.categoryId).name)} ${money(-left)} over its budget. One smaller choice next time evens it out.`);
    }
    if (i.total) {
      const left = i.total - i.afterTotal;
      lines.push(left >= 0 ? `${money(left)} left of this month's budget.` : `${money(-left)} over this month's budget.`);
    }
    const income = S.totals(S.inMonth(data, draft.date.slice(0, 7))).income;
    if (income > 0) lines.push(`That is ${pc(amount / income)} of this month's income.`);
    const jar = openJar();
    const swap = jar ? `<button type="button" class="swap" data-tosave="${jar.id}">Put it in ${Ic.of(jar.icon, 'jar')} ${esc(jar.name)} instead <small>+${pctOf(amount, jar.target)}% of the jar</small></button>` : '';
    return (lines.length ? `<p class="imp-line ${lines.join(' ').includes('over') ? 'neg' : ''}">${lines.join(' ')}</p>` : '') + swap;
  }

  function txForm(existing, preset) {
    const lastAccount = data.tx.length ? data.tx[data.tx.length - 1].accountId : '';
    const draft = Object.assign({ type: 'expense', date: S.today(), time: new Date().toTimeString().slice(0, 5), amount: 0, categoryId: '', goalId: '', accountId: lastAccount, toAccountId: '', note: '', desc: '' }, preset, existing);
    let picker = '';
    const cap = (k) => k[0].toUpperCase() + k.slice(1);
    const NAMES = { income: 'Income', expense: 'Expense', save: 'Saving', transfer: 'Transfer' };
    const firstJar = () => (data.goals.find((g) => !g.doneAt) || data.goals[0] || {}).id || '';
    if (draft.type === 'save' && !draft.goalId) draft.goalId = firstJar();

    const pickerHtml = () => {
      if (!picker) return '';
      const isCat = picker === 'categoryId', isJar = picker === 'goalId';
      const options = isJar ? data.goals.map((g) => [g.id, Ic.of(g.icon, 'jar') + ' ' + esc(g.name)]) : isCat ? data.categories[draft.type].map((c) => [c.id, label(c)]) : data.accounts.map((a) => [a.id, esc(a.name)]);
      const title = isJar ? 'Jar' : isCat ? 'Category' : picker === 'toAccountId' ? 'To' : 'Account';
      return `<div class="picker"><div class="picker-bar"><span>${title}</span>${isJar ? '' : `<button type="button" data-manage aria-label="Edit list">${ICONS.edit}</button>`}<button type="button" data-shut aria-label="Close">${Ic.svg('close')}</button></div><div class="grid">${options.map(([id, name]) => `<button type="button" data-pick="${id}" class="${draft[picker] === id ? 'on' : ''}">${name}</button>`).join('')}<button type="button" data-addnew class="addnew">＋ Add</button></div></div>`;
    };

    const paint = () => {
      const transfer = draft.type === 'transfer';
      const pickField = (key, name, text) => field(name, `<button type="button" class="pick ${picker === key ? 'active' : ''}" data-open="${key}" aria-label="${name}">${text}</button>`);
      const accName = (id) => (id ? esc(acc(id).name) : '');
      const weekday = draft.date ? S.parseDate(draft.date).toLocaleDateString('en-GB', { weekday: 'short' }) : '';
      sheet.dataset.mood = draft.type;
      openSheet(existing ? 'Edit ' + NAMES[draft.type].toLowerCase() : draft.type === 'save' ? 'Save to a jar' : NAMES[draft.type], `
        <div class="seg">${['income', 'expense', 'save', 'transfer'].map((k) => `<button type="button" data-k="${k}" class="${k} ${draft.type === k ? 'on' : ''}">${NAMES[k]}</button>`).join('')}</div>
        <form novalidate>
          ${field('Date', input('date', draft.date, 'type="date"') + `<span class="muted">${weekday}</span>` + input('time', draft.time || '', 'type="time" class="time"'))}
          ${field('Amount', `<span>${esc(data.settings.currency)}</span>` + amountInput('amount', draft.amount))}
          <div class="sugg" id="sugg-amount"></div>
          <div class="impact" id="impact" aria-live="polite">${impactHtml(draft, existing, draft.amount)}</div>
          ${transfer ? pickField('accountId', 'From', accName(draft.accountId)) + pickField('toAccountId', 'To', accName(draft.toAccountId))
            : draft.type === 'save' ? pickField('goalId', 'Jar', draft.goalId ? jarLabel(draft.goalId) : '') + pickField('accountId', 'From', accName(draft.accountId))
            : pickField('categoryId', 'Category', draft.categoryId ? label(cat(draft.type, draft.categoryId)) : '') + pickField('accountId', 'Account', accName(draft.accountId))}
          ${field('Note', input('note', draft.note, 'autocomplete="off"'))}
          <div class="sugg" id="sugg-note"></div>
          ${formButtons(!!existing, existing ? '' : '<button type="button" class="btn alt" data-continue>Continue</button>')}
        </form>${pickerHtml()}`, (el) => {
        const form = $('form', el);
        const read = () => {
          for (const n of ['date', 'time', 'note']) if (form.elements[n]) draft[n] = val(form, n);
          const a = toMinor(val(form, 'amount'));
          draft.amount = Number.isNaN(a) ? 0 : a;
        };
        const showImpact = () => { read(); $('#impact', el).innerHTML = impactHtml(draft, existing, draft.amount); };
        // chips built from earlier entries: tap one instead of typing it again
        const suggest = () => {
          if (existing) return;
          read();
          const typed = val(form, 'amount'), amounts = draft.type === 'transfer' ? [] : S.suggestAmounts(data, draft.type, draft.categoryId, typed, 4);
          $('#sugg-amount', el).innerHTML = amounts.map((a) => `<button type="button" data-samount="${a}">${esc(money(a))}</button>`).join('');
          $('#sugg-note', el).innerHTML = S.suggestNotes(data, draft.type, val(form, 'note'), 4).map((t) => `<button type="button" data-snote="${t.id}">${esc(t.note)}<small>${esc(money(t.amount))}</small></button>`).join('');
        };
        $('#sugg-amount', el).onclick = (e) => {
          const b = e.target.closest('[data-samount]');
          if (!b) return;
          form.elements.amount.value = String(Number(b.dataset.samount) / 100);
          hideKeypad(); showImpact(); suggest();
        };
        $('#sugg-note', el).onclick = (e) => {
          const b = e.target.closest('[data-snote]');
          const t = b && data.tx.find((x) => x.id === b.dataset.snote);
          if (!t) return;
          read();
          draft.note = t.note;
          if (!draft.amount) draft.amount = t.amount;
          if (!draft.categoryId && data.categories[draft.type] && data.categories[draft.type].some((c) => c.id === t.categoryId)) draft.categoryId = t.categoryId;
          if (!draft.accountId && data.accounts.some((a) => a.id === t.accountId)) draft.accountId = t.accountId;
          paint();
        };
        form.elements.amount.addEventListener('input', suggest);
        form.elements.note.addEventListener('input', suggest);
        suggest();
        form.elements.amount.addEventListener('input', showImpact);
        form.elements.amount.addEventListener('change', showImpact);
        $('#impact', el).onclick = (e) => {
          const b = e.target.closest('[data-tosave]');
          if (!b) return;
          read(); draft.type = 'save'; draft.goalId = b.dataset.tosave; draft.categoryId = ''; picker = ''; paint();
          toast('Good call. That money now goes to your jar.');
        };
        const repaint = () => { const y = sheet.scrollTop; paint(); sheet.scrollTop = y; if (picker) $('.pick.active', sheet).scrollIntoView({ block: 'nearest' }); };
        const submit = () => {
          read();
          if (!draft.date) return toast('Pick a date'), false;
          if (draft.amount <= 0) return toast('Enter an amount above 0'), false;
          if (draft.type === 'save') { if (!data.goals.some((g) => g.id === draft.goalId)) return toast('Pick a jar, or make a new one'), false; }
          else if (draft.type !== 'transfer' && !data.categories[draft.type].some((c) => c.id === draft.categoryId)) return toast('Pick a category'), false;
          if (!draft.accountId) return toast('Pick an account'), false;
          if (draft.type === 'transfer' && (!draft.toAccountId || draft.accountId === draft.toAccountId)) return toast('Choose two different accounts'), false;
          const rec = Object.assign({}, draft, { id: existing ? existing.id : S.uid() });
          delete rec.draftId;
          if (draft.draftId) data.drafts = data.drafts.filter((d) => d.id !== draft.draftId);
          if (rec.type === 'transfer' || rec.type === 'save') delete rec.categoryId;
          if (rec.type !== 'transfer') delete rec.toAccountId;
          if (rec.type !== 'save') delete rec.goalId;
          const i = data.tx.findIndex((t) => t.id === rec.id);
          if (i >= 0) data.tx[i] = rec; else data.tx.push(rec);
          view.month = S.monthKey(rec.date);
          commit();
          if (!existing) lucyReact([rec]);
          return true;
        };
        el.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { read(); draft.type = b.dataset.k; draft.categoryId = ''; if (draft.type === 'save' && !draft.goalId) draft.goalId = firstJar(); picker = ''; paint(); }; });
        el.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => { read(); picker = b.dataset.open; repaint(); }; });
        el.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => {
          read();
          draft[picker] = b.dataset.pick;
          picker = (picker === 'categoryId' || picker === 'goalId') && !draft.accountId ? 'accountId' : '';
          repaint();
        }; });
        if (picker) {
          $('[data-shut]', el).onclick = () => { read(); picker = ''; repaint(); };
          const resume = () => {
            if (draft.type !== 'transfer' && !data.categories[draft.type].some((c) => c.id === draft.categoryId)) draft.categoryId = '';
            for (const k of ['accountId', 'toAccountId']) if (!data.accounts.some((a) => a.id === draft[k])) draft[k] = '';
            paint();
          };
          if ($('[data-manage]', el)) $('[data-manage]', el).onclick = () => { read(); if (picker === 'categoryId') categoryList(draft.type, resume); else accountList(resume); };
          $('[data-addnew]', el).onclick = () => {
            read();
            const select = (id) => { if (id) { draft[picker] = id; picker = (picker === 'categoryId' || picker === 'goalId') && !draft.accountId ? 'accountId' : ''; } resume(); };
            if (picker === 'categoryId') categoryForm(draft.type, null, select); else if (picker === 'goalId') goalForm(null, select); else accountForm(null, select);
          };
        }
        el.querySelectorAll('input').forEach((i) => { i.onfocus = () => { const p = $('.picker', el); if (p) { p.remove(); picker = ''; el.querySelectorAll('.pick.active').forEach((x) => x.classList.remove('active')); } }; });
        form.elements.date.onchange = () => { read(); repaint(); };
        form.onsubmit = (e) => { e.preventDefault(); if (submit()) closeSheet(); };
        if ($('[data-continue]', el)) $('[data-continue]', el).onclick = () => {
          if (!submit()) return;
          toast('Saved'); delete draft.draftId; Object.assign(draft, { amount: 0, categoryId: '', note: '', desc: '' }); paint();
        };
        if (existing) $('[data-delete]', el).onclick = () => { const gone = existing, at = data.tx.indexOf(existing); data.tx = data.tx.filter((t) => t.id !== gone.id); const binned = S.binTx(data, gone); closeSheet(); commit(); toastUndo('Moved to the recycle bin.', () => { S.purge(data, binned); if (!data.tx.some((t) => t.id === gone.id)) { data.tx.splice(Math.min(at, data.tx.length), 0, gone); commit(); } }); };

        const star = document.createElement('button');
        star.className = 'icon'; star.type = 'button'; star.innerHTML = ICONS.star; star.setAttribute('aria-label', 'Save as bookmark');
        star.onclick = () => {
          read();
          if (draft.amount <= 0 || !draft.accountId || (draft.type === 'save' ? !draft.goalId : draft.type !== 'transfer' && !draft.categoryId)) return toast('Fill amount, category and account first');
          const m = { id: S.uid(), type: draft.type, amount: draft.amount, categoryId: draft.categoryId, goalId: draft.goalId, accountId: draft.accountId, toAccountId: draft.toAccountId, note: draft.note, desc: draft.desc };
          if (m.type === 'transfer' || m.type === 'save') delete m.categoryId;
          if (m.type !== 'save') delete m.goalId;
          data.bookmarks.push(m); S.save(data); toast('Bookmarked');
        };
        $('.bar', el).appendChild(star);
        lucyDrafting((draft.type === 'expense' || draft.type === 'income' || draft.type === 'save'), draft.type);
      });
    };
    paint();
  }

  // One tap on a bookmark opens a new entry pre-filled with it, dated today.
  function bookmarkSheet() {
    const rows = data.bookmarks.map((m) => `<div class="row"><button class="grow" style="text-align:left" data-use="${m.id}">${esc(m.note || (m.type === 'transfer' ? 'Transfer' : cat(m.type, m.categoryId).name))}<small>${esc(acc(m.accountId).name)}</small></button><span class="amt ${m.type === 'income' ? 'inc' : 'exp'}">${money(m.amount)}</span><button class="icon" data-remove="${m.id}" aria-label="Remove bookmark">${Ic.svg('close')}</button></div>`).join('');
    openSheet('Bookmarks', rows ? `<div class="card">${rows}</div>` : empty('No bookmarks yet.<br>While adding an entry, tap the star to keep it for one-tap reuse.'), (el) => {
      el.querySelectorAll('[data-use]').forEach((b) => { b.onclick = () => { const m = Object.assign({}, data.bookmarks.find((x) => x.id === b.dataset.use)); delete m.id; txForm(null, m); }; });
      el.querySelectorAll('[data-remove]').forEach((b) => { b.onclick = () => { data.bookmarks = data.bookmarks.filter((x) => x.id !== b.dataset.remove); commit(); bookmarkSheet(); }; });
    });
  }

  function filterSheet() {
    const cats = [...data.categories.expense, ...data.categories.income];
    openSheet('Filter', `<form novalidate>${field('Account', select('accountId', [['', 'All accounts'], ...accountOptions()], view.filter.accountId))}${field('Category', select('categoryId', [['', 'All categories'], ...cats.map((c) => [c.id, c.name])], view.filter.categoryId))}<div class="actions"><button type="submit" class="btn">Apply</button></div></form>`, (el) => {
      const form = $('form', el);
      form.onsubmit = (e) => { e.preventDefault(); view.filter = { accountId: val(form, 'accountId'), categoryId: val(form, 'categoryId') }; closeSheet(); render(); };
    });
  }

  function simpleForm(title, html, onSave, onDelete, back, onMount) {
    openSheet(title, `<form novalidate>${html}${formButtons(!!onDelete)}</form>`, (el) => {
      const form = $('form', el);
      if (back) $('[data-close]', el).onclick = () => back();
      form.onsubmit = (e) => { e.preventDefault(); const error = onSave(form); if (error) return toast(error); closeSheet(); commit(); if (back) back(form.dataset.saved); };
      if (onDelete) $('[data-delete]', el).onclick = onDelete;
      if (onMount) onMount(form, el);
    });
  }

  function accountForm(a, back) {
    const groups = [...new Set(['Cash', 'Accounts', 'Card', 'Savings', 'Investment', 'Loan', ...data.accounts.map((x) => x.group)])];
    simpleForm(a ? 'Edit account' : 'New account',
      field('Group', input('group', a ? a.group : 'Accounts', 'list="groups" placeholder="Pick or type your own"') + `<datalist id="groups">${groups.map((g) => `<option value="${esc(g)}">`).join('')}</datalist>`)
      + field('Name', input('name', a ? a.name : ''))
      + field('Opening', amountInput('opening', a ? a.opening : 0, 'data-signed'))
      + '<p class="note">Opening balance is what the account held before your first entry. Use a minus sign for money you owe.</p>',
      (f) => {
        const name = val(f, 'name'), group = val(f, 'group') || 'Accounts', opening = val(f, 'opening') ? toMinor(val(f, 'opening')) : 0;
        if (!name) return 'Enter a name';
        if (Number.isNaN(opening)) return 'Opening balance must be a number';
        const record = a || { id: S.uid() };
        Object.assign(record, { name, opening, group });
        if (!a) data.accounts.push(record);
        f.dataset.saved = record.id;
      },
      a && (() => deleteAccount(a, () => { closeSheet(); if (back) back(); })), back);
  }

  function accountList(done) {
    const back = () => accountList(done);
    openSheet(done ? 'Accounts' : 'Categories & accounts', `${done ? '' : listTabs('accounts')}<div class="card">${data.accounts.map((a) => `<div class="row"><span class="grow">${esc(a.name)}<small>${esc(a.group)}</small></span>${rowTools('item', a.id, a.name)}</div>`).join('')}</div><div class="actions"><button class="btn" data-new>Add account</button></div>`, (el) => {
      const find = (id) => data.accounts.find((a) => a.id === id);
      if (done) $('[data-close]', el).onclick = done;
      wireListTabs(el);
      $('[data-new]', el).onclick = () => accountForm(null, back);
      el.querySelectorAll('[data-item]').forEach((b) => { b.onclick = () => accountForm(find(b.dataset.item), back); });
      el.querySelectorAll('[data-delitem]').forEach((b) => { b.onclick = () => deleteAccount(find(b.dataset.delitem), back); });
    });
  }

  function billForm(b, back) {
    simpleForm(b ? 'Edit bill' : 'New bill',
      field('Name', input('name', b ? b.name : '', 'placeholder="Rent, Netflix, EMI…"'))
      + field('Amount', amountInput('amount', b ? b.amount : 0))
      + field('Next due', input('due', b ? b.due : S.today(), 'type="date"'))
      + field('Repeats', select('repeat', [['monthly', 'Monthly'], ['weekly', 'Weekly'], ['yearly', 'Yearly'], ['none', 'One time']], b ? b.repeat : 'monthly'))
      + field('Remind me', select('remind', [['both', 'Day before and on the day'], ['day', 'On the day only'], ['off', 'No reminder']], (b && b.remind) || 'both'))
      + field('Category', select('categoryId', data.categories.expense.map((c) => [c.id, c.name]), b ? b.categoryId : 'bills'))
      + field('Pay from', select('accountId', accountOptions(), b ? b.accountId : data.accounts[0].id)),
      (f) => {
        const name = val(f, 'name'), amount = toMinor(val(f, 'amount')), due = val(f, 'due');
        if (!name) return 'Enter a name';
        if (!(amount > 0)) return 'Enter an amount above 0';
        if (!due) return 'Pick a due date';
        const day = b && b.due === due ? b.day : Number(due.slice(8));
        const rec = { name, amount, due, day, repeat: val(f, 'repeat'), remind: val(f, 'remind'), categoryId: val(f, 'categoryId'), accountId: val(f, 'accountId') };
        if (b) Object.assign(b, rec); else data.bills.push(Object.assign({ id: S.uid() }, rec));
      },
      b && (() => ask(`Delete bill “${b.name}”?`, () => { data.bills = data.bills.filter((x) => x !== b); closeSheet(); commit(); }, 'Delete')), back);
  }

  function taskForm(k, back) {
    simpleForm(k ? 'Edit task' : 'New task',
      field('Task', input('title', k ? k.title : '')) + field('Due date', input('due', k ? k.due : S.today(), 'type="date"')),
      (f) => {
        const title = val(f, 'title');
        if (!title) return 'Enter the task';
        if (k) Object.assign(k, { title, due: val(f, 'due') }); else data.tasks.push({ id: S.uid(), title, due: val(f, 'due'), done: false });
      },
      k && (() => ask('Delete this task?', () => { data.tasks = data.tasks.filter((x) => x !== k); closeSheet(); commit(); }, 'Delete')), back);
  }

  function budgetForm(key) {
    const label = key === 'total' ? 'Total monthly budget' : cat('expense', key).name + ' budget';
    simpleForm(label, field('Per month', amountInput('amount', data.budgets[key])),
      (f) => {
        const amount = toMinor(val(f, 'amount'));
        if (!(amount > 0)) return 'Enter an amount above 0';
        data.budgets[key] = amount;
        setTimeout(budgetSheet);
      },
      data.budgets[key] && (() => { delete data.budgets[key]; commit(); budgetSheet(); }));
  }

  // The three lists share one screen, switched at the top (only when opened from More).
  const listTabs = (cur) => `<div class="seg listseg">${[['expense', 'Expense'], ['income', 'Income'], ['accounts', 'Accounts']].map(([k, n]) => `<button type="button" data-list="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const wireListTabs = (el) => el.querySelectorAll('[data-list]').forEach((b) => { b.onclick = () => (b.dataset.list === 'accounts' ? accountList() : categoryList(b.dataset.list)); });
  // Pick one of the app's icons, or type an emoji instead.
  const iconField = (value, set) => `<div class="iconfield"><label>Icon</label><input type="hidden" name="icon" value="${esc(value)}"><div class="iconpick" role="group" aria-label="Icons">${Ic.PICK[set].map((n) => `<button type="button" data-ic="i:${n}" class="${value === 'i:' + n ? 'on' : ''}" aria-label="${n}" aria-pressed="${value === 'i:' + n}">${Ic.svg(n)}</button>`).join('')}</div><input data-emoji maxlength="8" autocomplete="off" aria-label="Your own emoji" placeholder="Or type your own emoji" value="${esc(value && !Ic.isName(value) ? value : '')}"></div>`;
  function wireIconField(form, fallback) {
    const hidden = form.elements.icon, own = form.querySelector('[data-emoji]'), buttons = [...form.querySelectorAll('[data-ic]')];
    const show = () => buttons.forEach((b) => { const on = b.dataset.ic === hidden.value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    buttons.forEach((b) => { b.onclick = () => { hidden.value = b.dataset.ic; own.value = ''; show(); }; });
    own.addEventListener('input', () => { hidden.value = S.cleanIcon(own.value.trim()) || fallback; show(); });
  }
  function categoryList(type, done) {
    const KINDS = { fixed: 'Fixed cost', saving: 'Savings / investment' };
    const list = data.categories[type];
    const back = () => categoryList(type, done);
    const rows = list.map((c, i) => `<div class="row"><span class="emoji">${Ic.of(c.icon)}</span><button class="grow" style="text-align:left" data-item="${c.id}">${esc(c.name)}${type === 'expense' && KINDS[S.kindOf(data, c.id)] ? `<small>${KINDS[S.kindOf(data, c.id)]}</small>` : ''}</button><button class="tool" data-move="${i}:-1" aria-label="Move ${esc(c.name)} up" ${i === 0 ? 'disabled' : ''}>${ICONS.up}</button><button class="tool" data-move="${i}:1" aria-label="Move ${esc(c.name)} down" ${i === list.length - 1 ? 'disabled' : ''}>${ICONS.down}</button>${rowTools('item', c.id, c.name)}</div>`).join('');
    openSheet(done ? (type === 'expense' ? 'Expense categories' : 'Income categories') : 'Categories & accounts', `${done ? '' : listTabs(type)}<div class="actions"><button class="btn" data-new>＋ Add category</button></div><div class="card">${rows}</div>`, (el) => {
      const find = (id) => data.categories[type].find((c) => c.id === id);
      if (done) $('[data-close]', el).onclick = done;
      wireListTabs(el);
      $('[data-new]', el).onclick = () => categoryForm(type, null, back);
      el.querySelectorAll('[data-item]').forEach((b) => { b.onclick = () => categoryForm(type, find(b.dataset.item), back); });
      el.querySelectorAll('[data-delitem]').forEach((b) => { b.onclick = () => deleteCategory(type, find(b.dataset.delitem), back); });
      el.querySelectorAll('[data-move]').forEach((b) => { b.onclick = () => {
        const [i, step] = b.dataset.move.split(':').map(Number), y = sheet.scrollTop;
        [list[i], list[i + step]] = [list[i + step], list[i]];
        commit(); back(); sheet.scrollTop = y;
      }; });
    });
  }

  function categoryForm(type, c, back) {
    const kind = type === 'expense'
      ? field('Type', select('kind', [['everyday', 'Everyday spending'], ['fixed', 'Fixed cost (EMI, rent)'], ['saving', 'Savings / investment']], c ? S.kindOf(data, c.id) : 'everyday')) + '<p class="note">The type tells Insights what you can cut and what counts as saved.</p>'
      : '';
    openSheet(c ? 'Edit category' : 'New category', `<form novalidate>${field('Name', input('name', c ? c.name : ''))}${kind}${iconField(c ? c.icon || 'i:tag' : 'i:tag', type)}${formButtons(!!c)}</form>`, (el) => {
      $('[data-close]', el).onclick = () => back();
      const form = $('form', el);
      wireIconField(form, 'i:tag');
      form.onsubmit = (e) => {
        e.preventDefault();
        const name = val(form, 'name'), icon = S.cleanIcon(val(form, 'icon'));
        if (!name) return toast('Enter a name');
        const record = c || { id: S.uid() };
        Object.assign(record, { name, icon }, type === 'expense' ? { kind: val(form, 'kind') } : {});
        if (!c) data.categories[type].push(record);
        commit(); back(record.id);
      };
      if (c) $('[data-delete]', el).onclick = () => deleteCategory(type, c, () => back());
    });
  }

  /* ================= captured drafts ================= */
  function draftsSheet() {
    const rows = [...data.drafts].reverse().map((d) => {
      const what = d.type === 'transfer' ? 'Transfer' : cat(d.type, d.categoryId).name;
      const account = d.type === 'transfer' ? `${acc(d.accountId).name} → ${acc(d.toAccountId).name}` : acc(d.accountId).name;
      return `<div class="card draft"><div class="row"><span class="grow">${esc(d.note || what)}<small>${fmtDay(d.date)} ${esc(d.time || '')} · ${esc(what)} · ${esc(account)}</small></span><span class="amt ${d.type === 'income' ? 'inc' : d.type === 'expense' ? 'exp' : ''}">${money(d.amount)}</span></div>
        <p class="source">${esc(d.text)}</p>
        <div class="actions"><button class="btn alt" data-dismiss="${d.id}">Dismiss</button><button class="btn alt" data-editdraft="${d.id}">Edit</button><button class="btn" data-approve="${d.id}">Approve</button></div></div>`;
    }).join('');
    const all = data.drafts.length > 1 ? `<div class="actions"><button class="btn" data-all>Approve all ${data.drafts.length}</button></div>` : '';
    openSheet('To review', rows ? all + rows : empty('Nothing to review.'), (el) => {
      const y = () => sheet.scrollTop;
      const again = (top) => { commit(); draftsSheet(); sheet.scrollTop = top; };
      el.querySelectorAll('[data-approve]').forEach((b) => { b.onclick = () => { const top = y(), added = data.drafts.filter((d) => d.id === b.dataset.approve); P.approve(data, b.dataset.approve); again(top); toast('Added'); lucyReact(added); }; });
      el.querySelectorAll('[data-dismiss]').forEach((b) => { b.onclick = () => { const top = y(); data.drafts = data.drafts.filter((d) => d.id !== b.dataset.dismiss); again(top); }; });
      el.querySelectorAll('[data-editdraft]').forEach((b) => { b.onclick = () => {
        const d = Object.assign({}, data.drafts.find((x) => x.id === b.dataset.editdraft));
        const draftId = d.id;
        delete d.id; delete d.source; delete d.text;
        txForm(null, Object.assign(d, { draftId }));
      }; });
      if (all) $('[data-all]', el).onclick = () => ask(`Add all ${data.drafts.length} as transactions?`, () => { const added = data.drafts.slice(); added.forEach((d) => P.approve(data, d.id)); again(0); lucyReact(added); }, 'Add all');
    });
  }

  // Messages the Android listener queued while the app was closed.
  function collectCaptured() {
    if (!window.Android) return;
    let queued = [];
    try { queued = JSON.parse(window.Android.peekCaptured() || '[]'); } catch (e) { return; }
    if (!queued.length) return;
    const added = P.ingest(data, queued);
    if (S.save(data) === false) return; // keep the queue until the drafts are safely stored
    window.Android.ackCaptured(queued.length);
    if (added) {
      render(); toast(`${added} new transaction${added > 1 ? 's' : ''} to review`);
      // Spending has already happened, so Lucy cries now; income is celebrated when you approve it.
      lucyReact(data.drafts.slice(-added).filter((d) => d.type === 'expense'));
    }
  }

  function captureSheet() {
    const phone = !!window.Android, on = phone && window.Android.captureEnabled();
    openSheet('Auto-capture', `
      <div class="card"><div class="row"><span class="grow">Read payment notifications<small>${phone ? (on ? 'On' : 'Off') : 'Works in the installed Android app'}</small></span>${phone ? `<button class="btn" data-settings>${on ? 'Settings' : 'Turn on'}</button>` : ''}</div></div>
      <p class="note">Payment alerts and bank SMS notifications become drafts. Nothing is added until you approve it. Android gives this access to all notifications; the app keeps only ones that look like payments, skips OTPs and chat apps, and has no internet access.</p>
      <div class="card"><h2>Try it with a message</h2><div class="field"><textarea rows="3" placeholder="You paid ₹42 to Sri Sai Bakery" aria-label="Payment message"></textarea></div><div class="actions"><button class="btn" data-read>Create draft</button></div></div>`, (el) => {
      if (phone) $('[data-settings]', el).onclick = () => window.Android.openCaptureSettings();
      $('[data-read]', el).onclick = () => {
        const text = $('textarea', el).value.trim();
        if (!text) return toast('Paste or type a payment message');
        if (!P.ingest(data, [{ app: 'manual', text, at: Date.now() }])) return toast('No new payment found in that message');
        commit(); draftsSheet();
      };
    });
  }

  function listSheet(title, list, addDate) {
    const add = addDate ? '<div class="actions"><button class="btn" data-add>Add on this day</button></div>' : '';
    openSheet(title, add + (list.length ? dayGroups(list) : empty('Nothing here yet.')), (el) => {
      if (addDate) $('[data-add]', el).onclick = () => txForm(null, { date: addDate });
      el.querySelectorAll('[data-newon]').forEach((b) => { b.onclick = () => txForm(null, { date: b.dataset.newon }); });
      el.querySelectorAll('[data-tx]').forEach((b) => { b.onclick = () => txForm(data.tx.find((t) => t.id === b.dataset.tx)); });
    });
  }

  function searchSheet() {
    openSheet('Search', '<div class="field"><input class="search" placeholder="Note, category, account or amount"></div><div data-results></div>', (el) => {
      const box = $('.search', el), out = $('[data-results]', el);
      box.oninput = () => {
        const q = box.value.trim().toLowerCase();
        const hits = !q ? [] : data.tx.filter((t) => [t.note, t.desc, t.type === 'transfer' ? 'transfer' : cat(t.type, t.categoryId).name, acc(t.accountId).name, String(t.amount / 100)].join(' ').toLowerCase().includes(q))
          .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200);
        out.innerHTML = hits.length ? `<div class="card">${hits.map((t) => txRow(t, true)).join('')}</div>` : q ? empty('No matches.') : '';
        out.querySelectorAll('[data-tx]').forEach((b) => { b.onclick = () => txForm(data.tx.find((t) => t.id === b.dataset.tx)); });
      };
      box.focus();
    });
  }

  /* ================= reports ================= */
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  function periodFor(key) {
    const now = S.today(), month = (mk) => [mk + '-01', mk + '-' + String(S.daysInMonth(mk)).padStart(2, '0')];
    if (key === 'view') return month(view.month);
    if (key === 'last') return month(S.addMonths(S.monthKey(now), -1));
    if (key === 'year') return [view.month.slice(0, 4) + '-01-01', view.month.slice(0, 4) + '-12-31'];
    const dates = data.tx.map((t) => t.date).sort();
    return [dates[0] || now, dates[dates.length - 1] || now];
  }

  function saveExcel(from, to) {
    saveBytes(`mymoney-${from}-to-${to}.xlsx`, XLSX_MIME, R.xlsx(data, from, to));
  }

  function reportHtml(from, to) {
    const r = R.build(data, from, to);
    const table = (title, heads, rows) => rows.length ? `<h3>${title}</h3><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
    const share = (c) => (c.share * 100).toFixed(1) + '%';
    return `<div class="report"><h2>Nidhi report</h2><p>${fmtDay(from)} to ${fmtDay(to)}</p>`
      + table('Summary', ['Income', 'Expenses', 'Net', 'Saved / invested'], [[money(r.totals.income), money(r.totals.expense), money(r.totals.total), money(r.saved)]])
      + table('Expenses by category', ['Category', 'Share', 'Amount'], r.expense.map((c) => [esc(c.name), share(c), money(c.amount)]))
      + table('Income by category', ['Category', 'Share', 'Amount'], r.income.map((c) => [esc(c.name), share(c), money(c.amount)]))
      + table('By month', ['Month', 'Income', 'Expenses', 'Net'], r.months.map((m) => [fmtMonth(m.month), money(m.income), money(m.expense), money(m.total)]))
      + table('Account balances at end of period', ['Account', 'Balance'], r.accounts.map((a) => [esc(a.name), money(a.balance)]))
      + table(`Transactions (${r.list.length})`, ['Date', 'Category', 'Note', 'Amount'], r.list.map((t) => [fmtDay(t.date), esc(t.type === 'transfer' ? 'Transfer' : cat(t.type, t.categoryId).name), esc(t.note), (t.type === 'income' ? '+ ' : t.type === 'expense' ? '− ' : '') + money(t.amount)]))
      + '</div>';
  }

  function reportView(from, to) {
    openSheet('Report', `<div class="actions"><button class="btn" data-pdf>Save as PDF / Print</button></div>${reportHtml(from, to)}`, (el) => {
      $('[data-close]', el).onclick = () => reportsSheet('custom', from, to);
      $('[data-pdf]', el).onclick = () => {
        $('#print').innerHTML = reportHtml(from, to);
        if (window.Android) window.Android.printPage(`mymoney-${from}-to-${to}`); else window.print();
      };
    });
  }

  function reportsSheet(key = 'view', from, to) {
    if (key !== 'custom') [from, to] = periodFor(key);
    const r = R.build(data, from, to);
    const options = [['view', fmtMonth(view.month)], ['last', 'Last month'], ['year', 'Year ' + view.month.slice(0, 4)], ['all', 'All time'], ['custom', 'Custom dates']];
    openSheet('Reports & downloads', `
      <div class="card">${field('Period', select('period', options, key))}${field('From', input('from', from, 'type="date"'))}${field('To', input('to', to, 'type="date"'))}</div>
      ${summary([['Income', r.totals.income, 'inc'], ['Expenses', r.totals.expense, 'exp'], ['Net', r.totals.total]])}
      <p class="note">${r.list.length} transaction${r.list.length === 1 ? '' : 's'} in this period.</p>
      <div class="card">
        <button class="row" data-xlsx><span class="emoji">${Ic.svg('table')}</span><span class="grow">Download Excel<small>Summary, transactions, months, accounts, budgets, bills, tasks</small></span></button>
        <button class="row" data-view><span class="emoji">${Ic.svg('file')}</span><span class="grow">PDF report<small>View, then save as PDF or print</small></span></button>
        <button class="row" data-share><span class="emoji">${Ic.svg('share')}</span><span class="grow">Share Excel file<small>Send the workbook to another app</small></span></button>
        <button class="row" data-csv><span class="emoji">${Ic.svg('download')}</span><span class="grow">Download CSV<small>Transactions only</small></span></button>
      </div>`, (el) => {
      const at = (n) => $(`[name="${n}"]`, el);
      const range = () => [at('from').value, at('to').value];
      const valid = () => { const [a, b] = range(); if (a && b && a <= b) return true; toast('Pick a From date on or before the To date'); return false; };
      at('period').onchange = () => reportsSheet(at('period').value, ...range());
      at('from').onchange = at('to').onchange = () => { const [a, b] = range(); if (a && b && a <= b) reportsSheet('custom', a, b); };
      $('[data-share]', el).onclick = () => { if (valid()) { const [a, b] = range(); ask('Share the full Excel file, including notes and account names?', () => shareFile(`mymoney-${a}-to-${b}.xlsx`, XLSX_MIME, R.xlsx(data, a, b)), 'Share'); } };
      $('[data-xlsx]', el).onclick = () => { if (valid()) saveExcel(...range()); };
      $('[data-view]', el).onclick = () => { if (valid()) reportView(...range()); };
      $('[data-csv]', el).onclick = () => { if (valid()) saveFile(`mymoney-${range().join('-to-')}.csv`, 'text/csv', S.toCSV(Object.assign({}, data, { tx: S.inRange(data, ...range()) }))); };
    });
  }

  /* ================= reminders ================= */
  function remindersSheet() {
    const r = Rm.settings(data), phone = !!window.Android;
    const allowed = phone && window.Android.notificationsAllowed();
    const check = (name, text) => `<label class="opt"><input type="checkbox" name="${name}" ${r[name] ? 'checked' : ''}> ${text}</label>`;
    const upcoming = Rm.plan(data).slice(0, 6).map((x) => `<div class="row"><span class="grow">${esc(x.title)}<small>${esc(x.text)}</small></span><span class="amt muted">${new Date(x.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></div>`).join('');
    openSheet('Reminders', `
      ${phone && !allowed ? '<div class="card"><div class="row"><span class="grow">Notifications are off<small>Reminders cannot appear until you allow them</small></span><button class="btn" data-allow>Allow</button></div></div>' : ''}
      ${phone ? '' : '<p class="note warnbox">Notifications ring only in the installed Android app. This preview shows what is scheduled.</p>'}
      <div class="card"><h2>Monthly recap</h2>${check('recap', 'A notification on the last evening of each month')}</div>
      <div class="card"><h2>Every night</h2>${check('daily', '“Did you track today’s spending?”')}${field('Time', input('dailyTime', r.dailyTime, 'type="time"'))}${check('skipIfLogged', 'Skip if I already added something today')}</div>
      <div class="card"><h2>Bills and tasks</h2>${check('bills', 'Bills: day before and on the due date')}${check('tasks', 'Tasks on their due date')}${field('Time', input('billTime', r.billTime, 'type="time"'))}</div>
      <div class="card"><h2>Your reminders</h2>${data.bills.filter((b) => !b.done).map((b) => `<button class="row" data-rbill="${b.id}"><span class="grow">${esc(b.name)} · ${money(b.amount)}<small>${esc(fmtDay(b.due))} · ${b.repeat === 'none' ? 'one time' : esc(b.repeat)}${b.remind === 'off' ? ' · reminder off' : ''}</small></span><span class="muted">Edit</span></button>`).join('') + data.tasks.filter((k) => !k.done).map((k) => `<button class="row" data-rtask="${k.id}"><span class="grow">${esc(k.title)}<small>${k.due ? esc(fmtDay(k.due)) : 'No date'} · task</small></span><span class="muted">Edit</span></button>`).join('') || '<div class="row muted">None yet. Add one below.</div>'}</div>
      <div class="card"><h2>Coming up</h2>${upcoming || '<div class="row muted">Nothing scheduled.</div>'}</div>
      <div class="actions"><button class="btn alt" data-newbill>＋ Add a bill reminder</button></div>`, (el) => {
      el.querySelectorAll('input').forEach((i) => { i.onchange = () => {
        if (i.type === 'time' && !i.value) return;
        const y = sheet.scrollTop;
        data.settings.reminders = Object.assign(Rm.settings(data), { [i.name]: i.type === 'checkbox' ? i.checked : i.value });
        commit(); remindersSheet(); sheet.scrollTop = y;
      }; });
      if ($('[data-allow]', el)) $('[data-allow]', el).onclick = () => window.Android.requestNotifications();
      $('[data-newbill]', el).onclick = () => billForm(null, remindersSheet);
      el.querySelectorAll('[data-rbill]').forEach((b) => { b.onclick = () => billForm(data.bills.find((x) => x.id === b.dataset.rbill), remindersSheet); });
      el.querySelectorAll('[data-rtask]').forEach((b) => { b.onclick = () => taskForm(data.tasks.find((x) => x.id === b.dataset.rtask), remindersSheet); });
    });
  }
  // Android calls this after the permission prompt closes.
  window.onNotificationPermission = () => { syncReminders(); if (!sheet.hidden && $('h1', sheet).textContent === 'Reminders') remindersSheet(); };

  /* ================= Monthly recap: a story of the month ================= */
  const DOW = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  const pc = (x) => Math.round(Math.abs(x) * 100) + '%';
  function recapSlides(mk) {
    const r = Rc.build(data, mk), v = Rc.verdict(r), name = S.parseDate(mk + '-01').toLocaleDateString('en-GB', { month: 'long' });
    const year = mk.slice(0, 4), next = S.parseDate(S.addMonths(mk, 1) + '-01').toLocaleDateString('en-GB', { month: 'long' });
    const bot = botById(data.game.active || 'lucy');
    const out = [];
    const big = (n) => `<b class="st-big" data-count="${n}">${money(0)}</b>`;
    out.push({ theme: 'iron', html: `<p class="st-sub">${esc(year)}</p><h1 class="st-title">${esc(name)}</h1><p class="st-lead">Your month in money.</p><div class="st-bot">${botFace(bot.id)}</div><p class="st-hint">Tap to move on. Hold to pause.</p>` });
    const delta = r.change == null ? '' : `<p class="st-chip ${r.change <= 0 ? 'good' : 'warn'}">${r.change <= 0 ? '▼' : '▲'} ${pc(r.change)} ${r.change <= 0 ? 'less' : 'more'} than ${esc(fmtMonth(S.addMonths(mk, -1), { month: 'long' }))}</p>`;
    out.push({ theme: 'cap', html: `<p class="st-sub">You spent</p>${big(r.spent)}${delta}<div class="st-pair"><div><span>Earned</span><b>${money(r.earned)}</b></div><div><span>Set aside</span><b>${money(r.setAside)}</b></div></div><p class="st-note">${r.count} entries · about ${money(r.perDay)} a day</p>` });
    if (r.top) {
      const c = cat('expense', r.top.categoryId);
      out.push({ theme: 'strange', html: `<p class="st-sub">This is where you spent the most</p><div class="st-emoji" aria-hidden="true">${Ic.of(c.icon, 'cash')}</div><h2 class="st-cat">${esc(c.name)}</h2>${big(r.top.amount)}<p class="st-chip">${Math.round(r.top.share * 100)}% of everything you spent</p>` });
    }
    if (r.top3.length > 1) {
      out.push({ theme: 'panther', html: `<p class="st-sub">Your top ${r.top3.length}</p><div class="st-bars3">${r.top3.map((x, i) => { const c = cat('expense', x.categoryId); return `<div class="st-b3" style="--w:${Math.max(8, Math.round(x.share / r.top3[0].share * 100))}%;--d:${i * 160}ms"><span class="st-b3n">${Ic.of(c.icon)} ${esc(c.name)}</span><i><u></u></i><span class="st-b3v">${money(x.amount)}</span></div>`; }).join('')}</div>` });
    }
    if (r.biggest || r.busiest) {
      const bi = r.biggest, bu = r.busiest;
      out.push({ theme: 'thor', html: `<p class="st-sub">The big moments</p>${bi ? `<div class="st-card"><span>Biggest single spend</span><b>${money(bi.amount)}</b><small>${esc(bi.note || cat('expense', bi.categoryId).name)} · ${esc(fmtDay(bi.date))}</small></div>` : ''}${bu ? `<div class="st-card"><span>Busiest day</span><b>${money(bu.amount)}</b><small>${esc(fmtDay(bu.date))}</small></div>` : ''}` });
    }
    {
      const dots = Array.from({ length: r.days }, (_, i) => { const d = `${mk}-${String(i + 1).padStart(2, '0')}`; const spent = data.tx.some((t) => t.date === d && t.type === 'expense' && !t.free && S.kindOf(data, t.categoryId) !== 'saving'); return `<i class="${spent ? 's' : 'c'}" style="--i:${i}"></i>`; }).join('');
      out.push({ theme: 'hulk', html: `<p class="st-sub">Your rhythm</p><b class="st-big" data-count="${r.calmDays}" data-plain="1">0</b><p class="st-lead">calm day${r.calmDays === 1 ? '' : 's'} with no spending</p><div class="st-dots" aria-hidden="true">${dots}</div>${r.topWeekday ? `<p class="st-note">${DOW[r.topWeekday.dow]} are your big days, about ${money(r.topWeekday.avg)} on average.</p>` : ''}` });
    }
    if (r.grew || r.shrank) {
      const row = (x, up) => { if (!x) return ''; const c = cat('expense', x.categoryId); return `<div class="st-card ${up ? 'up' : 'down'}"><span>${up ? 'Climbed the most' : 'Cooled the most'}</span><b>${c.icon ? Ic.of(c.icon) : ''} ${esc(c.name)}</b><small>${up ? '▲' : '▼'} ${money(x.change)} vs last month</small></div>`; };
      out.push({ theme: 'iron', html: `<p class="st-sub">What changed</p>${row(r.shrank, false)}${row(r.grew, true)}` });
    }
    if (r.setAside > 0 || r.jars.length) {
      out.push({ theme: 'cap', html: `<p class="st-sub">You put away</p>${big(r.setAside)}${r.savingsRate != null && r.savingsRate > 0 ? `<p class="st-chip good">You kept ${pc(r.savingsRate)} of what you earned</p>` : ''}${r.jars.length ? `<div class="st-jars">${r.jars.slice(0, 3).map((j) => `<div><span>${Ic.of(j.icon, 'jar')} ${esc(j.name)}</span><b>+${money(j.put)}</b></div>`).join('')}</div>` : ''}` });
    }
    out.push({ theme: 'strange', ms: 9000, html: `<p class="st-sub">${v.tone === 'win' ? 'Well done' : 'Keep going'}</p><h2 class="st-verdict">${esc(v.line)}</h2><p class="st-lead">${esc(next)} is a fresh page. You already know where to look.</p><div class="st-actions"><button class="st-btn" data-recap-share>Share this recap</button><button class="st-btn alt" data-recap-done>Done</button></div>` });
    return { slides: out, r, name };
  }
  function recapText(r, name) {
    const c = r.top ? cat('expense', r.top.categoryId).name : null;
    return `My ${name} recap: spent ${money(r.spent)}, set aside ${money(r.setAside)}${c ? `, most on ${c}` : ''}, ${r.calmDays} calm day${r.calmDays === 1 ? '' : 's'}. (Nidhi)`;
  }
  function openRecap(mk) {
    const { slides, r, name } = recapSlides(mk);
    if (r.empty) {
      const latest = data.tx.map((t) => S.monthKey(t.date)).sort().pop();
      return latest && latest !== mk ? openRecap(latest) : toast('Add an entry first, then your recap can be shown and shared');
    }
    const seen = new Set(Array.isArray(data.settings.recapSeen) ? data.settings.recapSeen : []); seen.add(mk);
    data.settings.recapSeen = [...seen].filter((m) => /^\d{4}-\d{2}$/.test(m)).slice(-36); S.save(data);
    window.Stories.open(slides, {
      label: `${name} recap`, format: (n) => money(n),
      onSlide: (i, stage, el) => {
        const share = $('[data-recap-share]', stage), done = $('[data-recap-done]', stage);
        if (share) share.onclick = (e) => { e.stopPropagation(); shareText(recapText(r, name)); };
        if (done) done.onclick = (e) => { e.stopPropagation(); window.Stories.close(); };
      },
      onClose: () => render(),
    });
  }
  function recapListSheet() {
    const months = [...new Set(data.tx.map((t) => S.monthKey(t.date)))].sort().reverse().slice(0, 18);
    if (!months.length) return toast('Add an entry first, then your recap can be shown and shared');
    openSheet('Monthly recap', `<p class="note">Pick a month to watch it. You can share it from the last slide.</p><div class="card">${months.map((m) => `<button class="row" data-recap="${m}"><span class="emoji">${Ic.svg('film')}</span><span class="grow">${esc(fmtMonth(m, { month: 'long', year: 'numeric' }))}<small>${esc(money(S.totals(S.inMonth(data, m)).expense))} spent</small></span><span class="muted">▶</span></button>`).join('') || '<div class="row muted">Add a few entries and your first recap will appear here.</div>'}</div><p class="note">A recap is ready each month on the last evening. You get one quiet notification, with no amounts in it.</p>`, (el) => {
      el.querySelectorAll('[data-recap]').forEach((b) => { b.onclick = () => { closeSheet(); openRecap(b.dataset.recap); }; });
    });
  }
  // On launch, or when the app is opened from the notification: offer the recap once.
  function maybeAutoRecap() {
    if (!$('#lock').hidden || (window.Stories && window.Stories.isOpen()) || !$('#sheet').hidden) return;
    const mk = Rc.due(data)[0];
    if (mk) openRecap(mk);
  }

  /* ================= pictures and sharing ================= */
  function dashboardImage() {
    const range = periodRange();
    if (view.insights && view.period === 'period') {
      const x = S.rangeInsights(data, range.from, range.to);
      return Sh.draw({
        title: 'Nidhi · Insights', period: range.label,
        tiles: [['Income', money(x.totals.income), '#4a9bf5'], ['Spent', money(x.totals.expense), '#ff6157'], ['Savings rate', x.savingsRate == null ? '—' : Math.round(x.savingsRate * 100) + '%'], ['Per day', money(x.perDay)]],
        notes: x.rising.map((c) => `${cat('expense', c.categoryId).name} is up ${money(c.change)} on the ${x.days} days before.`),
        bars: x.series.slice(0, 12).map((m) => ({ label: m.from.slice(8) + '/' + m.from.slice(5, 7), income: m.income, expense: m.expense })),
        list: x.biggest.map((t) => [t.note || cat('expense', t.categoryId).name, money(t.amount)]),
      });
    }
    if (view.insights) {
      const x = S.insights(data, view.month);
      return Sh.draw({
        title: 'Nidhi · Insights', period: fmtMonth(view.month, { month: 'long', year: 'numeric' }),
        tiles: [['Income', money(x.totals.income), '#4a9bf5'], ['Spent', money(x.totals.expense), '#ff6157'],
          ['Savings rate', x.savingsRate == null ? '—' : Math.round(x.savingsRate * 100) + '%'], [x.isCurrent ? 'Likely month total' : 'Month total', money(x.forecast)]],
        notes: insightFlags(x).map((f) => f[1]),
        bars: S.trend(data, view.month, 6).map((m) => ({ label: fmtMonth(m.month, { month: 'short' }), income: m.income, expense: m.expense })),
        list: x.biggest.map((t) => [t.note || cat('expense', t.categoryId).name, money(t.amount)]),
      });
    }
    const list = S.inRange(data, range.from, range.to), t = S.totals(list), type = view.statType;
    return Sh.draw({
      title: type === 'expense' ? 'Nidhi · Expenses' : 'Nidhi · Income', period: range.label,
      tiles: [['Income', money(t.income), '#4a9bf5'], ['Expenses', money(t.expense), '#ff6157'], ['Net', money(t.total)]],
      pie: S.byCategory(list, type).map((it, i) => ({ name: cat(type, it.categoryId).name, share: it.share, value: money(it.amount), color: COLORS[i % COLORS.length] })),
    });
  }
  const imageName = () => `mymoney-${view.insights ? 'insights' : view.statType}-${periodRange().from}.png`;

  function shareFile(name, mime, bytes) {
    if (window.Android) return window.Android.shareFile(name, mime, base64(bytes));
    const file = new File([bytes], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    saveBytes(name, mime, bytes);
    toast('Sharing is not available here, so the file was downloaded');
  }

  function copyText(text) {
    if (window.Android) { window.Android.copyText(text); return toast('Copied'); }
    navigator.clipboard.writeText(text).then(() => toast('Copied'), () => toast('Select the text and copy it'));
  }

  function shareText(text) {
    if (window.Android) return window.Android.shareText(text);
    if (navigator.share) return navigator.share({ text }).catch(() => {});
    copyText(text);
  }

  /* ================= import from Excel ================= */
  function importSheet() {
    openSheet('Import from Excel', `<p class="note">Your file is read on this phone and is not sent anywhere. Date and Amount are required in every row.</p>
      <div class="actions stack"><button class="btn alt" data-template>1. Save the template</button><button class="btn" data-pickfile>2. Choose your file</button></div>
      <p class="note">You can also pick a file from another money app if its first row has columns named Date and Amount.</p>`, (el) => {
      $('[data-template]', el).onclick = () => saveBytes('nidhi-import-template.xlsx', XLSX_MIME, R.workbook(Im.template(data)));
      $('[data-pickfile]', el).onclick = () => $('#xfile').click();
    });
  }
  function importPreview(p) {
    const t = S.totals(p.ok), dates = p.ok.map((x) => x.date).sort(), n = p.ok.length;
    const line = (name, value) => `<div class="row"><span class="grow">${name}</span><span class="amt">${value}</span></div>`;
    const bad = p.bad.slice(0, 50).map((b) => `<div class="row"><span class="grow">Row ${b.row}<small class="late">${esc(b.why.join('; '))}</small></span></div>`).join('');
    openSheet('Check before importing', `
      <div class="card">${line('Ready to import', n)}${n ? line('Dates', `${esc(fmtDay(dates[0]))} – ${esc(fmtDay(dates[n - 1]))}`) + line('Income', money(t.income)) + line('Expenses', money(t.expense)) : ''}
        ${p.dupes ? line('Already in the app, skipped', p.dupes) : ''}
        ${p.newCategories.length ? `<div class="row"><span class="grow">New categories<small>${esc(p.newCategories.map((c) => c.name).join(', '))}</small></span></div>` : ''}
        ${p.newAccounts.length ? `<div class="row"><span class="grow">New accounts<small>${esc(p.newAccounts.map((a) => a.name).join(', '))}</small></span></div>` : ''}</div>
      ${p.bad.length ? `<div class="card"><h2>${p.bad.length} row${p.bad.length === 1 ? ' has' : 's have'} a problem</h2>${bad}${p.bad.length > 50 ? `<div class="row muted">And ${p.bad.length - 50} more.</div>` : ''}</div>` : ''}
      <div class="actions stack">${n ? `<button class="btn" data-go>${p.bad.length ? `Import the other ${n}` : `Import ${n} entr${n === 1 ? 'y' : 'ies'}`}</button>` : ''}<button class="btn alt" data-cancel>${p.bad.length ? 'Cancel and fix the file' : 'Cancel'}</button></div>`, (el) => {
      $('[data-cancel]', el).onclick = closeSheet;
      if ($('[data-go]', el)) $('[data-go]', el).onclick = () => {
        Im.apply(data, p);
        view.month = S.monthKey(dates[n - 1]);
        closeSheet(); commit(); toast(`${n} entr${n === 1 ? 'y' : 'ies'} imported`);
      };
    });
  }
  $('#xfile').onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > Im.MAX_BYTES) return toast('That file is too large to import');
    file.arrayBuffer()
      .then((buf) => Im.read(file.name, new Uint8Array(buf)))
      .then((rows) => importPreview(Im.plan(data, rows, { uid: S.uid })))
      .catch((err) => toast(err && err.message ? err.message : 'That file could not be read', 5000));
  };

  /* ================= recycle bin ================= */
  function binSheet() {
    const list = S.liveBin(data.bin).slice().sort((a, b) => b.at - a.at);
    const rows = list.map((b) => {
      const d = b.data, title = b.kind === 'all' ? `Everything · ${(d.tx || []).length} entries` : `${d.note || cat(d.type, d.categoryId).name || d.type} · ${money(d.amount)}`;
      const when = b.kind === 'all' ? 'Erased ' + fmtDay(S.ymd(new Date(b.at))) : fmtDay(d.date);
      return `<div class="row"><span class="grow">${esc(title)}<small>${esc(when)} · ${S.daysLeft(b)} day${S.daysLeft(b) === 1 ? '' : 's'} left</small></span><button class="btn alt" data-unbin="${b.id}">Restore</button><button class="tool" data-purge="${b.id}" aria-label="Delete for good">${ICONS.trash}</button></div>`;
    }).join('');
    openSheet('Recycle bin', `<p class="note">Deleted items stay for 30 days, then they are removed by themselves.</p><div class="card">${rows || '<div class="row muted">Nothing here.</div>'}</div>${list.length ? '<div class="actions"><button class="btn alt" data-empty>Empty the bin</button></div>' : ''}`, (el) => {
      el.querySelectorAll('[data-unbin]').forEach((b) => { b.onclick = () => { data = S.unbin(data, b.dataset.unbin); commit(); toast('Restored'); binSheet(); }; });
      el.querySelectorAll('[data-purge]').forEach((b) => { b.onclick = () => ask('Delete this for good? It cannot be brought back.', () => { S.purge(data, b.dataset.purge); commit(); binSheet(); }, 'Delete'); });
      if ($('[data-empty]', el)) $('[data-empty]', el).onclick = () => ask('Empty the bin? Nothing in it can be brought back.', () => { S.purge(data); commit(); binSheet(); }, 'Empty');
    });
  }

  /* ================= files, PIN ================= */
  function saveFile(name, mime, text) {
    if (window.Android) return window.Android.exportFile(name, mime, text);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function base64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }

  function saveBytes(name, mime, bytes) {
    if (window.Android) return window.Android.exportBase64(name, mime, base64(bytes));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: mime }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Idempotency: a double tap on Save must not create two entries, so a second submit of the same form within 700 ms is dropped.
  document.addEventListener('submit', (e) => {
    const f = e.target, now = Date.now();
    if (f._sentAt && now - f._sentAt < 700) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    f._sentAt = now;
  }, true);

  $('#file').onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return toast('That file is too large to be a backup');
    file.text().then((text) => {
      const incoming = S.normalize(JSON.parse(text));
      ask(`Replace current data with this backup (${incoming.tx.length} transactions)?`, () => { for (const k of ['pin', 'lockAfter', 'pinFails', 'lockedUntil']) { if (data.settings[k] === undefined) delete incoming.settings[k]; else incoming.settings[k] = data.settings[k]; } incoming.bin = S.liveBin(data.bin); data = incoming; commit(); toast('Restored'); }, 'Restore');
    }).catch(() => toast('That file is not a valid backup'));
  };

  // The PIN keeps casual onlookers out; it does not encrypt the data.
  const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
  // New PINs are stored as "v2:salt:hash": a random salt per install and 150,000 rounds of PBKDF2, so a copied data file
  // cannot be cracked with a ready-made table and each guess is slow. Older plain hashes still work and are upgraded on the next unlock.
  async function derive(pin, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 150000 }, key, 256));
  }
  async function hashPin(pin) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return 'v2:' + hex(salt) + ':' + await derive(pin, salt);
  }
  async function checkPin(pin, stored) {
    if (typeof stored === 'string' && stored.startsWith('v2:')) {
      const [, saltHex, want] = stored.split(':');
      const salt = new Uint8Array((saltHex.match(/../g) || []).map((h) => parseInt(h, 16)));
      const got = await derive(pin, salt);
      let diff = got.length ^ want.length; for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ (want.charCodeAt(i) || 0);
      return diff === 0;
    }
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mymoney:' + pin))) === stored;
  }
  const LOCK_CHOICES = [[0, 'Right away'], [60, 'After 1 minute'], [300, 'After 5 minutes'], [900, 'After 15 minutes']];
  function lockWhenSheet() {
    const cur = data.settings.lockAfter || 0;
    openSheet('Lock when I leave', `<div class="card">${LOCK_CHOICES.map(([v, n]) => `<button class="row" data-lw="${v}"><span class="grow">${n}</span><span class="${cur === v ? 'ok' : 'muted'}">${cur === v ? Ic.svg('check') : ''}</span></button>`).join('')}</div><p class="note">How long the app can stay out of sight before it asks for your PIN again.</p>`, (el) => {
      el.querySelectorAll('[data-lw]').forEach((b) => { b.onclick = () => { data.settings.lockAfter = Number(b.dataset.lw); closeSheet(); commit(); }; });
    });
  }
  let heldAtStart = false;
  // The wait after wrong PINs is timed twice: by the clock, and by a timer the clock cannot move.
  let pinHold = 0;
  const pinWait = () => Math.max((data.settings.lockedUntil || 0) - Date.now(), pinHold - performance.now());
  const holdPin = () => { const n = data.settings.pinFails || 0; if (n && n % 5 === 0) pinHold = performance.now() + 30000 * (n / 5); };
  function lockIfNeeded() {
    const lock = $('#lock');
    if (!data.settings.pin || !lock.hidden) return;
    if (window.Stories) window.Stories.close();
    hideKeypad();
    for (const id of ['#dialog', '#unlock', '#quick']) { const el = $(id); if (el) el.hidden = true; }
    lock.innerHTML = '<h2>' + Ic.svg('lock') + ' Enter PIN</h2><input type="password" inputmode="numeric" maxlength="4" autocomplete="off"><p class="note" role="alert"></p>';
    lock.hidden = false;
    const behind = (on) => { for (const el of document.body.children) if (el !== lock && el.tagName !== 'SCRIPT') el.inert = on; };
    behind(true);
    if (!heldAtStart) { heldAtStart = true; holdPin(); }
    const box = $('input', lock);
    // Every 5 wrong tries pauses entry, for longer each time, even if the app is restarted.
    const say = (text) => { $('p', lock).textContent = text; };
    box.oninput = async () => {
      if (box.value.length < 4) return;
      const pin = box.value, s = data.settings, wait = pinWait();
      box.value = '';
      if (wait > 0) return say(`Too many tries. Wait ${Math.ceil(wait / 1000)} seconds.`);
      if (await checkPin(pin, s.pin)) {
        delete s.pinFails; delete s.lockedUntil;
        if (!String(s.pin).startsWith('v2:')) s.pin = await hashPin(pin);   // upgrade an old hash
        S.save(data);
        lock.hidden = true; lock.innerHTML = ''; behind(false);
        setTimeout(maybeAutoRecap, 400);
        return;
      }
      s.pinFails = (s.pinFails || 0) + 1;
      if (s.pinFails % 5 === 0) s.lockedUntil = Date.now() + 30000 * (s.pinFails / 5);
      holdPin();
      S.save(data);
      say(s.pinFails % 5 === 0 ? `Too many tries. Wait ${30 * (s.pinFails / 5)} seconds.` : 'Wrong PIN');
    };
    box.focus();
  }
  function pinForm() {
    if (data.settings.pin) return openSheet('Turn off the app lock', `<form novalidate>${field('Current PIN', input('a', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="off"'))}<div class="actions"><button type="submit" class="btn">Turn off</button></div></form>`, (el) => {
      const form = $('form', el);
      form.onsubmit = async (e) => {
        e.preventDefault();
        const s = data.settings;
        if (pinWait() > 0) return toast(`Too many tries. Wait ${Math.ceil(pinWait() / 1000)} seconds.`);
        if (!(await checkPin(val(form, 'a'), s.pin))) {
          s.pinFails = (s.pinFails || 0) + 1;
          if (s.pinFails % 5 === 0) s.lockedUntil = Date.now() + 30000 * (s.pinFails / 5);
          holdPin(); S.save(data);
          return toast('Wrong PIN');
        }
        s.pin = ''; delete s.pinFails; delete s.lockedUntil;
        closeSheet(); commit(); toast('App lock off');
      };
    });
    openSheet('Set PIN', `<form novalidate>${field('4-digit PIN', input('a', '', 'type="password" inputmode="numeric" maxlength="4"'))}${field('Repeat', input('b', '', 'type="password" inputmode="numeric" maxlength="4"'))}${formButtons(false)}</form><p class="note">If you forget the PIN you will need to clear the app’s data, so keep a backup.</p>`, (el) => {
      const form = $('form', el);
      form.onsubmit = async (e) => {
        e.preventDefault();
        const a = val(form, 'a');
        if (!/^\d{4}$/.test(a)) return toast('Use exactly 4 digits');
        if (a !== val(form, 'b')) return toast('PINs do not match');
        data.settings.pin = await hashPin(a);
        closeSheet(); commit(); toast('App lock on');
      };
    });
  }

  /* ================= number keypad for amounts ================= */
  const pad = $('#keypad');
  let padInput = null;
  function showKeypad(el) {
    padInput = el;
    const key = (k, text, name) => `<button type="button" data-key="${k}"${name ? ` aria-label="${name}"` : ''}>${text}</button>`;
    pad.innerHTML = `<div class="pad-bar">${'signed' in el.dataset ? key('sign', '+ / −', 'Plus or minus') : '<span></span>'}${key('done', 'Done')}</div>
      <div class="pad-keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((k) => key(k, k)).join('')}${key('back', '⌫', 'Delete')}</div>`;
    pad.dataset.mood = sheet.dataset.mood || '';
    pad.hidden = false;
    sheet.classList.add('with-keypad');
    el.scrollIntoView({ block: 'nearest' });
  }
  function hideKeypad() {
    padInput = null;
    pad.hidden = true;
    sheet.classList.remove('with-keypad');
  }
  function pressKey(k) {
    const el = padInput;
    if (!el) return;
    if (k === 'done') { el.blur(); return hideKeypad(); }
    let from = el.selectionStart, to = el.selectionEnd;
    if (k === 'sign') el.value = el.value.startsWith('-') ? el.value.slice(1) : '-' + el.value;
    else if (k === 'back') el.setRangeText('', from === to ? Math.max(0, from - 1) : from, to, 'end');
    else el.setRangeText(k, from, to, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // Keeping the tap from moving focus leaves the cursor in the amount box.
  pad.addEventListener('pointerdown', (e) => e.preventDefault());
  pad.addEventListener('click', (e) => { const b = e.target.closest('[data-key]'); if (b) pressKey(b.dataset.key); });
  document.addEventListener('focusin', (e) => { if ('keypad' in e.target.dataset) showKeypad(e.target); else if (!pad.contains(e.target)) hideKeypad(); });
  document.addEventListener('focusout', (e) => { if (e.target === padInput && !pad.contains(e.relatedTarget)) hideKeypad(); });
  document.addEventListener('click', (e) => { if ('keypad' in e.target.dataset && pad.hidden) showKeypad(e.target); });

  /* ================= events ================= */
  // Number boxes accept numbers only, whether typed, pasted or dictated.
  const digitsOnly = (el, text) => {
    if (el.inputMode === 'numeric') return text.replace(/\D/g, '');
    const sign = 'signed' in el.dataset && text.startsWith('-') ? '-' : '';
    const [whole, ...rest] = text.replace(/[^\d.]/g, '').split('.');
    return sign + whole + (rest.length ? '.' + rest.join('').slice(0, 2) : '');
  };
  // Capture phase, so the value is already clean when the box's own handler (such as the PIN check) reads it.
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!('keypad' in el.dataset) && el.inputMode !== 'numeric') return;
    const clean = digitsOnly(el, el.value);
    if (clean === el.value) return;
    const caret = digitsOnly(el, el.value.slice(0, el.selectionStart)).length;
    el.value = clean;
    el.setSelectionRange(caret, caret);
  }, true);

  function shift(n) {
    if (view.tab === 'stats' && view.period === 'period') return;
    {
      const yearly = (view.tab === 'stats' && view.period === 'annually') || (view.tab === 'trans' && view.sub.trans === 'monthly');
      view.month = S.addMonths(view.month, yearly ? 12 * n : n);
      view.day = view.month + '-01';
    }
    render();
  }

  const ACTIONS = {
    prev: () => shift(-1),
    next: () => shift(1),
    insights: () => { view.insights = !view.insights; if (view.period === 'annually') view.period = 'monthly'; render(); },
    bookmarks: bookmarkSheet,
    filter: filterSheet,
    clearFilter: () => { view.filter = { accountId: '', categoryId: '' }; render(); },
    budget: budgetSheet,
    search: searchSheet,
    backup: () => saveFile(`mymoney-backup-${S.today()}.json`, 'application/json', JSON.stringify(S.backup(data), null, 1)),
    restore: () => $('#file').click(),
    accounts: () => accountList(),
    capture: captureSheet,
    reminders: remindersSheet,
    reports: () => reportsSheet(),
    imageSave: () => saveBytes(imageName(), 'image/png', Sh.pngBytes(dashboardImage())),
    imageShare: () => shareFile(imageName(), 'image/png', Sh.pngBytes(dashboardImage())),
    // A month's range ends on "-31" for filtering; show and share its real last day.
    recap: recapListSheet,
    togglejars: () => { data.settings.jarsHidden = !data.settings.jarsHidden; commit(); },
    vzfilter: vzFilterSheet,
    vzreset: () => { view.vz.f = { cats: [], accts: [], min: 0, max: 0, q: '' }; render(); },
    vzcum: () => { view.vz.cum = !view.vz.cum; render(); },
    vzsaved: () => { data.settings.showSaved = !data.settings.showSaved; commit(); },
    rewards: rewardsSheet,
    excel: () => saveExcel(...periodFor('view')),
    drafts: draftsSheet,
    clearDone: () => ask('Delete all completed tasks?', () => { data.tasks = data.tasks.filter((k) => !k.done); commit(); }, 'Delete'),
    reset: () => ask('Erase everything? It goes to the recycle bin, where you can bring it back for 30 days.', () => { data = S.eraseAll(data); commit(); toast('Erased. It is in the recycle bin.'); }, 'Erase'),
    bin: binSheet,
    importx: importSheet,
    catExpense: () => categoryList('expense'),
    catIncome: () => categoryList('income'),
    pin: pinForm,
    lockwhen: lockWhenSheet,
    heroes: () => { view.tab = 'journey'; view.journey = 'levels'; view.jfocus = true; render(); },
    treasury: boxSheet,
    lucy: () => {
      data.settings.lucy = data.settings.lucy === false;
      commit();
    },
    currency: () => simpleForm('Currency symbol', field('Symbol', input('c', data.settings.currency, 'maxlength="3"')), (f) => { if (!val(f, 'c')) return 'Enter a symbol'; data.settings.currency = S.cleanCurrency(val(f, 'c')); }),
  };

  $('#app').addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    const d = el.dataset;
    if (el.id === 'fab') {
      if (view.tab === 'accounts') return accountForm();
      if (view.tab === 'planner') return view.sub.planner === 'bills' ? billForm() : taskForm();
      return toggleQuick();
    }
    if (d.q) {
      toggleQuick(false);
      const current = view.month === S.monthKey(S.today());
      return txForm(null, { type: d.q, date: current ? S.today() : view.month + '-01' });
    }
    if (d.recapOpen) return openRecap(d.recapOpen);
    if (d.vzchart) { view.vz.chart = d.vzchart; return render(); }
    if (d.gkey && view.tab === 'stats') return drillGroup(d.gkey);
    if (d.jar) return jarSheet(d.jar);
    if (d.newjar) return goalForm(null, () => closeSheet());
    if (d.tab) { view.tab = d.tab; view.jfocus = d.tab === 'journey'; $('#main').scrollTop = 0; return render(); }
    if (d.jv) { view.journey = d.jv; view.jfocus = true; return render(); }
    if (d.node) return nodeSheet(d.node);
    if (d.unlock != null) return doUnlock();
    if (d.jdep) return txForm(null, { type: 'save', goalId: d.jdep });
    if (d.jedit) return goalForm(data.goals.find((x) => x.id === d.jedit), () => closeSheet());
    if (d.jgo) { view.tab = 'journey'; view.journey = d.jgo; view.jfocus = true; return render(); }
    if (d.sub) { view.sub[view.tab] = d.sub; return render(); }
    if (d.act) return ACTIONS[d.act]();
    if (d.type) { view.statType = d.type; return render(); }
    if (d.tx) return txForm(data.tx.find((t) => t.id === d.tx));
    if (d.newon) return txForm(null, { date: d.newon });
    if (d.day) {
      const list = data.tx.filter((t) => t.date === d.day);
      return list.length ? listSheet(fmtDay(d.day), list, d.day) : txForm(null, { date: d.day });
    }
    if (d.month) { view.month = d.month; view.sub.trans = 'daily'; return render(); }
    if (d.cat) return listSheet(cat(view.statType, d.cat).name, realTx(vzRows(periodRange(), view.statType).filter((t) => t.categoryId === d.cat)));
    if (d.delbill) {
      const b = data.bills.find((x) => x.id === d.delbill);
      return ask(`Delete bill “${b.name}”?`, () => { data.bills = data.bills.filter((x) => x !== b); commit(); }, 'Delete');
    }
    if (d.deltask) {
      const k = data.tasks.find((x) => x.id === d.deltask);
      return ask(`Delete task “${k.title}”?`, () => { data.tasks = data.tasks.filter((x) => x !== k); commit(); }, 'Delete');
    }
    if (d.account) return accountForm(data.accounts.find((a) => a.id === d.account));
    if (d.bill) return billForm(data.bills.find((b) => b.id === d.bill));
    if (d.pay) {
      const b = data.bills.find((x) => x.id === d.pay);
      const dueThen = b.due;
      return ask(`Record ${money(b.amount)} for “${b.name}” as paid today from ${acc(b.accountId).name}?`, () => { if (b.due !== dueThen) return; /* already recorded: a second tap must not pay the next period */ S.payBill(data, b.id); commit(); toast('Expense recorded'); lucyReact([{ type: 'expense', amount: b.amount }]); }, 'Record');
    }
    if (d.toggle) { const k = data.tasks.find((x) => x.id === d.toggle); k.done = !k.done; return commit(); }
    if (d.task) return taskForm(data.tasks.find((k) => k.id === d.task));
  });

  // Android back button: returns true if the app handled it.
  window.onBack = () => {
    if (!$('#lock').hidden) return false;
    if (!quick.hidden) { toggleQuick(false); return true; }
    if (!$('#dialog').hidden) { $('#dialog').hidden = true; return true; }
    if (!pad.hidden) { pressKey('done'); return true; }
    if (!sheet.hidden) { $('[data-close]', sheet).click(); return true; }
    if (view.tab !== 'trans') { view.tab = 'trans'; render(); return true; }
    return false;
  };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    const wait = (data.settings.lockAfter || 0) * 1000;
    if (document.hidden) { hiddenAt = Date.now(); if (!wait) lockIfNeeded(); }
    else { collectCaptured(); if (wait && hiddenAt && Date.now() - hiddenAt >= wait) lockIfNeeded(); }
  });
  window.onResumeApp = () => { collectCaptured(); syncReminders(); maybeAutoRecap(); };

  render();
  syncPrivacy();
  lockIfNeeded();
  collectCaptured();
  syncReminders();
  // Launch screen: gone after two seconds, or at a tap. Tapping the gem plays with it first.
  const splash = $('#splash');
  if (splash) {
    let timer;
    const leave = () => { splash.classList.add('out'); setTimeout(() => splash.remove(), 400); };
    const wait = (ms) => { clearTimeout(timer); timer = setTimeout(leave, ms); };
    splash.addEventListener('click', (e) => {
      const gem = e.target.closest('.sp-gem');
      if (!gem) return wait(0);
      gem.classList.remove('spin'); void gem.getBoundingClientRect(); gem.classList.add('spin'); wait(1100);
    });
    wait(2700);
  }
  setTimeout(maybeAutoRecap, 3200);
})();
