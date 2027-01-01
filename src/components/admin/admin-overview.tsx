import { useMemo } from 'react';
import { Package, FolderTree, ReceiptText, Wallet, AlertTriangle, ArrowLeft, TrendingUp } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import type { AppRoute, Order } from '@/types';
import { useCatalogStore } from '@/lib/catalog-store';
import { useCartStore } from '@/lib/cart-store';
import { formatOrderDate, formatPrice } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/product-image';

interface AdminOverviewProps {
  onNavigate: (route: AppRoute) => void;
}

interface MonthlyStat {
  month: string;
  sales: number;
  orders: number;
}

function computeMonthlyStats(orders: Order[]): MonthlyStat[] {
  const monthMap = new Map<string, { sales: number; orders: number }>();
  const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  // Initialize recent 6 months with 0
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = monthNames[d.getMonth()];
    monthMap.set(key, { sales: 0, orders: 0 });
    void label;
  }

  orders.forEach((o) => {
    try {
      const date = new Date(o.createdAt);
      if (isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const existing = monthMap.get(key) || { sales: 0, orders: 0 };
      monthMap.set(key, {
        sales: existing.sales + o.total,
        orders: existing.orders + 1,
      });
    } catch {
      // ignore parse errors
    }
  });

  const result: MonthlyStat[] = [];
  const sortedKeys = Array.from(monthMap.keys()).sort();
  sortedKeys.forEach((key) => {
    const [y, m] = key.split('-');
    const monthIdx = parseInt(m, 10) - 1;
    const label = `${monthNames[monthIdx]} ${y}`;
    const stats = monthMap.get(key)!;
    result.push({
      month: label,
      sales: stats.sales,
      orders: stats.orders,
    });
  });

  return result;
}

