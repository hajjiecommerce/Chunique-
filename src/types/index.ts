export type CategorySlug = 'all' | 'electronics' | 'fashion' | 'home' | 'beauty' | (string & {});

export interface Category {
  id: string;
  slug: CategorySlug;
  name: string;
  description?: string;
  image?: string;
  order?: number;
  visible?: boolean;
}

export interface SitePolicies {
  about: string;
  returns: string;
  terms: string;
}

export interface SiteTheme {
  primary: string;
  primaryForeground: string;
  background: string;
  foreground: string;
  font: string;
}

export interface SitePromo {
  enabled: boolean;
  code: string;
  discountPercent: number;
  bannerText: string;
}

export interface SiteSettings {
  siteName: string;
  logo: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  freeShippingThreshold: number;
  shippingFee: number;
  policies: SitePolicies;
  theme: SiteTheme;
  promo: SitePromo;
}

export type Settings = SiteSettings;

export interface ProductVariant {
  id: string;
  label: string;
  swatch: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  category: Exclude<CategorySlug, 'all'>;
  categoryLabel: string;
  price: number;
  basePrice?: number;
  compareAtPrice: number | null;
  discountPercent?: number;
  badge?: string;
  inStock: boolean;
  stockCount: number;
  rating: number;
  reviewCount: number;
  shortDescription: string;
  description: string;
  image: string;
  gallery?: string[];
  imageAlt: string;
  variants: ProductVariant[];
  specs: ProductSpec[];
  care: string;
  featured?: boolean;
}

export interface CartItem {
  key: string; // productId::variantId
  productId: string;
  slug: string;
  name: string;
  image: string;
  price: number;
  variantId: string;
  variantLabel: string;
  quantity: number;
}

export type PaymentMethod = 'whish' | 'card' | 'cod';
export type PaymentStatus = 'pending' | 'paid';

export interface CustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  notes?: string;
}

export type OrderStatus = 'new' | 'processing' | 'shipped' | 'done' | 'cancelled';

export interface OrderLine {
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus | 'Confirmed' | 'Preparing Shipment' | 'Delivered';
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  customer: CustomerDetails;
  items: CartItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  promoCode: string | null;
}

export const ORDER_STATUS_LABELS: Record<Order['status'], string> = {
  new: 'جديد',
  processing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  done: 'مكتمل',
  cancelled: 'ملغي',
  Confirmed: 'جديد',
  'Preparing Shipment': 'قيد التجهيز',
  Delivered: 'مكتمل',
};

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';

export type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'site'
  | 'settings'
  | 'security'
  | 'ai'
  | 'publish'
  | 'offline';

export type AppRoute =
  | { view: 'home' }
  | { view: 'category'; slug: CategorySlug }
  | { view: 'product'; slug: string }
  | { view: 'policy'; policy: 'about' | 'returns' | 'terms' }
  | { view: 'cart' }
  | { view: 'admin'; section: AdminSection };
