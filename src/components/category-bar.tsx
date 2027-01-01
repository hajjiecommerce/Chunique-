import type { RefObject } from 'react';
import { Heart, Moon, Search, Sun, X, ArrowUpLeft } from 'lucide-react';
import { getVisibleSortedCategories, useCatalogStore } from '@/lib/catalog-store';
import { useCartStore } from '@/lib/cart-store';
import type { CategorySlug, SortOption } from '@/types';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/product-image';
import { cn } from '@/lib/utils';

interface CategoryBarProps {
  activeCategory: CategorySlug;
  onSelectCategory: (slug: CategorySlug) => void;
  query: string;
  onQueryChange: (value: string) => void;
  minPrice: string;
  maxPrice: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  sort: SortOption;
  onSortChange: (value: SortOption) => void;
  savedOnly: boolean;
  onToggleSaved: () => void;
  resultCount: number;
  searchInputRef?: RefObject<HTMLInputElement | null>;
}

export function CategoryBar({
  activeCategory,
  onSelectCategory,
  query,
  onQueryChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  sort,
  onSortChange,
  savedOnly,
  onToggleSaved,
  resultCount,
  searchInputRef,
}: CategoryBarProps) {
  const categories = useCatalogStore((s) => s.categories);
  const visibleCategories = getVisibleSortedCategories(categories);
  const wishlistCount = useCartStore((s) => s.wishlist.length);
  const theme = useCartStore((s) => s.theme);
  const toggleTheme = useCartStore((s) => s.toggleTheme);

  return (
    <div className="space-y-5 border-b border-border pb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Interactive category filter buttons */}
        <div
          role="tablist"
          aria-label="أقسام المنتجات"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleCategories.map((cat) => {
            const isSelected = activeCategory === cat.slug && !savedOnly;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => onSelectCategory(cat.slug)}
                className={cn(
                  'h-10 rounded-lg px-4 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected
                    ? 'bg-foreground text-background'
                    : 'bg-surface/80 text-muted-foreground hover:bg-surface hover:text-foreground'
                )}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Utility controls: search, saved toggle, sort, theme */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="ابحث عن منتج..."
              aria-label="ابحث عن منتج"
              className="h-10 pr-9 pl-8 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSaved}
            aria-pressed={savedOnly}
            className={cn(
              'inline-flex h-10 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              savedOnly
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:bg-surface'
            )}
          >
            <Heart className={cn('h-3.5 w-3.5', savedOnly && 'fill-current')} />
            <span className="tabular-nums">المفضلة ({wishlistCount})</span>
          </button>

          <label className="sr-only" htmlFor="catalog-sort">
            ترتيب المنتجات
          </label>
          <select
            id="catalog-sort"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="featured">الترتيب: المختارة</option>
            <option value="price-asc">السعر: من الأقل للأعلى</option>
            <option value="price-desc">السعر: من الأعلى للأقل</option>
            <option value="rating">الأعلى تقييماً</option>
          </select>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="tabular-nums">
            {resultCount} {resultCount === 1 ? 'منتج' : 'منتجات'}
            {savedOnly ? ' محفوظة' : ''}
            {query ? ` مطابقة لـ “${query.trim()}”` : ''}
          </span>

          <div className="flex items-center gap-1.5">
            <label htmlFor="price-min" className="whitespace-nowrap text-muted-foreground">
              السعر:
            </label>
            <Input
              id="price-min"
              type="number"
              inputMode="numeric"
              min={0}
              value={minPrice}
              onChange={(e) => onMinPriceChange(e.target.value)}
              placeholder="من"
              aria-label="الحد الأدنى للسعر"
              className="h-8 w-20 px-2.5 text-xs tabular-nums"
              dir="ltr"
            />
            <span aria-hidden="true">—</span>
            <Input
              id="price-max"
              type="number"
              inputMode="numeric"
              min={0}
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              placeholder="إلى"
              aria-label="الحد الأقصى للسعر"
              className="h-8 w-20 px-2.5 text-xs tabular-nums"
              dir="ltr"
            />
          </div>
        </div>

        {(query || savedOnly || activeCategory !== 'all' || minPrice || maxPrice) && (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              onMinPriceChange('');
              onMaxPriceChange('');
              if (savedOnly) onToggleSaved();
              onSelectCategory('all');
            }}
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            إعادة ضبط التصفية
          </button>
        )}
      </div>
    </div>
  );
}

export function CategoryTiles({
  onSelectCategory,
}: {
  onSelectCategory: (slug: CategorySlug) => void;
}) {
  const categories = useCatalogStore((s) => s.categories);
  const tileCategories = getVisibleSortedCategories(categories).filter((c) => c.slug !== 'all');

  return (
    <div className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tileCategories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => onSelectCategory(cat.slug)}
          className={cn(
            'group relative h-28 overflow-hidden rounded-xl border border-border text-right transition-transform duration-200 hover:-translate-y-0.5 sm:h-32 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            cat.image ? 'bg-surface' : 'bg-surface/85'
          )}
        >
          {cat.image ? (
            <>
              <ProductImage
                src={cat.image}
                alt={cat.name}
                className="h-full w-full"
                imgClassName="transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-3.5 text-white">
                <span className="font-display text-sm font-semibold sm:text-base">{cat.name}</span>
                <ArrowUpLeft className="h-4 w-4 opacity-80 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col justify-between p-3.5 text-foreground">
              <span className="text-xs text-muted-foreground">قريباً</span>
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-semibold sm:text-base">{cat.name}</span>
                <ArrowUpLeft className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </div>
          )}
        </button>
      ))}
    </div>
  );
}
