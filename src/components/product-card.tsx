import { Heart, Scale } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import type { Product } from '@/types';
import { ProductImage } from '@/components/product-image';
import { AddToCart } from '@/components/add-to-cart';
import { cn, formatPrice } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  onSelect: (slug: string) => void;
  priority?: boolean;
}

export function ProductCard({ product, onSelect, priority = false }: ProductCardProps) {
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);
  const wishlist = useCartStore((s) => s.wishlist);
  const toggleWishlist = useCartStore((s) => s.toggleWishlist);
  const compareIds = useCartStore((s) => s.compareIds);
  const toggleCompare = useCartStore((s) => s.toggleCompare);
  const isSaved = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  const handleToggleWishlist = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const added = toggleWishlist(product.id);
    toast(added ? `تم حفظ ${product.name}` : `تمت إزالة ${product.name}`, {
      description: added
        ? 'متاح في قائمة المفضلة حتى دون اتصال.'
        : 'تمت إزالته من قائمة المفضلة.',
    });
  };

  const handleToggleCompare = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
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
  };

  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(100 - (product.price / product.compareAtPrice) * 100)
      : 0;

  return (
    <article className="group flex h-full flex-col transition-transform duration-200 hover:-translate-y-0.5">
      {/* 4:3 image container */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(product.slug)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(product.slug);
          }
        }}
        className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-xl border border-border bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ProductImage
          src={product.image}
          alt={product.imageAlt}
          priority={priority}
          className="h-full w-full"
          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleCompare}
            aria-label={isCompared ? `إزالة ${product.name} من المقارنة` : `مقارنة ${product.name}`}
            aria-pressed={isCompared}
            className={cn(
              'inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card/90 text-foreground backdrop-blur-sm transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isCompared && 'border-primary/50 bg-primary text-primary-foreground hover:bg-primary/90'
            )}
          >
            <Scale className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={isSaved ? `إزالة ${product.name} من المفضلة` : `حفظ ${product.name} في المفضلة`}
            aria-pressed={isSaved}
            className={cn(
              'inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-card/90 text-foreground backdrop-blur-sm transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSaved && 'text-primary'
            )}
          >
            <Heart className={cn('h-4 w-4', isSaved && 'fill-current')} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Consistent metadata block */}
      <div className="flex flex-1 flex-col pt-3.5 text-right">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 min-w-0">
            <span>{product.categoryLabel}</span>
            {discount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate font-mono font-medium tabular-nums text-primary" dir="ltr">
                  -{discount}%
                </span>
              </>
            ) : (
              product.badge &&
              product.badge !== 'متوفر' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate font-medium text-primary">{product.badge}</span>
                </>
              )
            )}
          </div>
          <span className="font-mono tabular-nums shrink-0">{product.rating.toFixed(1)}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="mt-1 text-right font-sans text-base font-semibold leading-snug text-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:underline"
        >
          {product.name}
        </button>

        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {product.shortDescription}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div className="flex items-baseline gap-2 font-mono tabular-nums" dir="ltr">
            <span className="text-[15px] font-semibold text-primary">
              {formatPrice(product.price)}
            </span>
            {product.compareAtPrice && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
          <AddToCart product={product} size="sm" />
        </div>
      </div>
    </article>
  );
}
