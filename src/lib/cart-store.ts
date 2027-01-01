import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { PROMO_CODES } from '@/lib/data';
import { useCatalogStore } from '@/lib/catalog-store';
import { useSettingsStore } from '@/lib/settings-store';
import type {
  CartItem,
  CustomerDetails,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductVariant,
} from '@/types';

export type ThemeMode = 'light' | 'dark';

interface StoreState {
  items: CartItem[];
  wishlist: string[];
  compareIds: string[];
  orders: Order[];
  promoCode: string | null;
  theme: ThemeMode;
  isCartSheetOpen: boolean;
  isOrdersSheetOpen: boolean;
  isCompareOpen: boolean;

  addItem: (product: Product, variant?: ProductVariant, quantity?: number) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;

  toggleWishlist: (productId: string) => boolean;
  toggleCompare: (productId: string) => {
    ok: boolean;
    added: boolean;
    count: number;
    message?: string;
  };
  removeFromCompare: (productId: string) => void;
  clearCompare: () => void;
  applyPromoCode: (rawCode: string) => { ok: boolean; message: string };
  clearPromoCode: () => void;

  placeOrder: (customer: CustomerDetails, paymentMethod?: PaymentMethod) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  confirmOrderPayment: (orderId: string) => void;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCartSheetOpen: (open: boolean) => void;
  setOrdersSheetOpen: (open: boolean) => void;
  setCompareOpen: (open: boolean) => void;
}

function resolvePromoRule(code: string | null): { discountPercent: number; label: string } | undefined {
  if (!code) return undefined;
  const { promo } = useSettingsStore.getState();
  const activeCode = promo?.code?.trim().toUpperCase();
  const activeDiscount = Math.min(90, Math.max(0, Number(promo?.discountPercent) || 0));

  if (activeCode && code === activeCode && activeDiscount > 0) {
    return { discountPercent: activeDiscount, label: `خصم ${activeDiscount}%` };
  }
  return PROMO_CODES[code];
}

export function computeCartTotals(items: CartItem[], promoCode: string | null) {
  const { freeShippingThreshold, shippingFee, shippingRegion, shippingRegions } = useSettingsStore.getState();
  const regionRule = shippingRegions?.[shippingRegion];
  const threshold = Math.max(0, Number(regionRule?.freeThreshold ?? freeShippingThreshold) || 0);
  const fee = Math.max(0, Number(regionRule?.fee ?? shippingFee) || 0);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const promo = resolvePromoRule(promoCode);
  const discount = promo && promo.discountPercent > 0
    ? Math.round((subtotal * promo.discountPercent) / 100 * 100) / 100
    : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeByPromo = promoCode === 'FREESHIP';
  const qualifiesFree = threshold === 0 || afterDiscount >= threshold;
  const shipping = items.length === 0 || freeByPromo || qualifiesFree ? 0 : fee;
  const total = Math.round((afterDiscount + shipping) * 100) / 100;
  const remainingForFreeShipping = Math.max(0, threshold - afterDiscount);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    subtotal,
    discount,
    shipping,
    total,
    remainingForFreeShipping,
    freeShippingThreshold: threshold,
    itemCount,
    promoLabel: promo?.label ?? null,
    regionName: regionRule?.name ?? 'المحلية',
  };
}

