import { useMemo, useState } from 'react';
import { Plus, Scale, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useCatalogStore } from '@/lib/catalog-store';
import { useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import type { AppRoute, Product } from '@/types';
import { ProductImage } from '@/components/product-image';
import { AddToCart } from '@/components/add-to-cart';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, formatPrice } from '@/lib/utils';

interface CompareDialogProps {
  onNavigate: (route: AppRoute) => void;
}

export function CompareDialog({ onNavigate }: CompareDialogProps) {
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);
  const products = useCatalogStore((s) => s.products);
  const compareIds = useCartStore((s) => s.compareIds);
  const isCompareOpen = useCartStore((s) => s.isCompareOpen);
  const setCompareOpen = useCartStore((s) => s.setCompareOpen);
  const toggleCompare = useCartStore((s) => s.toggleCompare);
  const removeFromCompare = useCartStore((s) => s.removeFromCompare);
  const clearCompare = useCartStore((s) => s.clearCompare);

  const [diffOnly, setDiffOnly] = useState(false);

  const selectedProducts = useMemo(
    () =>
      compareIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 3),
    [compareIds, products]
  );

  const availableProducts = useMemo(
    () => products.filter((p) => !compareIds.includes(p.id)),
    [products, compareIds]
  );

  const allSpecLabels = useMemo(() => {
    const labels: string[] = [];
    const seen = new Set<string>();
    for (const product of selectedProducts) {
      for (const spec of product.specs) {
        const clean = spec.label.trim();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          labels.push(clean);
        }
      }
    }
    return labels;
  }, [selectedProducts]);

  const lowestPrice = useMemo(() => {
    if (selectedProducts.length < 2) return null;
    const prices = selectedProducts.map((p) => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min < max ? min : null;
  }, [selectedProducts]);

  const highestRating = useMemo(() => {
    if (selectedProducts.length < 2) return null;
    const ratings = selectedProducts.map((p) => p.rating);
    const max = Math.max(...ratings);
    const min = Math.min(...ratings);
    return max > min ? max : null;
  }, [selectedProducts]);

  const emptySlots = Math.max(0, 3 - selectedProducts.length);

  const rowHasDifference = (values: string[]): boolean => {
    if (selectedProducts.length < 2) return true;
    return new Set(values.map((v) => v.trim().toLowerCase())).size > 1;
  };

  const visibleSpecLabels = useMemo(() => {
    if (!diffOnly) return allSpecLabels;
    return allSpecLabels.filter((label) => {
      const vals = selectedProducts.map(
        (p) => p.specs.find((s) => s.label.trim() === label)?.value ?? '—'
      );
      return rowHasDifference(vals);
    });
  }, [allSpecLabels, diffOnly, selectedProducts]);

  const showPriceRow =
    !diffOnly || rowHasDifference(selectedProducts.map((p) => String(p.price)));
  const showRatingRow =
    !diffOnly || rowHasDifference(selectedProducts.map((p) => p.rating.toFixed(1)));
  const showStockRow =
    !diffOnly || rowHasDifference(selectedProducts.map((p) => String(p.inStock && p.stockCount > 0)));
  const showCategoryRow =
    !diffOnly || rowHasDifference(selectedProducts.map((p) => p.categoryLabel));
  const showVariantsRow =
    !diffOnly ||
    rowHasDifference(selectedProducts.map((p) => p.variants.map((v) => v.label).join('|')));

  const handleOpenProduct = (slug: string) => {
    setCompareOpen(false);
    onNavigate({ view: 'product', slug });
  };

  const handleAddAnother = (productId: string) => {
    if (!productId) return;
    const res = toggleCompare(productId);
    if (!res.ok && res.message) {
      toast.error(res.message);
    }
  };

  return (
    <Dialog open={isCompareOpen} onOpenChange={setCompareOpen}>
      <DialogContent className="max-w-5xl p-4 sm:p-6">
        <DialogHeader className="text-right pl-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle className="flex items-center gap-2 font-display text-xl sm:text-2xl font-bold">
                <Scale className="h-5 w-5 text-primary" />
                مقارنة المنتجات
              </DialogTitle>
              <DialogDescription className="mt-1">
                قارن المواصفات والأسعار والتوفر لما يصل إلى 3 منتجات جنباً إلى جنب ({selectedProducts.length} / 3).
              </DialogDescription>
            </div>

            {selectedProducts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {selectedProducts.length >= 2 && (
                  <div className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5">
                    <button
                      type="button"
                      onClick={() => setDiffOnly(false)}
                      className={cn(
                        'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
                        !diffOnly
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      كل المواصفات
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiffOnly(true)}
                      className={cn(
                        'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
                        diffOnly
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      الاختلافات فقط
                    </button>
                  </div>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearCompare}
                  className="h-9 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  مسح الكل
                </Button>
              </div>
            )}
          </div>
        </DialogHeader>

        {selectedProducts.length === 0 ? (
          <div className="my-10 rounded-xl border border-dashed border-border py-12 text-center">
            <Scale className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium text-foreground">
              لم تحدد أي منتجات للمقارنة بعد
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              اضغط على أيقونة الميزان فوق أي منتج لإضافته ومقارنة مواصفاته وسعره.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[680px] border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-border bg-surface/50 align-top">
                  <th className="w-36 shrink-0 p-4 text-xs font-semibold text-muted-foreground">
                    المنتج
                  </th>

                  {selectedProducts.map((product) => (
                    <th key={product.id} className="w-[28%] p-4 font-normal">
                      <div className="flex flex-col gap-3">
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-surface">
                          <button
                            type="button"
                            onClick={() => handleOpenProduct(product.slug)}
                            className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <ProductImage
                              src={product.image}
                              alt={product.imageAlt || product.name}
                              className="h-full w-full"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCompare(product.id)}
                            aria-label={`إزالة ${product.name}`}
                            className="absolute left-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-card/90 text-foreground transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => handleOpenProduct(product.slug)}
                            className="text-right font-sans text-sm font-semibold leading-snug text-foreground hover:text-primary transition-colors line-clamp-2"
                          >
                            {product.name}
                          </button>
                          <p className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                            {product.sku}
                          </p>
                        </div>

                        <AddToCart product={product} size="sm" fullWidth />
                      </div>
                    </th>
                  ))}

                  {Array.from({ length: emptySlots }).map((_, idx) => (
                    <th key={`empty-${idx}`} className="w-[28%] p-4 font-normal">
                      <div className="flex h-full min-h-[210px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-surface/30 p-4 text-center">
                        <Plus className="h-6 w-6 text-muted-foreground/70" />
                        <p className="text-xs font-medium text-muted-foreground">
                          إضافة منتج للمقارنة
                        </p>
                        {availableProducts.length > 0 && (
                          <select
                            aria-label="اختر منتجاً لإضافته للمقارنة"
                            value=""
                            onChange={(e) => handleAddAnother(e.target.value)}
                            className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <option value="">اختر منتجاً...</option>
                            {availableProducts.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({formatPrice(item.price)})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {showPriceRow && (
                  <tr>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      السعر
                    </th>
                    {selectedProducts.map((product) => {
                      const isBest = lowestPrice !== null && product.price === lowestPrice;
                      const discount =
                        product.compareAtPrice && product.compareAtPrice > product.price
                          ? Math.round(100 - (product.price / product.compareAtPrice) * 100)
                          : 0;
                      return (
                        <td key={product.id} className="p-3.5 align-top">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-baseline gap-2" dir="ltr">
                              <span
                                className={cn(
                                  'font-mono text-base font-bold tabular-nums',
                                  isBest
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-primary'
                                )}
                              >
                                {formatPrice(product.price)}
                              </span>
                              {product.compareAtPrice && (
                                <span className="font-mono text-xs text-muted-foreground line-through tabular-nums">
                                  {formatPrice(product.compareAtPrice)}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              {isBest && (
                                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                  الأقل سعراً
                                </span>
                              )}
                              {isBest && discount > 0 && (
                                <span aria-hidden="true" className="text-muted-foreground">
                                  ·
                                </span>
                              )}
                              {discount > 0 && (
                                <span className="font-mono tabular-nums text-primary" dir="ltr">
                                  توفير {discount}%
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-price-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                )}

                {showCategoryRow && (
                  <tr>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      التصنيف
                    </th>
                    {selectedProducts.map((product) => (
                      <td key={product.id} className="p-3.5 text-xs text-foreground">
                        {product.categoryLabel}
                      </td>
                    ))}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-cat-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                )}

                {showRatingRow && (
                  <tr>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      التقييم
                    </th>
                    {selectedProducts.map((product) => {
                      const isTop = highestRating !== null && product.rating === highestRating;
                      return (
                        <td key={product.id} className="p-3.5 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-semibold tabular-nums text-foreground">
                              {product.rating.toFixed(1)}
                            </span>
                            <span className="text-muted-foreground tabular-nums">
                              ({product.reviewCount} تقييم)
                            </span>
                            {isTop && (
                              <>
                                <span aria-hidden="true" className="text-muted-foreground">
                                  ·
                                </span>
                                <span className="font-medium text-primary">الأعلى تقييماً</span>
                              </>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-rate-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                )}

                {showStockRow && (
                  <tr>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      التوفر
                    </th>
                    {selectedProducts.map((product) => {
                      const available = product.inStock && product.stockCount > 0;
                      return (
                        <td key={product.id} className="p-3.5 text-xs">
                          <span
                            className={cn(
                              'font-medium tabular-nums',
                              available
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-destructive'
                            )}
                          >
                            {available ? `متوفر (${product.stockCount} قطعة)` : 'نفد المخزون'}
                          </span>
                        </td>
                      );
                    })}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-stock-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                )}

                {showVariantsRow && (
                  <tr>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      الألوان والخيارات
                    </th>
                    {selectedProducts.map((product) => (
                      <td key={product.id} className="p-3.5">
                        <div className="flex flex-wrap gap-2">
                          {product.variants.map((variant) => (
                            <span
                              key={variant.id}
                              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                            >
                              <span
                                className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: variant.swatch }}
                                aria-hidden="true"
                              />
                              <span>{variant.label}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-var-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                )}

                {visibleSpecLabels.map((label) => (
                  <tr key={label}>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      {label}
                    </th>
                    {selectedProducts.map((product) => {
                      const val = product.specs.find((s) => s.label.trim() === label)?.value;
                      return (
                        <td
                          key={product.id}
                          className="p-3.5 text-xs text-muted-foreground"
                        >
                          {val ? (
                            <span className="text-foreground">{val}</span>
                          ) : (
                            <span className="text-muted-foreground/50">—</span>
                          )}
                        </td>
                      );
                    })}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-spec-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                ))}

                {!diffOnly && (
                  <tr>
                    <th className="bg-surface/30 p-3.5 text-xs font-semibold text-foreground">
                      إرشادات العناية
                    </th>
                    {selectedProducts.map((product) => (
                      <td
                        key={product.id}
                        className="p-3.5 text-xs leading-relaxed text-muted-foreground"
                      >
                        {product.care || '—'}
                      </td>
                    ))}
                    {Array.from({ length: emptySlots }).map((_, idx) => (
                      <td key={`empty-care-${idx}`} className="p-3.5 text-muted-foreground/50">
                        —
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>

            {diffOnly &&
              !showPriceRow &&
              !showCategoryRow &&
              !showRatingRow &&
              !showStockRow &&
              !showVariantsRow &&
              visibleSpecLabels.length === 0 && (
                <p className="border-t border-border p-6 text-center text-xs text-muted-foreground">
                  جميع المواصفات المعروضة متطابقة بين المنتجات المحددة.
                </p>
              )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
