import type { AppRoute, SitePolicies } from '@/types';
import { ADMIN_ENABLED } from '@/lib/admin-route';
import { getVisibleSortedCategories, useCatalogStore } from '@/lib/catalog-store';
import { useSettingsStore } from '@/lib/settings-store';
import { sanitizeUrl } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import { PWAInstallButton } from '@/components/pwa-register';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

const POLICY_LINKS: { key: keyof SitePolicies; label: string }[] = [
  { key: 'about', label: 'من نحن' },
  { key: 'returns', label: 'سياسة الإرجاع' },
  { key: 'terms', label: 'الشروط والأحكام' },
];

export function Footer({ onNavigate }: FooterProps) {
  const categories = useCatalogStore((s) => s.categories);
  const siteName = useSettingsStore((s) => s.siteName);
  const logo = useSettingsStore((s) => s.logo);
  const tagline = useSettingsStore((s) => s.tagline);
  const phone = useSettingsStore((s) => s.phone);
  const email = useSettingsStore((s) => s.email);
  const address = useSettingsStore((s) => s.address);
  const freeShippingThreshold = useSettingsStore((s) => s.freeShippingThreshold);
  const promo = useSettingsStore((s) => s.promo);

  const safeLogo = sanitizeUrl(logo || `${import.meta.env.BASE_URL}site-icon.jpg`);
  const visibleCategories = getVisibleSortedCategories(categories).filter((c) => c.slug !== 'all');

  return (
    <footer className="mt-20 border-t border-border bg-surface/50 pb-20 md:pb-0">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 text-right">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'home' })}
              className="inline-flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-foreground"
            >
              {safeLogo && (
                <img
                  src={safeLogo}
                  alt={siteName}
                  className="h-9 w-9 rounded-lg object-contain shrink-0 border border-border/80 bg-white p-0.5 shadow-xs"
                />
              )}
              <span>{siteName || 'كانسو'}</span>
            </button>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {tagline || 'وجهتك الأولى للتسوق الإلكتروني'}
            </p>
            {(phone || address) && (
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                {phone && (
                  <p>
                    الهاتف:{' '}
                    <a
                      href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                      dir="ltr"
                      className="font-mono hover:text-foreground transition-colors"
                    >
                      {phone}
                    </a>
                  </p>
                )}
                {address && <p>{address}</p>}
              </div>
            )}
            <div className="mt-5">
              <PWAInstallButton variant="outline" size="sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 text-right">
            <div>
              <h3 className="font-sans text-xs font-semibold text-foreground">الأقسام</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                {visibleCategories.slice(0, 5).map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'category', slug: cat.slug })}
                      className="hover:text-foreground transition-colors"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold text-foreground">التسوق</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({ view: 'cart' })}
                    className="hover:text-foreground transition-colors"
                  >
                    سلة التسوق
                  </button>
                </li>
                {import.meta.env.VITE_STORE_ONLY !== 'true' ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'admin', section: 'overview' })}
                      className="hover:text-foreground transition-colors"
                    >
                      لوحة التحكم
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold text-foreground">سياسة المتجر</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                {POLICY_LINKS.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => onNavigate({ view: 'policy', policy: item.key })}
                      className="hover:text-foreground transition-colors"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
                <li>
                  شحن مجاني فوق <span dir="ltr">${freeShippingThreshold}</span>
                </li>
                <li>الدفع عبر Whish Money</li>
              </ul>
            </div>
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col items-start justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {siteName || 'كانسو'}. جميع الحقوق محفوظة
            {email ? (
              <>
                {' · '}
                <a
                  href={`mailto:${email}`}
                  dir="ltr"
                  className="hover:text-foreground transition-colors"
                >
                  {email}
                </a>
              </>
            ) : null}
          </p>
          {promo?.code && promo.discountPercent > 0 && (
            <p>
              استخدم الرمز <span className="font-mono text-foreground" dir="ltr">{promo.code}</span> للحصول على خصم {promo.discountPercent}%.
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
