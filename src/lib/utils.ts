import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { useSettingsStore } from '@/lib/settings-store';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const CURRENCIES: Record<string, { symbol: string; label: string }> = {
  USD: { symbol: '$', label: 'USD ($)' },
  LBP: { symbol: 'ل.ل', label: 'LBP (ل.ل)' },
};

export function formatPrice(
  amount: number,
  currencyOverride?: string,
  rateOverride?: number
): string {
  const storeState = typeof window !== 'undefined' ? useSettingsStore.getState() : null;
  const activeCurrency = currencyOverride || storeState?.currency || 'USD';
  const lbpRate = rateOverride || storeState?.lbpRate || 89500;

  if (activeCurrency === 'LBP') {
    const converted = Math.round(amount * lbpRate);
    return `${converted.toLocaleString('en-US')} ل.ل`;
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function useFormatPrice() {
  const currency = useSettingsStore((s) => s.currency);
  const lbpRate = useSettingsStore((s) => s.lbpRate || 89500);
  return (amount: number, currencyOverride?: string) =>
    formatPrice(amount, currencyOverride || currency, lbpRate);
}

/**
 * Sanitizes image or link URLs so only same-origin relative paths
 * or explicit https:/http: URLs are rendered in DOM attributes.
 */
export function sanitizeUrl(url: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return `${import.meta.env.BASE_URL}${trimmed.replace(/^\/+/, '')}`;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeText(value: string, maxLength = 240): string {
  return value.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

export function formatOrderDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
