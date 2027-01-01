import { Wifi, WifiOff, ArrowRight, HardDrive } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useCartStore } from '@/lib/cart-store';
import type { AppRoute } from '@/types';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { PWAInstallButton } from '@/components/pwa-register';

interface OfflineViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function OfflineView({ onNavigate }: OfflineViewProps) {
  const isOnline = useOnlineStatus();
  const bagCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const savedCount = useCartStore((s) => s.wishlist.length);
  const orderCount = useCartStore((s) => s.orders.length);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 animate-kanso-in text-right">
      <button
        type="button"
        onClick={() => onNavigate({ view: 'home' })}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowRight className="h-4 w-4" />
        العودة إلى المتجر
      </button>

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-10 space-y-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface text-primary">
            {isOnline ? <Wifi className="h-6 w-6" /> : <WifiOff className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {isOnline ? 'المتجر جاهز للعمل دون اتصال' : 'أنت غير متصل بالإنترنت حالياً'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {isOnline
                ? 'يحفظ متجر كانسو الصور والصفحات وبيانات المنتجات محلياً لتبقى تجربتك سريعة حتى عند ضعف الاتصال.'
                : 'يتم عرض النسخة المخزنة على جهازك. لا تزال سلة التسوق والمفضلة وسجل الطلبات متاحة بالكامل.'}
            </p>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="rounded-xl bg-surface/70 p-4">
            <p className="font-mono text-2xl font-medium tabular-nums text-foreground">{bagCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">في السلة</p>
          </div>
          <div className="rounded-xl bg-surface/70 p-4">
            <p className="font-mono text-2xl font-medium tabular-nums text-foreground">{savedCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">في المفضلة</p>
          </div>
          <div className="rounded-xl bg-surface/70 p-4">
            <p className="font-mono text-2xl font-medium tabular-nums text-foreground">{orderCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">طلبات محفوظة</p>
          </div>
        </div>

        <div className="flex items-start gap-3 text-sm text-muted-foreground">
          <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
          <p className="leading-relaxed">
            يعمل عامل الخدمة (Service Worker) على تخزين الخطوط والأيقونات والصور وملفات JSON محلياً لفتح فوري عند التثبيت على Android و iOS وسطح المكتب.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button onClick={() => onNavigate({ view: 'home' })}>تصفح الكتالوج المحفوظ</Button>
          <PWAInstallButton variant="outline" size="default" />
        </div>
      </div>
    </div>
  );
}
