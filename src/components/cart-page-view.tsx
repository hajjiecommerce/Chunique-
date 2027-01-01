import { useState } from 'react';
import {
  ArrowRight,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { computeCartTotals, useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import type { AppRoute, Order } from '@/types';
import { ProductImage } from '@/components/product-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { formatOrderDate, formatPrice, sanitizeText, sanitizeUrl } from '@/lib/utils';
import {
  buildWhishInvoiceWhatsAppMessage,
  buildWhishInvoiceWhatsAppUrl,
} from '@/lib/whatsapp';

interface CartPageViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function CartPageView({ onNavigate }: CartPageViewProps) {
  const items = useCartStore((s) => s.items);
  const promoCode = useCartStore((s) => s.promoCode);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const applyPromoCode = useCartStore((s) => s.applyPromoCode);
  const clearPromoCode = useCartStore((s) => s.clearPromoCode);
  const clearCart = useCartStore((s) => s.clearCart);
  const placeOrder = useCartStore((s) => s.placeOrder);

  const whishAccountName = useSettingsStore((s) => s.whishAccountName);
  const whishPhone = useSettingsStore((s) => s.whishPhone);
  const whishQrImage = useSettingsStore((s) => s.whishQrImage);
  const whatsapp = useSettingsStore((s) => s.whatsapp || s.storeWhatsapp);
  const siteName = useSettingsStore((s) => s.siteName);
  const freeShippingThreshold = useSettingsStore((s) => s.freeShippingThreshold);
  const shippingFee = useSettingsStore((s) => s.shippingFee);
  const promo = useSettingsStore((s) => s.promo);
  const paymentNote = useSettingsStore((s) => s.paymentNote);
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);
  void freeShippingThreshold;
  void shippingFee;
  void promo;

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const totals = computeCartTotals(items, promoCode);

  const handlePromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyPromoCode(promoInput);
    if (!res.ok) {
      setPromoError(res.message);
      return;
    }
    setPromoError(null);
    setPromoInput('');
    toast.success('تم تطبيق رمز الخصم', { description: res.message });
  };

  const submitOrderToNetlify = (order: Order) => {
    if (
      typeof window === 'undefined' ||
      !navigator.onLine ||
      ['localhost', '127.0.0.1'].includes(window.location.hostname)
    ) {
      return;
    }
    const formBody = new URLSearchParams({
      'form-name': 'orders',
      orderId: order.id,
      name: order.customer.fullName,
      email: order.customer.email,
      phone: order.customer.phone,
      address: `${order.customer.address}، ${order.customer.city}${order.customer.postalCode ? ` ${order.customer.postalCode}` : ''}`,
      lines: order.items
        .map((i) => `${i.name} (${i.variantLabel}) × ${i.quantity}`)
        .join(' | '),
      subtotal: String(order.subtotal),
      shipping: String(order.shipping),
      total: String(order.total),
      paymentMethod: 'whish',
    });
    void fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formBody.toString(),
    }).catch(() => undefined);
  };

  const whatsappContext = {
    siteName,
    whatsapp,
    whishAccountName,
    whishPhone,
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(fullName, 100);
    const cleanEmail = sanitizeText(email, 120);
    const cleanPhone = sanitizeText(phone, 40);
    const cleanAddress = sanitizeText(address, 200);
    const cleanCity = sanitizeText(city, 80);
    const cleanPostal = sanitizeText(postalCode, 20);
    const cleanNotes = sanitizeText(notes, 300);

    if (cleanName.length < 2) {
      setFormError('يرجى إدخال الاسم الكامل.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      setFormError('يرجى إدخال رقم واتساب/هاتف صحيح لتأكيد استلام الدفعة.');
      return;
    }
    if (cleanAddress.length < 5 || cleanCity.length < 2) {
      setFormError('يرجى إكمال العنوان والمدينة.');
      return;
    }

    setFormError(null);
    const order = placeOrder(
      {
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        address: cleanAddress,
        city: cleanCity,
        postalCode: cleanPostal,
        notes: cleanNotes || undefined,
      },
      'whish'
    );

    submitOrderToNetlify(order);
    setInvoiceOrder(order);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast.success(`تم إصدار الفاتورة #${order.id}`, {
      description: 'امسح باركود Whish Money لإتمام الدفع ثم أرسل الفاتورة عبر واتساب.',
    });
  };

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`تم نسخ ${label}.`);
    } catch {
      toast.error('تعذر النسخ إلى الحافظة.');
    }
  };

  if (invoiceOrder) {
    const safeQr = whishQrImage ? sanitizeUrl(whishQrImage) : '';
    const waUrl = buildWhishInvoiceWhatsAppUrl(invoiceOrder, whatsappContext);
    const waMessageText = buildWhishInvoiceWhatsAppMessage(invoiceOrder, whatsappContext);

    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 animate-kanso-in text-right">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-primary">
                فاتورة دفع · Whish Money
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                فاتورة رقم <span className="font-mono" dir="ltr">#{invoiceOrder.id}</span>
              </h1>
              <p className="text-xs text-muted-foreground">
                تاريخ الإصدار: {formatOrderDate(invoiceOrder.createdAt)} · الحالة: بانتظار تأكيد استلام المبلغ
              </p>
            </div>
            <div className="text-right sm:text-left shrink-0">
              <p className="text-xs text-muted-foreground">المبلغ المطلوب للدفع</p>
              <p dir="ltr" className="font-mono text-3xl font-bold tabular-nums text-primary">
                {formatPrice(invoiceOrder.total)}
              </p>
            </div>
          </div>

          <Separator />

          {/* Whish Money QR & Payment Steps */}
          <div className="grid gap-6 md:grid-cols-[240px_1fr] items-start">
            <div className="mx-auto md:mx-0 w-full max-w-[240px] rounded-2xl border border-border bg-white p-4 text-center space-y-3">
              {safeQr ? (
                <img
                  src={safeQr}
                  alt="باركود الدفع عبر Whish Money"
                  className="mx-auto h-48 w-48 object-contain"
                />
              ) : (
                <div className="flex h-48 w-full flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 text-neutral-600 space-y-2">
                  <QrCode className="h-10 w-10 text-neutral-400" />
                  <p className="text-xs leading-relaxed">
                    {import.meta.env.VITE_STORE_ONLY !== 'true'
                      ? 'لم يتم رفع باركود Whish Money بعد من لوحة التحكم.'
                      : 'لم يتم توفير باركود الدفع بعد.'}
                  </p>
                </div>
              )}
              <div className="border-t border-neutral-200 pt-2.5 text-neutral-800">
                <p className="text-xs font-bold">{whishAccountName || siteName || 'كانسو'}</p>
                {whishPhone && (
                  <button
                    type="button"
                    onClick={() => handleCopy('رقم حساب Whish Money', whishPhone)}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-mono text-neutral-700 hover:text-black"
                  >
                    <span dir="ltr">{whishPhone}</span>
                    <Copy className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-base font-bold text-foreground">
                خطوات إتمام الدفع عبر Whish Money
              </h2>
              <ol className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    1
                  </span>
                  <span className="leading-relaxed">
                    افتح تطبيق <strong className="text-foreground">Whish Money</strong> وامسح رمز الباركود (أو حوّل إلى الرقم الموضح أعلاه) بقيمة{' '}
                    <strong dir="ltr" className="font-mono text-foreground">{formatPrice(invoiceOrder.total)}</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    2
                  </span>
                  <span className="leading-relaxed">
                    التقط صورة واضحة لإيصال التحويل، أو احفظ رقم العملية الظاهر في التطبيق.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    3
                  </span>
                  <span className="leading-relaxed">
                    اضغط زر <strong className="text-foreground">«إرسال الفاتورة عبر واتساب»</strong> بالأسفل وأرفق صورة الإيصال؛ وفور استلام الدفعة سيصلك تأكيد مباشر من مدير المتجر على رقمك{' '}
                    <span dir="ltr" className="font-mono text-foreground">{invoiceOrder.customer.phone}</span>.
                  </span>
                </li>
              </ol>

              {paymentNote && (
                <p className="rounded-xl bg-surface px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  {paymentNote}
                </p>
              )}

              <div className="space-y-2 pt-1">
                <Button asChild size="lg" className="w-full gap-2">
                  <a href={waUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    إرسال الفاتورة عبر واتساب
                  </a>
                </Button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    className="gap-1.5"
                    onClick={() => handleCopy('تفاصيل الفاتورة', waMessageText)}
                  >
                    <Copy className="h-4 w-4" />
                    نسخ نص الفاتورة
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    className="gap-1.5"
                    onClick={() => handleCopy('رقم الفاتورة', `#${invoiceOrder.id}`)}
                  >
                    <Copy className="h-4 w-4" />
                    نسخ رقم الفاتورة
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Invoice Line Items */}
          <div className="grid grid-cols-1 gap-6 text-sm sm:grid-cols-2">
            <div>
              <h3 className="font-sans text-xs font-semibold text-foreground">بيانات المستلم</h3>
              <p className="mt-2 text-muted-foreground leading-relaxed">
                {invoiceOrder.customer.fullName}
                <br />
                {invoiceOrder.customer.address}، {invoiceOrder.customer.city}
                {invoiceOrder.customer.postalCode ? ` ${invoiceOrder.customer.postalCode}` : ''}
                <br />
                <span dir="ltr" className="font-mono">{invoiceOrder.customer.phone}</span>
              </p>
            </div>
            <div>
              <h3 className="font-sans text-xs font-semibold text-foreground">ملخص المنتجات</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {invoiceOrder.items.map((item) => (
                  <li key={item.key} className="flex items-baseline justify-between gap-3">
                    <span className="text-foreground truncate">
                      {item.quantity}× {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-foreground shrink-0" dir="ltr">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
            <span className="text-muted-foreground">
              المجموع الفرعي: <span dir="ltr" className="font-mono tabular-nums">{formatPrice(invoiceOrder.subtotal)}</span>
              {invoiceOrder.discount > 0 && (
                <>
                  {' · '}
                  خصم: <span dir="ltr" className="font-mono tabular-nums text-primary">-{formatPrice(invoiceOrder.discount)}</span>
                </>
              )}
              {' · '}
              الشحن: {invoiceOrder.shipping === 0 ? 'مجاني' : formatPrice(invoiceOrder.shipping)}
            </span>
            <span className="font-bold text-foreground">
              الإجمالي: <span dir="ltr" className="font-mono tabular-nums">{formatPrice(invoiceOrder.total)}</span>
            </span>
          </div>

          <Button
            variant="ghost"
            onClick={() => onNavigate({ view: 'home' })}
            className="w-full"
          >
            العودة إلى المتجر
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 animate-kanso-in text-right">
      <button
        type="button"
        onClick={() => onNavigate({ view: 'home' })}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowRight className="h-4 w-4" />
        مواصلة التسوق
      </button>

      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        سلة التسوق وإصدار الفاتورة
      </h1>

      {items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-muted-foreground">
            <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
          </div>
          <h2 className="mt-4 font-display text-2xl text-foreground">سلة التسوق فارغة</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            أضف منتجات من المتجر لبدء عملية الشراء.
          </p>
          <Button className="mt-6" onClick={() => onNavigate({ view: 'home' })}>
            استكشاف المنتجات
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <form onSubmit={handleCreateInvoice} className="space-y-8 lg:col-span-7">
            <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
              <h2 className="font-sans text-sm font-semibold text-foreground">
                01. بيانات المستلم والتوصيل
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="checkout-name" className="text-xs font-medium text-foreground">
                    الاسم الكامل *
                  </label>
                  <Input
                    id="checkout-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="سارة العلي"
                    autoComplete="name"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="checkout-phone" className="text-xs font-medium text-foreground">
                    رقم الهاتف / واتساب *
                  </label>
                  <Input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="961 70 000 000"
                    autoComplete="tel"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="checkout-email" className="text-xs font-medium text-foreground">
                    البريد الإلكتروني (اختياري)
                  </label>
                  <Input
                    id="checkout-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="sara@example.com"
                    autoComplete="email"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="checkout-address" className="text-xs font-medium text-foreground">
                    العنوان بالتفصيل *
                  </label>
                  <Input
                    id="checkout-address"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="الشارع، البناية، الطابق"
                    autoComplete="street-address"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="checkout-city" className="text-xs font-medium text-foreground">
                    المدينة / المنطقة *
                  </label>
                  <Input
                    id="checkout-city"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="بيروت"
                    autoComplete="address-level2"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="checkout-postal" className="text-xs font-medium text-foreground">
                    الرمز البريدي (اختياري)
                  </label>
                  <Input
                    id="checkout-postal"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="1100"
                    autoComplete="postal-code"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="checkout-notes" className="text-xs font-medium text-foreground">
                    ملاحظات التوصيل (اختياري)
                  </label>
                  <Input
                    id="checkout-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="موعد التوصيل المفضل أو تعليمات إضافية..."
                  />
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <QrCode className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-sans text-sm font-bold text-foreground">
                    02. الدفع عبر Whish Money فقط
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    عند الضغط على زر الدفع ستظهر لك فاتورتك فوراً مع باركود <strong className="text-foreground">Whish Money</strong> لمسحه وإتمام التحويل، ثم إرسال الفاتورة وإيصال الدفع عبر واتساب ليتأكد مدير المتجر ويرسل لك رسالة تأكيد الاستلام مباشرة.
                  </p>
                </div>
              </div>
            </section>

            {formError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full gap-2 min-h-[48px]">
              <QrCode className="h-4 w-4" />
              الدفع وإصدار الفاتورة عبر Whish Money ·{' '}
              <span className="font-mono tabular-nums" dir="ltr">
                {formatPrice(totals.total)}
              </span>
            </Button>
          </form>

          <aside className="rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-24 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-sans text-sm font-semibold text-foreground">
                ملخص الطلب ({totals.itemCount})
              </h2>
              <button
                type="button"
                onClick={() => {
                  clearCart();
                  toast('تم تفريغ السلة');
                }}
                className="text-xs font-medium text-destructive underline-offset-4 hover:underline"
              >
                تفريغ السلة
              </button>
            </div>

            {totals.remainingForFreeShipping > 0 && totals.shipping > 0 && (
              <p className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                أضف <span className="font-mono tabular-nums" dir="ltr">{formatPrice(totals.remainingForFreeShipping)}</span> للحصول على شحن مجاني
              </p>
            )}

            <ul className="mt-4 divide-y divide-border">
              {items.map((item) => (
                <li key={item.key} className="flex gap-3 py-3.5 first:pt-0">
                  <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
                    <ProductImage src={item.image} alt={item.name} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        aria-label={`إزالة ${item.name}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.variantLabel}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-md border border-border">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.key, item.quantity - 1)}
                          aria-label="تقليل الكمية"
                          className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[24px] text-center font-mono text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          aria-label="زيادة الكمية"
                          className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums text-foreground" dir="ltr">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <Separator className="my-4" />

            {promoCode ? (
              <div className="mb-4 flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-xs">
                <span>
                  الرمز <strong className="font-mono text-foreground" dir="ltr">{promoCode}</strong> مطبّق
                </span>
                <button
                  type="button"
                  onClick={clearPromoCode}
                  className="font-medium text-muted-foreground hover:text-foreground"
                >
                  إزالة
                </button>
              </div>
            ) : (
              <form onSubmit={handlePromo} className="mb-4 space-y-1.5">
                <div className="flex gap-2">
                  <Input
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value);
                      if (promoError) setPromoError(null);
                    }}
                    placeholder={`رمز الخصم (${promo?.code || 'FREESHIP'})`}
                    className="h-9 text-xs"
                  />
                  <Button type="submit" variant="secondary" size="sm" className="h-9">
                    تطبيق
                  </Button>
                </div>
                {promoError && <p className="text-xs text-destructive">{promoError}</p>}
              </form>
            )}

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span className="font-mono tabular-nums text-foreground" dir="ltr">
                  {formatPrice(totals.subtotal)}
                </span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-primary">
                  <span>الخصم</span>
                  <span className="font-mono tabular-nums" dir="ltr">
                    -{formatPrice(totals.discount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>الشحن</span>
                <span className="font-mono tabular-nums text-foreground">
                  {totals.shipping === 0 ? 'مجاني' : formatPrice(totals.shipping)}
                </span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between text-base font-semibold text-foreground">
                <span>الإجمالي</span>
                <span className="font-mono tabular-nums" dir="ltr">
                  {formatPrice(totals.total)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
