// A decorative, pointer-transparent view of cash behind the game. It keeps a single
// viewport-sized canvas, redraws only on a $100 boundary or viewport change, and never
// changes the actual balance or save. Huge fortunes can extend beyond the viewport.
import { moneyPileLayout } from '../moneyPile.ts';
import bundleUrl from '../../art_src/money/prototype/bundle.png';
import billUrl from '../../art_src/money/prototype/bill.png';

const canvas = document.getElementById('money-background');
const ctx = canvas.getContext('2d');
const bundle = new Image(), bill = new Image();
let bundleSprite, billSprite;
let loading = false, loaded = false, failed = false, lastKey = '', lastState = null;

function scaledSprite(image) {
  // Decode/scale once, rather than resampling the large source art for every bundle.
  const sprite = document.createElement('canvas');
  sprite.width = 224; sprite.height = 140;
  sprite.getContext('2d').drawImage(image, 0, 0, sprite.width, sprite.height);
  return sprite;
}

function loadPictures() {
  if (loading || loaded || failed) return;
  loading = true;
  bundle.src = bundleUrl;
  bill.src = billUrl;
  Promise.all([bundle.decode(), bill.decode()]).then(() => {
    bundleSprite = scaledSprite(bundle);
    billSprite = scaledSprite(bill);
    loaded = true;
    lastKey = '';
    if (lastState) renderMoneyPile(lastState);
  }).catch(() => { failed = true; });
}

export function renderMoneyPile(s) {
  lastState = s;
  const cash = Math.max(0, s.cash.toNumber());
  const hundreds = Number.isFinite(cash) && cash * 100 <= Number.MAX_SAFE_INTEGER
    ? Math.floor(Math.round(cash * 100) / 10000) : Math.floor(cash / 100);
  const width = window.innerWidth, height = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  const key = `${hundreds}:${width}:${height}:${ratio}`;
  if (key === lastKey) return;
  if (hundreds >= 1 && !loaded) { loadPictures(); return; }
  lastKey = key;
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!loaded || hundreds < 1) {
    document.body.classList.remove('money-in-background');
    return;
  }
  const layout = moneyPileLayout(cash, width, height);
  document.body.classList.toggle('money-in-background', layout.placements.length > 0);
  for (const item of layout.placements) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.angle);
    ctx.drawImage(item.kind === 'bundle' ? bundleSprite : billSprite, -56, -35, 112, 70);
    ctx.restore();
  }
}

window.addEventListener('resize', () => { lastKey = ''; if (lastState) renderMoneyPile(lastState); });
