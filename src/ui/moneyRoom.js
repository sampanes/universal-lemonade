// A scrollable, fixed-scale view of the player's cash. Only items in view are drawn.
import { moneyRoomLayout } from '../moneyRoom.ts';
import { loadMoneyArt, drawBundle, drawBill } from './moneyArt.js';
import { session } from './session.js';

const dialog = () => document.getElementById('money-room');
const scroll = () => document.getElementById('money-room-scroll');
const canvas = () => document.getElementById('money-room-canvas');
let artReady = false;
let page = 0, frame = 0, cash = 0, layout = null;
const dollars = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

function render() {
  frame = 0;
  if (!dialog().open) return;
  const area = scroll(), c = canvas();
  const width = area.clientWidth, height = area.clientHeight;
  if (!width || !height) return;
  layout = moneyRoomLayout(cash, width, height, page, area.scrollTop);
  page = layout.page;
  document.getElementById('money-room-summary').textContent = layout.available
    ? `${dollars(cash)}: ${layout.bundles.toLocaleString('en-US')} bundles of $10,000 and ${layout.looseBills.toLocaleString('en-US')} $100 bills, plus ${dollars(layout.remainder)} in smaller money.`
    : 'This balance is too large to show exactly. Your cash counter remains the source of truth.';
  document.getElementById('money-room-page').textContent = layout.available ? `of ${layout.pageCount.toLocaleString('en-US')}` : '';
  const input = document.getElementById('money-room-page-input');
  input.max = String(layout.pageCount); input.value = String(page + 1); input.disabled = !layout.available;
  document.getElementById('money-room-prev').disabled = !layout.available || page <= 0;
  document.getElementById('money-room-next').disabled = !layout.available || page + 1 >= layout.pageCount;
  document.getElementById('money-room-space').style.height = `${Math.max(height, layout.pageHeight)}px`;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  c.width = Math.round(width * ratio); c.height = Math.round(height * ratio);
  c.style.width = `${width}px`; c.style.height = `${height}px`;
  const ctx = c.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
  for (const item of layout.placements) {
    ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(item.angle);
    if (item.kind === 'coin') {
      ctx.fillStyle = '#ffc943'; ctx.strokeStyle = '#4b1b53'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (artReady) {
      if (item.kind === 'bundle') drawBundle(ctx); else drawBill(ctx);
    }
    if (item.kind !== 'bundle') {
      const value = item.valueCents < 100 ? `${item.valueCents}\xa2` : `$${item.valueCents / 100}`;
      ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff8df'; ctx.strokeText(value, 0, 0); ctx.fillStyle = '#32113f'; ctx.fillText(value, 0, 0);
    }
    ctx.restore();
  }
}
function schedule() { if (!frame) frame = requestAnimationFrame(render); }
export function openMoneyRoom() {
  cash = session.engine.state.cash.toNumber(); page = 0; scroll().scrollTop = 0;
  dialog().showModal(); schedule();
  if (!artReady) {
    loadMoneyArt().then(() => { artReady = true; schedule(); },
      () => { document.getElementById('money-room-summary').textContent = 'Could not load the money pictures. Close and try again.'; });
  }
}
export function initMoneyRoom() {
  document.getElementById('btn-money-room-close').onclick = () => dialog().close();
  document.getElementById('money-room-prev').onclick = () => { if (page > 0) { page--; scroll().scrollTop = 0; schedule(); } };
  document.getElementById('money-room-next').onclick = () => { if (layout && page + 1 < layout.pageCount) { page++; scroll().scrollTop = 0; schedule(); } };
  document.getElementById('money-room-page-input').addEventListener('change', e => {
    const n = Number(e.target.value);
    if (Number.isFinite(n)) page = Math.max(0, Math.floor(n) - 1);
    scroll().scrollTop = 0; schedule();
  });
  scroll().addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
}
