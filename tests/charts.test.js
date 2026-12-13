'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Ch = require('../app/charts.js');

const tx = (date, amount, categoryId, o) => Object.assign({ id: date + amount, type: 'expense', date, amount, categoryId, accountId: 'cash', note: '' }, o);
const list = [tx('2026-12-01', 1000, 'food', { note: 'Coffee' }), tx('2026-12-02', 5000, 'rent'), tx('2026-12-02', 2000, 'food', { accountId: 'card', note: 'Lunch' }), tx('2026-12-09', 500, 'food', { note: 'coffee beans' })];

test('grouping sorts, sums and shares', () => {
  const g = Ch.group(list, 'category', (k) => k);
  assert.deepStrictEqual(g.map((x) => [x.key, x.amount, x.count]), [['rent', 5000, 1], ['food', 3500, 3]]);
  assert.ok(Math.abs(g.reduce((a, x) => a + x.share, 0) - 1) < 1e-9);
  assert.deepStrictEqual(Ch.group(list, 'account').map((x) => x.key).sort(), ['card', 'cash']);
  assert.deepStrictEqual(Ch.group(list, 'weekday').map((x) => x.key), ['2', '3']);   // Dec 1 2026 is a Tuesday
});

test('filters: categories, accounts, amount range, words', () => {
  assert.strictEqual(Ch.applyFilters(list, { cats: ['food'] }).length, 3);
  assert.strictEqual(Ch.applyFilters(list, { accts: ['card'] }).length, 1);
  assert.strictEqual(Ch.applyFilters(list, { min: 1000, max: 2000 }).length, 2);
  assert.strictEqual(Ch.applyFilters(list, { q: 'COFFEE' }).length, 2);
  assert.strictEqual(Ch.applyFilters(list, { cats: ['food'], q: 'lunch' }).length, 1);
  assert.strictEqual(Ch.applyFilters(list, {}).length, 4);
  assert.strictEqual(Ch.activeFilters({ cats: ['a'], accts: [], min: 5, max: 0, q: ' ' }), 2);
});

test('buckets: days for a month, weeks for a quarter, months for a year', () => {
  assert.strictEqual(Ch.buckets('2026-12-01', '2026-12-31').step, 'day');
  assert.strictEqual(Ch.buckets('2026-12-01', '2026-12-31').list.length, 31);
  assert.strictEqual(Ch.buckets('2026-10-01', '2026-12-31').step, 'week');
  const y = Ch.buckets('2026-01-01', '2026-12-31');
  assert.strictEqual(y.step, 'month'); assert.strictEqual(y.list.length, 12);
  assert.strictEqual(y.list[1].to, '2026-02-28');
});

test('fill puts every row in exactly one bucket', () => {
  const bs = Ch.buckets('2026-12-01', '2026-12-31'), out = Ch.fill(list, bs, (t) => t.amount);
  assert.strictEqual(out.reduce((a, b) => a + b.v, 0), 8500);
  assert.strictEqual(out[1].v, 7000);
});

test('every chart draws without throwing, on real and empty-ish data', () => {
  const T = Ch.make({ esc: (s) => String(s), money: (v) => '₹' + v / 100, compact: (v) => String(Math.round(v / 100)), colors: ['#f00', '#0f0', '#00f'] });
  const items = Ch.group(list, 'category', (k) => k), bs = Ch.buckets('2026-12-01', '2026-12-31');
  const a = (it) => `data-gkey="${it.key}"`;
  assert.match(T.donut(items, ['₹85', 'spent']), /<svg/);
  assert.match(T.bars(items, a), /vz-row/);
  assert.match(T.treemap(items, a), /vz-cell/);
  assert.match(T.trend(Ch.fill(list, bs, (t) => t.amount), '#f00', false), /<path/);
  assert.match(T.trend(Ch.fill(list, bs, (t) => t.amount), '#f00', true), /<path/);
  assert.match(T.columns(Ch.fill([], bs, (t) => t.amount), Ch.fill(list, bs, (t) => t.amount)), /<svg/);
  assert.match(T.stacked(bs.list, ['food', 'rent'], () => 100, (k) => k), /<rect/);
  assert.match(T.heat(new Map([['2026-12-02', 7000]]), '2026-12-01', '2026-12-31'), /vz-heat/);
  assert.match(T.trend(Ch.fill([], Ch.buckets('2026-12-05', '2026-12-05'), (t) => t.amount), '#f00', false), /<svg/);
});
