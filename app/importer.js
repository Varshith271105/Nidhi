/* Reading a spreadsheet of entries (.xlsx or .csv) that the person picked. Everything happens on the device.
   read() gives rows of text; plan() checks them against the data and says what would be added; apply() adds it. */
(function (root) {
  'use strict';
  const MAX_ROWS = 20000, MAX_BYTES = 10 * 1024 * 1024;

  /* ---- xlsx: a zip of XML files ---- */
  async function unzip(bytes, wanted) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = bytes.length - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('This is not an Excel (.xlsx) file.');
    const out = {}, count = v.getUint16(end + 10, true);
    let at = v.getUint32(end + 16, true), total = 0;
    for (let i = 0; i < count; i++) {
      const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true);
      const skip = n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true), local = v.getUint32(at + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + n));
      at += 46 + skip;
      if (!wanted.test(name)) continue;
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      let body = bytes.subarray(start, start + size);
      if (method === 8) body = await inflate(body, 6 * MAX_BYTES - total);
      else if (method !== 0) throw new Error('This Excel file is packed in a way the app cannot read. Save it as CSV and try again.');
      total += body.length;
      if (total > 6 * MAX_BYTES) throw new Error('That file is too large.');
      out[name] = new TextDecoder().decode(body);
    }
    return out;
  }
  async function inflate(body, limit) {
    const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader(), parts = [];
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) { await reader.cancel(); throw new Error('That file is too large.'); }
      parts.push(value);
    }
    const all = new Uint8Array(length);
    parts.reduce((o, p) => { all.set(p, o); return o + p.length; }, 0);
    return all;
  }
  const decode = (s) => s.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return n <= 0x10ffff ? String.fromCodePoint(n) : ''; }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e];
  });
  // Every <tag …>…</tag> (or <tag/>), found by walking forward once: no backtracking on hostile files.
  function* elements(xml, tag) {
    const open = '<' + tag, close = '</' + tag + '>';
    for (let i = xml.indexOf(open); i >= 0; i = xml.indexOf(open, i)) {
      const after = xml[i + open.length];
      if (after !== '>' && after !== '/' && after !== ' ' && after !== '\n' && after !== '\r' && after !== '\t') { i += open.length; continue; }
      const gt = xml.indexOf('>', i);
      if (gt < 0) return;
      let end = gt + 1;
      if (xml[gt - 1] !== '/') { const c = xml.indexOf(close, gt); if (c < 0) return; end = c + close.length; }
      yield xml.slice(i, end);
      i = end;
    }
  }
  const textOf = (xml) => { let out = ''; for (const t of elements(xml, 't')) if (!t.endsWith('/>')) out += decode(t.slice(t.indexOf('>') + 1, -4)); return out.slice(0, 2000); };
  const colIndex = (ref) => [...ref.replace(/\d+$/, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  async function readXlsx(bytes) {
    const files = await unzip(bytes, /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/);
    for (const k in files) files[k] = files[k].replace(/<(\/?)\w+:(?=[A-Za-z])/g, '<$1');
    const sheet = Object.keys(files).filter((k) => k.includes('worksheets/')).sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10))[0];
    if (!sheet) throw new Error('The Excel file has no sheet to read.');
    const shared = [];
    for (const si of elements(files['xl/sharedStrings.xml'] || '', 'si')) { shared.push(textOf(si)); if (shared.length > 8 * MAX_ROWS) throw new Error('That file is too large.'); }
    const rows = [];
    for (const rowXml of elements(files[sheet], 'row')) {
      const num = Number((/^<row\b[^>]*?\sr="(\d+)"/.exec(rowXml) || [])[1]) || rows.length + 1;
      const row = [];
      for (const cell of elements(rowXml, 'c')) {
        const head = cell.slice(0, cell.indexOf('>') + 1);
        const ref = (/\sr="([A-Z]+)\d+"/.exec(head) || [])[1], type = (/\st="(\w+)"/.exec(head) || [])[1];
        const raw = (/<v>([^<]*)<\/v>/.exec(cell) || [])[1];
        const value = type === 's' ? shared[Number(raw)] || '' : type === 'inlineStr' ? textOf(cell) : raw === undefined ? '' : decode(raw);
        const col = ref ? colIndex(ref) : row.length;
        if (col < 100) row[col] = value;
      }
      rows.push({ num, cells: Array.from(row, (x) => (x === undefined ? '' : String(x).slice(0, 2000).trim())) });
      if (rows.length > MAX_ROWS) throw new Error(`Import at most ${MAX_ROWS} rows at a time.`);
    }
    return rows;
  }

  /* ---- csv ---- */
  function readCsv(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [];
    let row = [], cell = '', quoted = false, line = 1;
    const push = () => { if (row.length < 100) row.push(cell.slice(0, 2000).trim()); cell = ''; };
    const end = () => { push(); rows.push({ num: line++, cells: row }); row = []; if (rows.length > MAX_ROWS) throw new Error(`Import at most ${MAX_ROWS} rows at a time.`); };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) { if (ch !== '"') cell += ch; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (ch === '"' && !cell) quoted = true;
      else if (ch === sep) push();
      else if (ch === '\n') end();
      else if (ch !== '\r') cell += ch;
    }
    if (cell || row.length) end();
    return rows;
  }

  async function read(name, bytes) {
    if (bytes.length > MAX_BYTES) throw new Error('That file is too large.');
    if (/\.xls$/i.test(name)) throw new Error('Old .xls files cannot be read. In Excel, save it as .xlsx or CSV.');
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readXlsx(bytes);
    return readCsv(new TextDecoder().decode(bytes));
  }

  /* ---- understanding the values ---- */
  const HEADS = {
    date: ['date', 'transactiondate', 'txndate', 'period', 'day'],
    time: ['time'],
    type: ['type', 'incomeexpense', 'transactiontype'],
    amount: ['amount', 'inr', 'value', 'amountinr'],
    category: ['category'],
    account: ['account', 'accounts', 'wallet', 'paymentmode', 'mode'],
    to: ['toaccount'],
    note: ['note', 'notes', 'title', 'memo', 'payee'],
    desc: ['description', 'details', 'remarks'],
  };
  const key = (s) => String(s).toLowerCase().replace(/[^a-z]/g, '');
  function columns(header) {
    const names = header.map(key), found = {};
    for (const field in HEADS) for (const name of HEADS[field]) { const i = names.indexOf(name); if (i >= 0) { found[field] = i; break; } }
    return found;
  }
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const pad = (n) => String(n).padStart(2, '0');
  function ymd(y, m, d) {
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, m - 1, d));
    return y >= 1990 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : '';
  }
  const clock = (minutes) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
  // Returns { date, time } ('' for what cannot be read). Numbers are Excel's day counts; dates are read day first.
  function parseDate(s) {
    s = String(s).trim();
    if (/^\d{5}(\.\d+)?$/.test(s)) {
      const n = Number(s), t = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 864e5);
      return { date: ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()), time: n % 1 ? clock(Math.round((n % 1) * 1440)) : '' };
    }
    let m, date = '', rest = '';
    if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(.*)$/.exec(s))) { date = ymd(+m[1], +m[2], +m[3]); rest = m[4]; }
    else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(.*)$/.exec(s))) { const a = +m[1], b = +m[2]; date = b > 12 ? ymd(+m[3], a, b) : ymd(+m[3], b, a); rest = m[4]; }
    else if ((m = /^(\d{1,2})[ -]([a-z]{3,9})[ ,-]+(\d{4}|\d{2})(.*)$/i.exec(s))) { date = ymd(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]); rest = m[4]; }
    else if ((m = /^([a-z]{3,9})[ -](\d{1,2})[ ,-]+(\d{4})(.*)$/i.exec(s))) { date = ymd(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]); rest = m[4]; }
    return { date, time: date ? parseTime(rest.replace(/^[T ,]+/, '')) : '' };
  }
  function parseTime(s) {
    s = String(s).trim();
    if (/^0?\.\d+$/.test(s)) return clock(Math.round(Number(s) * 1440));
    const m = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([ap])?\.?m?\.?/i.exec(s);
    if (!m) return '';
    let h = +m[1];
    if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
    return h < 24 && +m[2] < 60 ? clock(h * 60 + +m[2]) : '';
  }
  // Paise, signed; NaN when it is not a number.
  function parseAmount(s) {
    let t = String(s).replace(/[₹$€£,\s]|rs\.?|inr/gi, '');
    const bracket = /^\(.*\)$/.test(t);
    if (bracket) t = '-' + t.slice(1, -1);
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(t)) return NaN;
    const n = Math.round(Number(t) * 100);
    return Math.abs(n) <= 1e13 ? n : NaN;
  }
  function parseType(s) {
    const t = key(s);
    if (!t) return '';
    if (t.startsWith('transfer')) return 'transfer';
    if (/^(income|inc$|credit|cr$|earn|received)/.test(t)) return 'income';
    if (/^(sav)/.test(t)) return 'save';
    if (/^(exp|debit|dr$|spent|spend|paid)/.test(t)) return 'expense';
    return null;
  }

  /**
   * What importing these rows would do. Date and amount are required; the rest have defaults
   * (time: now, note: YTS, type: expense, category: Other, account: the first one).
   */
  function plan(data, rows, opts) {
    const now = opts.now || new Date(), uid = opts.uid;
    const head = rows.findIndex((r) => { const c = columns(r.cells); return c.date !== undefined && c.amount !== undefined; });
    if (head < 0 || head > 10) throw new Error('The first row must have the column names, including Date and Amount. Use the template.');
    const col = columns(rows[head].cells), nowTime = clock(now.getHours() * 60 + now.getMinutes());
    const out = { ok: [], bad: [], dupes: 0, newCategories: [], newAccounts: [] };
    const cats = { expense: data.categories.expense.slice(), income: data.categories.income.slice() }, accounts = data.accounts.slice();
    const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    const sig = (t, time) => [t.type, t.date, time ? t.time || '' : '', t.amount, t.categoryId || t.goalId || '', t.accountId, String(t.note || '').toLowerCase()].join('|');
    const have = new Map();
    for (const t of data.tx) for (const k of new Set([sig(t, true), sig(t, false)])) have.set(k, (have.get(k) || 0) + 1);
    const account = (name, made) => {
      if (!name) return accounts[0].id;
      let a = accounts.find((x) => same(x.name, name));
      if (!a) { a = { id: uid(), group: 'Accounts', name: name.slice(0, 40), opening: 0 }; accounts.push(a); made.push(['newAccounts', a, accounts]); }
      return a.id;
    };
    const category = (type, name, made) => {
      name = name || 'Other';
      // "🍜 Food" and "Food" are the same category
      const bare = (x) => x.replace(/^[^\p{L}\p{N}]+/u, '');
      let c = cats[type].find((x) => same(bare(x.name), bare(name)));
      if (!c) { c = { id: uid(), icon: '', name: (bare(name) || name).slice(0, 40) }; cats[type].push(c); made.push(['newCategories', Object.assign({ type }, c), cats[type], c]); }
      return c.id;
    };
    for (const r of rows.slice(head + 1)) {
      if (!r.cells.some(Boolean)) continue;
      const get = (f) => (col[f] === undefined ? '' : r.cells[col[f]] || '');
      const why = [], made = [];
      const when = parseDate(get('date'));
      if (!get('date')) why.push('date is missing'); else if (!when.date) why.push(`date “${get('date').slice(0, 20)}” cannot be read`);
      const signed = parseAmount(get('amount'));
      if (!get('amount')) why.push('amount is missing'); else if (Number.isNaN(signed)) why.push(`amount “${get('amount').slice(0, 20)}” is not a number`); else if (!signed) why.push('amount is zero');
      let type = parseType(get('type'));
      if (type === null) why.push(`type “${get('type').slice(0, 20)}” is not Expense, Income, Transfer or Saving`);
      type = type || 'expense';
      const t = { type, date: when.date, time: parseTime(get('time')) || when.time, amount: Math.abs(signed), note: (get('note') || 'YTS').slice(0, 200), desc: get('desc').slice(0, 500) };
      let jar = null;
      if (!why.length && type === 'save') {
        jar = data.goals.find((g) => same(g.name, get('category')));
        if (!jar) why.push('for Saving, Category must be the name of a jar you already have');
      }
      const to = get('to') || (type === 'transfer' ? get('category') : '');
      if (!why.length && type === 'transfer' && (!to || same(to, get('account') || accounts[0].name))) why.push('a Transfer needs a different account in To account');
      if (why.length) { out.bad.push({ row: r.num, why }); continue; }
      t.accountId = account(get('account'), made);
      if (type === 'transfer') t.toAccountId = account(to, made);
      else if (type === 'save') t.goalId = jar.id;
      else t.categoryId = category(type, get('category'), made);
      const k = sig(t, !!t.time);
      if (have.get(k) > 0) {
        have.set(k, have.get(k) - 1);
        out.dupes++;
        continue;
      }
      for (const [bucket, item] of made) out[bucket].push(item);
      t.time = t.time || nowTime;
      t.id = uid();
      out.ok.push(t);
    }
    return out;
  }
  function apply(data, p) {
    data.accounts.push(...p.newAccounts);
    for (const c of p.newCategories) data.categories[c.type].push({ id: c.id, icon: c.icon, name: c.name });
    data.tx.push(...p.ok);
  }

  /* ---- the template: entries go on the first sheet, the second explains ---- */
  function template(data) {
    const bold = (v) => ({ v, s: 1 });
    const help = [
      [bold('Column'), bold('Needed?'), bold('What to write'), bold('If left empty')],
      ['Date', 'Yes', '31/12/2026 or 2026-12-31', 'The row is not imported'],
      ['Amount', 'Yes', '250 or 250.50', 'The row is not imported'],
      ['Time', 'No', '14:30 or 2:30 PM', 'The time you import'],
      ['Type', 'No', 'Expense, Income, Transfer or Saving', 'Expense'],
      ['Category', 'No', 'For Saving: the name of a jar', 'Other'],
      ['Account', 'No', 'A new name creates a new account', data.accounts[0].name],
      ['Note', 'No', 'Anything', 'YTS'],
      ['To account', 'For Transfer', 'Where the money went', 'The row is not imported'],
      [''],
      [bold('Expense categories'), bold('Income categories'), bold('Accounts'), bold('Jars')],
    ];
    const lists = [data.categories.expense.map((c) => c.name), data.categories.income.map((c) => c.name), data.accounts.map((a) => a.name), data.goals.map((g) => g.name)];
    for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) help.push(lists.map((l) => l[i] || ''));
    return [
      { name: 'Entries', widths: [14, 9, 12, 12, 18, 14, 30, 14], rows: [['Date', 'Time', 'Type', 'Amount', 'Category', 'Account', 'Note', 'To account'].map(bold)] },
      { name: 'How to fill', widths: [20, 20, 36, 26], rows: help },
    ];
  }

  const api = { read, readCsv, readXlsx, plan, apply, template, parseDate, parseAmount, MAX_BYTES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Importer = api;
})(typeof window !== 'undefined' ? window : globalThis);
