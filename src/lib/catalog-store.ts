import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import defaultCategoriesJson from '../../data/categories.json';
import defaultProductsJson from '../../data/products.json';
import type { Category, Product, SortOption } from '@/types';

const DEFAULT_CATEGORIES = defaultCategoriesJson as Category[];
const DEFAULT_PRODUCTS = defaultProductsJson as Product[];

export interface ProductInput {
  name: string;
  slug: string;
  sku: string;
  category: string;
  price: number;
  basePrice?: number;
  compareAtPrice: number | null;
  discountPercent?: number;
  stockCount: number;
  rating: number;
  featured: boolean;
  badge?: string;
  shortDescription: string;
  description: string;
  image: string;
  gallery?: string[];
}

export interface CategoryInput {
  name: string;
  slug: string;
  description?: string;
  image?: string;
  order?: number;
  visible?: boolean;
}

interface CatalogState {
  categories: Category[];
  products: Product[];
  hasUnpublishedChanges: boolean;
  lastPublishedAt: string | null;

  addProduct: (input: ProductInput) => Product;
  updateProduct: (id: string, input: Partial<ProductInput>) => void;
  deleteProduct: (id: string) => void;

  addCategory: (input: CategoryInput) => Category;
  updateCategory: (id: string, input: Partial<CategoryInput>) => void;
  toggleCategoryVisibility: (id: string) => void;
  moveCategory: (id: string, direction: 'up' | 'down') => void;
  deleteCategory: (id: string) => { ok: boolean; message?: string };

  markPublished: () => void;
  importCatalog: (data: { products?: Product[]; categories?: Category[] }) => {
    ok: boolean;
    message: string;
  };
  resetDefaults: () => void;
}

function slugify(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `item-${Date.now()}`;
}

