import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import defaultSiteJson from '../../data/settings.json';
import type { SitePolicies, SitePromo, SiteSettings, SiteTheme } from '@/types';

export type CurrencyCode = 'USD' | 'LBP';
export type ShippingRegionCode = 'local' | 'gcc' | 'intl';

export interface ShippingRegionRule {
  id: ShippingRegionCode;
  name: string;
  fee: number;
  freeThreshold: number;
}

export interface WhishSettings {
  whishAccountName: string;
  whishPhone: string;
  whishQrImage: string;
  storeWhatsapp: string;
  paymentNote: string;
  geminiApiKey: string;
  currency: CurrencyCode;
  lbpRate: number;
  shippingRegion: ShippingRegionCode;
  shippingRegions: Record<ShippingRegionCode, ShippingRegionRule>;
}

export type CombinedSettings = WhishSettings & SiteSettings;

interface SettingsState extends CombinedSettings {
  updateSettings: (
    patch: Partial<Omit<CombinedSettings, 'policies' | 'theme' | 'promo'>> & {
      policies?: Partial<SitePolicies>;
      theme?: Partial<SiteTheme>;
      promo?: Partial<SitePromo>;
    }
  ) => void;
  importSiteSettings: (data: Partial<SiteSettings>) => { ok: boolean; message: string };
  resetSiteSettings: () => void;
  resetSettings: () => void;
}

export const ALLOWED_THEME_FONTS = [
  'IBM Plex Sans Arabic',
  'Cairo',
  'Tajawal',
  'Almarai',
  'Noto Sans Arabic',
] as const;

export function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) || /^#[0-9a-fA-F]{3}$/.test(trimmed)
    ? trimmed
    : fallback;
}

export function sanitizeThemeFont(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return (ALLOWED_THEME_FONTS as readonly string[]).includes(trimmed) ? trimmed : fallback;
}