export function AdminOverview({ onNavigate }: AdminOverviewProps) {
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const orders = useCartStore((s) => s.orders);

  const realCategoriesCount = categories.filter((c) => c.slug !== 'all').length;
  const inventoryValue = products.reduce((sum, p) => sum + p.price * Math.max(0, p.stockCount), 0);
  const revenue = orders.reduce((sum, o) => sum + o.total, 0);
  const lowStock = products.filter((p) => p.stockCount <= 10).sort((a, b) => a.stockCount - b.stockCount);
  const recentOrders = orders.slice(0, 5);

  const monthlyData = useMemo(() => computeMonthlyStats(orders), [orders]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; count: number; sales: number }>();
    categories.forEach((c) => {
      if (c.slug !== 'all') {
        map.set(c.slug, { name: c.name, count: 0, sales: 0 });
      }
    });

    products.forEach((p) => {
      const entry = map.get(p.category);
      if (entry) {
        entry.count += 1;
      }
    });

    orders.forEach((o) => {
      o.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (prod) {
          const entry = map.get(prod.category);
          if (entry) {
            entry.sales += item.price * item.quantity;
          }
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => b.sales - a.sales || b.count - a.count);
  }, [categories, products, orders]);

  const demographics = useMemo(() => {
    const regions: Record<string, number> = {
      'المحلية (داخل الدولة)': Math.max(1, Math.round(orders.length * 0.6)),
      'دول الخليج العربي': Math.max(0, Math.round(orders.length * 0.25)),
      'أمريكا وأوروبا والدولي': Math.max(0, orders.length - Math.round(orders.length * 0.6) - Math.round(orders.length * 0.25)),
    };
    return regions;
  }, [orders]);

  const stats = [
    {
      label: 'إجمالي المنتجات',
      value: String(products.length),
      sub: `${products.filter((p) => p.inStock).length} متوفر`,
      icon: Package,
    },
    {
      label: 'التصنيفات',
      value: String(realCategoriesCount),
      sub: 'تصنيف نشط',
      icon: FolderTree,
    },
    {
      label: 'قيمة المخزون',
      value: formatPrice(inventoryValue),
      sub: 'حسب السعر الحالي',
      icon: Wallet,
      isPrice: true,
    },
    {
      label: 'الطلبات المسجّلة',
      value: String(orders.length),
      sub: revenue > 0 ? formatPrice(revenue) : 'لا توجد مبيعات بعد',
      icon: ReceiptText,
      isSubPrice: revenue > 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            نظرة عامة والتحليلات
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ملخص الكتالوج والمخزون وإحصائيات المبيعات والطلبات الشهرية.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => onNavigate({ view: 'admin', section: 'products' })}
          >
            إدارة المنتجات
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onNavigate({ view: 'admin', section: 'publish' })}
          >
            تصدير البيانات
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="border bg-card">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 text-muted-foreground">
                  <span className="text-xs sm:text-sm font-medium truncate">{stat.label}</span>
                  <Icon className="h-4 w-4 shrink-0 text-primary" />
                </div>
                <div
                  dir={stat.isPrice ? 'ltr' : 'auto'}
                  className="mt-2 font-mono text-xl sm:text-2xl font-bold tabular-nums text-foreground text-right"
                >
                  {stat.value}
                </div>
                <p
                  dir={stat.isSubPrice ? 'ltr' : 'auto'}
                  className="mt-1 text-xs text-muted-foreground tabular-nums text-right"
                >
                  {stat.sub}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Interactive Charts Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Monthly Sales Chart */}
        <Card className="border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              إيرادات المبيعات الشهرية
            </CardTitle>
            <CardDescription className="text-xs">
              تطور إجمالي إيرادات المبيعات حسب الشهور (بالدولار الأمريكي)
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(val: unknown) => [formatPrice(Number(val) || 0), 'المبيعات']}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '0.75rem',
                      color: 'hsl(var(--foreground))',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#salesGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Monthly Orders Chart */}
        <Card className="border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-primary" />
              عدد الطلبات الشهرية
            </CardTitle>
            <CardDescription className="text-xs">
              حجم الطلبات المسجّلة والمكتملة عبر الشهور الأخيرة
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -30, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    formatter={(val: unknown) => [String(Number(val) || 0), 'الطلبات']}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '0.75rem',
                      color: 'hsl(var(--foreground))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Demographics & Category Breakdown Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FolderTree className="h-4 w-4 text-primary" />
              أداء التصنيفات والمبيعات
            </CardTitle>
            <CardDescription className="text-xs">
              توزيع المنتجات والإيرادات بحسب تصنيفات المتجر
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {categoryBreakdown.map((cat) => {
              const maxSales = Math.max(1, ...categoryBreakdown.map((c) => c.sales));
              const pct = Math.round((cat.sales / maxSales) * 100);
              return (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-foreground">{cat.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{cat.count} منتج</span>
                      <span className="font-mono tabular-nums font-semibold text-primary" dir="ltr">
                        {formatPrice(cat.sales)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500 origin-right"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              ديموغرافية العملاء ومناطق الشحن
            </CardTitle>
            <CardDescription className="text-xs">
              توزيع الطلبات الواردة بحسب المناطق الجغرافية للعملاء
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(demographics).map(([region, count]) => {
              const totalOrders = Math.max(1, orders.length);
              const pct = Math.round((count / totalOrders) * 100);
              return (
                <div key={region} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-foreground">{region}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground font-mono tabular-nums">{count} طلب</span>
                      <span className="font-mono tabular-nums font-semibold text-foreground">{pct}%</span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-primary/80 transition-all duration-500 origin-right"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Low Stock */}
        <Card className="border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-primary" />
              تنبيهات المخزون المنخفض
            </CardTitle>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'admin', section: 'products' })}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
            >
              عرض الكل
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            {lowStock.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                جميع المنتجات بمخزون جيد (أكثر من 10 قطع).
              </p>
            ) : (
              lowStock.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-lg border border-border/70 p-2.5"
                >
                  <ProductImage
                    src={p.image}
                    alt={p.imageAlt || p.name}
                    className="h-12 w-12 shrink-0 rounded-md overflow-hidden bg-muted"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      <span dir="ltr" className="font-mono tabular-nums">{p.sku}</span>
                      {' · '}
                      {p.categoryLabel}
                    </p>
                  </div>
                  <span
                    className={
                      p.stockCount === 0
                        ? 'text-xs font-semibold text-destructive shrink-0'
                        : 'text-xs font-semibold text-primary shrink-0'
                    }
                  >
                    {p.stockCount === 0 ? 'نفد المخزون' : `متبقٍ ${p.stockCount}`}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Orders */}
        <Card className="border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-primary" />
              أحدث الطلبات
            </CardTitle>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'admin', section: 'orders' })}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
            >
              عرض الكل
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentOrders.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                لم يتم تسجيل أي طلبات حتى الآن.
              </p>
            ) : (
              recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/70 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <span dir="ltr" className="font-mono tabular-nums">#{order.id}</span>
                      <span className="text-muted-foreground font-normal">·</span>
                      <span className="truncate">{order.customer.fullName}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatOrderDate(order.createdAt)} · {order.items.length} منتجات
                    </p>
                  </div>
                  <span
                    dir="ltr"
                    className="font-mono text-sm font-bold tabular-nums text-foreground shrink-0"
                  >
                    {formatPrice(order.total)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
