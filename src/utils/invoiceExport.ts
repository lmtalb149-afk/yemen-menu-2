import { jsPDF } from 'jspdf';
import { type Order } from '../types';
import { formatPrice } from './dates';

export function getInvoiceCode(orderId: string): string {
  return orderId.slice(-8).toUpperCase();
}

export function buildWhatsAppInvoiceUrl(
  restaurantName: string,
  order: Order
): string {
  const code = getInvoiceCode(order.id);
  const itemsLines = order.items
    .map(
      (it) =>
        `• ${it.name} × ${it.qty} — ${formatPrice(it.price * it.qty)}`
    )
    .join('\n');

  const paymentDetails =
    order.pay === 'محفظة' && order.walletName
      ? `محفظة (${order.walletName})`
      : order.pay;

  const message = [
    `*فاتورة طلب - ${restaurantName}*`,
    `رقم الفاتورة: #${code}`,
    `رقم الطاولة: ${order.table}`,
    `الزبون: ${order.name}`,
    `طريقة الدفع: ${paymentDetails}`,
    '',
    '*الأصناف:*',
    itemsLines,
    '',
    `*الإجمالي: ${formatPrice(order.total)}*`,
    `الوقت: ${order.time}`,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

async function renderInvoiceCanvas(
  restaurantName: string,
  order: Order
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }

  const width = 1080;
  const outerPad = 44;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;
  const innerPad = 48;

  const headerH = 210;
  const metaH = 148;
  const tableHeaderH = 64;
  const rowH = 68;
  const itemsCount = Math.max(order.items.length, 1);
  const itemsBlockH = tableHeaderH + itemsCount * rowH;
  const totalBoxH = 112;
  const footerH = 88;

  const cardH =
    headerH + 36 + metaH + 36 + itemsBlockH + 32 + totalBoxH + footerH + 24;
  const height = cardH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر إنشاء لوحة الفاتورة');
  }

  const arabicFont = '"Cairo", "Segoe UI", Tahoma, Arial, sans-serif';
  const monoFont = '"IBM Plex Mono", "Cairo", monospace';

  // Background
  ctx.fillStyle = '#F6F7F9';
  ctx.fillRect(0, 0, width, height);

  // Outer card with subtle shadow & gold border
  ctx.save();
  ctx.shadowColor = 'rgba(15, 42, 29, 0.12)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#C9A227';
  ctx.stroke();

  // Top dark green luxury header inside card
  ctx.save();
  drawRoundedRect(ctx, cardX + 2, cardY + 2, cardW - 4, headerH, 30);
  ctx.clip();
  ctx.fillStyle = '#0F2A1D';
  ctx.fillRect(cardX, cardY, cardW, headerH);
  // Square off bottom edge of header nicely
  ctx.fillRect(cardX, cardY + headerH - 32, cardW, 32);
  // Gold accent bottom line
  ctx.fillStyle = '#C9A227';
  ctx.fillRect(cardX, cardY + headerH - 6, cardW, 6);
  ctx.restore();

  const code = getInvoiceCode(order.id);
  const rightEdge = cardX + cardW - innerPad;
  const leftEdge = cardX + innerPad;

  // Brand tag (top right)
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#C9A227';
  ctx.font = `700 22px ${arabicFont}`;
  ctx.fillText('Yemen Menu · فاتورة طلب العميل', rightEdge, cardY + 58);

  // Restaurant name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 42px ${arabicFont}`;
  ctx.fillText(restaurantName, rightEdge, cardY + 122, cardW - innerPad * 2 - 260);

  // Time
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = `600 22px ${arabicFont}`;
  ctx.fillText(order.time || '', rightEdge, cardY + 170);

  // Invoice code badge (top left)
  const badgeW = 240;
  const badgeH = 96;
  const badgeX = leftEdge;
  const badgeY = cardY + 52;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 18);
  ctx.fillStyle = 'rgba(201, 162, 39, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#C9A227';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#C9A227';
  ctx.font = `700 18px ${arabicFont}`;
  ctx.fillText('رقم الفاتورة', badgeX + badgeW / 2, badgeY + 34);

  ctx.direction = 'ltr';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 30px ${monoFont}`;
  ctx.fillText(`#${code}`, badgeX + badgeW / 2, badgeY + 76);

  // Metadata card
  let cursorY = cardY + headerH + 36;
  drawRoundedRect(ctx, leftEdge, cursorY, cardW - innerPad * 2, metaH, 20);
  ctx.fillStyle = '#F6F7F9';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E5E7EB';
  ctx.stroke();

  const paymentText =
    order.pay === 'محفظة' && order.walletName
      ? `محفظة (${order.walletName})`
      : order.pay;

  const colMidX = cardX + cardW / 2;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  // Row 1 of metadata
  ctx.fillStyle = '#6B7280';
  ctx.font = `600 21px ${arabicFont}`;
  ctx.fillText('رقم الطاولة:', rightEdge - 28, cursorY + 48);
  ctx.fillStyle = '#0F2A1D';
  ctx.font = `800 24px ${arabicFont}`;
  ctx.fillText(order.table || '-', rightEdge - 155, cursorY + 48);

  ctx.fillStyle = '#6B7280';
  ctx.font = `600 21px ${arabicFont}`;
  ctx.fillText('طريقة الدفع:', colMidX - 24, cursorY + 48);
  ctx.fillStyle = '#0F2A1D';
  ctx.font = `800 24px ${arabicFont}`;
  ctx.fillText(paymentText, colMidX - 165, cursorY + 48, 280);

  // Row 2 of metadata
  ctx.fillStyle = '#6B7280';
  ctx.font = `600 21px ${arabicFont}`;
  ctx.fillText('اسم الزبون:', rightEdge - 28, cursorY + 108);
  ctx.fillStyle = '#0F2A1D';
  ctx.font = `700 23px ${arabicFont}`;
  ctx.fillText(order.name || '-', rightEdge - 155, cursorY + 108, 290);

  ctx.fillStyle = '#6B7280';
  ctx.font = `600 21px ${arabicFont}`;
  ctx.fillText('رقم الجوال:', colMidX - 24, cursorY + 108);
  ctx.fillStyle = '#0F2A1D';
  ctx.font = `700 23px ${monoFont}`;
  ctx.fillText(order.phone || '-', colMidX - 165, cursorY + 108, 280);

  // Items table header
  cursorY += metaH + 36;
  const tableW = cardW - innerPad * 2;
  drawRoundedRect(ctx, leftEdge, cursorY, tableW, tableHeaderH, 14);
  ctx.fillStyle = '#0F2A1D';
  ctx.fill();

  const colItemX = rightEdge - 24;
  const colQtyX = leftEdge + 360;
  const colPriceX = leftEdge + 210;
  const colSubX = leftEdge + 24;

  ctx.fillStyle = '#C9A227';
  ctx.font = `800 22px ${arabicFont}`;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillText('الصنف', colItemX, cursorY + 41);

  ctx.textAlign = 'center';
  ctx.fillText('الكمية', colQtyX, cursorY + 41);
  ctx.fillText('السعر', colPriceX, cursorY + 41);

  ctx.textAlign = 'left';
  ctx.fillText('المجموع', colSubX, cursorY + 41);

  // Items rows
  cursorY += tableHeaderH;
  order.items.forEach((it, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = '#FAFAFB';
      ctx.fillRect(leftEdge, cursorY, tableW, rowH);
    }

    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftEdge, cursorY + rowH);
    ctx.lineTo(rightEdge, cursorY + rowH);
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F2A1D';
    ctx.font = `700 24px ${arabicFont}`;
    ctx.fillText(it.name, colItemX, cursorY + 43, tableW - 440);

    ctx.textAlign = 'center';
    ctx.font = `700 23px ${monoFont}`;
    ctx.fillText(String(it.qty), colQtyX, cursorY + 43);

    ctx.fillStyle = '#4B5563';
    ctx.font = `600 21px ${monoFont}`;
    ctx.fillText(it.price.toLocaleString('en-US'), colPriceX, cursorY + 43);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F2A1D';
    ctx.font = `800 23px ${arabicFont}`;
    ctx.fillText(formatPrice(it.price * it.qty), colSubX, cursorY + 43);

    cursorY += rowH;
  });

  // Total highlight bar
  cursorY += 32;
  drawRoundedRect(ctx, leftEdge, cursorY, tableW, totalBoxH, 20);
  ctx.fillStyle = '#0F2A1D';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#C9A227';
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 30px ${arabicFont}`;
  ctx.fillText('الإجمالي النهائي', rightEdge - 32, cursorY + 66);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#C9A227';
  ctx.font = `800 36px ${arabicFont}`;
  ctx.fillText(formatPrice(order.total), leftEdge + 32, cursorY + 68);

  // Footer note
  cursorY += totalBoxH + 54;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B7280';
  ctx.font = `600 21px ${arabicFont}`;
  ctx.fillText(
    `شكراً لطلبك من ${restaurantName} · تم التوليد عبر Yemen Menu`,
    width / 2,
    cursorY
  );

  return canvas;
}

export async function downloadInvoicePng(
  restaurantName: string,
  order: Order
): Promise<void> {
  const canvas = await renderInvoiceCanvas(restaurantName, order);
  const dataUrl = canvas.toDataURL('image/png');
  const code = getInvoiceCode(order.id);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `invoice-${code}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadInvoicePdf(
  restaurantName: string,
  order: Order
): Promise<void> {
  const canvas = await renderInvoiceCanvas(restaurantName, order);
  const imgData = canvas.toDataURL('image/png');
  const pdfWidthMm = 140;
  const pdfHeightMm = Math.max(
    120,
    Math.round((canvas.height * pdfWidthMm) / canvas.width)
  );

  const pdf = new jsPDF({
    orientation: pdfHeightMm >= pdfWidthMm ? 'portrait' : 'landscape',
    unit: 'mm',
    format: [pdfWidthMm, pdfHeightMm],
  });

  pdf.addImage(imgData, 'PNG', 0, 0, pdfWidthMm, pdfHeightMm);
  const code = getInvoiceCode(order.id);
  pdf.save(`invoice-${code}.pdf`);
}
