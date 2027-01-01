import { useState } from 'react';
import { ShoppingBag, Home, Heart, Search, X } from 'lucide-react';
import { computeCartTotals, useCartStore } from '@/lib/cart-store';
import { getVisibleSortedCategories, useCatalogStore } from '@/lib/catalog-store';
import { formatPromoBannerText, useSettingsStore } from '@/lib/settings-store';
import { CategorySidebar } from '@/components/category-sidebar';
import type { AppRoute, CategorySlug } from '@/types';
import { cn, sanitizeUrl } from '@/lib/utils';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenSearch: () => void;
  onToggleSaved: () => void;
  savedOnly: boolean;
}

export function Header({ route, onNavigate }: HeaderProps) {
  const items = useCartStore((s) => s.items);
  const promoCode = useCartStore((s) => s.promoCode);
  const setCartSheetOpen = useCartStore((s) => s.setCartSheetOpen);
  const categories = useCatalogStore((s) => s.categories);
  const siteName = useSettingsStore((s) => s.siteName);
  const logo = useSettingsStore((s) => s.logo);
  const freeShippingThreshold = useSettingsStore((s) => s.freeShippingThreshold);
  const promo = useSettingsStore((s) => s.promo);
  const currency = useSettingsStore((s) => s.currency);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const { itemCount } = computeCartTotals(items, promoCode);

  const safeLogo = sanitizeUrl(logo || `${import.meta.env.BASE_URL}site-icon.jpg`);
  const navCategories = getVisibleSortedCategories(categories)
    .filter((c) => c.slug !== 'all')
    .slice(0, 3);
  const navItems: { label: string; route: AppRoute; key: string }[] = [
    { label: 'المتجر', route: { view: 'home' }, key: 'home' },
    ...navCategories.map((c) => ({
      label: c.name,
      route: { view: 'category', slug: c.slug } as AppRoute,
      key: c.id,
    })),
  ];

  const [showPromoBar, setShowPromoBar] = useState(true);

  const activeCategory: CategorySlug | null =
    route.view === 'category' ? route.slug : null;

  const bannerText = formatPromoBannerText(freeShippingThreshold, promo);

  return (
    <>
      {showPromoBar && promo.enabled && bannerText && (
        <div className="relative flex h-8 items-center justify-center bg-primary px-10 text-center text-xs font-medium text-primary-foreground">
          <span className="truncate">{bannerText}</span>
          <button
            type="button"
            onClick={() => setShowPromoBar(false)}
            aria-label="إغلاق الشريط"
            className="absolute left-2 inline-flex h-6 w-6 items-center justify-center rounded text-primary-foreground/80 transition-colors hover:bg-black/10 hover:text-primary-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-border bg-background/92 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-16 lg:gap-8 lg:px-8">
        {/* Zone 1: Mobile menu drawer trigger + Single text wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <CategorySidebar
            route={route}
            onNavigate={onNavigate}
          />
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="inline-flex items-center gap-2 font-display text-xl font-bold tracking-tight text-foreground whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            {safeLogo && (
              <img
                src={safeLogo}
                alt={siteName}
                className="h-8 w-8 rounded-lg object-contain shrink-0 border border-border/80 bg-white p-0.5 shadow-xs"
              />
            )}
            <span>{siteName || 'كانسو'}</span>
          </button>
        </div>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground"
        >
          {navItems.map((item) => {
            const isActive =
              (item.key === 'home' && route.view === 'home') ||
              (item.route.view === 'category' && activeCategory === item.route.slug);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.route)}
                className={cn(
                  'relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
                  isActive
                    ? 'text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-foreground'
                    : ''
                )}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Currency selector + Cart action */}
        <div className="flex items-center gap-2">
          <select
            aria-label="اختر العملة"
            value={currency}
            onChange={(e) => updateSettings({ currency: e.target.value as 'USD' | 'LBP' })}
            className="h-10 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <option value="USD">USD ($)</option>
            <option value="LBP">LBP (ل.ل)</option>
          </select>
          <button
            type="button"
            onClick={() => setCartSheetOpen(true)}
            aria-label={`فتح سلة التسوق (${itemCount} منتجات)`}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="tabular-nums">السلة ({itemCount})</span>
          </button>
        </div>
      </div>
    </header>
    </>
  );
}

export function MobileBottomNav({
  route,
  onNavigate,
  onOpenSearch,
  onToggleSaved,
  savedOnly,
}: HeaderProps) {
  const items = useCartStore((s) => s.items);
  const promoCode = useCartStore((s) => s.promoCode);
  const wishlistCount = useCartStore((s) => s.wishlist.length);
  const setCartSheetOpen = useCartStore((s) => s.setCartSheetOpen);
  const { itemCount } = computeCartTotals(items, promoCode);

  const tabs = [
    {
      key: 'shop',
      label: 'المتجر',
      icon: Home,
      active: route.view === 'home' && !savedOnly,
      onClick: () => onNavigate({ view: 'home' }),
    },
    {
      key: 'search',
      label: 'بحث',
      icon: Search,
      active: false,
      onClick: onOpenSearch,
    },
    {
      key: 'saved',
      label: wishlistCount > 0 ? `المفضلة (${wishlistCount})` : 'المفضلة',
      icon: Heart,
      active: savedOnly,
      onClick: onToggleSaved,
    },
    {
      key: 'bag',
      label: itemCount > 0 ? `السلة (${itemCount})` : 'السلة',
      icon: ShoppingBag,
      active: route.view === 'cart',
      onClick: () => setCartSheetOpen(true),
    },
  ];

  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 backdrop-blur-md pb-safe md:hidden"
    >
      <div className="grid h-14 grid-cols-4 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={tab.onClick}
              className={cn(
                'flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-tight transition-colors focus-visible:outline-none',
                tab.active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={tab.active ? 2.2 : 1.75} />
              <span className="truncate max-w-[68px] tabular-nums">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
