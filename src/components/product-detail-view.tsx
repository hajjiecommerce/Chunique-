import { useEffect, useState } from 'react';
import { ArrowRight, Heart, Minus, Plus, Scale, ShieldCheck, Truck, RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { useCatalogStore } from '@/lib/catalog-store';
import { useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import type { AppRoute, Product } from '@/types';
import { ProductImage } from '@/components/product-image';
import { ProductCard } from '@/components/product-card';
import { AddToCart } from '@/components/add-to-cart';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn, formatPrice, sanitizeUrl } from '@/lib/utils';

interface ProductDetailViewProps {
  product: Product;
  onNavigate: (route: AppRoute) => void;
}

export function ProductDetailView({ product, onNavigate }: ProductDetailViewProps) {
  const wishlist = useCartStore((s) => s.wishlist);
  const toggleWishlist = useCartStore((s) => s.toggleWishlist);
  const compareIds = useCartStore((s) => s.compareIds);
  const toggleCompare = useCartStore((s) => s.toggleCompare);
  const freeShippingThreshold = useSettingsStore((s) => s.freeShippingThreshold);

  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(product.image);

  const currency = useSettingsStore((s) => s.currency);
  const [zoomOpen, setZoomOpen] = useState(false);

  const galleryImages =
    product.gallery && product.gallery.length > 0
      ? Array.from(new Set([product.image, ...product.gallery]))
      : [product.image];

  useEffect(() => {
    setSelectedVariantId(product.variants[0].id);
    setQuantity(1);
    setActiveImage(product.image);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product]);

  const allProducts = useCatalogStore((s) => s.products);
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const isSaved = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const related = [
    ...allProducts.filter((p) => p.id !== product.id && p.category === product.category),
    ...allProducts.filter((p) => p.id !== product.id && p.category !== product.category),
  ].slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 animate-kanso-in pb-28 md:pb-8">
      <button
        type="button"
        onClick={() => onNavigate({ view: 'home' })}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowRight className="h-4 w-4" />
        العودة إلى المتجر
      </button>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label="تكبير صورة المنتج"
            className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-surface block cursor-zoom-in text-right"
          >
            <ProductImage
              src={activeImage}
              alt={product.imageAlt}
              priority
              className="h-full w-full transition-transform duration-300 group-hover:scale-105"
            />
            <span className="absolute bottom-3 left-3 rounded-md bg-black/60 px-2.5 py-1 text-[11px] text-white opacity-0 group-hover:opacity-100 transition-opacity shadow">
              🔍 انقر للتكبير والمعاينة
            </span>
          </button>

          <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
            <DialogContent className="max-w-4xl p-3 bg-black/92 border-none text-white">
              <div className="relative flex flex-col items-center justify-center min-h-[70dvh]">
                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  aria-label="إغلاق التكبير"
                  className="absolute top-2 left-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
                <img
                  src={sanitizeUrl(activeImage)}
                  alt={product.imageAlt}
                  className="max-h-[75dvh] max-w-full object-contain rounded-lg shadow-2xl"
                />
                <p className="mt-4 text-xs font-medium text-white/90">
                  {product.name} — {selectedVariant.label}
                </p>
                {galleryImages.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto max-w-full pb-1">
                    {galleryImages.map((imgUrl, idx) => (
                      <button
                        key={`zoom-thumb-${idx}`}
                        type="button"
                        onClick={() => setActiveImage(imgUrl)}
                        className={`h-12 w-16 rounded overflow-hidden border ${
                          imgUrl === activeImage ? 'border-primary ring-2 ring-primary/50' : 'border-white/20 opacity-60'
                        }`}
                      >
                        <ProductImage src={imgUrl} alt={`صورة ${idx + 1}`} className="h-full w-full" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
          {galleryImages.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((imgUrl, idx) => {
                const isActive = imgUrl === activeImage;
                return (
                  <button
                    key={`${idx}-${imgUrl.slice(0, 24)}`}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    aria-label={`عرض صورة ${idx + 1}`}
                    className={cn(
                      'h-16 w-20 shrink-0 overflow-hidden rounded-lg border bg-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive ? 'border-primary ring-2 ring-primary/25' : 'border-border opacity-75 hover:opacity-100'
                    )}
                  >
                    <ProductImage src={imgUrl} alt={`${product.name} ${idx + 1}`} className="h-full w-full" />
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-mono" dir="ltr">{product.sku}</span>
            <span>{selectedVariant.label}</span>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6 text-right">
          <div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => onNavigate({ view: 'category', slug: product.category })}
                className="hover:text-foreground transition-colors"
              >
                {product.categoryLabel}
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {product.rating.toFixed(1)} ({product.reviewCount} تقييم)
              </span>
              {product.badge && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-primary">{product.badge}</span>
                </>
              )}
            </div>

            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl [text-wrap:balance]">
              {product.name}
            </h1>

            <div className="mt-3 flex items-baseline justify-end sm:justify-start gap-3 font-mono tabular-nums" dir="ltr">
              <span className="text-3xl font-semibold text-primary">
                {formatPrice(product.price)}
              </span>
              {product.compareAtPrice && (
                <>
                  <span className="text-sm text-muted-foreground line-through">
                    {formatPrice(product.compareAtPrice)}
                  </span>
                  {product.compareAtPrice > product.price && (
                    <span className="text-xs font-medium text-primary">
                      -{Math.round(100 - (product.price / product.compareAtPrice) * 100)}%
                    </span>
                  )}
                </>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              {product.description}
            </p>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">اللون / التشطيب</span>
              <span className="text-muted-foreground">{selectedVariant.label}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((variant) => {
                const active = variant.id === selectedVariant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={cn(
                      'inline-flex h-10 items-center gap-2.5 rounded-lg border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'border-foreground bg-surface text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                    )}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: variant.swatch }}
                      aria-hidden="true"
                    />
                    <span>{variant.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">الكمية</span>
              <span className={cn('tabular-nums font-medium', product.stockCount <= 0 ? 'text-destructive' : '')}>
                {product.stockCount > 0 ? `متوفر (${product.stockCount})` : 'نفد المخزون'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-lg border border-border bg-card">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="تقليل الكمية"
                  className="flex h-12 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[32px] text-center font-mono text-sm tabular-nums text-foreground">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stockCount, q + 1))}
                  aria-label="زيادة الكمية"
                  className="flex h-12 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <AddToCart
                product={product}
                variant={selectedVariant}
                quantity={quantity}
                size="lg"
                showPrice
                fullWidth
                className="flex-1"
              />

              <button
                type="button"
                aria-label={isCompared ? 'إزالة من المقارنة' : 'إضافة للمقارنة'}
                aria-pressed={isCompared}
                onClick={() => {
                  const res = toggleCompare(product.id);
                  if (!res.ok) {
                    toast.error(res.message || 'يمكنك مقارنة 3 منتجات كحد أقصى.');
                    return;
                  }
                  toast(
                    res.added
                      ? `أُضيف ${product.name} للمقارنة (${res.count}/3)`
                      : `أُزيل ${product.name} من المقارنة`
                  );
                }}
                className={cn(
                  'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-card transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isCompared ? 'border-primary bg-primary/10 text-primary' : 'text-foreground'
                )}
              >
                <Scale className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label={isSaved ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                aria-pressed={isSaved}
                onClick={() => {
                  const added = toggleWishlist(product.id);
                  toast(added ? `تم حفظ ${product.name}` : `تمت إزالة ${product.name}`);
                }}
                className={cn(
                  'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-card transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isSaved ? 'text-primary' : 'text-foreground'
                )}
              >
                <Heart className={cn('h-4 w-4', isSaved && 'fill-current')} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 text-xs text-muted-foreground sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-foreground" strokeWidth={1.6} />
              <span>مجاني فوق <span dir="ltr">{formatPrice(freeShippingThreshold)}</span></span>
            </div>
            <div className="flex items-center gap-2">
              <RotateCcw className="h-4 w-4 shrink-0 text-foreground" strokeWidth={1.6} />
              <span>استرجاع 30 يوماً</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" strokeWidth={1.6} />
              <span>ضمان معتمد</span>
            </div>
          </div>

          <Separator />

          <div>
            <h2 className="font-sans text-xs font-semibold text-foreground">المواصفات</h2>
            <dl className="mt-3 divide-y divide-border text-sm">
              {product.specs.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">{spec.label}</dt>
                  <dd className="text-left font-mono text-xs tabular-nums text-foreground" dir="ltr">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h2 className="font-sans text-xs font-semibold text-foreground">إرشادات العناية</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{product.care}</p>
          </div>
        </div>
      </div>

      <section className="mt-20 border-t border-border pt-12">
        <div className="mb-8 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            منتجات قد تعجبك
          </h2>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            عرض الكل
          </button>
        </div>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((item) => (
            <ProductCard
              key={item.id}
              product={item}
              onSelect={(slug) => onNavigate({ view: 'product', slug })}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
