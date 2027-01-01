import { Scale, X } from 'lucide-react';
import { useCatalogStore } from '@/lib/catalog-store';
import { useCartStore } from '@/lib/cart-store';
import { ProductImage } from '@/components/product-image';
import { Button } from '@/components/ui/button';

export function CompareTray() {
  const products = useCatalogStore((s) => s.products);
  const compareIds = useCartStore((s) => s.compareIds);
  const removeFromCompare = useCartStore((s) => s.removeFromCompare);
  const clearCompare = useCartStore((s) => s.clearCompare);
  const setCompareOpen = useCartStore((s) => s.setCompareOpen);

  const selectedProducts = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 3);

  if (selectedProducts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="شريط مقارنة المنتجات"
      className="fixed bottom-[64px] left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 rounded-xl border border-border bg-card/95 px-3 py-2 shadow-lg backdrop-blur-md md:bottom-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            {selectedProducts.map((product) => (
              <div
                key={product.id}
                className="group relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-border bg-surface"
              >
                <ProductImage
                  src={product.image}
                  alt={product.name}
                  className="h-full w-full"
                />
                <button
                  type="button"
                  onClick={() => removeFromCompare(product.id)}
                  aria-label={`إزالة ${product.name} من المقارنة`}
                  className="absolute inset-0 flex items-center justify-center bg-black/55 text-white opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="min-w-0 text-right">
            <p className="truncate text-xs font-semibold text-foreground">
              مقارنة المواصفات والأسعار
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {selectedProducts.length} من 3 منتجات محددة
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearCompare}
            className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground whitespace-nowrap"
          >
            مسح
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setCompareOpen(true)}
            className="h-9 gap-1.5 px-3 text-xs whitespace-nowrap"
          >
            <Scale className="h-3.5 w-3.5" />
            <span>قارن الآن</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
