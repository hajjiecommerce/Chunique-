import { computeCartTotals } from '@/lib/cart-store';
import { normalizeWhatsAppNumber } from '@/lib/settings-store';
import { formatPrice, sanitizeText } from '@/lib/utils';
import type { CartItem, Order } from '@/types';

const DIVIDER = '────────────────────';

export interface WhatsAppStoreContext {
  siteName?: string;
  whatsapp?: string;
  whishAccountName?: string;
  whishPhone?: string;
}

function formatInvoiceDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatUnitsLabel(count: number): string {
  if (count === 1) return 'منتج واحد';
  if (count === 2) return 'قطعتان';
  if (count >= 3 && count <= 10) return `${count} قطع`;
  return `${count} قطعة`;
}

function formatOrderItemLine(
  item: { name: string; variantLabel?: string; quantity: number; price: number },
  index: number
): string {
  const cleanName = sanitizeText(item.name, 100);
  const cleanVariant = item.variantLabel ? sanitizeText(item.variantLabel, 60) : '';
  const title = cleanVariant ? `${cleanName} (${cleanVariant})` : cleanName;
  const lineTotal = formatPrice(item.price * item.quantity);
  return `${index + 1}. ${title} — ${item.quantity} × ${formatPrice(item.price)} = *${lineTotal}*`;
}

