import { MessageCircle, Receipt, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/cart-store';
import { useCatalogStore } from '@/lib/catalog-store';
import { useSettingsStore } from '@/lib/settings-store';
import { buildWhishInvoiceWhatsAppUrl } from '@/lib/whatsapp';
import { ORDER_STATUS_LABELS, type AppRoute, type Order } from '@/types';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatOrderDate, formatPrice } from '@/lib/utils';

interface OrdersSheetProps {
  onNavigate: (route: AppRoute) => void;
}

export function OrdersSheet({ onNavigate }: OrdersSheetProps) {
  const isOpen = useCartStore((s) => s.isOrdersSheetOpen);
  const setOpen = useCartStore((s) => s.setOrdersSheetOpen);
  const setCartSheetOpen = useCartStore((s) => s.setCartSheetOpen);
  const orders = useCartStore((s) => s.orders);
  const addItem = useCartStore((s) => s.addItem);
  const siteName = useSettingsStore((s) => s.siteName);
  const whatsapp = useSettingsStore((s) => s.whatsapp || s.storeWhatsapp);
  const whishAccountName = useSettingsStore((s) => s.whishAccountName);
  const whishPhone = useSettingsStore((s) => s.whishPhone);
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);

  const handleReorder = (order: Order) => {
    const liveProducts = useCatalogStore.getState().products;
    order.items.forEach((item) => {
      const product = liveProducts.find((p) => p.id === item.productId);
      if (product) {
        const variant =
          product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
        addItem(product, variant, item.quantity);
      }
    });
    setOpen(false);
    setCartSheetOpen(true);
    toast.success(`تمت إعادة إضافة منتجات الطلب ${order.id} إلى السلة`);
  };

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent side="left" className="flex flex-col p-0">
        <SheetHeader>
          <SheetTitle>سجل الطلبات</SheetTitle>
          <SheetDescription className="tabular-nums">
            {orders.length === 0
              ? 'لا توجد طلبات مسجلة على هذا الجهاز بعد'
              : `${orders.length} ${orders.length === 1 ? 'طلب' : 'طلبات'} محفوظة محلياً`}
          </SheetDescription>
        </SheetHeader>

        {orders.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-muted-foreground">
              <Receipt className="h-6 w-6" strokeWidth={1.5} />
            </div>
            <h3 className="mt-4 font-display text-xl text-foreground">لا توجد فواتير بعد</h3>
            <p className="mt-1.5 max-w-[260px] text-sm text-muted-foreground">
              تبقى طلباتك المكتملة محفوظة هنا للرجوع إليها في أي وقت حتى دون اتصال.
            </p>
            <Button
              variant="secondary"
              className="mt-6"
              onClick={() => {
                setOpen(false);
                onNavigate({ view: 'home' });
              }}
            >
              تصفح المنتجات
            </Button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-right">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-border bg-background p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-medium text-foreground" dir="ltr">
                      #{order.id}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatOrderDate(order.createdAt)} · {ORDER_STATUS_LABELS[order.status] ?? 'قيد التجهيز'}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-medium tabular-nums text-foreground" dir="ltr">
                    {formatPrice(order.total)}
                  </span>
                </div>

                <Separator />

                <ul className="space-y-1.5 text-xs">
                  {order.items.map((item) => (
                    <li
                      key={`${order.id}-${item.key}`}
                      className="flex items-center justify-between gap-3 text-muted-foreground"
                    >
                      <span className="truncate">
                        <span className="font-mono tabular-nums text-foreground">
                          {item.quantity}×
                        </span>{' '}
                        {item.name} ({item.variantLabel})
                      </span>
                      <span className="font-mono tabular-nums shrink-0 text-foreground" dir="ltr">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-1 text-xs text-muted-foreground">
                  <p>
                    {order.customer.fullName} ·{' '}
                    {order.paymentMethod === 'whish'
                      ? order.paymentStatus === 'paid'
                        ? 'Whish Money (تم تأكيد الدفع)'
                        : 'Whish Money (بانتظار الدفع)'
                      : order.paymentMethod === 'cod'
                        ? 'الدفع عند الاستلام'
                        : 'بطاقة'}
                  </p>
                  <p className="truncate">
                    {order.customer.address}، {order.customer.city} {order.customer.postalCode}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleReorder(order)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    إعادة الطلب
                  </Button>
                  {order.paymentMethod === 'whish' && order.paymentStatus !== 'paid' && (
                    <Button asChild size="sm" variant="secondary" className="flex-1">
                      <a
                        href={buildWhishInvoiceWhatsAppUrl(order, {
                          siteName,
                          whatsapp,
                          whishAccountName,
                          whishPhone,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        إرسال الفاتورة
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
