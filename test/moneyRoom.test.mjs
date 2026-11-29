import { test } from 'node:test';
import assert from 'node:assert/strict';

const { moneyRoomLayout } = await import(new URL('../.sim-build/index.js', import.meta.url).href);

test('the room accounts for all dollars and cents using fixed denominations', () => {
  for (const cash of [0, .01, 60, 99.99, 100, 265.41, 9999.99, 10000, 10099.99]) {
    const p = moneyRoomLayout(cash, 1440, 3000, 0, 0);
    assert.equal(p.available, true);
    assert.equal(p.placements.length, p.totalItems);
    assert.equal(p.placements.reduce((sum, x) => sum + x.valueCents, 0), Math.round(cash * 100));
    for (const x of p.placements) {
      if (x.kind === 'bundle') assert.equal(x.valueCents, 1000000);
      if (x.kind === 'bill') assert.ok([10000, 2000, 1000, 500, 100].includes(x.valueCents));
      if (x.kind === 'coin') assert.ok([25, 10, 5, 1].includes(x.valueCents));
    }
  }
});

test('large fortunes remain explorable page by page without scaling or unbounded work', () => {
  const p = moneyRoomLayout(1e9, 390, 844, 0, 0);
  assert.equal(p.bundles, 100000);
  assert.equal(p.totalItems, 100000);
  assert.ok(p.pageCount > 1);
  assert.ok(p.placements.length < 200);
  assert.equal(p.placements[0].index, 0);
  const last = moneyRoomLayout(1e9, 390, 844, 1e9, 1e9);
  assert.equal(last.page, p.pageCount - 1);
  assert.ok(last.pageHeight <= 43000);
  assert.ok(last.placements.some(x => x.index === 99999));
  assert.ok(last.placements.every(x => x.valueCents === 1000000));
  const huge = moneyRoomLayout(1e12, 1920, 1080, 0, 0);
  assert.equal(huge.available, true);
  assert.equal(huge.bundles, 100000000);
  assert.ok(huge.placements.length < 1000);
});

test('scroll and page navigation preserve coordinates and reject unsupported precision', () => {
  const a = moneyRoomLayout(1000000, 900, 150, 0, 100);
  assert.deepEqual(a, moneyRoomLayout(1000000, 900, 150, 0, 100));
  const b = moneyRoomLayout(1000000, 900, 150, 0, 110);
  const shared = a.placements.find(x => b.placements.some(y => y.index === x.index));
  const shifted = b.placements.find(x => x.index === shared.index);
  assert.equal(shared.x, shifted.x);
  assert.equal(shared.y - shifted.y, 10);
  assert.equal(moneyRoomLayout(Infinity, 900, 500, 0, 0).available, false);
  assert.equal(moneyRoomLayout(1e15, 900, 500, 0, 0).precisionLost, true);
});
