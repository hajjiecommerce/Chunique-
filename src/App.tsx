import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, PackageCheck, Shield, Smartphone } from 'lucide-react';
import { HERO_IMAGE } from '@/lib/data';
import {
  filterCatalogProducts,
  getVisibleSortedCategories,
  useCatalogStore,
} from '@/lib/catalog-store';
import { useCartStore } from '@/lib/cart-store';
import {
  sanitizeHexColor,
  sanitizeThemeFont,
  DEFAULT_SITE_THEME,
  useSettingsStore,
} from '@/lib/settings-store';
import type { AdminSection, AppRoute, CategorySlug, SitePolicies, SortOption } from '@/types';
import { Header, MobileBottomNav } from '@/components/header';
import { Footer } from '@/components/footer';
import { CategoryBar, CategoryTiles } from '@/components/category-bar';
import { ProductCard } from '@/components/product-card';
import { ProductImage } from '@/components/product-image';
import { CartSheet } from '@/components/cart-sheet';
import { CompareTray } from '@/components/compare-tray';
import { CompareDialog } from '@/components/compare-dialog';
import { ProductDetailView } from '@/components/product-detail-view';
import { CartPageView } from '@/components/cart-page-view';
import { OfflineIndicator, PWAInstallButton, PWARegister } from '@/components/pwa-register';
import { ADMIN_ROUTE_SEGMENT, adminSectionHref } from '@/lib/admin-route';
import { formatPrice } from '@/lib/utils';
import { Toaster } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';

const ADMIN_ENABLED = import.meta.env.VITE_STORE_ONLY !== 'true';
const AdminGate =
  import.meta.env.VITE_STORE_ONLY !== 'true'
    ? lazy(() => import('@/components/admin/admin-gate').then((m) => ({ default: m.AdminGate })))
    : null;
const AdminShell =
  import.meta.env.VITE_STORE_ONLY !== 'true'
    ? lazy(() => import('@/components/admin/admin-shell').then((m) => ({ default: m.AdminShell })))
    : null;

const VALID_ADMIN_SECTIONS: AdminSection[] = [
  'overview',
  'products',
  'categories',
  'orders',
  'site',
  'settings',
  'security',
  'ai',
  'publish',
  'offline',
];

const POLICY_TITLES: Record<keyof SitePolicies, string> = {
  about: 'من نحن',
  returns: 'سياسة الإرجاع',
  terms: 'الشروط والأحكام',
};

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash) {
    const parts = hash.split('/').filter(Boolean);
    if (ADMIN_ENABLED && parts[0] === ADMIN_ROUTE_SEGMENT) {
      const sec = parts[1] as AdminSection | undefined;
      return {
        view: 'admin',
        section: sec && VALID_ADMIN_SECTIONS.includes(sec) ? sec : 'overview',
      };
    }
    if (parts[0] === 'category' && parts[1]) {
      return { view: 'category', slug: parts[1] as CategorySlug };
    }
    if (parts[0] === 'product' && parts[1]) {
      return { view: 'product', slug: parts[1] };
    }
    if (parts[0] === 'policy' && parts[1] && parts[1] in POLICY_TITLES) {
      return { view: 'policy', policy: parts[1] as keyof SitePolicies };
    }
    if (parts[0] === 'cart') return { view: 'cart' };
  }

  const pathParts = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (ADMIN_ENABLED && pathParts[0] === ADMIN_ROUTE_SEGMENT) {
    const sec = pathParts[1] as AdminSection | undefined;
    return {
      view: 'admin',
      section: sec && VALID_ADMIN_SECTIONS.includes(sec) ? sec : 'overview',
    };
  }

  return { view: 'home' };
}

function routeToHash(route: AppRoute): string {
  switch (route.view) {
    case 'home':
      return '';
    case 'category':
      return `#/category/${route.slug}`;
    case 'product':
      return `#/product/${route.slug}`;
    case 'policy':
      return `#/policy/${route.policy}`;
    case 'cart':
      return '#/cart';
    case 'admin':
      return adminSectionHref(route.section);
  }
}

