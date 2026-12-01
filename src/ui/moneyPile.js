// src/ui/moneyPile.js -- the cash behind the page (laid out by src/moneyPile.ts): one
// pointer-transparent canvas the size of the window, under the cards, with a few glints on the
// gold bars. It is redrawn only when the window changes or the cash crosses a $100 step (once
// the wall is full: a gold bar), and never changes the balance or save.
import { moneyPileLayout, hundredDollarBills, BUNDLES_PER_BAR } from '../moneyPile.ts';
import { loadMoneyArt, drawBundle, drawBillStack, drawGoldBar } from './moneyArt.js';

const canvas = document.getElementById('money-background');
const ctx = canvas.getContext('2d');
let loaded = false, loading = false, lastState = null;
let lastWidth, lastHeight, lastRatio, minHundreds, maxHundreds;
const glints = document.getElementById('gold-glints');
let hasGlints = false;
function showGlints() { glints.hidden = document.hidden || !hasGlints; }
document.addEventListener('visibilitychange', showGlints);

function placeGlints(bars, width, height) {
  // The highlight sits on the upper left bevel, rotated with its bar.
  const points = bars.map(({ x, y, angle }) => ({
    x: x - 22 * Math.cos(angle) + 8 * Math.sin(angle),
    y: y - 22 * Math.sin(angle) - 8 * Math.cos(angle),
  })).filter(p => p.x >= 8 && p.x < width - 8 && p.y >= 8 && p.y < height - 8);
  const count = Math.min(points.length, glints.children.length);
  Array.from(glints.children).forEach((star, i) => {
    star.hidden = i >= count;
    if (star.hidden) return;
    const p = points[Math.floor((i + .5) * points.length / count)];
    star.style.left = `${p.x - 8}px`;
    star.style.top = `${p.y - 8}px`;
  });
  hasGlints = count > 0;
  showGlints();
}

function loadPictures() {
  loading = true;
  loadMoneyArt().then(() => {
    loaded = true;
    lastWidth = undefined;
    if (lastState) renderMoneyPile(lastState);
  }, () => { /* Leave the game usable if the art is unavailable. */ });
}

export function renderMoneyPile(s) {
  lastState = s;
  const cash = Math.max(0, s.cash.toNumber());
  const hundreds = hundredDollarBills(cash);
  const width = window.innerWidth, height = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  if (width === lastWidth && height === lastHeight && ratio === lastRatio &&
      hundreds >= minHundreds && hundreds <= maxHundreds) return;
  if (hundreds >= 1 && !loaded) {
    if (!loading) loadPictures();
    return;
  }
  lastWidth = width; lastHeight = height; lastRatio = ratio;
  minHundreds = maxHundreds = hundreds;
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const layout = hundreds >= 1 ? moneyPileLayout(cash, width, height) : null;
  if (layout && layout.bundles >= layout.wallCapacity) {
    const wall = layout.wallCapacity;
    minHundreds = (wall + layout.goldBars.length * BUNDLES_PER_BAR) * 100;
    maxHundreds = layout.goldBars.length === wall ? Infinity : minHundreds + BUNDLES_PER_BAR * 100 - 1;
  }
  document.body.classList.toggle('money-in-background', !!layout && layout.placements.length > 0);
  for (const item of layout?.placements ?? []) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle);
    if (item.kind === 'bundle') drawBundle(ctx);
    else drawBillStack(ctx, item.bills);
    ctx.restore();
  }
  for (const bar of layout?.goldBars ?? []) {
    ctx.save();
    ctx.translate(bar.x, bar.y);
    ctx.rotate(bar.angle);
    drawGoldBar(ctx);
    ctx.restore();
  }
  placeGlints(layout?.goldBars ?? [], width, height);
}

window.addEventListener('resize', () => { if (lastState) renderMoneyPile(lastState); });