export function sanitizePromoCode(value: string | undefined): string {
  if (!value) return '';
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

export const DEFAULT_SITE_THEME: SiteTheme = {
  primary: defaultSiteJson.theme.primary,
  primaryForeground: defaultSiteJson.theme.primaryForeground,
  background: defaultSiteJson.theme.background,
  foreground: defaultSiteJson.theme.foreground,
  font: defaultSiteJson.theme.font,
};

export const DEFAULT_SITE_PROMO: SitePromo = {
  enabled: defaultSiteJson.promo.enabled,
  code: defaultSiteJson.promo.code,
  discountPercent: defaultSiteJson.promo.discountPercent,
  bannerText: defaultSiteJson.promo.bannerText,
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: defaultSiteJson.siteName,
  logo: defaultSiteJson.logo,
  tagline: defaultSiteJson.tagline,
  phone: defaultSiteJson.phone,
  whatsapp: defaultSiteJson.whatsapp,
  email: defaultSiteJson.email,
  address: defaultSiteJson.address,
  freeShippingThreshold: defaultSiteJson.freeShippingThreshold,
  shippingFee: defaultSiteJson.shippingFee,
  policies: {
    about: defaultSiteJson.policies.about,
    returns: defaultSiteJson.policies.returns,
    terms: defaultSiteJson.policies.terms,
  },
  theme: { ...DEFAULT_SITE_THEME },
  promo: { ...DEFAULT_SITE_PROMO },
};

const DEFAULT_WHISH_SETTINGS: WhishSettings = {
  whishAccountName: 'متجر كانسو',
  whishPhone: '',
  whishQrImage: '',
  storeWhatsapp: defaultSiteJson.whatsapp,
  paymentNote:
    'امسح رمز QR أو حوّل المبلغ المطلوب عبر تطبيق Whish Money، ثم اضغط زر واتساب لإرسال رقم الفاتورة مع صورة إيصال التحويل لمدير المتجر.',
  geminiApiKey: '',
  currency: 'USD',
  lbpRate: 89500,
  shippingRegion: 'local',
  shippingRegions: {
    local: { id: 'local', name: 'المحلية (داخل الدولة)', fee: 5, freeThreshold: 50 },
    gcc: { id: 'gcc', name: 'دول الخليج العربي', fee: 15, freeThreshold: 150 },
    intl: { id: 'intl', name: 'أمريكا وأوروبا والدولي', fee: 25, freeThreshold: 200 },
  },
};

const DEFAULT_SETTINGS: CombinedSettings = {
  ...DEFAULT_WHISH_SETTINGS,
  ...DEFAULT_SITE_SETTINGS,
};

export function normalizeWhatsAppNumber(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function formatPromoBannerText(
  freeShippingThreshold: number,
  promo: SitePromo
): string {
  const threshold = Math.max(0, Number(freeShippingThreshold) || 0);
  const code = sanitizePromoCode(promo.code);
  const discount = Math.min(90, Math.max(0, Number(promo.discountPercent) || 0));

  if (promo.bannerText && promo.bannerText.trim()) {
    return promo.bannerText
      .trim()
      .replace(/\{threshold\}/g, `$${threshold}`)
      .replace(/\{code\}/g, code)
      .replace(/\{discount\}/g, `${discount}%`);
  }

  const shippingPart =
    threshold > 0
      ? `شحن مجاني للطلبات فوق $${threshold}`
      : 'شحن مجاني لجميع الطلبات';
  if (code && discount > 0) {
    return `${shippingPart} · استخدم الرمز ${code} لخصم ${discount}%`;
  }
  return shippingPart;
}

export function getSiteSettingsJson(state: CombinedSettings): SiteSettings {
  return {
    siteName: state.siteName,
    logo: state.logo,
    tagline: state.tagline,
    phone: state.phone,
    whatsapp: state.whatsapp || state.storeWhatsapp,
    email: state.email,
    address: state.address,
    freeShippingThreshold: Number(state.freeShippingThreshold) || 0,
    shippingFee: Number(state.shippingFee) || 0,
    policies: {
      about: state.policies?.about ?? DEFAULT_SITE_SETTINGS.policies.about,
      returns: state.policies?.returns ?? DEFAULT_SITE_SETTINGS.policies.returns,
      terms: state.policies?.terms ?? DEFAULT_SITE_SETTINGS.policies.terms,
    },
    theme: {
      primary: sanitizeHexColor(state.theme?.primary, DEFAULT_SITE_THEME.primary),
      primaryForeground: sanitizeHexColor(
        state.theme?.primaryForeground,
        DEFAULT_SITE_THEME.primaryForeground
      ),
      background: sanitizeHexColor(state.theme?.background, DEFAULT_SITE_THEME.background),
      foreground: sanitizeHexColor(state.theme?.foreground, DEFAULT_SITE_THEME.foreground),
      font: sanitizeThemeFont(state.theme?.font, DEFAULT_SITE_THEME.font),
    },
    promo: {
      enabled: state.promo?.enabled ?? DEFAULT_SITE_PROMO.enabled,
      code:
        state.promo?.code !== undefined
          ? sanitizePromoCode(state.promo.code)
          : DEFAULT_SITE_PROMO.code,
      discountPercent: Math.min(
        90,
        Math.max(0, Number(state.promo?.discountPercent ?? DEFAULT_SITE_PROMO.discountPercent) || 0)
      ),
      bannerText: state.promo?.bannerText?.trim() ?? DEFAULT_SITE_PROMO.bannerText,
    },
  };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      updateSettings: (patch) =>
        set((state) => {
          const nextWhatsapp =
            patch.whatsapp !== undefined
              ? normalizeWhatsAppNumber(patch.whatsapp)
              : patch.storeWhatsapp !== undefined
                ? normalizeWhatsAppNumber(patch.storeWhatsapp)
                : state.whatsapp || state.storeWhatsapp;

          const nextPolicies: SitePolicies = {
            about:
              patch.policies?.about !== undefined
                ? patch.policies.about.trim()
                : (state.policies?.about ?? DEFAULT_SITE_SETTINGS.policies.about),
            returns:
              patch.policies?.returns !== undefined
                ? patch.policies.returns.trim()
                : (state.policies?.returns ?? DEFAULT_SITE_SETTINGS.policies.returns),
            terms:
              patch.policies?.terms !== undefined
                ? patch.policies.terms.trim()
                : (state.policies?.terms ?? DEFAULT_SITE_SETTINGS.policies.terms),
          };

          const nextTheme: SiteTheme = {
            primary:
              patch.theme?.primary !== undefined
                ? sanitizeHexColor(patch.theme.primary, DEFAULT_SITE_THEME.primary)
                : (state.theme?.primary ?? DEFAULT_SITE_THEME.primary),
            primaryForeground:
              patch.theme?.primaryForeground !== undefined
                ? sanitizeHexColor(
                    patch.theme.primaryForeground,
                    DEFAULT_SITE_THEME.primaryForeground
                  )
                : (state.theme?.primaryForeground ?? DEFAULT_SITE_THEME.primaryForeground),
            background:
              patch.theme?.background !== undefined
                ? sanitizeHexColor(patch.theme.background, DEFAULT_SITE_THEME.background)
                : (state.theme?.background ?? DEFAULT_SITE_THEME.background),
            foreground:
              patch.theme?.foreground !== undefined
                ? sanitizeHexColor(patch.theme.foreground, DEFAULT_SITE_THEME.foreground)
                : (state.theme?.foreground ?? DEFAULT_SITE_THEME.foreground),
            font:
              patch.theme?.font !== undefined
                ? sanitizeThemeFont(patch.theme.font, DEFAULT_SITE_THEME.font)
                : (state.theme?.font ?? DEFAULT_SITE_THEME.font),
          };

          const currentPromo = state.promo ?? DEFAULT_SITE_PROMO;
          const nextPromo: SitePromo = {
            enabled:
              patch.promo?.enabled !== undefined
                ? Boolean(patch.promo.enabled)
                : currentPromo.enabled,
            code:
              patch.promo?.code !== undefined
                ? sanitizePromoCode(patch.promo.code)
                : currentPromo.code,
            discountPercent:
              patch.promo?.discountPercent !== undefined
                ? Math.min(90, Math.max(0, Number(patch.promo.discountPercent) || 0))
                : currentPromo.discountPercent,
            bannerText:
              patch.promo?.bannerText !== undefined
                ? patch.promo.bannerText.trim()
                : currentPromo.bannerText,
          };

          const nextThreshold =
            patch.freeShippingThreshold !== undefined
              ? Math.max(0, Number(patch.freeShippingThreshold) || 0)
              : state.freeShippingThreshold;
          const nextFee =
            patch.shippingFee !== undefined
              ? Math.max(0, Number(patch.shippingFee) || 0)
              : state.shippingFee;

          return {
            ...state,
            ...patch,
            whishAccountName:
              patch.whishAccountName !== undefined
                ? patch.whishAccountName.trim()
                : state.whishAccountName,
            whishPhone:
              patch.whishPhone !== undefined ? patch.whishPhone.trim() : state.whishPhone,
            whishQrImage:
              patch.whishQrImage !== undefined ? patch.whishQrImage.trim() : state.whishQrImage,
            storeWhatsapp: nextWhatsapp,
            whatsapp: nextWhatsapp,
            paymentNote:
              patch.paymentNote !== undefined ? patch.paymentNote.trim() : state.paymentNote,
            siteName:
              patch.siteName !== undefined ? patch.siteName.trim() : state.siteName,
            logo: patch.logo !== undefined ? patch.logo.trim() : state.logo,
            tagline: patch.tagline !== undefined ? patch.tagline.trim() : state.tagline,
            phone: patch.phone !== undefined ? patch.phone.trim() : state.phone,
            email: patch.email !== undefined ? patch.email.trim() : state.email,
            address: patch.address !== undefined ? patch.address.trim() : state.address,
            freeShippingThreshold: nextThreshold,
            shippingFee: nextFee,
            currency:
              patch.currency === 'LBP' || patch.currency === 'USD' ? patch.currency : state.currency,
            lbpRate:
              patch.lbpRate !== undefined ? Math.max(1, Number(patch.lbpRate) || 89500) : state.lbpRate,
            shippingRegion:
              patch.shippingRegion !== undefined ? patch.shippingRegion : state.shippingRegion,
            shippingRegions:
              patch.shippingRegions !== undefined ? patch.shippingRegions : state.shippingRegions,
            policies: nextPolicies,
            theme: nextTheme,
            promo: nextPromo,
          };
        }),

      importSiteSettings: (data) => {
        if (!data || typeof data !== 'object' || typeof data.siteName !== 'string' || !data.siteName.trim()) {
          return { ok: false, message: 'اسم الموقع مطلوب في ملف settings.json.' };
        }
        set((state) => {
          const cleanWa =
            data.whatsapp !== undefined
              ? normalizeWhatsAppNumber(String(data.whatsapp))
              : state.whatsapp || state.storeWhatsapp;
          const currentPromo = state.promo ?? DEFAULT_SITE_PROMO;
          return {
            ...state,
            siteName: data.siteName!.trim(),
            logo: typeof data.logo === 'string' ? data.logo.trim() : state.logo,
            tagline: typeof data.tagline === 'string' ? data.tagline.trim() : state.tagline,
            phone: typeof data.phone === 'string' ? data.phone.trim() : state.phone,
            whatsapp: cleanWa,
            storeWhatsapp: cleanWa,
            email: typeof data.email === 'string' ? data.email.trim() : state.email,
            address: typeof data.address === 'string' ? data.address.trim() : state.address,
            freeShippingThreshold:
              data.freeShippingThreshold !== undefined
                ? Math.max(0, Number(data.freeShippingThreshold) || 0)
                : state.freeShippingThreshold,
            shippingFee:
              data.shippingFee !== undefined
                ? Math.max(0, Number(data.shippingFee) || 0)
                : state.shippingFee,
            policies: {
              about:
                typeof data.policies?.about === 'string'
                  ? data.policies.about.trim()
                  : (state.policies?.about ?? DEFAULT_SITE_SETTINGS.policies.about),
              returns:
                typeof data.policies?.returns === 'string'
                  ? data.policies.returns.trim()
                  : (state.policies?.returns ?? DEFAULT_SITE_SETTINGS.policies.returns),
              terms:
                typeof data.policies?.terms === 'string'
                  ? data.policies.terms.trim()
                  : (state.policies?.terms ?? DEFAULT_SITE_SETTINGS.policies.terms),
            },
            theme: {
              primary: sanitizeHexColor(
                data.theme?.primary,
                state.theme?.primary ?? DEFAULT_SITE_THEME.primary
              ),
              primaryForeground: sanitizeHexColor(
                data.theme?.primaryForeground,
                state.theme?.primaryForeground ?? DEFAULT_SITE_THEME.primaryForeground
              ),
              background: sanitizeHexColor(
                data.theme?.background,
                state.theme?.background ?? DEFAULT_SITE_THEME.background
              ),
              foreground: sanitizeHexColor(
                data.theme?.foreground,
                state.theme?.foreground ?? DEFAULT_SITE_THEME.foreground
              ),
              font: sanitizeThemeFont(
                data.theme?.font,
                state.theme?.font ?? DEFAULT_SITE_THEME.font
              ),
            },
            promo: {
              enabled:
                data.promo?.enabled !== undefined
                  ? Boolean(data.promo.enabled)
                  : currentPromo.enabled,
              code:
                data.promo?.code !== undefined
                  ? sanitizePromoCode(data.promo.code)
                  : currentPromo.code,
              discountPercent:
                data.promo?.discountPercent !== undefined
                  ? Math.min(90, Math.max(0, Number(data.promo.discountPercent) || 0))
                  : currentPromo.discountPercent,
              bannerText:
                typeof data.promo?.bannerText === 'string'
                  ? data.promo.bannerText.trim()
                  : currentPromo.bannerText,
            },
          };
        });
        return { ok: true, message: 'تم استيراد إعدادات الموقع بنجاح.' };
      },

      resetSiteSettings: () =>
        set((state) => ({
          ...state,
          ...DEFAULT_SITE_SETTINGS,
          policies: { ...DEFAULT_SITE_SETTINGS.policies },
          theme: { ...DEFAULT_SITE_THEME },
          promo: { ...DEFAULT_SITE_PROMO },
          storeWhatsapp: DEFAULT_SITE_SETTINGS.whatsapp,
        })),

      resetSettings: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'kanso-settings-v1',
      storage: createJSONStorage(() => localStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<CombinedSettings>;
        const wa = normalizeWhatsAppNumber(
          persisted.whatsapp || persisted.storeWhatsapp || currentState.whatsapp
        );
        return {
          ...currentState,
          ...persisted,
          whatsapp: wa,
          storeWhatsapp: wa,
          freeShippingThreshold:
            persisted.freeShippingThreshold !== undefined
              ? Number(persisted.freeShippingThreshold)
              : currentState.freeShippingThreshold,
          shippingFee:
            persisted.shippingFee !== undefined
              ? Number(persisted.shippingFee)
              : currentState.shippingFee,
          policies: {
            about: persisted.policies?.about ?? DEFAULT_SITE_SETTINGS.policies.about,
            returns: persisted.policies?.returns ?? DEFAULT_SITE_SETTINGS.policies.returns,
            terms: persisted.policies?.terms ?? DEFAULT_SITE_SETTINGS.policies.terms,
          },
          theme: {
            primary: sanitizeHexColor(persisted.theme?.primary, DEFAULT_SITE_THEME.primary),
            primaryForeground: sanitizeHexColor(
              persisted.theme?.primaryForeground,
              DEFAULT_SITE_THEME.primaryForeground
            ),
            background: sanitizeHexColor(
              persisted.theme?.background,
              DEFAULT_SITE_THEME.background
            ),
            foreground: sanitizeHexColor(
              persisted.theme?.foreground,
              DEFAULT_SITE_THEME.foreground
            ),
            font: sanitizeThemeFont(persisted.theme?.font, DEFAULT_SITE_THEME.font),
          },
          promo: {
            enabled: persisted.promo?.enabled ?? DEFAULT_SITE_PROMO.enabled,
            code:
              persisted.promo?.code !== undefined
                ? sanitizePromoCode(persisted.promo.code)
                : DEFAULT_SITE_PROMO.code,
            discountPercent:
              persisted.promo?.discountPercent !== undefined
                ? Math.min(90, Math.max(0, Number(persisted.promo.discountPercent) || 0))
                : DEFAULT_SITE_PROMO.discountPercent,
            bannerText:
              typeof persisted.promo?.bannerText === 'string'
                ? persisted.promo.bannerText.trim()
                : DEFAULT_SITE_PROMO.bannerText,
          },
          currency: (persisted.currency === 'LBP' ? 'LBP' : 'USD') as CurrencyCode,
          lbpRate:
            persisted.lbpRate && Number(persisted.lbpRate) > 0
              ? Number(persisted.lbpRate)
              : currentState.lbpRate || 89500,
          shippingRegion: persisted.shippingRegion || currentState.shippingRegion,
          shippingRegions: persisted.shippingRegions || currentState.shippingRegions,
        };
      },
    }
  )
);
