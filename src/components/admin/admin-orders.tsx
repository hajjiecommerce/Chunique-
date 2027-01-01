import { useMemo, useState } from 'react';
import {
  ReceiptText,
  MapPin,
  Phone,
  Mail,
  QrCode,
  Download,
  CheckCircle2,
  MessageCircle,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import { buildBuyerPaymentConfirmationUrl } from '@/lib/whatsapp';
import { ORDER_STATUS_LABELS, type Order, type OrderStatus } from '@/types';
import { cn, formatOrderDate, formatPrice } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

const STATUS_OPTIONS: OrderStatus[] = ['new', 'processing', 'shipped', 'done', 'cancelled'];

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  new: 'processing',
  processing: 'shipped',
  shipped: 'done',
};

function normalizeStatus(status: Order['status']): OrderStatus {
  if (status === 'Confirmed') return 'new';
  if (status === 'Preparing Shipment') return 'processing';
  if (status === 'Delivered') return 'done';
  return status;
}

function downloadOrdersJson(orders: Order[]) {
  const formatted = orders.map((o) => ({
    id: o.id,
    createdAt: o.createdAt,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus ?? 'pending',
    customer: {
      name: o.customer.fullName,
      phone: o.customer.phone,
      address: `${o.customer.address}، ${o.customer.city}${o.customer.postalCode ? ` ${o.customer.postalCode}` : ''}`,
    },
    lines: o.items.map((i) => ({
      name: `${i.name} (${i.variantLabel})`,
      qty: i.quantity,
      price: i.price,
    })),
    subtotal: o.subtotal,
    shipping: o.shipping,
    total: o.total,
    status: normalizeStatus(o.status),
  }));

  const blob = new Blob([JSON.stringify(formatted, null, 2) + '\n'], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'orders.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function AdminOrders() {
  const orders = useCartStore((s) => s.orders);
  const updateOrderStatus = useCartStore((s) => s.updateOrderStatus);
  const confirmOrderPayment = useCartStore((s) => s.confirmOrderPayment);
  const siteName = useSettingsStore((s) => s.siteName);
  const [filter, setFilter] = useState<'all' | OrderStatus>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return orders;
    return orders.filter((o) => normalizeStatus(o.status) === filter);
  }, [orders, filter]);

  const handleStatusChange = (orderId: string, nextStatus: OrderStatus) => {
    updateOrderStatus(orderId, nextStatus);
    toast.success(`تم تحديث حالة الطلب #${orderId} إلى "${ORDER_STATUS_LABELS[nextStatus]}".`);
  };

  const handleConfirmPayment = (order: Order) => {
    confirmOrderPayment(order.id);
    toast.success(`تم تأكيد استلام دفعة الطلب #${order.id}`, {
      description: 'تم تحديث الحالة إلى قيد التجهيز وفتح رسالة التأكيد للمشتري.',
    });
  };

  const handleExport = () => {
    if (orders.length === 0) {
      toast.error('لا توجد طلبات لتصديرها.');
      return;
    }
    downloadOrdersJson(orders);
    toast.success('تم تنزيل ملف orders.json.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            الطلبات ({orders.length})
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            راجع دفعات Whish Money وأكّد استلامها بإرسال رسالة تأكيد مباشرة للمشتري عبر واتساب.
          </p>
        </div>
        {orders.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 min-h-[40px] self-start sm:self-auto"
            onClick={handleExport}
          >
            <Download className="h-4 w-4" />
            تصدير orders.json
          </Button>
        )}
      </div>

      {orders.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cn(
              'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              filter === 'all'
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            )}
          >
            الكل ({orders.length})
          </button>
          {STATUS_OPTIONS.map((st) => {
            const count = orders.filter((o) => normalizeStatus(o.status) === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={cn(
                  'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  filter === st
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                )}
              >
                {ORDER_STATUS_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="border bg-card">
          <CardContent className="py-16 text-center space-y-2">
            <ReceiptText className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <h2 className="text-base font-semibold text-foreground">
              {orders.length === 0 ? 'لا توجد طلبات بعد' : 'لا توجد طلبات بهذه الحالة'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {orders.length === 0
                ? 'ستظهر فواتير Whish Money هنا فور إنشاء أي طلب من المتجر.'
                : 'اختر حالة أخرى لعرض الطلبات المسجّلة.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const currentStatus = normalizeStatus(order.status);
            const isPaid = order.paymentStatus === 'paid';
            const buyerConfirmUrl = buildBuyerPaymentConfirmationUrl(order, { siteName });

            return (
              <Card key={order.id} className="border bg-card">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle className="text-base font-bold flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="font-mono tabular-nums">#{order.id}</span>
                      <span className="text-border font-normal">·</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {formatOrderDate(order.createdAt)}
                      </span>
                      <span className="text-border font-normal">·</span>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          تم استلام الدفعة
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />
                          بانتظار الدفع
                        </span>
                      )}
                    </CardTitle>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <QrCode className="h-3.5 w-3.5" />
                        Whish Money
                      </span>
                      <select
                        aria-label={`حالة الطلب ${order.id}`}
                        value={currentStatus}
                        onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2 text-sm text-muted-foreground">
                    <div className="space-y-1">
                      <p className="font-medium text-foreground">{order.customer.fullName}</p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span dir="ltr" className="font-mono">{order.customer.phone}</span>
                      </p>
                      {order.customer.email && (
                        <p className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span dir="ltr">{order.customer.email}</span>
                        </p>
                      )}
                    </div>
                    <div className="flex items-start gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        {order.customer.address}، {order.customer.city}
                        {order.customer.postalCode ? ` (${order.customer.postalCode})` : ''}
                      </span>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="text-foreground truncate">
                          {item.name}
                          <span className="text-muted-foreground">
                            {' '}
                            · {item.variantLabel} × {item.quantity}
                          </span>
                        </span>
                        <span
                          dir="ltr"
                          className="font-mono tabular-nums text-foreground shrink-0"
                        >
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <Separator />

                  <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground">
                        المجموع: <span dir="ltr" className="font-mono tabular-nums">{formatPrice(order.subtotal)}</span>
                        {' · '}
                        الشحن:{' '}
                        {order.shipping === 0 ? (
                          'مجاني'
                        ) : (
                          <span dir="ltr" className="font-mono tabular-nums">{formatPrice(order.shipping)}</span>
                        )}
                        {order.discount > 0 && (
                          <>
                            {' · '}
                            خصم:{' '}
                            <span dir="ltr" className="font-mono tabular-nums text-primary">
                              -{formatPrice(order.discount)}
                            </span>
                          </>
                        )}
                      </span>
                      <span className="font-bold text-foreground">
                        الإجمالي:{' '}
                        <span dir="ltr" className="font-mono tabular-nums">
                          {formatPrice(order.total)}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isPaid && currentStatus !== 'cancelled' && (
                        buyerConfirmUrl ? (
                          <Button asChild size="sm" className="gap-1.5">
                            <a
                              href={buyerConfirmUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleConfirmPayment(order)}
                            >
                              <MessageCircle className="h-4 w-4" />
                              تأكيد استلام المبلغ ومراسلة المشتري
                            </a>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleConfirmPayment(order)}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            تأكيد استلام المبلغ
                          </Button>
                        )
                      )}

                      {isPaid && buyerConfirmUrl && (
                        <Button asChild size="sm" variant="outline" className="gap-1.5">
                          <a
                            href={buyerConfirmUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MessageCircle className="h-4 w-4" />
                            إعادة إرسال تأكيد الدفع
                          </a>
                        </Button>
                      )}

                      {NEXT_STATUS[currentStatus] && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChange(order.id, NEXT_STATUS[currentStatus]!)}
                        >
                          التالي: {ORDER_STATUS_LABELS[NEXT_STATUS[currentStatus]!]}
                        </Button>
                      )}
                      {currentStatus !== 'cancelled' && currentStatus !== 'done' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleStatusChange(order.id, 'cancelled')}
                        >
                          إلغاء
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
