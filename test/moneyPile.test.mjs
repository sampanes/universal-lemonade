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

// Is the point (px, py) on some drawn bundle (104x44, turned by its angle)?
const onABundle = (p, px, py) => bundlesIn(p).some(b => {
  const dx = px - b.x, dy = py - b.y, c = Math.cos(b.angle), s = Math.sin(b.angle);
  return Math.abs(dx * c + dy * s) < 52 && Math.abs(-dx * s + dy * c) < 22;
});

test('a fortune covers the whole window; the heap spreads along the floor before it climbs', () => {
  for (const [w, h] of [[1280, 660], [390, 844], [1920, 1080], [2560, 1440]]) {
    const p = moneyPileLayout(1e12, w, h);
    let points = 0, bare = 0;
    for (let y = 0; y <= h; y += 5) for (let x = 0; x <= w; x += 5) { points++; if (!onABundle(p, x, y)) bare++; }
    assert.ok(bare / points < .001, `${bare} of ${points} points bare at ${w}x${h} (a pinhole at most)`);
  }
  // About the money on the kids' screen at the Club Store Pallets: across over half the
  // floor, and less than half way up.
  const p = moneyPileLayout(1325075, 1280, 660);
  const xs = bundlesIn(p).map(b => b.x), ys = bundlesIn(p).map(b => b.y);
  assert.ok(Math.min(...xs) < 1280 * .5, `reaches left to ${Math.min(...xs)}`);
  assert.ok(Math.min(...ys) > 660 * .45, `reaches up to ${Math.min(...ys)}`);
  assert.ok(onABundle(p, 1270, 650) && !onABundle(p, 20, 20), 'from the bottom-right corner');
});

test('phone rendering bounds visible work without changing bundle value', () => {
  const p = moneyPileLayout(1000000000, 390, 844);
  assert.equal(p.bundles, 100000);
  assert.ok(p.placements.length > 0 && p.placements.length <= 400);
  assert.equal(p.hiddenBundles + bundlesIn(p).length + p.goldBars.length * 1000, p.bundles);
});

test('each full $10M above a full wall adds a bar, and spending removes gold first', () => {
  const wall = 7750000;
  const at = cash => moneyPileLayout(cash, 1280, 660);
  const full = at(wall);
  assert.equal(full.wallCapacity, 775);
  for (const [cash, bars] of [[wall, 0], [17664857, 0], [17749999.99, 0],
    [17750000, 1], [27750000, 2], [27749999, 1], [wall + 100, 0]]) {
    const pile = at(cash);
    assert.deepEqual(pile.placements, full.placements);
    assert.equal(pile.goldBars.length, bars);
    assert.equal(pile.hiddenBundles + 775 + bars * 1000, pile.bundles);
  }
  const [bar] = at(17750000).goldBars;
  const { x, y, angle } = at(10000).placements[0];
  assert.deepEqual(bar, { x, y, angle });
  assert.equal(bundlesIn(at(wall - 1)).length, 774);
  assert.equal(at(Infinity).goldBars.length, 775);
  const phone = moneyPileLayout(wall, 390, 844);
  assert.ok(phone.wallCapacity < 775);
  assert.equal(moneyPileLayout(phone.wallCapacity * 10000 + 10000000, 390, 844).goldBars.length, 1);
});

test('huge balances and small or invalid viewports have bounded work', () => {
  for (const amount of [1e9, 1e100, Infinity]) {
    const p = moneyPileLayout(amount, 1920, 1080);
    assert.ok(p.placements.length <= 4000);
    assert.ok(p.hiddenBundles > 0);
  }
  assert.ok(moneyPileLayout(1e12, 100000, 100000).placements.length <= 4000, 'a giant window too');
  assert.equal(moneyPileLayout(Infinity, 1920, 1080).remainder, null);
  assert.equal(moneyPileLayout(Infinity, 1920, 1080).precisionLost, true);
  assert.equal(moneyPileLayout(10000, 0, 0).placements.length, 0);
  assert.equal(moneyPileLayout(10050, 0, 0).hiddenBills, 0, 'no stack to hide under $100');
  assert.equal(moneyPileLayout(10500, 0, 0).hiddenBills, 5);
  assert.equal(moneyPileLayout(10000, Infinity, 200).placements.length, 0);
  assert.equal(moneyPileLayout(NaN, 1000, 1000).placements.length, 0);
});
