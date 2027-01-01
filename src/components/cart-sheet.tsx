import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, ArrowLeft, X, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { computeCartTotals, useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import type { AppRoute } from '@/types';
import { ProductImage } from '@/components/product-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatPrice } from '@/lib/utils';
import { buildCartInquiryWhatsAppUrl } from '@/lib/whatsapp';

interface CartSheetProps {
  onNavigate: (route: AppRoute) => void;
}

export function CartSheet({ onNavigate }: CartSheetProps) {
  const items = useCartStore((s) => s.items);
  const promoCode = useCartStore((s) => s.promoCode);
  const isOpen = useCartStore((s) => s.isCartSheetOpen);
  const setOpen = useCartStore((s) => s.setCartSheetOpen);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const applyPromoCode = useCartStore((s) => s.applyPromoCode);
  const clearPromoCode = useCartStore((s) => s.clearPromoCode);
  const whatsapp = useSettingsStore((s) => s.whatsapp || s.storeWhatsapp);
  const whishAccountName = useSettingsStore((s) => s.whishAccountName);
  const whishPhone = useSettingsStore((s) => s.whishPhone);
  const siteName = useSettingsStore((s) => s.siteName);
  const freeShippingThreshold = useSettingsStore((s) => s.freeShippingThreshold);
  const shippingFee = useSettingsStore((s) => s.shippingFee);
  const promo = useSettingsStore((s) => s.promo);
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);

  const totals = computeCartTotals(items, promoCode);
  void shippingFee;
  const freeShippingProgress =
    freeShippingThreshold > 0
      ? Math.min(
          100,
          Math.round(
            ((freeShippingThreshold - totals.remainingForFreeShipping) / freeShippingThreshold) *
              100
          )
        )
      : 100;

  const handleApplyPromo = (e: React.FormEvent) => {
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

  const handleProceedCheckout = () => {
    setOpen(false);
    onNavigate({ view: 'cart' });
  };

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent side="left" className="flex flex-col p-0">
        <SheetHeader>
          <SheetTitle>سلة التسوق</SheetTitle>
          <SheetDescription className="tabular-nums">
            {totals.itemCount === 0
              ? 'السلة فارغة حالياً'
              : `${totals.itemCount} ${totals.itemCount === 1 ? 'منتج' : 'منتجات'} جاهزة لإتمام الطلب`}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-muted-foreground">
              <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
            </div>
            <h3 className="mt-4 font-display text-xl text-foreground">لا توجد منتجات في السلة بعد</h3>
            <p className="mt-1.5 max-w-[260px] text-sm text-muted-foreground">
              تصفح الإلكترونيات والأزياء ومستلزمات المنزل والمطبخ المختارة.
            </p>
            <Button
              className="mt-6"
              onClick={() => {
                setOpen(false);
                onNavigate({ view: 'home' });
              }}
            >
              استكشاف المنتجات
            </Button>
          </div>
        ) : (
          <>
            <div className="border-b border-border bg-surface/45 px-6 py-3.5 text-right">
              <p className="text-xs text-foreground">
                {totals.shipping === 0 ? (
                  <span className="font-medium text-primary">
                    تهانينا! حصلت على شحن سريع مجاني
                  </span>
                ) : (
                  <span>
                    أضف{' '}
                    <span className="font-mono font-medium tabular-nums" dir="ltr">
                      {formatPrice(totals.remainingForFreeShipping)}
                    </span>{' '}
                    إضافية للحصول على شحن سريع مجاني
                  </span>
                )}
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-transform duration-300 origin-right"
                  style={{
                    transform: `scaleX(${Math.max(0.04, (totals.shipping === 0 ? 100 : freeShippingProgress) / 100)})`,
                  }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.key} className="flex gap-4 py-4 first:pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onNavigate({ view: 'product', slug: item.slug });
                      }}
                      className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ProductImage src={item.image} alt={item.name} className="h-full w-full" />
                    </button>

                    <div className="flex min-w-0 flex-1 flex-col justify-between text-right">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onNavigate({ view: 'product', slug: item.slug });
                            }}
                            className="block truncate text-right text-sm font-semibold text-foreground hover:text-primary"
                          >
                            {item.name}
                          </button>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {item.variantLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeItem(item.key);
                            toast(`تمت إزالة ${item.name}`);
                          }}
                          aria-label={`إزالة ${item.name}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-border bg-background">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, item.quantity - 1)}
                            aria-label="تقليل الكمية"
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[28px] text-center font-mono text-xs tabular-nums text-foreground">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, item.quantity + 1)}
                            aria-label="زيادة الكمية"
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <span className="font-mono text-sm font-medium tabular-nums text-foreground" dir="ltr">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-border bg-card px-6 py-5 pb-safe space-y-4 text-right">
              {promoCode ? (
                <div className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-xs">
                  <span>
                    الرمز <strong className="font-mono text-foreground" dir="ltr">{promoCode}</strong> مطبّق
                    {totals.promoLabel ? ` · ${totals.promoLabel}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={clearPromoCode}
                    aria-label="إزالة رمز الخصم"
                    className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyPromo} className="space-y-1.5">
                  <div className="flex gap-2">
                    <Input
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value);
                        if (promoError) setPromoError(null);
                      }}
                      placeholder={`رمز الخصم (مثل ${promo?.code || 'FREESHIP'})`}
                      aria-label="رمز الخصم"
                      className="h-9 text-xs"
                    />
                    <Button type="submit" variant="secondary" size="sm" className="h-9 shrink-0">
                      تطبيق
                    </Button>
                  </div>
                  {promoError && (
                    <p className="text-xs text-destructive">{promoError}</p>
                  )}
                </form>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>المجموع الفرعي</span>
                  <span className="font-mono tabular-nums text-foreground" dir="ltr">
                    {formatPrice(totals.subtotal)}
                  </span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-primary">
                    <span>الخصم ({promoCode})</span>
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
                  <span className="font-mono tabular-nums" dir="ltr">{formatPrice(totals.total)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <Button size="lg" className="w-full" onClick={handleProceedCheckout}>
                  الدفع عبر Whish Money
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="default"
                  className="w-full"
                >
                  <a
                    href={buildCartInquiryWhatsAppUrl(items, promoCode, {
                      siteName,
                      whatsapp,
                      whishAccountName,
                      whishPhone,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    استفسار أو طلب عبر واتساب
                  </a>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
