// A viewport onto a larger, fixed-scale money pile. Every bundle means exactly 100 $100
// bills; the loose $100 bills lie in one stack in front of them that stands taller the more
// it holds. The heap grows from the bottom-right corner until it covers the whole window;
// past that, every further $10,000,000 adds a gold bar in front, from the same corner. The
// numerical balance remains the source of truth (small change is not illustrated here).
// Drawn by src/ui/moneyPile.js.
export interface MoneyPlacement {
  kind: 'bundle' | 'bills';   // a strapped bundle, or the stack of loose bills
  bills: number;              // how many $100 bills it holds (a bundle: 100)
  x: number; y: number;       // its center, in CSS px; a stack's bottom bill
  angle: number;
}
export interface MoneyPileLayout {
  bundles: number;
  looseBills: number;
  remainder: number | null;
  hiddenBundles: number;
  hiddenBills: number;
  precisionLost: boolean;
  placements: MoneyPlacement[];
  goldBars: Pick<MoneyPlacement, 'x' | 'y' | 'angle'>[];
  wallCapacity: number; // in $10,000 bundles
}

// A bundle as drawn, in CSS px (src/ui/moneyArt.js; public/sprites/money/bundle.png is 240x102).
export const BUNDLE_W = 104;
export const BUNDLES_PER_BAR = 1000;
const BUNDLE_H = 44;
// The viewport, not the player's wealth, bounds work and memory: enough bundles to cover a
// 2560x1440 window. Neighboring bundles overlap in both axes (close enough that, turned and
// nudged as they are below, no gap shows), and odd rows sit a little to the right, like bricks.
const MAX_PLACEMENTS = 4000;
const STEP_X = 53, STEP_Y = 22, BRICK = STEP_X * .27;
// The heap grows out of the bottom-right corner as a quarter ellipse this much wider than the
// window's shape, so it spreads along the floor (where the page has room under the cards)
// before it climbs, and in the end covers the whole window.
const FLAT = 2;
// How far past the window's edges the outermost bundles reach, so no strip is left bare.
const OVERHANG = 16;
// How much taller than one bill a stack of loose bills stands, in CSS px: 99 of them about as
// tall as the bundle they become. It grows fastest at first, so the first few hundred show.
const STACK_DEPTH = 18;
export const stackDepth = (bills: number) => bills > 1 ? STACK_DEPTH * Math.sqrt((Math.min(bills, 100) - 1) / 99) : 0;

function random(i: number, seed: number): number {
  let n = Math.imul(i + 1, 0x45d9f3b) ^ seed;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// The whole $100 bills in a balance, by the cents shown to the player (tiny fractional-cent
// floating-point residue should not make the pictures disagree with a balance that rounds to
// $10,000.00). Past what a number can carry to the cent, by the dollars.
export function hundredDollarBills(cash: number): number {
  const amount = Number.isNaN(cash) || cash < 0 ? 0 : cash;
  return Number.isFinite(amount) && amount * 100 <= Number.MAX_SAFE_INTEGER
    ? Math.floor(Math.round(amount * 100) / 10000) : Math.floor(amount / 100);
}

export function moneyPileLayout(cash: number, width: number, height: number): MoneyPileLayout {
  const amount = Number.isNaN(cash) || cash < 0 ? 0 : cash;
  // A JavaScript number cannot reliably carry cents beyond this point. Never present the
  // remainder there as exact, even though the bounded visible part can still be drawn.
  const precisionLost = !Number.isFinite(amount) || amount * 100 > Number.MAX_SAFE_INTEGER;
  const hundreds = hundredDollarBills(amount);
  const bundles = Math.floor(hundreds / 100);
  const looseBills = Number.isFinite(hundreds) && hundreds <= Number.MAX_SAFE_INTEGER ? hundreds % 100 : 0;
  const remainder = precisionLost ? null : (Math.round(amount * 100) - hundreds * 10000) / 100;
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  // The first bundle (and the loose bills before it) lies just inside the bottom-right corner.
  const corner = w - BUNDLE_W / 2 - 4, floor = h - BUNDLE_H / 2 - 4;
  // Every spot a bundle can lie: a row under the floor and a column right of the corner (half
  // off the window, so its edges are covered too), then row by row up and right to left until
  // the rows reach past the top and each row past the left edge. The spots nearest the corner
  // come first (FLAT: along the floor sooner than up), so the first handful make a
  // concentrated heap and a fortune covers the window.
  const spots: { x: number; y: number; d: number }[] = [];
  if (w >= BUNDLE_W && h >= BUNDLE_H) {
    for (let row = -1; spots.length < MAX_PLACEMENTS; row++) {
      const y = floor - row * STEP_Y;
      for (let col = -1; spots.length < MAX_PLACEMENTS; col++) {
        const x = corner - col * STEP_X + (row % 2 ? BRICK : 0);
        const dx = (corner - x) / w, dy = FLAT * (floor - y) / h;
        spots.push({ x, y, d: dx * dx + dy * dy });
        if (x - BUNDLE_W / 2 <= -OVERHANG) break;
      }
      if (y - BUNDLE_H / 2 <= -OVERHANG) break;
    }
    spots.sort((a, b) => a.d - b.d || b.y - a.y || b.x - a.x);
  }
  const showBills = spots.length > bundles && looseBills > 0;
  const visibleBundles = Math.min(bundles, spots.length, MAX_PLACEMENTS - (showBills ? 1 : 0));
  const placements: MoneyPlacement[] = [];
  for (let i = 0; i < visibleBundles; i++) {
    placements.push({
      kind: 'bundle', bills: 100,
      x: spots[i].x + (random(i, 11) - .5) * 25,
      y: spots[i].y + (random(i, 47) - .5) * 16,
      angle: (random(i, 97) - .5) * .8,
    });
  }
  // Take the gold spots in growth order before sorting each layer back to front.
  const visibleGold = Math.min(spots.length, Math.floor((bundles - visibleBundles) / BUNDLES_PER_BAR));
  const goldBars = placements.slice(0, visibleGold).map(({ x, y, angle }) => ({ x, y, angle }));
  const backToFront = (a: { x: number; y: number }, b: { x: number; y: number }) => a.y - b.y || a.x - b.x;
  goldBars.sort(backToFront);
  placements.sort(backToFront);
  // The loose bills: one stack, painted last so it is never buried. Alone it lies where the
  // first bundle will (99 bills become that bundle in the same spot); with bundles it lies on
  // the floor in front of the heap, where the newest money lands.
  if (showBills) {
    placements.push(visibleBundles
      ? { kind: 'bills', bills: looseBills, x: corner - STEP_X * .8, y: floor + 3, angle: -.06 }
      : { kind: 'bills', bills: looseBills, x: corner, y: floor, angle: -.06 });
  }
  return { bundles, looseBills, remainder, hiddenBundles: bundles - visibleBundles - visibleGold * BUNDLES_PER_BAR,
    hiddenBills: showBills ? 0 : looseBills, precisionLost, placements, goldBars, wallCapacity: spots.length };
}
