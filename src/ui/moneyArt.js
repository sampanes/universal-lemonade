// src/ui/moneyArt.js -- the bill, bundle and gold bar pictures (src/pictures.ts), drawn on the
// money canvases: the pile behind the page (moneyPile.js) and the Money Room (moneyRoom.js). Each
// is drawn at its own shape, centered on the canvas's current origin (the caller moves and
// turns the canvas to the spot first).
import { moneyPic } from '../pictures.ts';
import { stackDepth, BUNDLE_W } from '../moneyPile.ts';

const BILL_W = 92;   // CSS px (a bundle: BUNDLE_W, which the pile's layout spaces by)
const LAYER = 3.5;   // px between the edges of the bills showing under the top one of a stack

const art = { bundle: new Image(), bill: new Image(), gold_bar: new Image() };
let ready = null;

// Loads the pictures (once); resolves when they can be drawn. A failed load is tried again
// on the next call.
export function loadMoneyArt() {
  if (!ready) {
    ready = Promise.all(Object.entries(art).map(([id, im]) => {
      im.src = moneyPic(id);
      return im.decode();
    }));
    ready.catch(() => { ready = null; });
  }
  return ready;
}

function drawCentered(ctx, im, width, dx = 0, dy = 0) {
  const height = width * im.naturalHeight / im.naturalWidth;
  ctx.drawImage(im, dx - width / 2, dy - height / 2, width, height);
}

export const drawBundle = (ctx) => drawCentered(ctx, art.bundle, BUNDLE_W);
export const drawGoldBar = (ctx) => drawCentered(ctx, art.gold_bar, BUNDLE_W);
export const drawBill = (ctx) => drawCentered(ctx, art.bill, BILL_W);

// A stack of loose bills: the bottom one lies at the origin and the rest stand on it, so the
// stack grows upward (stackDepth). Under the top bill only the edges of a few show, LAYER px
// apart and each a little out of line, like real loose bills.
export function drawBillStack(ctx, bills) {
  const depth = stackDepth(bills);
  const under = [];   // how high each bill under the top one lies, bottom first
  for (let y = depth - LAYER; y > 1; y -= LAYER) under.unshift(y);
  if (depth > 0) under.unshift(0);
  for (let i = 0; i < under.length; i++) {
    drawCentered(ctx, art.bill, BILL_W, (i % 2 ? 1 : -1) * ((i * 7) % 3) * .6, -under[i]);
  }
  drawCentered(ctx, art.bill, BILL_W, 0, -depth);
}
