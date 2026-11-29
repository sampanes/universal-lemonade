// A viewport onto a larger, fixed-scale money pile. Every bundle means exactly 100 $100
// bills; every loose bill means $100. Anything that does not fit is outside the viewport,
// rather than silently changing the value of an image. The numerical balance remains the
// source of truth (small change is not illustrated here).
export type MoneyPlacement = { kind: 'bundle' | 'bill'; x: number; y: number; angle: number };
export interface MoneyPileLayout {
  bundles: number;
  looseBills: number;
  remainder: number | null;
  hiddenBundles: number;
  hiddenBills: number;
  precisionLost: boolean;
  placements: MoneyPlacement[];
}

// The viewport, not the player's wealth, bounds work and memory. Bundle/bill images are
// drawn at 112x70 CSS pixels around their centers; neighboring images overlap in both axes.
const MAX_PLACEMENTS = 600;
const WIDTH = 112, HEIGHT = 70, STEP_X = 53, STEP_Y = 26;
function random(i: number, seed: number): number {
  let n = Math.imul(i + 1, 0x45d9f3b) ^ seed;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function moneyPileLayout(cash: number, width: number, height: number): MoneyPileLayout {
  const amount = Number.isNaN(cash) || cash < 0 ? 0 : cash;
  // A JavaScript number cannot reliably carry cents beyond this point. Never present the
  // remainder there as exact, even though the bounded visible part can still be drawn.
  const precisionLost = !Number.isFinite(amount) || amount * 100 > Number.MAX_SAFE_INTEGER;
  // Use the cents shown to the player; tiny fractional-cent floating-point residue should
  // not make the pictures disagree with a balance that rounds to $10,000.00.
  const cents = precisionLost ? null : Math.round(amount * 100);
  const hundreds = cents === null ? Math.floor(amount / 100) : Math.floor(cents / 10000);
  const bundles = Math.floor(hundreds / 100);
  const looseBills = Number.isFinite(hundreds) && hundreds <= Number.MAX_SAFE_INTEGER ? hundreds % 100 : 0;
  const remainder = cents === null ? null : (cents - hundreds * 10000) / 100;
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  // Start at the bottom-right corner and build a concentrated heap instead of
  // distributing the first handful across the entire width of the screen.
  const columns = w >= WIDTH ? Math.min(11, Math.max(1, Math.floor((w - WIDTH) / STEP_X) + 1)) : 0;
  const rows = h >= HEIGHT ? Math.max(1, Math.floor((h - HEIGHT) / STEP_Y) + 1) : 0;
  // Each higher layer is a little narrower, so a rich balance grows into a heap
  // rather than a rectangular carpet. Each row grows left from the corner.
  // Keep the top broad enough on a phone; tapering to one bundle makes a skinny tower.
  const rowWidth = (row: number) => Math.max(Math.ceil(columns * .6), columns - row);
  let capacity = 0;
  for (let row = 0; columns > 0 && row < rows && capacity < MAX_PLACEMENTS; row++) {
    capacity += rowWidth(row);
  }
  capacity = Math.min(MAX_PLACEMENTS, capacity);
  const visibleBills = columns && rows ? Math.min(looseBills, 99) : 0;
  const visibleBundles = Math.min(bundles, capacity, MAX_PLACEMENTS - visibleBills);
  const placements: MoneyPlacement[] = [];
  let row = 0, col = 0;
  for (let i = 0; i < visibleBundles; i++) {
    placements.push({
      kind: 'bundle',
      x: w - WIDTH / 2 - 12 - col * STEP_X - (row % 2 ? STEP_X * .27 : 0) + (random(i, 11) - .5) * 25,
      y: h - HEIGHT / 2 - row * STEP_Y + (random(i, 47) - .5) * 20,
      angle: (random(i, 97) - .5) * 1.4,
    });
    if (++col >= rowWidth(row)) { row++; col = 0; }
  }
  // Loose notes physically overlap in one growing stack. A near-full stack of
  // 99 notes should occupy roughly the same footprint as the 100-note bundle
  // it becomes, rather than collapsing from a screen-wide carpet into one icon.
  for (let i = 0; i < visibleBills; i++) {
    placements.push({
      kind: 'bill',
      x: w - WIDTH / 2 - 12 - (visibleBundles ? STEP_X : 0) + (random(i, 211) - .5) * 8,
      y: h - HEIGHT / 2 - i * .12 + (random(i, 247) - .5) * 2,
      angle: (random(i, 297) - .5) * .15,
    });
  }
  // Paint back to front; stable tiebreaking keeps the pattern unchanged on redraw.
  placements.sort((a, b) => a.y - b.y || a.x - b.x);
  return { bundles, looseBills, remainder, hiddenBundles: bundles - visibleBundles,
    hiddenBills: looseBills - visibleBills, precisionLost, placements };
}
