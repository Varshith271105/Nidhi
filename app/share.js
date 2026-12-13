/* What leaves the app when the user shares: dashboard pictures. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;

  /* ---- dashboard picture (browser only) ---- */
  const COLOR = { bg: '#1f2023', card: '#26272d', text: '#f1f1f3', muted: '#9a9ba4', income: '#4a9bf5', expense: '#ff6157' };
  const W = 1080, PAD = 56;

  function wrap(ctx, text, width) {
    const lines = [''];
    for (const word of String(text).split(' ')) {
      const next = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + word : word;
      if (ctx.measureText(next).width > width && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = next;
    }
    return lines;
  }

  function fit(ctx, text, width) {
    let s = String(text);
    if (ctx.measureText(s).width <= width) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > width) s = s.slice(0, -1);
    return s + '…';
  }

  /**
   * view = { title, period, tiles: [[label, value, color]], pie: [{name, share, value, color}],
   *          notes: [string], bars: [{label, income, expense}], list: [[label, value]] }
   */
  function draw(view) {
    const paint = (ctx) => {
      let y = PAD;
      const text = (s, x, at, size, color, align, weight) => {
        ctx.font = `${weight || 400} ${size}px system-ui, Roboto, sans-serif`;
        ctx.fillStyle = color || COLOR.text; ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
        ctx.fillText(s, x, at);
      };
      const box = (x, at, w, h) => { ctx.fillStyle = COLOR.card; ctx.fillRect(x, at, w, h); };
      const heading = (s) => { text(s, PAD, y + 20, 34, COLOR.muted, 'left', 600); y += 84; };

      text(view.title, PAD, y, 54, COLOR.text, 'left', 700); y += 70;
      text(view.period, PAD, y, 32, COLOR.muted); y += 70;

      const perRow = view.tiles.length > 3 ? 2 : view.tiles.length, gap = 20;
      const w = (W - PAD * 2 - gap * (perRow - 1)) / perRow;
      view.tiles.forEach(([label, value, color], i) => {
        const x = PAD + (i % perRow) * (w + gap), at = y + Math.floor(i / perRow) * 150;
        box(x, at, w, 130);
        text(label, x + 24, at + 20, 28, COLOR.muted);
        ctx.font = '700 42px system-ui';
        text(fit(ctx, value, w - 48), x + 24, at + 62, 42, color, 'left', 700);
      });
      y += Math.ceil(view.tiles.length / perRow) * 150 + 20;

      if (view.pie && view.pie.length) {
        const cx = W / 2, cy = y + 300, radius = 280;
        let angle = -Math.PI / 2;
        for (const slice of view.pie) {
          const next = angle + slice.share * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, radius, angle, next); ctx.closePath();
          ctx.fillStyle = slice.color; ctx.fill();
          angle = next;
        }
        y = cy + radius + 40;
        for (const slice of view.pie) {
          ctx.fillStyle = slice.color; ctx.fillRect(PAD, y + 6, 104, 46);
          text(Math.round(slice.share * 100) + '%', PAD + 52, y + 12, 30, COLOR.card, 'center', 700);
          ctx.font = '400 34px system-ui';
          text(fit(ctx, slice.name, 520), PAD + 130, y + 10, 34);
          text(slice.value, W - PAD, y + 10, 34, COLOR.text, 'right');
          y += 70;
        }
      }

      if (view.notes && view.notes.length) {
        heading('What stands out');
        for (const note of view.notes) {
          ctx.font = '400 32px system-ui';
          for (const line of wrap(ctx, note, W - PAD * 2 - 40)) { text(line, PAD + 40, y, 32); y += 44; }
          text('•', PAD, y - 44 * wrap(ctx, note, W - PAD * 2 - 40).length, 32, COLOR.expense, 'left', 700);
          y += 18;
        }
      }

      if (view.bars && view.bars.length) {
        heading('Last 6 months');
        const max = Math.max(1, ...view.bars.map((b) => Math.max(b.income, b.expense)));
        const slot = (W - PAD * 2) / view.bars.length;
        view.bars.forEach((b, i) => {
          const x = PAD + i * slot + slot / 2;
          ctx.fillStyle = COLOR.income; ctx.fillRect(x - 40, y + 300 - b.income / max * 300, 36, b.income / max * 300);
          ctx.fillStyle = COLOR.expense; ctx.fillRect(x + 4, y + 300 - b.expense / max * 300, 36, b.expense / max * 300);
          text(b.label, x, y + 314, 28, COLOR.muted, 'center');
        });
        y += 366;
        text('■ Income', W / 2 - 20, y, 28, COLOR.income, 'right');
        text('■ Expenses', W / 2 + 20, y, 28, COLOR.expense);
        y += 50;
      }

      if (view.list && view.list.length) {
        heading('Biggest expenses');
        for (const [label, value] of view.list) {
          ctx.font = '400 34px system-ui';
          text(fit(ctx, label, 660), PAD, y, 34);
          text(value, W - PAD, y, 34, COLOR.expense, 'right');
          y += 58;
        }
      }
      return y + PAD;
    };

    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = 6000;
    const height = Math.ceil(paint(canvas.getContext('2d'))); // first pass measures the height
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = COLOR.bg; ctx.fillRect(0, 0, W, height);
    paint(ctx);
    return canvas;
  }

  function pngBytes(canvas) {
    const binary = atob(canvas.toDataURL('image/png').split(',')[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  const api = { draw, pngBytes };
  if (node) module.exports = api; else root.Share = api;
})(typeof window !== 'undefined' ? window : globalThis);
