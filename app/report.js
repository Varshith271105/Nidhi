/* Report figures and a small .xlsx writer (an .xlsx file is a zip of XML files). No libraries, no DOM. */
(function (root) {
  'use strict';
  const S = typeof module !== 'undefined' && module.exports ? require('./store.js') : root.Store;

  const name = (list, id) => (list.find((x) => x.id === id) || {}).name || '';
  const major = (v) => v / 100;

  /** Everything a report needs for the dates from..to (inclusive). */
  function build(data, from, to) {
    const list = S.inRange(data, from, to).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    const totals = S.totals(list);
    const categories = (type) => S.byCategory(list, type).map((c) => ({ name: name(data.categories[type], c.categoryId), id: c.categoryId, amount: c.amount, share: c.share }));
    const months = [...new Set(list.map((t) => S.monthKey(t.date)))].map((m) => Object.assign({ month: m }, S.totals(list.filter((t) => S.monthKey(t.date) === m))));
    const expense = categories('expense');
    const saved = expense.filter((c) => S.kindOf(data, c.id) === 'saving').reduce((a, c) => a + c.amount, 0) + totals.saved;
    const balances = S.balances(Object.assign({}, data, { tx: data.tx.filter((t) => t.date <= to) }));
    const budgets = Object.entries(data.budgets).map(([id, budget]) => {
      const spent = id === 'total' ? totals.expense : (expense.find((c) => c.id === id) || { amount: 0 }).amount;
      return { name: id === 'total' ? 'Total' : name(data.categories.expense, id), budget, perMonth: Math.round(spent / Math.max(months.length, 1)) };
    });
    return {
      from, to, list, totals, saved, months, budgets, expense, income: categories('income'),
      accounts: data.accounts.map((a) => ({ name: a.name, group: a.group, balance: balances[a.id] })),
    };
  }

  /* ---- workbook ---- */
  // Cell styles, matching the order of <cellXfs> below.
  const bold = (v) => ({ v, s: 1 });
  const money = (v) => ({ v: major(v), s: 2 });
  const date = (v) => (v ? { v: (Date.UTC(...v.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) - Date.UTC(1899, 11, 30)) / 86400000, s: 3 } : '');
  const percent = (v) => ({ v, s: 4 });

  function sheets(data, from, to) {
    const r = build(data, from, to), cur = data.settings.currency;
    const head = (...cells) => cells.map(bold);
    const out = [
      { name: 'Summary', widths: [28, 18, 12], rows: [
        head('Nidhi report'),
        ['From', date(r.from)], ['To', date(r.to)], [],
        [`Income (${cur})`, money(r.totals.income)],
        [`Expenses (${cur})`, money(r.totals.expense)],
        [`Net (${cur})`, money(r.totals.total)],
        [`Of expenses, saved or invested (${cur})`, money(r.saved)],
        ['Transactions', r.list.length], [],
        head('Expense category', `Amount (${cur})`, 'Share'),
        ...r.expense.map((c) => [c.name, money(c.amount), percent(c.share)]), [],
        head('Income category', `Amount (${cur})`, 'Share'),
        ...r.income.map((c) => [c.name, money(c.amount), percent(c.share)]),
      ] },
      { name: 'Transactions', widths: [12, 8, 10, 18, 16, 16, 16, 28, 28], filter: true, rows: [
        head('Date', 'Time', 'Type', 'Category', 'Account', 'To account', `Amount (${cur})`, 'Note', 'Description'),
        ...r.list.map((t) => [date(t.date), t.time || '', t.type, t.type === 'transfer' ? '' : t.type === 'save' ? 'Jar: ' + S.jarName(data, t.goalId) : name(data.categories[t.type], t.categoryId),
          name(data.accounts, t.accountId), t.type === 'transfer' ? name(data.accounts, t.toAccountId) : '', money(t.amount), t.note || '', t.desc || '']),
      ] },
      { name: 'Monthly', widths: [12, 16, 16, 16], rows: [
        head('Month', `Income (${cur})`, `Expenses (${cur})`, `Net (${cur})`),
        ...r.months.map((m) => [m.month, money(m.income), money(m.expense), money(m.total)]),
      ] },
      { name: 'Accounts', widths: [24, 16, 22], rows: [
        head('Account', 'Group', `Balance at end (${cur})`),
        ...r.accounts.map((a) => [a.name, a.group, money(a.balance)]),
      ] },
      { name: 'Budgets', widths: [24, 20, 28], rows: [
        head('Category', `Monthly budget (${cur})`, `Average spent per month (${cur})`),
        ...r.budgets.map((b) => [b.name, money(b.budget), money(b.perMonth)]),
      ] },
      { name: 'Bills', widths: [24, 16, 12, 12, 10], rows: [
        head('Bill', `Amount (${cur})`, 'Next due', 'Repeats', 'Paid off'),
        ...data.bills.map((b) => [b.name, money(b.amount), date(b.due), b.repeat, b.done ? 'yes' : '']),
      ] },
      { name: 'Tasks', widths: [40, 12, 8], rows: [
        head('Task', 'Due', 'Done'),
        ...data.tasks.map((k) => [k.title, date(k.due), k.done ? 'yes' : '']),
      ] },
    ];
    return out;
  }

  const xml = (s) => String(s).replace(/[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const column = (i) => String.fromCharCode(65 + i);

  function sheetXml(sheet) {
    const rows = sheet.rows.map((row, r) => `<row r="${r + 1}">${row.map((cell, c) => {
      const v = cell && typeof cell === 'object' ? cell.v : cell;
      const style = cell && typeof cell === 'object' && cell.s ? ` s="${cell.s}"` : '';
      const ref = column(c) + (r + 1);
      if (typeof v === 'number') return `<c r="${ref}"${style}><v>${v}</v></c>`;
      // Typed text is always stored as text, so it can never run as a formula.
      return v ? `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>` : '';
    }).join('')}</row>`).join('');
    const cols = sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const freeze = sheet.filter ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
    const filter = sheet.filter ? `<autoFilter ref="A1:${column(sheet.widths.length - 1)}${sheet.rows.length}"/>` : '';
    return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${freeze}<cols>${cols}</cols><sheetData>${rows}</sheetData>${filter}</worksheet>`;
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /** Zip without compression. */
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    const record = (fields) => {
      const out = new Uint8Array(fields.reduce((a, [size]) => a + size, 0)), view = new DataView(out.buffer);
      let at = 0;
      for (const [size, value] of fields) { if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true); at += size; }
      return out;
    };
    for (const [path, text] of files) {
      const file = enc.encode(path), body = enc.encode(text), crc = crc32(body);
      // 0x21 = 1 January 1980, the zip format's earliest date
      const common = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, 0x21], [4, crc], [4, body.length], [4, body.length], [2, file.length], [2, 0]];
      parts.push(record([[4, 0x04034b50], ...common]), file, body);
      central.push(record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), file);
      offset += 30 + file.length + body.length;
    }
    const size = central.reduce((a, p) => a + p.length, 0);
    const all = [...parts, ...central, record([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]])];
    const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
    all.reduce((at, p) => { out.set(p, at); return at + p.length; }, 0);
    return out;
  }

  function xlsx(data, from, to) { return workbook(sheets(data, from, to)); }

  function workbook(list) {
    const NS = 'http://schemas.openxmlformats.org';
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    return zip([
      ['[Content_Types].xml', `<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${list.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${list.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${NS}/package/2006/relationships">${list.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${list.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="15" applyNumberFormat="1"/><xf numFmtId="10" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ...list.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
    ]);
  }

  const api = { build, sheets, xlsx, workbook, crc32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Report = api;
})(typeof window !== 'undefined' ? window : globalThis);