export const useCatalogStore = create<CatalogState>()(
  persist(
    (set, get) => ({
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_PRODUCTS,
      hasUnpublishedChanges: false,
      lastPublishedAt: null,

      addProduct: (input) => {
        const cats = get().categories;
        const catObj = cats.find((c) => c.slug === input.category);
        const id = `p-${Date.now().toString(36)}`;
        const newProduct: Product = {
          id,
          slug: slugify(input.slug || input.name),
          sku: input.sku.trim() || `KNS-${Math.floor(100 + Math.random() * 900)}`,
          name: input.name.trim(),
          category: (input.category || 'home') as Product['category'],
          categoryLabel: catObj?.name ?? input.category,
          price: Math.max(0, Number(input.price) || 0),
          basePrice:
            input.basePrice !== undefined && input.basePrice >= 0
              ? input.basePrice
              : Math.max(0, Number(input.compareAtPrice || input.price) || 0),
          compareAtPrice:
            input.compareAtPrice && input.compareAtPrice > input.price
              ? input.compareAtPrice
              : null,
          discountPercent:
            input.discountPercent && input.discountPercent > 0
              ? input.discountPercent
              : undefined,
          badge: input.badge?.trim() || (input.stockCount > 0 ? 'متوفر' : 'نفد المخزون'),
          inStock: input.stockCount > 0,
          stockCount: Math.max(0, Math.floor(Number(input.stockCount) || 0)),
          rating: Math.min(5, Math.max(1, Number(input.rating) || 4.5)),
          reviewCount: 0,
          featured: Boolean(input.featured),
          shortDescription: input.shortDescription.trim() || input.description.trim().slice(0, 110),
          description: input.description.trim() || input.shortDescription.trim(),
          image: input.image.trim(),
          gallery: input.gallery?.length ? input.gallery.map((u) => u.trim()).filter(Boolean) : undefined,
          imageAlt: input.name.trim(),
          variants: [{ id: 'default', label: 'القياسي', swatch: '#52525B' }],
          specs: [{ label: 'التصنيف', value: catObj?.name ?? input.category }],
          care: 'يُحفظ في مكان جاف وبعيد عن الرطوبة المباشرة.',
        };

        set((state) => ({
          products: [newProduct, ...state.products],
          hasUnpublishedChanges: true,
        }));
        return newProduct;
      },

      updateProduct: (id, input) => {
        const cats = get().categories;
        set((state) => ({
          products: state.products.map((p) => {
            if (p.id !== id) return p;
            const nextCategory = (input.category ?? p.category) as Product['category'];
            const catObj = cats.find((c) => c.slug === nextCategory);
            const nextPrice = input.price !== undefined ? Math.max(0, Number(input.price) || 0) : p.price;
            const nextStock =
              input.stockCount !== undefined
                ? Math.max(0, Math.floor(Number(input.stockCount) || 0))
                : p.stockCount;
            const nextCompare =
              input.compareAtPrice !== undefined
                ? input.compareAtPrice && input.compareAtPrice > nextPrice
                  ? input.compareAtPrice
                  : null
                : p.compareAtPrice;

            return {
              ...p,
              ...input,
              name: input.name !== undefined ? input.name.trim() : p.name,
              slug: input.slug !== undefined ? slugify(input.slug) : p.slug,
              sku: input.sku !== undefined ? input.sku.trim() : p.sku,
              category: nextCategory,
              categoryLabel: catObj?.name ?? p.categoryLabel,
              price: nextPrice,
              basePrice:
                input.basePrice !== undefined
                  ? Math.max(0, Number(input.basePrice) || 0)
                  : p.basePrice,
              compareAtPrice: nextCompare,
              discountPercent:
                input.discountPercent !== undefined
                  ? input.discountPercent && input.discountPercent > 0
                    ? input.discountPercent
                    : undefined
                  : p.discountPercent,
              stockCount: nextStock,
              inStock: nextStock > 0,
              rating:
                input.rating !== undefined
                  ? Math.min(5, Math.max(1, Number(input.rating) || p.rating))
                  : p.rating,
              shortDescription:
                input.shortDescription !== undefined
                  ? input.shortDescription.trim()
                  : p.shortDescription,
              description:
                input.description !== undefined ? input.description.trim() : p.description,
              image: input.image !== undefined ? input.image.trim() : p.image,
              gallery:
                input.gallery !== undefined
                  ? input.gallery.length
                    ? input.gallery.map((u) => u.trim()).filter(Boolean)
                    : undefined
                  : p.gallery,
              imageAlt: input.name !== undefined ? input.name.trim() : p.imageAlt,
            };
          }),
          hasUnpublishedChanges: true,
        }));
      },

      deleteProduct: (id) => {
        set((state) => ({
          products: state.products.filter((p) => p.id !== id),
          hasUnpublishedChanges: true,
        }));
      },

      addCategory: (input) => {
        const current = get().categories;
        const maxOrder = current.reduce(
          (max, c, idx) => Math.max(max, typeof c.order === 'number' ? c.order : idx),
          0
        );
        const slug = slugify(input.slug || input.name);
        const newCat: Category = {
          id: `cat-${Date.now().toString(36)}`,
          slug: slug as Category['slug'],
          name: input.name.trim(),
          description: input.description?.trim() || undefined,
          image: input.image?.trim() || undefined,
          order:
            typeof input.order === 'number' && Number.isFinite(input.order)
              ? Math.max(0, Math.floor(input.order))
              : maxOrder + 1,
          visible: input.visible !== undefined ? Boolean(input.visible) : true,
        };
        set((state) => ({
          categories: [...state.categories, newCat],
          hasUnpublishedChanges: true,
        }));
        return newCat;
      },

      updateCategory: (id, input) => {
        set((state) => {
          const target = state.categories.find((c) => c.id === id);
          if (!target) return state;
          const nextName = input.name !== undefined ? input.name.trim() : target.name;
          const nextSlug =
            input.slug !== undefined ? (slugify(input.slug) as Category['slug']) : target.slug;

          return {
            categories: state.categories.map((c) =>
              c.id === id
                ? {
                    ...c,
                    name: nextName,
                    slug: nextSlug,
                    description:
                      input.description !== undefined ? input.description.trim() : c.description,
                    image: input.image !== undefined ? input.image.trim() || undefined : c.image,
                    order:
                      input.order !== undefined && Number.isFinite(Number(input.order))
                        ? Math.max(0, Math.floor(Number(input.order)))
                        : c.order,
                    visible:
                      input.visible !== undefined ? Boolean(input.visible) : (c.visible ?? true),
                  }
                : c
            ),
            products: state.products.map((p) =>
              p.category === target.slug
                ? {
                    ...p,
                    category: nextSlug as Product['category'],
                    categoryLabel: nextName,
                  }
                : p
            ),
            hasUnpublishedChanges: true,
          };
        });
      },

      toggleCategoryVisibility: (id) => {
        set((state) => ({
          categories: state.categories.map((c) =>
            c.id === id && c.slug !== 'all'
              ? { ...c, visible: !(c.visible !== false) }
              : c
          ),
          hasUnpublishedChanges: true,
        }));
      },

      moveCategory: (id, direction) => {
        set((state) => {
          const sorted = sortCategories(state.categories).map((c, idx) => ({
            ...c,
            order: idx,
          }));
          const index = sorted.findIndex((c) => c.id === id);
          if (index === -1 || sorted[index].slug === 'all') return state;
          const swapIndex = direction === 'up' ? index - 1 : index + 1;
          if (swapIndex < 0 || swapIndex >= sorted.length) return state;
          if (sorted[swapIndex].slug === 'all') return state;

          const next = [...sorted];
          const tempOrder = next[index].order;
          next[index] = { ...next[index], order: next[swapIndex].order };
          next[swapIndex] = { ...next[swapIndex], order: tempOrder };
          return {
            categories: sortCategories(next),
            hasUnpublishedChanges: true,
          };
        });
      },

      deleteCategory: (id) => {
        const state = get();
        const target = state.categories.find((c) => c.id === id);
        if (!target || target.slug === 'all') {
          return { ok: false, message: 'لا يمكن حذف هذا التصنيف.' };
        }
        if (state.products.some((p) => p.category === target.slug)) {
          return { ok: false, message: 'لا يمكن حذف تصنيف يحتوي منتجات' };
        }
        set({
          categories: state.categories.filter((c) => c.id !== id),
          hasUnpublishedChanges: true,
        });
        return { ok: true };
      },

      markPublished: () =>
        set({
          hasUnpublishedChanges: false,
          lastPublishedAt: new Date().toISOString(),
        }),

      importCatalog: (data) => {
        if (!data || (!Array.isArray(data.products) && !Array.isArray(data.categories))) {
          return { ok: false, message: 'صيغة ملف JSON غير صالحة.' };
        }
        set((state) => ({
          products: Array.isArray(data.products) ? data.products : state.products,
          categories: Array.isArray(data.categories) ? data.categories : state.categories,
          hasUnpublishedChanges: true,
        }));
        return { ok: true, message: 'تم استيراد البيانات بنجاح.' };
      },

      resetDefaults: () =>
        set({
          categories: DEFAULT_CATEGORIES,
          products: DEFAULT_PRODUCTS,
          hasUnpublishedChanges: false,
          lastPublishedAt: null,
        }),
    }),
    {
      name: 'kanso-catalog-v1',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

export function sortCategories(categories: Category[]): Category[] {
  return [...categories]
    .map((c, idx) => ({ c, idx }))
    .sort((a, b) => {
      if (a.c.slug === 'all') return -1;
      if (b.c.slug === 'all') return 1;
      const ao = typeof a.c.order === 'number' ? a.c.order : a.idx + 1;
      const bo = typeof b.c.order === 'number' ? b.c.order : b.idx + 1;
      return ao - bo || a.idx - b.idx;
    })
    .map(({ c }) => c);
}

export function getVisibleSortedCategories(categories: Category[]): Category[] {
  return sortCategories(categories).filter((c) => c.slug === 'all' || c.visible !== false);
}

export function filterCatalogProducts(
  productList: Product[],
  options: {
    category?: string;
    query?: string;
    min?: number;
    max?: number;
    sort?: SortOption;
    savedOnly?: boolean;
    wishlist?: string[];
  }
): Product[] {
  const {
    category = 'all',
    query = '',
    min,
    max,
    sort = 'featured',
    savedOnly = false,
    wishlist = [],
  } = options;
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = productList.filter((product) => {
    if (savedOnly && !wishlist.includes(product.id)) return false;
    if (category !== 'all' && product.category !== category) return false;
    if (min !== undefined && !Number.isNaN(min) && product.price < min) return false;
    if (max !== undefined && !Number.isNaN(max) && product.price > max) return false;
    if (normalizedQuery) {
      const hay = `${product.name} ${product.categoryLabel} ${product.shortDescription} ${product.description} ${product.sku} ${product.variants
        .map((v) => v.label)
        .join(' ')}`.toLowerCase();
      return hay.includes(normalizedQuery);
    }
    return true;
  });

  const sorted = [...filtered];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    default:
      sorted.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
      break;
  }
  return sorted;
}
