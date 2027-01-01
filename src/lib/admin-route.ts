import type { AdminSection } from '@/types';

// المتغير يُستبدل بقيمة ثابتة وقت البناء، فيُحذف كود الإدارة تماماً من حزمة المتجر إذا كان true
export const ADMIN_ENABLED = import.meta.env.VITE_STORE_ONLY !== 'true';
export const ADMIN_ROUTE_SEGMENT = 'admin';

export const adminHref = (p = ''): string => {
  const cleanSuffix = p.replace(/^\/+/, '');
  return cleanSuffix ? `#/${ADMIN_ROUTE_SEGMENT}/${cleanSuffix}` : `#/${ADMIN_ROUTE_SEGMENT}`;
};

export const adminSectionHref = (section?: AdminSection): string =>
  section && section !== 'overview' ? adminHref(section) : adminHref();
