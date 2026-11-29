// An explorable, fixed-scale inventory of the player's cash. A strapped bundle is
// 100 $100 bills; individual smaller bills and coins account for every cent.
// The room is divided into pages of physical rows, and only the visible rows are
// laid out. This keeps browser scroll dimensions and drawing work bounded without
// making a picture represent more money as the balance grows.
export type MoneyRoomPlacement = {
  kind: 'bundle' | 'bill' | 'coin'; valueCents: number;
  x: number; y: number; angle: number; index: number;
};
export interface MoneyRoomLayout {
  available: boolean; precisionLost: boolean;
  bundles: number; looseBills: number; remainder: number; totalItems: number;
  page: number; pageCount: number; pageHeight: number; scrollTop: number;
  placements: MoneyRoomPlacement[];
}

const ROWS_PER_PAGE = 1000;
const STEP_X = 84, STEP_Y = 42, TOP = 45, SIDE = 64, SPRITE_H = 70;
const MAX_COLUMNS = 64;
const CHANGE = [2000, 1000, 500, 100, 25, 10, 5, 1] as const;
function random(index: number, salt: number): number {
  let n = Math.imul(index + 1, 0x45d9f3b) ^ salt;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function moneyRoomLayout(cash: number, width: number, height: number, requestedPage: number, requestedScroll: number): MoneyRoomLayout {
  const amount = Number.isNaN(cash) || cash < 0 ? 0 : cash;
  const precisionLost = !Number.isFinite(amount) || amount * 100 > Number.MAX_SAFE_INTEGER;
  if (precisionLost) return { available: false, precisionLost: true, bundles: 0, looseBills: 0, remainder: 0,
    totalItems: 0, page: 0, pageCount: 0, pageHeight: 0, scrollTop: 0, placements: [] };
  const cents = Math.round(amount * 100);
  const bundles = Math.floor(cents / 1000000);
  let left = cents - bundles * 1000000;
  const looseBills = Math.floor(left / 10000);
  left -= looseBills * 10000;
  const remainder = left / 100;
  const small: number[] = [];
  for (const value of CHANGE) {
    const count = Math.floor(left / value);
    for (let n = 0; n < count; n++) small.push(value);
    left -= count * value;
  }
  const totalItems = bundles + looseBills + small.length;
  const w = Number.isFinite(width) ? Math.max(1, width) : 1;
  const h = Number.isFinite(height) ? Math.max(1, height) : 1;
  const columns = Math.min(MAX_COLUMNS, Math.max(1, Math.floor(Math.max(0, w - SIDE * 2) / STEP_X) + 1));
  const perPage = columns * ROWS_PER_PAGE;
  const pageCount = Math.max(1, Math.ceil(totalItems / perPage));
  const page = Math.max(0, Math.min(pageCount - 1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 0));
  const pageStart = page * perPage;
  const pageItems = Math.min(perPage, totalItems - pageStart);
  const pageRows = Math.ceil(pageItems / columns);
  const pageHeight = Math.max(h, TOP * 2 + Math.max(0, pageRows - 1) * STEP_Y + SPRITE_H);
  const scrollTop = Math.max(0, Math.min(pageHeight - h, Number.isFinite(requestedScroll) ? requestedScroll : 0));
  // Overscan one sprite-height on either side, including rotations at the edge.
  const firstRow = Math.max(0, Math.floor((scrollTop - TOP - SPRITE_H) / STEP_Y));
  const lastRow = Math.min(pageRows, Math.ceil((scrollTop + h + SPRITE_H - TOP) / STEP_Y));
  const placements: MoneyRoomPlacement[] = [];
  for (let row = firstRow; row < lastRow; row++) {
    for (let col = 0; col < columns; col++) {
      const index = pageStart + row * columns + col;
      if (index >= totalItems) break;
      const valueCents = index < bundles ? 1000000 : index < bundles + looseBills ? 10000 : small[index - bundles - looseBills];
      placements.push({ kind: valueCents === 1000000 ? 'bundle' : valueCents >= 100 ? 'bill' : 'coin', valueCents, index,
        x: SIDE + col * STEP_X + (row % 2 ? 10 : 0) + (random(index, 11) - .5) * 12,
        y: TOP + row * STEP_Y - scrollTop + (random(index, 47) - .5) * 8,
        angle: (random(index, 97) - .5) * .7 });
    }
  }
  return { available: true, precisionLost: false, bundles, looseBills, remainder, totalItems,
    page, pageCount, pageHeight, scrollTop, placements };
}
