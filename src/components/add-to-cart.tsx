import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/cart-store';
import { useSettingsStore } from '@/lib/settings-store';
import type { Product, ProductVariant } from '@/types';
import { Button } from '@/components/ui/button';
import { cn, formatPrice } from '@/lib/utils';

interface AddToCartProps {
  product: Product;
  variant?: ProductVariant;
  quantity?: number;
  size?: 'sm' | 'default' | 'lg';
  showPrice?: boolean;
  fullWidth?: boolean;
  openSheetOnAdd?: boolean;
  className?: string;
}

export function AddToCart({
  product,
  variant,
  quantity = 1,
  size = 'default',
  showPrice = false,
  fullWidth = false,
  openSheetOnAdd = false,
  disabled = false,
  className,
}: AddToCartProps & { disabled?: boolean }) {
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate);
  const addItem = useCartStore((s) => s.addItem);
  const setCartSheetOpen = useCartStore((s) => s.setCartSheetOpen);
  const [justAdded, setJustAdded] = useState(false);

  const chosenVariant = variant ?? product.variants[0];
  const isOutOfStock = disabled || !product.inStock || product.stockCount <= 0;

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    addItem(product, chosenVariant, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1100);

    toast.success(`تمت إضافة ${product.name}`, {
      description: `${chosenVariant.label} · ${formatPrice(product.price * quantity)}`,
      action: {
        label: 'عرض السلة',
        onClick: () => setCartSheetOpen(true),
      },
    });

    if (openSheetOnAdd) {
      setCartSheetOpen(true);
    }
  };

  return (
    <Button
      type="button"
      size={size}
      disabled={isOutOfStock}
      variant={justAdded ? 'secondary' : 'default'}
      onClick={handleAdd}
      className={cn(fullWidth && 'w-full', className)}
    >
      {isOutOfStock ? (
        'غير متوفر'
      ) : justAdded ? (
        <>
          <Check className="h-3.5 w-3.5" />
          تمت الإضافة
        </>
      ) : (
        <>
          <Plus className="h-3.5 w-3.5" />
          أضف للسلة
          {showPrice && (
            <span className="font-mono tabular-nums opacity-90" dir="ltr">
              {formatPrice(product.price * quantity)}
            </span>
          )}
        </>
      )}
    </Button>
  );
}