export const useCartStore = create<StoreState>()(
  persist(
    (set, get) => ({
      items: [],
      wishlist: [],
      compareIds: [],
      orders: [],
      promoCode: null,
      theme: 'light',
      isCartSheetOpen: false,
      isOrdersSheetOpen: false,
      isCompareOpen: false,

      addItem: (product, variant, quantity = 1) => {
        const chosenVariant = variant ?? product.variants[0];
        const key = `${product.id}::${chosenVariant.id}`;
        const safeQty = Math.max(1, Math.min(20, Math.floor(quantity)));

        set((state) => {
          const existing = state.items.find((item) => item.key === key);
          if (existing) {
            return {
              items: state.items.map((item) =>
                item.key === key
                  ? { ...item, quantity: Math.min(20, item.quantity + safeQty) }
                  : item
              ),
            };
          }
          const newItem: CartItem = {
            key,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            image: product.image,
            price: product.price,
            variantId: chosenVariant.id,
            variantLabel: chosenVariant.label,
            quantity: safeQty,
          };
          return { items: [...state.items, newItem] };
        });
      },

      updateQuantity: (key, quantity) => {
        if (quantity <= 0) {
          set((state) => ({
            items: state.items.filter((item) => item.key !== key),
          }));
          return;
        }
        const safeQty = Math.min(20, Math.floor(quantity));
        set((state) => ({
          items: state.items.map((item) =>
            item.key === key ? { ...item, quantity: safeQty } : item
          ),
        }));
      },

      removeItem: (key) => {
        set((state) => ({
          items: state.items.filter((item) => item.key !== key),
        }));
      },

      clearCart: () => set({ items: [], promoCode: null }),

      toggleWishlist: (productId) => {
        const exists = get().wishlist.includes(productId);
        set((state) => ({
          wishlist: exists
            ? state.wishlist.filter((id) => id !== productId)
            : [...state.wishlist, productId],
        }));
        return !exists;
      },

      toggleCompare: (productId) => {
        const current = get().compareIds;
        if (current.includes(productId)) {
          const next = current.filter((id) => id !== productId);
          set({ compareIds: next });
          return { ok: true, added: false, count: next.length };
        }
        if (current.length >= 3) {
          return {
            ok: false,
            added: false,
            count: current.length,
            message: 'يمكنك مقارنة 3 منتجات كحد أقصى في الوقت نفسه.',
          };
        }
        const next = [...current, productId];
        set({ compareIds: next });
        return { ok: true, added: true, count: next.length };
      },

      removeFromCompare: (productId) => {
        set((state) => {
          const next = state.compareIds.filter((id) => id !== productId);
          return {
            compareIds: next,
            isCompareOpen: next.length === 0 ? false : state.isCompareOpen,
          };
        });
      },

      clearCompare: () => set({ compareIds: [], isCompareOpen: false }),

      applyPromoCode: (rawCode) => {
        const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!code) {
          return { ok: false, message: 'أدخل رمز الخصم أولاً.' };
        }
        const promo = resolvePromoRule(code);
        if (!promo) {
          const activeCode = useSettingsStore.getState().promo?.code || 'ANS010';
          return { ok: false, message: `الرمز غير صحيح. جرّب ${activeCode} أو FREESHIP.` };
        }
        set({ promoCode: code });
        return { ok: true, message: `تم تطبيق ${code} — ${promo.label}.` };
      },

      clearPromoCode: () => set({ promoCode: null }),

      placeOrder: (customer, paymentMethod = 'whish') => {
        const state = get();
        const totals = computeCartTotals(state.items, state.promoCode);
        const orderNumber = 1042 + state.orders.length;
        const order: Order = {
          id: `KS-${orderNumber}`,
          createdAt: new Date().toISOString(),
          status: 'new',
          paymentMethod,
          paymentStatus: 'pending',
          customer,
          items: state.items.map((item) => ({ ...item })),
          subtotal: totals.subtotal,
          discount: totals.discount,
          shipping: totals.shipping,
          total: totals.total,
          promoCode: state.promoCode,
        };
        set({
          orders: [order, ...state.orders],
          items: [],
          promoCode: null,
        });
        return order;
      },

      updateOrderStatus: (orderId, status) => {
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === orderId ? { ...o, status } : o
          ),
        }));
      },

      confirmOrderPayment: (orderId) => {
        set((state) => ({
          orders: state.orders.map((o) => {
            if (o.id !== orderId) return o;
            const nextStatus =
              o.status === 'new' || o.status === 'Confirmed' ? 'processing' : o.status;
            return { ...o, paymentStatus: 'paid', status: nextStatus };
          }),
        }));
      },

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),
      setCartSheetOpen: (open) => set({ isCartSheetOpen: open }),
      setOrdersSheetOpen: (open) => set({ isOrdersSheetOpen: open }),
      setCompareOpen: (open) => set({ isCompareOpen: open }),
    }),
    {
      name: 'kanso-goods-store-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
        wishlist: state.wishlist,
        compareIds: state.compareIds,
        orders: state.orders,
        promoCode: state.promoCode,
        theme: state.theme,
      }),
    }
  )
);

/**
 * Lightweight cart API adapter synced with useCartStore.
 * Supports both `useCart()` and `useCart((s) => s.items...)`.
 */
type SimpleCartState = {
  items: { id: string; qty: number; key: string }[];
  add: (id: string) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  count: () => number;
};

export function useCart(): SimpleCartState;
export function useCart<T>(selector: (state: SimpleCartState) => T): T;
export function useCart<T>(selector?: (state: SimpleCartState) => T): SimpleCartState | T {
  const items = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const removeItem = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const clearCart = useCartStore((s) => s.clearCart);

  const state: SimpleCartState = {
    items: items.map((i) => ({ id: i.productId, qty: i.quantity, key: i.key })),
    add: (id: string) => {
      const existing = items.find((i) => i.productId === id || i.key === id);
      if (existing) {
        updateQuantity(existing.key, existing.quantity + 1);
        return;
      }
      const product = useCatalogStore.getState().products.find((p) => p.id === id);
      if (product) addItem(product, product.variants[0], 1);
    },
    remove: (id: string) => {
      const existing = items.find((i) => i.key === id || i.productId === id);
      if (existing) removeItem(existing.key);
    },
    setQty: (id: string, qty: number) => {
      const existing = items.find((i) => i.key === id || i.productId === id);
      if (existing) updateQuantity(existing.key, Math.max(1, qty));
    },
    clear: clearCart,
    count: () => items.reduce((sum, i) => sum + i.quantity, 0),
  };

  return selector ? selector(state) : state;
}
