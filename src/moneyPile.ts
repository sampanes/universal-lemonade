// A viewport onto a larger, fixed-scale money pile. Every bundle means exactly 100 $100
// bills; the loose $100 bills lie in one stack in front of them that stands taller the more
// it holds. Anything that does not fit is outside the viewport, rather than silently changing
// the value of an image. The numerical balance remains the source of truth (small change is
// not illustrated here). Drawn by src/ui/moneyPile.js.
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
}

// The viewport, not the player's wealth, bounds work and memory. Each bundle takes about
// 112x70 CSS pixels around its center; neighboring bundles overlap in both axes.
const MAX_PLACEMENTS = 600;
const WIDTH = 112, HEIGHT = 70, STEP_X = 53, STEP_Y = 26;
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
  const showBills = columns > 0 && rows > 0 && looseBills > 0;
  const visibleBundles = Math.min(bundles, capacity, MAX_PLACEMENTS - (showBills ? 1 : 0));
  const corner = w - WIDTH / 2 - 12, floor = h - HEIGHT / 2;
  const placements: MoneyPlacement[] = [];
  let row = 0, col = 0;
  for (let i = 0; i < visibleBundles; i++) {
    placements.push({
      kind: 'bundle', bills: 100,
      x: corner - col * STEP_X - (row % 2 ? STEP_X * .27 : 0) + (random(i, 11) - .5) * 25,
      y: floor - row * STEP_Y + (random(i, 47) - .5) * 20,
      angle: (random(i, 97) - .5) * 1.4,
    });
    if (++col >= rowWidth(row)) { row++; col = 0; }
  }
  // Paint back to front; stable tiebreaking keeps the pattern unchanged on redraw.
  placements.sort((a, b) => a.y - b.y || a.x - b.x);
  // The loose bills: one stack, painted last so it is never buried. Alone it lies where the
  // first bundle will (99 bills become that bundle in the same spot); with bundles it lies on
  // the floor in front of the heap, where the newest money lands.
  if (showBills) {
    placements.push(visibleBundles
      ? { kind: 'bills', bills: looseBills, x: corner - STEP_X * .8, y: floor + 6, angle: -.06 }
      : { kind: 'bills', bills: looseBills, x: corner, y: floor, angle: -.06 });
  }
  return { bundles, looseBills, remainder, hiddenBundles: bundles - visibleBundles,
    hiddenBills: showBills ? 0 : looseBills, precisionLost, placements };
}