export function buildWhatsAppUrl(phoneNumber: string | undefined, message: string): string {
  const normalized = phoneNumber ? normalizeWhatsAppNumber(phoneNumber) : '';
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildWhishInvoiceWhatsAppMessage(
  order: Order,
  ctx: WhatsAppStoreContext
): string {
  const storeName = sanitizeText(ctx.siteName || 'كانسو', 80) || 'كانسو';
  const accountName = sanitizeText(ctx.whishAccountName || storeName, 80) || storeName;
  const accountPhone = ctx.whishPhone ? sanitizeText(ctx.whishPhone, 40) : '';

  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const paymentStatusLabel =
    order.paymentStatus === 'paid'
      ? 'تم تأكيد الدفع'
      : 'بانتظار التحويل والتأكيد';

  const fullAddress = [
    sanitizeText(order.customer.address, 200),
    sanitizeText(order.customer.city, 80),
  ]
    .filter(Boolean)
    .join('، ')
    .concat(order.customer.postalCode ? ` ${sanitizeText(order.customer.postalCode, 20)}` : '');

  const lines: Array<string | null> = [
    `*فاتورة دفع عبر Whish Money — ${storeName}*`,
    DIVIDER,
    `*رقم الفاتورة:* #${sanitizeText(order.id, 40)}`,
    `*تاريخ الإصدار:* ${formatInvoiceDateTime(order.createdAt)}`,
    `*حالة الدفع:* ${paymentStatusLabel}`,
    '',
    '*تفاصيل حساب Whish Money المستلِم:*',
    '• طريقة الدفع: Whish Money',
    `• اسم الحساب: ${accountName}`,
    `• *المبلغ المحوّل / المطلوب:* *${formatPrice(order.total, 'USD')}* (ما يعادل *${formatPrice(order.total, 'LBP')}*)`,
    '',
    `*ملخص المنتجات (${formatUnitsLabel(totalUnits)}):*`,
    ...order.items.map((item, idx) => formatOrderItemLine(item, idx)),
    '',
    '*الملخص المالي:*',
    `• المجموع الفرعي: ${formatPrice(order.subtotal, 'USD')}`,
    order.discount > 0
      ? `• الخصم${order.promoCode ? ` (${sanitizeText(order.promoCode, 40)})` : ''}: -${formatPrice(order.discount, 'USD')}`
      : null,
    `• الشحن: ${order.shipping === 0 ? 'مجاني' : formatPrice(order.shipping, 'USD')}`,
    `• *الإجمالي النهائي:* *${formatPrice(order.total, 'USD')}* (ما يعادل *${formatPrice(order.total, 'LBP')}*)`,
    '',
    '*بيانات العميل والتوصيل:*',
    `• الاسم: ${sanitizeText(order.customer.fullName, 100)}`,
    `• الهاتف: ${sanitizeText(order.customer.phone, 40)}`,
    order.customer.email ? `• البريد: ${sanitizeText(order.customer.email, 120)}` : null,
    fullAddress ? `• العنوان: ${fullAddress}` : null,
    order.customer.notes ? `• ملاحظات: ${sanitizeText(order.customer.notes, 300)}` : null,
    DIVIDER,
    'تم التحويل عبر *Whish Money* بالمبلغ المذكور أعلاه، وسأرفق صورة إيصال التحويل مع هذه الرسالة للتأكيد.',
  ];

  return lines.filter((line): line is string => line !== null).join('\n');
}

export function buildWhishInvoiceWhatsAppUrl(
  order: Order,
  ctx: WhatsAppStoreContext
): string {
  const message = buildWhishInvoiceWhatsAppMessage(order, ctx);
  return buildWhatsAppUrl(ctx.whatsapp, message);
}

export function buildCartInquiryWhatsAppUrl(
  items: CartItem[],
  promoCode: string | null,
  ctx: WhatsAppStoreContext
): string {
  const storeName = sanitizeText(ctx.siteName || 'كانسو', 80) || 'كانسو';
  const accountName = sanitizeText(ctx.whishAccountName || storeName, 80) || storeName;
  const accountPhone = ctx.whishPhone ? sanitizeText(ctx.whishPhone, 40) : '';
  const totals = computeCartTotals(items, promoCode);
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  const lines: Array<string | null> = [
    `*طلب / استفسار جديد — ${storeName}*`,
    DIVIDER,
    `*المنتجات المختارة (${formatUnitsLabel(totalUnits)}):*`,
    ...items.map((item, idx) => formatOrderItemLine(item, idx)),
    '',
    '*الملخص المالي:*',
    `• المجموع الفرعي: ${formatPrice(totals.subtotal, 'USD')}`,
    totals.discount > 0 && promoCode
      ? `• الخصم (${sanitizeText(promoCode, 40)}): -${formatPrice(totals.discount, 'USD')}`
      : null,
    `• الشحن: ${totals.shipping === 0 ? 'مجاني' : formatPrice(totals.shipping, 'USD')}`,
    `• *الإجمالي التقديري:* *${formatPrice(totals.total, 'USD')}* (ما يعادل *${formatPrice(totals.total, 'LBP')}*)`,
    '',
    '*بيانات الدفع المتاحة (Whish Money):*',
    `• اسم الحساب: ${accountName}`,
    accountPhone ? `• رقم حساب Whish: ${accountPhone}` : null,
    DIVIDER,
    'أرغب في تأكيد توفر هذه المنتجات وإتمام الطلب.',
  ];

  return buildWhatsAppUrl(
    ctx.whatsapp,
    lines.filter((line): line is string => line !== null).join('\n')
  );
}

export function buildBuyerPaymentConfirmationUrl(
  order: Order,
  ctx: Pick<WhatsAppStoreContext, 'siteName'> = {}
): string | null {
  const buyerPhone = normalizeWhatsAppNumber(order.customer.phone);
  if (buyerPhone.length < 7) return null;
  const storeName = sanitizeText(ctx.siteName || 'كانسو', 80) || 'كانسو';
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const msg = [
    `*تأكيد استلام دفعة Whish Money — ${storeName}*`,
    DIVIDER,
    `مرحباً *${sanitizeText(order.customer.fullName, 100)}*،`,
    `نؤكد لك استلام دفعتك عبر *Whish Money* بنجاح:`,
    `• *رقم الفاتورة:* #${sanitizeText(order.id, 40)}`,
    `• *المبلغ المستلَم:* *${formatPrice(order.total)}*`,
    `• *المنتجات:* ${formatUnitsLabel(totalUnits)}`,
    '',
    'بدأنا الآن بتجهيز طلبك وسيتم التواصل معك فور الشحن.',
    `شكراً لتسوقك من *${storeName}*.`,
  ].join('\n');

  return buildWhatsAppUrl(buyerPhone, msg);
}
