import React from 'react';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  Globe,
  QrCode,
  UploadCloud,
  WifiOff,
  ArrowRight,
  AlertCircle,
  LogOut,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AdminSection, AppRoute } from '@/types';
import { useCatalogStore } from '@/lib/catalog-store';
import { useSettingsStore } from '@/lib/settings-store';
import { Button } from '@/components/ui/button';
import { cn, sanitizeUrl } from '@/lib/utils';
import { AdminOverview } from '@/components/admin/admin-overview';
import { ProductsManager } from '@/components/admin/products-manager';
import { CategoriesManager } from '@/components/admin/categories-manager';
import { AdminOrders } from '@/components/admin/admin-orders';
import { SiteSettingsPanel } from '@/components/admin/site-settings-panel';
import { WhishSettingsPanel } from '@/components/admin/whish-settings-panel';
import { ChangePasswordForm } from '@/components/admin/change-password-form';
import { AiSettingsPanel } from '@/components/admin/ai-settings-panel';
import { PublishPanel } from '@/components/admin/publish-panel';
import { OfflineView } from '@/components/offline-view';

interface AdminShellProps {
  section: AdminSection;
  onNavigate: (route: AppRoute) => void;
  onLogout?: () => void;
}

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
  { id: 'products', label: 'المنتجات', icon: Package },
  { id: 'categories', label: 'التصنيفات', icon: FolderTree },
  { id: 'orders', label: 'الطلبات', icon: ShoppingBag },
  { id: 'site', label: 'إعدادات الموقع', icon: Globe },
  { id: 'settings', label: 'إعدادات Whish Money', icon: QrCode },
  { id: 'security', label: 'الأمان', icon: ShieldCheck },
  { id: 'ai', label: 'الذكاء الاصطناعي', icon: Sparkles },
  { id: 'publish', label: 'النشر والتصدير', icon: UploadCloud },
  { id: 'offline', label: 'العمل دون اتصال', icon: WifiOff },
];

export function AdminShell({ section, onNavigate, onLogout }: AdminShellProps) {
  const hasUnpublishedChanges = useCatalogStore((s) => s.hasUnpublishedChanges);
  const productsCount = useCatalogStore((s) => s.products.length);
  const categoriesCount = useCatalogStore(
    (s) => s.categories.filter((c) => c.slug !== 'all').length
  );
  const siteName = useSettingsStore((s) => s.siteName);
  const logo = useSettingsStore((s) => s.logo);
  const safeLogo = logo ? sanitizeUrl(logo) : '';

  return (
    <div className="min-h-dvh bg-muted/30 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'admin', section: 'overview' })}
              className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            >
              {safeLogo && (
                <img
                  src={safeLogo}
                  alt={siteName}
                  className="h-7 w-7 rounded object-contain shrink-0"
                />
              )}
              <span>{siteName || 'كانسو'}</span>
            </button>
            <span className="text-border select-none">·</span>
            <span className="text-sm font-medium text-muted-foreground truncate">
              لوحة التحكم
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasUnpublishedChanges && (
              <button
                type="button"
                onClick={() => onNavigate({ view: 'admin', section: 'publish' })}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                تغييرات غير مصدّرة
              </button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-9"
              onClick={() => onNavigate({ view: 'home' })}
            >
              <ArrowRight className="h-4 w-4" />
              <span>المتجر</span>
            </Button>
            {onLogout && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 h-9 text-muted-foreground hover:text-destructive"
                onClick={onLogout}
                title="تسجيل الخروج"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">تسجيل الخروج</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row gap-6 px-4 sm:px-6 py-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0">
          <nav
            aria-label="أقسام لوحة التحكم"
            className="sticky top-24 space-y-1 rounded-xl border bg-card p-2"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const count =
                item.id === 'products'
                  ? productsCount
                  : item.id === 'categories'
                    ? categoriesCount
                    : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate({ view: 'admin', section: item.id })}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {count !== null && (
                    <span
                      dir="ltr"
                      className={cn(
                        'font-mono text-xs tabular-nums',
                        active ? 'text-primary-foreground/85' : 'text-muted-foreground'
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <p className="mt-3 px-2 text-xs leading-relaxed text-muted-foreground">
            تُحفظ التعديلات محلياً في المتصفح وتُطبَّق فوراً على المتجر. استخدم قسم «النشر والتصدير» لتنزيل ملفات JSON.
          </p>
        </aside>

        {/* Mobile Horizontal Tabs */}
        <nav
          aria-label="أقسام لوحة التحكم"
          className="flex lg:hidden gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate({ view: 'admin', section: item.id })}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Content */}
        <main className="flex-1 min-w-0">
          {hasUnpublishedChanges && section !== 'publish' && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 sm:hidden">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <AlertCircle className="h-4 w-4 text-primary shrink-0" />
                <span>لديك تغييرات محلية غير مصدّرة</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onNavigate({ view: 'admin', section: 'publish' })}
              >
                تصدير JSON
              </Button>
            </div>
          )}

          {section === 'overview' && <AdminOverview onNavigate={onNavigate} />}
          {section === 'products' && <ProductsManager />}
          {section === 'categories' && <CategoriesManager />}
          {section === 'orders' && <AdminOrders />}
          {section === 'site' && <SiteSettingsPanel />}
          {section === 'settings' && <WhishSettingsPanel />}
          {section === 'security' && (
            <div className="max-w-lg space-y-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                الأمان
              </h1>
              <ChangePasswordForm />
            </div>
          )}
          {section === 'ai' && <AiSettingsPanel />}
          {section === 'publish' && <PublishPanel />}
          {section === 'offline' && <OfflineView onNavigate={onNavigate} />}
        </main>
      </div>
    </div>
  );
}
