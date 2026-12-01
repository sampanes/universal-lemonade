// src/ui/moneyPile.js -- the cash behind the page (laid out by src/moneyPile.ts): one
// pointer-transparent canvas the size of the window, under the cards. It is redrawn only when
// the cash crosses a $100 step or the window changes, and never changes the balance or save.
// Huge fortunes can extend beyond the window.
import { moneyPileLayout, hundredDollarBills } from '../moneyPile.ts';
import { loadMoneyArt, drawBundle, drawBillStack } from './moneyArt.js';

const canvas = document.getElementById('money-background');
const ctx = canvas.getContext('2d');
let loaded = false, failed = false, lastKey = '', lastState = null;

function loadPictures() {
  loadMoneyArt().then(() => {
    loaded = true;
    lastKey = '';
    if (lastState) renderMoneyPile(lastState);
  }, () => { failed = true; });
}

export function renderMoneyPile(s) {
  lastState = s;
  const cash = Math.max(0, s.cash.toNumber());
  const hundreds = hundredDollarBills(cash);
  const width = window.innerWidth, height = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  const key = `${hundreds}:${width}:${height}:${ratio}`;
  if (key === lastKey) return;
  if (hundreds >= 1 && !loaded) {
    if (!failed) { lastKey = key; loadPictures(); }
    return;
  }
  lastKey = key;
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const layout = hundreds >= 1 ? moneyPileLayout(cash, width, height) : null;
  document.body.classList.toggle('money-in-background', !!layout && layout.placements.length > 0);
  for (const item of layout?.placements ?? []) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle);
    if (item.kind === 'bundle') drawBundle(ctx);
    else drawBillStack(ctx, item.bills);
    ctx.restore();
  }
}

window.addEventListener('resize', () => { lastKey = ''; if (lastState) renderMoneyPile(lastState); });
