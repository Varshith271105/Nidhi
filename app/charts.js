/* Chart builders for the Stats screen. Everything is drawn as plain SVG or HTML strings: no libraries, no canvas, works offline.
   The grouping and bucketing is pure (no DOM) so it can be tested; the drawing functions only need a few helpers from the app. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;

  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /** The rows a filter lets through. f = { cats:[], accts:[], min, max (minor units), q } */
  function applyFilters(list, f) {
    f = f || {};
    const cats = f.cats && f.cats.length ? new Set(f.cats) : null, accts = f.accts && f.accts.length ? new Set(f.accts) : null, q = (f.q || '').trim().toLowerCase();
    return list.filter((t) => (!cats || cats.has(t.categoryId)) && (!accts || accts.has(t.accountId)) && (!f.min || t.amount >= f.min) && (!f.max || t.amount <= f.max)
      && (!q || ((t.note || '') + ' ' + (t.desc || '')).toLowerCase().includes(q)));
  }
  const activeFilters = (f) => f ? (f.cats && f.cats.length ? 1 : 0) + (f.accts && f.accts.length ? 1 : 0) + (f.min || f.max ? 1 : 0) + (f.q && f.q.trim() ? 1 : 0) : 0;

  /** The key a transaction falls under for a "group by". */
  function keyOf(t, by) {
    if (by === 'account') return t.accountId || '';
    if (by === 'weekday') return String(parse(t.date).getDay());
    if (by === 'month') return t.date.slice(0, 7);
    if (by === 'note') return (t.note || '').trim().toLowerCase() || '(no note)';
    return t.categoryId || '';
  }
  /** Groups rows into [{key, amount, count, share}] biggest first. `nameOf(key)` supplies labels. */
  function group(list, by, nameOf) {
    const m = new Map();
    for (const t of list) { const k = keyOf(t, by), g = m.get(k) || { key: k, amount: 0, count: 0 }; g.amount += t.amount; g.count++; m.set(k, g); }
    const total = [...m.values()].reduce((a, g) => a + g.amount, 0);
    let out = [...m.values()].map((g) => Object.assign(g, { share: total ? g.amount / total : 0, label: nameOf ? nameOf(g.key, by) : g.key }));
    if (by === 'weekday') out.sort((a, b) => Number(a.key) - Number(b.key)); else if (by === 'month') out.sort((a, b) => (a.key < b.key ? -1 : 1)); else out.sort((a, b) => b.amount - a.amount);
    return out;
  }
  const rowsOf = (list, by, key) => list.filter((t) => keyOf(t, by) === key);

  /** Time buckets across a range: days up to 5 weeks, weeks up to 4 months, otherwise months. */
  function buckets(from, to) {
    const days = diffDays(from, to) + 1, out = [];
    if (days <= 35) { for (let i = 0; i < days; i++) { const d = addDays(from, i); out.push({ from: d, to: d, label: String(+d.slice(8)), long: d }); } return { step: 'day', list: out }; }
    if (days <= 125) {
      for (let i = 0; i < days; i += 7) { const a = addDays(from, i), b = addDays(from, Math.min(days - 1, i + 6)); out.push({ from: a, to: b, label: `${+a.slice(8)} ${MONTHS[+a.slice(5, 7) - 1]}`, long: `${a} – ${b}` }); }
      return { step: 'week', list: out };
    }
    let a = from;
    while (a <= to) {
      const [y, m] = [+a.slice(0, 4), +a.slice(5, 7)], last = ymd(new Date(y, m, 0, 12)), b = last < to ? last : to;
      out.push({ from: a, to: b, label: MONTHS[m - 1] + (m === 1 ? " '" + String(y).slice(2) : ''), long: `${MONTHS[m - 1]} ${y}` });
      a = ymd(new Date(y, m, 1, 12));
    }
    return { step: 'month', list: out };
  }
  /** Sums rows into each bucket: returns an array parallel to `list` of buckets. */
  function fill(list, bs, pick) {
    const out = bs.list.map((b) => Object.assign({}, b, { v: 0, n: 0 }));
    for (const t of list) { const v = pick(t); if (!v) continue; const i = out.findIndex((b) => t.date >= b.from && t.date <= b.to); if (i >= 0) { out[i].v += v; out[i].n++; } }
    return out;
  }

  /* ---------- drawing ---------- */
  function make(h) {
    const { esc, money, compact, colors } = h;
    const col = (i) => colors[i % colors.length];
    const tip = (name, value, extra) => `data-tip="${esc(name)}" data-val="${esc(value)}"${extra ? ` data-extra="${esc(extra)}"` : ''}`;
    const nice = (max) => { if (max <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(max))), f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
    const W = 376, H = 230, L = 44, R = 10, T = 12, B = 28, PW = W - L - R, PH = H - T - B;
    const grid = (top) => [0, 0.25, 0.5, 0.75, 1].map((k) => `<line x1="${L}" x2="${W - R}" y1="${(T + PH * (1 - k)).toFixed(1)}" y2="${(T + PH * (1 - k)).toFixed(1)}" class="vz-grid"/><text x="${L - 6}" y="${(T + PH * (1 - k) + 4).toFixed(1)}" class="vz-ax" text-anchor="end">${esc(compact(top * k))}</text>`).join('');
    const xlabels = (list, every) => list.map((b, i) => (i % every === 0 ? `<text x="${(L + PW * (i + 0.5) / list.length).toFixed(1)}" y="${H - 8}" class="vz-ax" text-anchor="middle">${esc(b.label)}</text>` : '')).join('');
    const every = (n) => Math.max(1, Math.ceil(n / 8));

    /** Ring chart for any grouping. */
    function donut(items, totalLabel) {
      const cx = 120, cy = 112, r = 84, r0 = 52, top = items.slice(0, 8), rest = items.slice(8);
      if (rest.length) top.push({ label: 'Other', amount: rest.reduce((a, x) => a + x.amount, 0), share: rest.reduce((a, x) => a + x.share, 0), key: '__other', count: 0 });
      let at = -Math.PI / 2;
      const pt = (a, rad) => `${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`;
      const arcs = top.map((it, i) => {
        const a0 = at, a1 = at + it.share * Math.PI * 2; at = a1;
        const big = it.share > 0.5 ? 1 : 0, c = col(i);
        const d = it.share > 0.9999 ? `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}M${cx - r0} ${cy}A${r0} ${r0} 0 1 0 ${cx + r0} ${cy}A${r0} ${r0} 0 1 0 ${cx - r0} ${cy}Z`
          : `M${pt(a0, r)}A${r} ${r} 0 ${big} 1 ${pt(a1, r)}L${pt(a1, r0)}A${r0} ${r0} 0 ${big} 0 ${pt(a0, r0)}Z`;
        return `<path d="${d}" fill="${c}" fill-rule="evenodd" class="vz-hit" tabindex="0" role="button" ${tip(it.label, money(it.amount), (it.share * 100).toFixed(1) + '%')} data-key="${esc(it.key)}"/>`;
      }).join('');
      const legend = top.map((it, i) => `<div class="vz-lg"><i style="background:${col(i)}"></i><span>${esc(it.label.length > 16 ? it.label.slice(0, 15) + '…' : it.label)}</span><b>${(it.share * 100).toFixed(0)}%</b></div>`).join('');
      // the ring's side: the same arcs, darker and lower, without any of their taps
      const depth = arcs.replace(/ class="vz-hit" tabindex="0" role="button"[^>]*\/>/g, '/>');
      return `<div class="vz-donut"><svg viewBox="0 0 240 236" role="img" aria-label="Donut chart"><g class="pie-side" transform="translate(0 10)" aria-hidden="true">${depth}</g>${arcs}<text x="${cx}" y="${cy - 2}" text-anchor="middle" class="vz-cm">${esc(totalLabel[0])}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="vz-cs">${esc(totalLabel[1])}</text></svg><div class="vz-legend">${legend}</div></div>`;
    }

    /** Ranked horizontal bars (HTML, so they are tappable rows). */
    function bars(items, attrOf) {
      const max = Math.max(1, ...items.map((x) => x.amount));
      return `<div class="vz-bars">${items.map((it, i) => `<button class="vz-row" ${attrOf(it)} ${tip(it.label, money(it.amount), (it.share * 100).toFixed(1) + '%')}><span class="vz-rn">${esc(it.label)}</span><span class="vz-rt"><u style="width:${Math.max(2, it.amount / max * 100).toFixed(1)}%;background:${col(i)};--d:${Math.min(i, 12) * 40}ms"></u></span><span class="vz-rv">${esc(money(it.amount))}</span></button>`).join('')}</div>`;
    }

    /** Income against spending, side by side per period. */
    function columns(inc, exp) {
      const n = inc.length, top = nice(Math.max(1, ...inc.map((b) => b.v), ...exp.map((b) => b.v))), bw = PW / n, w = Math.min(14, bw * 0.38);
      const y = (v) => T + PH * (1 - v / top);
      const cols = inc.map((b, i) => {
        const x = L + bw * (i + 0.5);
        return `<rect x="${(x - w - 1).toFixed(1)}" y="${y(b.v).toFixed(1)}" width="${w.toFixed(1)}" height="${(T + PH - y(b.v)).toFixed(1)}" rx="2" fill="var(--income)" class="vz-hit" ${tip(b.long, 'Income ' + money(b.v))}/>`
          + `<rect x="${(x + 1).toFixed(1)}" y="${y(exp[i].v).toFixed(1)}" width="${w.toFixed(1)}" height="${(T + PH - y(exp[i].v)).toFixed(1)}" rx="2" fill="var(--expense)" class="vz-hit" ${tip(b.long, 'Spent ' + money(exp[i].v))}/>`;
      }).join('');
      // each column is a little tower: a shaded right side and a lit top
      const tower = (v, x, fill) => { const h = T + PH - y(v); return h < 1 ? '' : `<rect x="${(x + w * 0.62).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(w * 0.38).toFixed(1)}" height="${h.toFixed(1)}" fill="#000" opacity=".28" pointer-events="none"/><ellipse cx="${(x + w / 2).toFixed(1)}" cy="${y(v).toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(w / 4.5).toFixed(1)}" fill="${fill}" class="vz-cap" pointer-events="none"/>`; };
      const caps = inc.map((b, i) => { const x = L + bw * (i + 0.5); return tower(b.v, x - w - 1, 'var(--income)') + tower(exp[i].v, x + 1, 'var(--expense)'); }).join('');
      return `<svg class="vz-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income and spending by period">${grid(top)}${cols}${caps}${xlabels(inc, every(n))}</svg><div class="vz-legend row2"><div class="vz-lg"><i style="background:var(--income)"></i><span>Income</span></div><div class="vz-lg"><i style="background:var(--expense)"></i><span>Spent</span></div></div>`;
    }

    /** One line over time, per period or as a running total. */
    function trend(series, color, cumulative) {
      let run = 0; const vals = series.map((b) => (cumulative ? (run += b.v) : b.v));
      const n = series.length, top = nice(Math.max(1, ...vals)), x = (i) => L + (n === 1 ? PW / 2 : PW * i / (n - 1)), y = (v) => T + PH * (1 - v / top);
      const pts = vals.map((v, i) => [x(i), y(v)]);
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += `C${cx.toFixed(1)} ${y0.toFixed(1)} ${cx.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`; }
      const area = `${d}L${pts[n - 1][0].toFixed(1)} ${T + PH}L${pts[0][0].toFixed(1)} ${T + PH}Z`;
      const avg = vals.reduce((a, b) => a + b, 0) / n;
      const dots = pts.map(([px, py], i) => `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${n > 40 ? 2 : 4}" fill="${color}" class="vz-hit" ${tip(series[i].long, money(series[i].v) + (cumulative ? ' · total ' + money(vals[i]) : ''))}/>`).join('');
      const labels = series.map((b, i) => (i % every(n) === 0 ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" class="vz-ax" text-anchor="middle">${esc(b.label)}</text>` : '')).join('');
      return `<svg class="vz-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend over time"><defs><linearGradient id="vzg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>${grid(top)}${cumulative ? '' : `<line x1="${L}" x2="${W - R}" y1="${y(avg).toFixed(1)}" y2="${y(avg).toFixed(1)}" class="vz-avg"/><text x="${W - R}" y="${(y(avg) - 4).toFixed(1)}" class="vz-ax" text-anchor="end">avg ${esc(compact(avg))}</text>`}<path d="${area}" fill="url(#vzg)"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" class="vz-line"/>${dots}${labels}</svg>`;
    }

    /** Stacked columns: what each period was made of. */
    function stacked(bs, keys, valueOf, nameOf) {
      // bs: buckets (with from,to,long,label); keys: ordered group keys (last is 'Other'); valueOf(b, key) -> amount
      const n = bs.length, tot = bs.map((b) => keys.reduce((a, k) => a + valueOf(b, k), 0)), top = nice(Math.max(1, ...tot)), bw = PW / n, w = Math.min(22, bw * 0.7);
      const cols = bs.map((b, i) => {
        let acc = 0; const x = L + bw * (i + 0.5) - w / 2;
        return keys.map((k, j) => { const v = valueOf(b, k); if (!v) return ''; const y1 = T + PH * (1 - (acc + v) / top), hh = PH * v / top; acc += v; return `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(1, hh).toFixed(1)}" fill="${col(j)}" class="vz-hit" ${tip(b.long + ' · ' + nameOf(k), money(v))}/>`; }).join('');
      }).join('');
      const legend = keys.map((k, j) => `<div class="vz-lg"><i style="background:${col(j)}"></i><span>${esc(nameOf(k))}</span></div>`).join('');
      return `<svg class="vz-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Stacked columns by category">${grid(top)}${cols}${xlabels(bs, every(n))}</svg><div class="vz-legend row2">${legend}</div>`;
    }

    /** Squarified treemap: area is the amount. */
    function treemap(items, attrOf) {
      const list = items.filter((x) => x.amount > 0).slice(0, 14), total = list.reduce((a, x) => a + x.amount, 0) || 1, rects = [];
      let x = 0, y = 0, w = 100, hgt = 62, rest = list.map((it) => Object.assign({}, it, { a: it.amount / total * w * hgt }));
      const worst = (row, side) => { const s = row.reduce((a, r) => a + r.a, 0), mx = Math.max(...row.map((r) => r.a)), mn = Math.min(...row.map((r) => r.a)); return Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn)); };
      while (rest.length) {
        const side = Math.min(w, hgt); let row = [rest[0]], k = 1;
        while (k < rest.length && worst(row.concat(rest[k]), side) <= worst(row, side)) { row.push(rest[k]); k++; }
        const s = row.reduce((a, r) => a + r.a, 0);
        if (w >= hgt) { const cw = s / hgt; let yy = y; for (const r of row) { const ch = r.a / cw; rects.push({ it: r, x, y: yy, w: cw, h: ch }); yy += ch; } x += cw; w -= cw; }
        else { const ch = s / w; let xx = x; for (const r of row) { const cw = r.a / ch; rects.push({ it: r, x: xx, y, w: cw, h: ch }); xx += cw; } y += ch; hgt -= ch; }
        rest = rest.slice(row.length);
      }
      return `<div class="vz-tree" role="group" aria-label="Treemap">${rects.map((r, i) => `<button class="vz-cell" ${attrOf(r.it)} ${tip(r.it.label, money(r.it.amount), (r.it.share * 100).toFixed(1) + '%')} style="left:${r.x.toFixed(2)}%;top:${(r.y / 62 * 100).toFixed(2)}%;width:${r.w.toFixed(2)}%;height:${(r.h / 62 * 100).toFixed(2)}%;background:${col(i)}"><span>${r.w > 14 && r.h > 12 ? esc(r.it.label) : ''}</span></button>`).join('')}</div>`;
    }

    /** A calendar of spending: one square per day, darker for more. Columns are weeks, rows Sunday to Saturday. */
    function heat(byDay, from, to) {
      const start = addDays(from, -parse(from).getDay()), weeks = Math.min(27, Math.ceil((diffDays(start, to) + 1) / 7)), first = addDays(to, -(weeks * 7) + 1 + (6 - parse(to).getDay()));
      const s0 = diffDays(start, to) + 1 > weeks * 7 ? first : start;
      const max = Math.max(1, ...[...byDay.values()]);
      let cells = '';
      for (let wk = 0; wk < weeks; wk++) for (let dw = 0; dw < 7; dw++) {
        const d = addDays(s0, wk * 7 + dw), v = byDay.get(d) || 0, inR = d >= from && d <= to;
        cells += `<i class="${inR ? 'in' : 'out'}${v ? ' has' : ''}" style="grid-column:${wk + 1};grid-row:${dw + 1};${v ? `--k:${(0.18 + 0.82 * v / max).toFixed(2)}` : ''}" ${inR ? `data-tip="${esc(d)}" data-val="${esc(v ? money(v) : 'Nothing spent')}" tabindex="0" role="button"` : ''}></i>`;
      }
      const dl = WEEKDAYS.map((d, i) => (i % 2 ? `<b style="grid-row:${i + 1}">${d}</b>` : '')).join('');
      return `<div class="vz-heatwrap"><div class="vz-dl">${dl}</div><div class="vz-heat" style="grid-template-columns:repeat(${weeks},minmax(0,1fr))">${cells}</div></div>`;
    }

    return { donut, bars, columns, trend, stacked, treemap, heat };
  }

  const api = { applyFilters, activeFilters, group, keyOf, rowsOf, buckets, fill, make, WEEKDAYS, MONTHS, addDays };
  if (node) module.exports = api; else root.Charts = api;
})(typeof window !== 'undefined' ? window : globalThis);
