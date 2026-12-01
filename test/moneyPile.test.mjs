import { test } from 'node:test';
import assert from 'node:assert/strict';

const { moneyPileLayout, stackDepth } = await import(new URL('../.sim-build/index.js', import.meta.url).href);
const layout = cash => moneyPileLayout(cash, 1440, 900);
const bundlesIn = p => p.placements.filter(x => x.kind === 'bundle');
const stackIn = p => p.placements.filter(x => x.kind === 'bills');

test('each pictured bundle and loose bill has a fixed dollar value', () => {
  for (const [cash, bundles, bills, remainder] of [
    [0, 0, 0, 0], [60, 0, 0, 60], [100, 0, 1, 0], [9999, 0, 99, 99],
    [10000, 1, 0, 0], [10099.25, 1, 0, 99.25], [100000, 10, 0, 0],
    [1000000, 100, 0, 0], [1234567, 123, 45, 67],
  ]) {
    const p = layout(cash);
    assert.equal(p.bundles, bundles, `bundles at ${cash}`);
    assert.equal(p.looseBills, bills, `bills at ${cash}`);
    assert.equal(p.remainder, remainder, `unpictured change at ${cash}`);
    assert.equal(bundles * 10000 + bills * 100 + remainder, cash);
    assert.equal(bundlesIn(p).length + p.hiddenBundles, bundles);
    assert.ok(bundlesIn(p).every(x => x.bills === 100));
    assert.equal(stackIn(p).reduce((n, x) => n + x.bills, 0) + p.hiddenBills, bills);
    assert.ok(stackIn(p).length <= 1, 'the loose bills lie in one stack');
  }
});

test('fractional-cent residue agrees with the rounded balance', () => {
  const p = layout(9999.999);
  assert.equal(p.bundles, 1);
  assert.equal(p.looseBills, 0);
  assert.equal(p.remainder, 0);
});

test('placements are repeatable, overlap, and shrink with spending', () => {
  const full = layout(1000000);
  assert.deepEqual(full, layout(1000000));
  assert.ok(full.placements.some(p => Math.abs(p.angle) > .1));
  assert.ok(full.placements.some((a, i) => full.placements.slice(i + 1).some(b => Math.abs(a.x - b.x) < 80 && Math.abs(a.y - b.y) < 45)));
  const smaller = layout(900000);
  assert.equal(smaller.bundles, 90);
  assert.equal(smaller.placements.length, 90);
  assert.ok(smaller.placements.every(p => full.placements.some(q => JSON.stringify(p) === JSON.stringify(q))));
});

test('the loose bills stand taller as they grow, become a bundle in the same spot, and are never buried', () => {
  assert.equal(stackDepth(1), 0, 'one bill lies flat');
  for (let n = 2; n <= 99; n++) assert.ok(stackDepth(n) > stackDepth(n - 1), `${n} bills stand taller than ${n - 1}`);
  assert.ok(stackDepth(99) < 25, 'about as tall as a bundle');
  const almost = layout(9900);
  const next = layout(10000);
  assert.deepEqual(almost.placements.map(x => [x.kind, x.bills]), [['bills', 99]]);
  assert.deepEqual(next.placements.map(x => [x.kind, x.bills]), [['bundle', 100]]);
  assert.ok(Math.abs(almost.placements[0].x - next.placements[0].x) < 20);
  assert.ok(Math.abs(almost.placements[0].y - next.placements[0].y) < 15);
  const rich = layout(1234567);
  assert.equal(rich.placements.at(-1).kind, 'bills', 'painted last, in front of the heap');
});

test('phone rendering bounds visible work without changing bundle value', () => {
  const p = moneyPileLayout(1000000000, 390, 844);
  assert.equal(p.bundles, 100000);
  assert.ok(p.placements.length > 0 && p.placements.length < 200);
  assert.equal(p.hiddenBundles + bundlesIn(p).length, p.bundles);
});

test('huge balances and small or invalid viewports have bounded work', () => {
  for (const amount of [1e9, 1e100, Infinity]) {
    const p = moneyPileLayout(amount, 1920, 1080);
    assert.ok(p.placements.length <= 600);
    assert.ok(p.hiddenBundles > 0);
  }
  assert.equal(moneyPileLayout(Infinity, 1920, 1080).remainder, null);
  assert.equal(moneyPileLayout(Infinity, 1920, 1080).precisionLost, true);
  assert.equal(moneyPileLayout(10000, 0, 0).placements.length, 0);
  assert.equal(moneyPileLayout(10050, 0, 0).hiddenBills, 0, 'no stack to hide under $100');
  assert.equal(moneyPileLayout(10500, 0, 0).hiddenBills, 5);
  assert.equal(moneyPileLayout(10000, Infinity, 200).placements.length, 0);
  assert.equal(moneyPileLayout(NaN, 1000, 1000).placements.length, 0);
});
