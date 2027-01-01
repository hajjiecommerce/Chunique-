import categoriesJson from '../../data/categories.json';
import productsJson from '../../data/products.json';
import settingsJson from '../../data/settings.json';
import type { Category, CategorySlug, Product, SiteSettings, SortOption } from '@/types';

export const settings = settingsJson as SiteSettings;
export const getSettings = (): SiteSettings => settings;

export const FREE_SHIPPING_THRESHOLD = settings.freeShippingThreshold;
export const SHIPPING_FEE = settings.shippingFee;
export const STANDARD_SHIPPING_FEE = SHIPPING_FEE;

export const calcShipping = (subtotal: number): number =>
  subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE;
export const HERO_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/hero_kanso_living_1798720330358.jpg`;

export const PROMO_CODES: Record<string, { discountPercent: number; label: string }> = {
  KANSO10: { discountPercent: 10, label: 'خصم ترحيبي 10%' },
  FREESHIP: { discountPercent: 0, label: 'شحن سريع مجاني' },
};

export const categories = categoriesJson as Category[];
export const products = productsJson as Product[];

export const getCategories = (): Category[] =>
  (categories as Category[])
    .filter((c) => c.visible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const getProducts = (): Product[] => products;

export function getCategoryBySlug(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getProductsByCategory(slug: string): Product[] {
  return products.filter((p) => p.category === slug);
}

export function getFeaturedProducts(): Product[] {
  return products.filter((p) => Boolean(p.featured));
}

export function getRelatedProducts(product: Product, limit = 3): Product[] {
  const sameCategory = products.filter(
    (p) => p.id !== product.id && p.category === product.category
  );
  const others = products.filter(
    (p) => p.id !== product.id && p.category !== product.category
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export type SortKey = SortOption;

export function filterProducts(options: {
  category?: CategorySlug;
  query?: string;
  min?: number;
  max?: number;
  sort?: SortOption;
  savedOnly?: boolean;
  wishlist?: string[];
}): Product[] {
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

  const filtered = products.filter((product) => {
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