export default function App() {
  const theme = useCartStore((s) => s.theme);
  const wishlist = useCartStore((s) => s.wishlist);
  const liveCategories = useCatalogStore((s) => s.categories);
  const liveProducts = useCatalogStore((s) => s.products);
  const siteName = useSettingsStore((s) => s.siteName);
  const tagline = useSettingsStore((s) => s.tagline);
  const freeShippingThreshold = useSettingsStore((s) => s.freeShippingThreshold);
  const policies = useSettingsStore((s) => s.policies);
  const siteTheme = useSettingsStore((s) => s.theme);
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);
  const visibleCategories = useMemo(
    () => getVisibleSortedCategories(liveCategories),
    [liveCategories]
  );

  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute() : { view: 'home' }
  );
  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug>(() => {
    const c = initialParams?.get('category');
    return c && useCatalogStore.getState().categories.some((cat) => cat.slug === c)
      ? (c as CategorySlug)
      : 'all';
  });
  const [query, setQuery] = useState(() => initialParams?.get('q') ?? '');
  const [minPrice, setMinPrice] = useState(() => initialParams?.get('min') ?? '');
  const [maxPrice, setMaxPrice] = useState(() => initialParams?.get('max') ?? '');
  const [sort, setSort] = useState<SortOption>(() => {
    const s = initialParams?.get('sort');
    return s && ['featured', 'price-asc', 'price-desc', 'rating'].includes(s)
      ? (s as SortOption)
      : 'featured';
  });
  const [savedOnly, setSavedOnly] = useState(false);

  const catalogRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const primary = sanitizeHexColor(siteTheme?.primary, DEFAULT_SITE_THEME.primary);
    const primaryFg = sanitizeHexColor(
      siteTheme?.primaryForeground,
      DEFAULT_SITE_THEME.primaryForeground
    );
    const bg = sanitizeHexColor(siteTheme?.background, DEFAULT_SITE_THEME.background);
    const fg = sanitizeHexColor(siteTheme?.foreground, DEFAULT_SITE_THEME.foreground);
    const font = sanitizeThemeFont(siteTheme?.font, DEFAULT_SITE_THEME.font);

    root.style.setProperty('--primary', primary);
    root.style.setProperty('--primary-hover', primary);
    root.style.setProperty('--ring', primary);
    root.style.setProperty('--primary-foreground', primaryFg);
    root.style.setProperty('--font-sans', `"${font}", "IBM Plex Sans Arabic", "Cairo", system-ui, sans-serif`);
    root.style.setProperty('--font-display', `"${font}", "Cairo", "IBM Plex Sans Arabic", system-ui, sans-serif`);

    if (theme === 'dark') {
      root.style.removeProperty('--background');
      root.style.removeProperty('--foreground');
    } else {
      root.style.setProperty('--background', bg);
      root.style.setProperty('--foreground', fg);
    }
  }, [siteTheme, theme]);

  useEffect(() => {
    if (siteName) {
      document.title = tagline ? `${siteName} — ${tagline}` : siteName;
    }
  }, [siteName, tagline]);

  useEffect(() => {
    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (route.view === 'admin') {
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.name = 'robots';
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.content = 'noindex, nofollow';
    } else if (robotsMeta) {
      robotsMeta.remove();
    }
  }, [route.view]);

  useEffect(() => {
    const handleHashChange = () => {
      const next = parseHashRoute();
      setRoute(next);
      if (next.view === 'category') {
        setSelectedCategory(next.slug);
        setSavedOnly(false);
      } else if (next.view === 'home') {
        setSelectedCategory('all');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    const nextHash = routeToHash(next);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash || window.location.pathname);
    }
    if (next.view === 'category') {
      setSelectedCategory(next.slug);
      setSavedOnly(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (next.view === 'home') {
      setSelectedCategory('all');
      setSavedOnly(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeCategory: CategorySlug =
    route.view === 'category' ? route.slug : selectedCategory;

  const filteredProducts = useMemo(() => {
    const min = minPrice.trim() !== '' ? Number(minPrice) : undefined;
    const max = maxPrice.trim() !== '' ? Number(maxPrice) : undefined;
    return filterCatalogProducts(liveProducts, {
      category: activeCategory,
      query,
      min: min !== undefined && Number.isFinite(min) && min >= 0 ? min : undefined,
      max: max !== undefined && Number.isFinite(max) && max >= 0 ? max : undefined,
      sort,
      savedOnly,
      wishlist,
    });
  }, [liveProducts, activeCategory, query, minPrice, maxPrice, sort, savedOnly, wishlist]);

  const currentProduct =
    route.view === 'product'
      ? liveProducts.find((p) => p.slug === route.slug)
      : undefined;
  const activeCategoryInfo = liveCategories.find((c) => c.slug === activeCategory);

  const handleOpenSearch = () => {
    if (route.view !== 'home' && route.view !== 'category') {
      navigate({ view: 'home' });
      window.setTimeout(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        searchInputRef.current?.focus();
      }, 120);
      return;
    }
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => searchInputRef.current?.focus(), 180);
  };

  const handleToggleSaved = () => {
    if (route.view !== 'home' && route.view !== 'category') {
      navigate({ view: 'home' });
      setSavedOnly(true);
      window.setTimeout(() => {
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return;
    }
    setSavedOnly((prev) => !prev);
  };

  const handleSelectCategory = (slug: CategorySlug) => {
    setSavedOnly(false);
    if (slug === 'all') {
      navigate({ view: 'home' });
    } else {
      setSelectedCategory(slug);
      setRoute({ view: 'category', slug });
      window.history.pushState(null, '', `#/category/${slug}`);
    }
  };

  if (route.view === 'admin') {
    if (!ADMIN_ENABLED || !AdminGate || !AdminShell) {
      return null; // في نسخة المتجر: لا تُعرض الإدارة أبداً
    }
    const LazyGate = AdminGate;
    const LazyShell = AdminShell;
    return (
      <div dir="rtl" className="min-h-dvh bg-background text-foreground">
        <PWARegister />
        <Toaster />
        <Suspense
          fallback={
            <div className="min-h-dvh flex items-center justify-center text-sm text-muted-foreground">
              {import.meta.env.VITE_STORE_ONLY !== 'true'
                ? 'جارٍ تحميل لوحة التحكم...'
                : 'جارٍ التحميل...'}
            </div>
          }
        >
          <LazyGate onNavigate={navigate}>
            {({ onLogout }) => (
              <LazyShell section={route.section} onNavigate={navigate} onLogout={onLogout} />
            )}
          </LazyGate>
        </Suspense>
      </div>
    );
  }

  return (
    <div dir="rtl" className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <PWARegister />
      <Toaster />

      <Header
        route={route}
        onNavigate={navigate}
        onOpenSearch={handleOpenSearch}
        onToggleSaved={handleToggleSaved}
        savedOnly={savedOnly}
      />

      <main className="flex-1">
        {route.view === 'product' && currentProduct ? (
          <ProductDetailView product={currentProduct} onNavigate={navigate} />
        ) : route.view === 'product' || (route.view === 'category' && !activeCategoryInfo) ? (
          <div className="mx-auto max-w-xl px-4 py-20 text-center animate-kanso-in">
            <h1 className="font-display text-3xl font-bold text-foreground">
              {route.view === 'product' ? 'المنتج غير موجود' : 'القسم غير موجود'}
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              قد يكون الرابط غير صحيح أو تمت إزالة هذا العنصر من المتجر.
            </p>
            <Button className="mt-6" onClick={() => navigate({ view: 'home' })}>
              العودة إلى الرئيسية
            </Button>
          </div>
        ) : route.view === 'policy' ? (
          <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 text-right animate-kanso-in">
            <button
              type="button"
              onClick={() => navigate({ view: 'home' })}
              className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowRight className="h-4 w-4" />
              العودة إلى المتجر
            </button>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground mb-6">
              {POLICY_TITLES[route.policy]}
            </h1>
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
              <p className="text-base leading-loose text-foreground/90 whitespace-pre-line">
                {policies[route.policy]}
              </p>
            </div>
          </article>
        ) : route.view === 'cart' ? (
          <CartPageView onNavigate={navigate} />
        ) : (
          <div className="animate-kanso-in">
            {route.view === 'home' && (
              <section className="border-b border-border">
                <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
                  <div className="flex flex-col justify-center text-right lg:col-span-5">
                    <p className="text-xs font-medium text-muted-foreground">
                      تشكيلة مختارة · إصدار محدود
                    </p>
                    <h1 className="mt-3 font-display text-[clamp(2.1rem,4vw,3.25rem)] font-bold leading-[1.2] tracking-tight text-foreground [text-wrap:balance]">
                      منتجات هادئة لحياة يومية متوازنة
                    </h1>
                    <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                      مجموعة مختارة من الإلكترونيات العملية والأزياء القطنية والجلدية وأدوات القهوة ومستلزمات المنزل بتصميم بسيط وعمر طويل.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <Button
                        size="lg"
                        onClick={() =>
                          catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }
                      >
                        تصفح المنتجات
                        <ArrowLeft className="h-4 w-4" />
                      </Button>
                      <PWAInstallButton variant="outline" size="lg" />
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'product', slug: 'coffee-maker' })}
                      className="group relative block aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-surface text-right lg:h-full lg:min-h-[380px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ProductImage
                        src={HERO_IMAGE}
                        alt="غرفة معيشة هادئة تضم مكبر صوت خشبي ومصباح عاجي ومزهريات خزفية"
                        priority
                        className="h-full w-full"
                        imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 sm:p-6">
                        <p className="text-xs text-white/85">اختيار الاستوديو · الأعلى تقييماً</p>
                        <p className="mt-0.5 font-display text-lg font-semibold text-white sm:text-xl">
                          ماكينة قهوة إسبريسو بضغط 15 بار — {formatPrice(149)}
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {route.view === 'category' && activeCategoryInfo && (
              <section className="border-b border-border bg-surface/40">
                <div className="mx-auto max-w-6xl px-4 py-10 text-right sm:px-6 lg:px-8">
                  <p className="text-xs font-medium text-muted-foreground">القسم</p>
                  <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    {activeCategoryInfo.name}
                  </h1>
                  {activeCategoryInfo.description && (
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                      {activeCategoryInfo.description}
                    </p>
                  )}
                </div>
              </section>
            )}

            <section
              ref={catalogRef}
              id="collection"
              className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 lg:px-8"
            >
              {route.view === 'home' && (
                <CategoryTiles onSelectCategory={handleSelectCategory} />
              )}

              <div
                className={
                  route.view === 'category'
                    ? 'grid grid-cols-1 gap-8 md:grid-cols-[220px_1fr] md:items-start'
                    : ''
                }
              >
                {route.view === 'category' && (
                  <aside className="hidden md:block sticky top-24 rounded-xl border border-border bg-card p-4 text-right">
                    <h2 className="mb-3 font-sans text-xs font-semibold text-foreground">
                      التصنيفات
                    </h2>
                    <ul className="space-y-1 text-sm">
                      {visibleCategories.map((cat) => {
                        const isActive = cat.slug === activeCategory;
                        const count =
                          cat.slug === 'all'
                            ? liveProducts.length
                            : liveProducts.filter((p) => p.category === cat.slug).length;
                        return (
                          <li key={cat.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectCategory(cat.slug)}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-right transition-colors ${
                                isActive
                                  ? 'bg-primary/10 font-semibold text-primary'
                                  : 'text-muted-foreground hover:bg-surface hover:text-foreground'
                              }`}
                            >
                              <span>{cat.name}</span>
                              <span className="font-mono text-xs tabular-nums opacity-75">
                                {count}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </aside>
                )}

                <div className="min-w-0">
                  <CategoryBar
                    activeCategory={activeCategory}
                    onSelectCategory={handleSelectCategory}
                    query={query}
                    onQueryChange={setQuery}
                    minPrice={minPrice}
                    maxPrice={maxPrice}
                    onMinPriceChange={setMinPrice}
                    onMaxPriceChange={setMaxPrice}
                    sort={sort}
                    onSortChange={setSort}
                    savedOnly={savedOnly}
                    onToggleSaved={() => setSavedOnly((prev) => !prev)}
                    resultCount={filteredProducts.length}
                    searchInputRef={searchInputRef}
                  />

                  {filteredProducts.length === 0 ? (
                    <div className="my-16 text-center">
                      <h2 className="font-display text-2xl font-semibold text-foreground">
                        {savedOnly
                          ? 'لا توجد منتجات في المفضلة بعد'
                          : 'لا توجد منتجات متاحة حالياً'}
                      </h2>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {savedOnly
                          ? 'اضغط على أيقونة القلب لحفظ المنتجات التي تعجبك.'
                          : 'جرّب البحث بكلمة أخرى أو تعديل نطاق السعر أو تصفح بقية الأقسام.'}
                      </p>
                      <Button
                        variant="secondary"
                        className="mt-6"
                        onClick={() => {
                          setQuery('');
                          setMinPrice('');
                          setMaxPrice('');
                          setSavedOnly(false);
                          handleSelectCategory('all');
                        }}
                      >
                        عرض جميع المنتجات
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-12">
                      {filteredProducts.map((product, index) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          priority={index < 3}
                          onSelect={(slug) => navigate({ view: 'product', slug })}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 text-right">
              <div className="grid grid-cols-1 gap-8 border-t border-border pt-12 md:grid-cols-3">
                <div className="space-y-2.5">
                  <PackageCheck className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <h2 className="font-sans text-sm font-semibold text-foreground">
                    خامات مختارة بعناية
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    خشب جوز طبيعي، ألمنيوم مصقول، قطن 100%، وجلود طبيعية عالية الجودة مصممة لتدوم طويلاً.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <Shield className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <h2 className="font-sans text-sm font-semibold text-foreground">
                    دفع سهل عبر Whish Money
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    شحن سريع مجاني للطلبات فوق <span dir="ltr">${freeShippingThreshold}</span>، ودفع مباشر عبر Whish Money مع فاتورة وتأكيد فوري عبر واتساب.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <Smartphone className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <h2 className="font-sans text-sm font-semibold text-foreground">
                    تطبيق قابل للتثبيت دون اتصال
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    ثبّت {siteName || 'المتجر'} على هاتفك أو حاسوبك لفتح فوري وتصفح الصور والمنتجات وسلتك حتى بدون إنترنت.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer onNavigate={navigate} />

      <MobileBottomNav
        route={route}
        onNavigate={navigate}
        onOpenSearch={handleOpenSearch}
        onToggleSaved={handleToggleSaved}
        savedOnly={savedOnly}
      />

      <CompareTray />
      <CompareDialog onNavigate={navigate} />
      <CartSheet onNavigate={navigate} />
      <OfflineIndicator />
    </div>
  );
}
