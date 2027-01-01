import React, { useRef, useState } from 'react';
import {
  Globe,
  Phone,
  Truck,
  FileText,
  Palette,
  Tag,
  Upload,
  Trash2,
  Save,
  Download,
  RotateCcw,
  Coins,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SitePolicies, SitePromo, SiteSettings, SiteTheme } from '@/types';
import {
  ALLOWED_THEME_FONTS,
  DEFAULT_SITE_PROMO,
  DEFAULT_SITE_THEME,
  formatPromoBannerText,
  getSiteSettingsJson,
  normalizeWhatsAppNumber,
  sanitizeHexColor,
  sanitizePromoCode,
  sanitizeThemeFont,
  useSettingsStore,
} from '@/lib/settings-store';
import { resizeImageToDataUrl } from '@/components/admin/image-upload-utils';
import { sanitizeText, sanitizeUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

function downloadSettingsJson(data: SiteSettings) {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'settings.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function SiteSettingsPanel() {
  const storeState = useSettingsStore();
  const initial = getSiteSettingsJson(storeState);

  const [form, setForm] = useState<SiteSettings>(initial);
  const [lbpRate, setLbpRate] = useState<number>(storeState.lbpRate || 89500);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const setField = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setPolicy = (key: keyof SitePolicies, value: string) =>
    setForm((prev) => ({
      ...prev,
      policies: { ...prev.policies, [key]: value },
    }));

  const setThemeField = (key: keyof SiteTheme, value: string) =>
    setForm((prev) => ({
      ...prev,
      theme: { ...prev.theme, [key]: value },
    }));

  const setPromoField = <K extends keyof SitePromo>(key: K, value: SitePromo[K]) =>
    setForm((prev) => ({
      ...prev,
      promo: { ...prev.promo, [key]: value },
    }));

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 480, 0.88);
      setField('logo', dataUrl);
      toast.success('تم رفع شعار الموقع.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'فشل رفع الشعار.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSiteName = sanitizeText(form.siteName, 80);
    if (!cleanSiteName) {
      toast.error('اسم الموقع مطلوب');
      return;
    }

    const safeLogo = form.logo.trim() ? sanitizeUrl(form.logo.trim()) : '';
    if (form.logo.trim() && !safeLogo) {
      toast.error('رابط شعار الموقع غير صالح. استخدم رابط https أو ارفع صورة محلية.');
      return;
    }

    const cleanEmail = sanitizeText(form.email, 120);
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    const cleanWhatsapp = normalizeWhatsAppNumber(form.whatsapp);
    if (form.whatsapp.trim() && cleanWhatsapp.length < 8) {
      toast.error('يرجى إدخال رقم واتساب صحيح مع رمز الدولة (بدون +).');
      return;
    }

    const threshold = Math.max(0, Number(form.freeShippingThreshold) || 0);
    const fee = Math.max(0, Number(form.shippingFee) || 0);

    const cleanTheme: SiteTheme = {
      primary: sanitizeHexColor(form.theme.primary, DEFAULT_SITE_THEME.primary),
      primaryForeground: sanitizeHexColor(
        form.theme.primaryForeground,
        DEFAULT_SITE_THEME.primaryForeground
      ),
      background: sanitizeHexColor(form.theme.background, DEFAULT_SITE_THEME.background),
      foreground: sanitizeHexColor(form.theme.foreground, DEFAULT_SITE_THEME.foreground),
      font: sanitizeThemeFont(form.theme.font, DEFAULT_SITE_THEME.font),
    };

    const cleanPromo: SitePromo = {
      enabled: Boolean(form.promo.enabled),
      code: sanitizePromoCode(form.promo.code),
      discountPercent: Math.min(90, Math.max(0, Number(form.promo.discountPercent) || 0)),
      bannerText: sanitizeText(form.promo.bannerText, 200),
    };

    setSaving(true);
    storeState.updateSettings({
      siteName: cleanSiteName,
      logo: safeLogo,
      tagline: sanitizeText(form.tagline, 180),
      phone: sanitizeText(form.phone, 40),
      whatsapp: cleanWhatsapp,
      email: cleanEmail,
      address: sanitizeText(form.address, 200),
      freeShippingThreshold: threshold,
      shippingFee: fee,
      lbpRate: Math.max(1, Number(lbpRate) || 89500),
      policies: {
        about: sanitizeText(form.policies.about, 2000),
        returns: sanitizeText(form.policies.returns, 2000),
        terms: sanitizeText(form.policies.terms, 2000),
      },
      theme: cleanTheme,
      promo: cleanPromo,
    });
    setForm((prev) => ({
      ...prev,
      siteName: cleanSiteName,
      logo: safeLogo,
      whatsapp: cleanWhatsapp,
      freeShippingThreshold: threshold,
      shippingFee: fee,
      theme: cleanTheme,
      promo: cleanPromo,
    }));
    setSaving(false);
    toast.success('تم حفظ إعدادات الموقع وتحديث المتجر فوراً.');
  };

  const handleExport = () => {
    const clean = getSiteSettingsJson(useSettingsStore.getState());
    downloadSettingsJson(clean);
    toast.success('تم تنزيل ملف settings.json.');
  };

  const handleConfirmReset = () => {
    storeState.resetSiteSettings();
    const fresh = getSiteSettingsJson(useSettingsStore.getState());
    setForm(fresh);
    setResetOpen(false);
    toast.success('تمت استعادة إعدادات الموقع الافتراضية.');
  };

  const previewLogo = form.logo.trim() ? sanitizeUrl(form.logo.trim()) : '';

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            إعدادات الموقع
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            عدّل هوية المتجر، بيانات التواصل، رسوم الشحن بالدولار ($)، ونصوص السياسات لتظهر مباشرة في الموقع.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5 min-h-[40px] self-start sm:self-auto"
          onClick={handleExport}
        >
          <Download className="h-4 w-4" />
          تصدير settings.json
        </Button>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Identity */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              الهوية
            </CardTitle>
            <CardDescription>
              اسم المتجر والشعار اللذان يظهران في الشريط العلوي والتذييل وعنوان المتصفح.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="site-name" className="text-xs font-medium text-foreground">
                اسم الموقع *
              </label>
              <Input
                id="site-name"
                value={form.siteName}
                onChange={(e) => setField('siteName', e.target.value)}
                placeholder="مثال: متجرنا"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="site-tagline" className="text-xs font-medium text-foreground">
                الشعار المختصر
              </label>
              <Input
                id="site-tagline"
                value={form.tagline}
                onChange={(e) => setField('tagline', e.target.value)}
                placeholder="وجهتك الأولى للتسوق الإلكتروني"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <label htmlFor="site-logo-url" className="text-xs font-medium text-foreground">
                شعار الموقع (اختياري)
              </label>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="h-20 w-28 shrink-0 rounded-xl border border-border bg-surface p-2 flex items-center justify-center overflow-hidden">
                  {previewLogo ? (
                    <img
                      src={previewLogo}
                      alt={form.siteName || 'شعار الموقع'}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-muted-foreground text-center leading-snug">
                      لا يوجد شعار
                    </span>
                  )}
                </div>

                <div className="flex-1 w-full space-y-2">
                  <Input
                    id="site-logo-url"
                    dir="ltr"
                    value={form.logo.startsWith('data:') ? '' : form.logo}
                    onChange={(e) => setField('logo', e.target.value)}
                    placeholder="https://... أو /optimized/logo.webp"
                  />
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploading}
                      className="gap-1.5"
                      onClick={() => fileRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'جارٍ الرفع...' : 'رفع شعار'}
                    </Button>
                    {form.logo && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setField('logo', '')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Phone className="h-4 w-4 text-primary" />
              التواصل
            </CardTitle>
            <CardDescription>
              يُستخدم رقم واتساب تلقائياً لاستلام الطلبات والفواتير من السلة وصفحة الدفع.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="site-phone" className="text-xs font-medium text-foreground">
                رقم الهاتف
              </label>
              <Input
                id="site-phone"
                dir="ltr"
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
                placeholder="+966500000000"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="site-whatsapp" className="text-xs font-medium text-foreground">
                رقم واتساب (بدون +)
              </label>
              <Input
                id="site-whatsapp"
                dir="ltr"
                value={form.whatsapp}
                onChange={(e) => setField('whatsapp', e.target.value)}
                placeholder="966500000000"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="site-email" className="text-xs font-medium text-foreground">
                البريد الإلكتروني
              </label>
              <Input
                id="site-email"
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="support@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="site-address" className="text-xs font-medium text-foreground">
                العنوان
              </label>
              <Input
                id="site-address"
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                placeholder="الرياض، المملكة العربية السعودية"
              />
            </div>
          </CardContent>
        </Card>

        {/* Shipping */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" />
              الشحن
            </CardTitle>
            <CardDescription>
              تُطبَّق هذه القيم فوراً على حساب السلة وشريط الشحن المجاني والفاتورة.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="site-free-shipping" className="text-xs font-medium text-foreground">
                حد الشحن المجاني ($)
              </label>
              <Input
                id="site-free-shipping"
                dir="ltr"
                type="number"
                min={0}
                step="0.01"
                value={form.freeShippingThreshold}
                onChange={(e) =>
                  setField('freeShippingThreshold', e.target.value as unknown as number)
                }
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="site-shipping-fee" className="text-xs font-medium text-foreground">
                رسوم الشحن ($)
              </label>
              <Input
                id="site-shipping-fee"
                dir="ltr"
                type="number"
                min={0}
                step="0.01"
                value={form.shippingFee}
                onChange={(e) =>
                  setField('shippingFee', e.target.value as unknown as number)
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Currency & Exchange Rate */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Coins className="h-4 w-4 text-primary" />
              العملة وسعر الصرف (الدولار والليرة اللبنانية)
            </CardTitle>
            <CardDescription>
              العملة الأساسية لتسعير المنتجات في المتجر هي الدولار ($)، مع إمكانية تحويل وعرض الأسعار بالليرة اللبنانية (ل.ل) لزبائن المتجر.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">العملة الأساسية لتسعير المنتجات</label>
              <Input
                value="الدولار الأمريكي ($ USD) — العملة الأساسية"
                disabled
                className="bg-muted text-muted-foreground"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="site-lbp-rate" className="text-xs font-medium text-foreground">
                سعر صرف 1 دولار ($) بالليرة اللبنانية (ل.ل)
              </label>
              <Input
                id="site-lbp-rate"
                dir="ltr"
                type="number"
                min={1000}
                step={500}
                value={lbpRate}
                onChange={(e) => setLbpRate(Number(e.target.value) || 89500)}
                className="font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                مثال توضيحي: $10 = {Number(10 * (lbpRate || 89500)).toLocaleString('en-US')} ل.ل
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Promo Bar & Discount Code */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Tag className="h-4 w-4 text-primary" />
              الشريط الإعلاني وكود الخصم
            </CardTitle>
            <CardDescription>
              تحكّم في نص الشريط العلوي (شحن مجاني فوق مبلغ محدد) ورمز الخصم ونسبته المفعّلة في السلة.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.promo.enabled}
                onChange={(e) => setPromoField('enabled', e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              <span>إظهار الشريط الإعلاني أعلى المتجر</span>
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="promo-code" className="text-xs font-medium text-foreground">
                  رمز الخصم
                </label>
                <Input
                  id="promo-code"
                  dir="ltr"
                  value={form.promo.code}
                  onChange={(e) => setPromoField('code', e.target.value.toUpperCase())}
                  placeholder={DEFAULT_SITE_PROMO.code}
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="promo-discount" className="text-xs font-medium text-foreground">
                  نسبة الخصم (%)
                </label>
                <Input
                  id="promo-discount"
                  dir="ltr"
                  type="number"
                  min={0}
                  max={90}
                  step="1"
                  value={form.promo.discountPercent}
                  onChange={(e) =>
                    setPromoField('discountPercent', e.target.value as unknown as number)
                  }
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="promo-banner-text" className="text-xs font-medium text-foreground">
                  نص مخصص للشريط الإعلاني (اختياري)
                </label>
                <Input
                  id="promo-banner-text"
                  value={form.promo.bannerText}
                  onChange={(e) => setPromoField('bannerText', e.target.value)}
                  placeholder="اتركه فارغاً ليتم توليده تلقائياً من حد الشحن ورمز الخصم"
                />
                <p className="text-[11px] text-muted-foreground">
                  يمكنك استخدام{' '}
                  <span dir="ltr" className="font-mono">{'{threshold}'}</span> و{' '}
                  <span dir="ltr" className="font-mono">{'{code}'}</span> و{' '}
                  <span dir="ltr" className="font-mono">{'{discount}'}</span>{' '}
                  داخل النص المخصص أو تركه فارغاً للتنسيق التلقائي.
                </p>
              </div>
            </div>

            {form.promo.enabled && (
              <div className="rounded-lg bg-primary px-4 py-2 text-center text-xs font-medium text-primary-foreground">
                {formatPromoBannerText(form.freeShippingThreshold, form.promo)}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Policies */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              السياسات
            </CardTitle>
            <CardDescription>
              تظهر هذه النصوص للمشترين عند النقر على روابط السياسات في تذييل المتجر.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="policy-about" className="text-xs font-medium text-foreground">
                من نحن
              </label>
              <textarea
                id="policy-about"
                rows={3}
                value={form.policies.about}
                onChange={(e) => setPolicy('about', e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="policy-returns" className="text-xs font-medium text-foreground">
                سياسة الإرجاع
              </label>
              <textarea
                id="policy-returns"
                rows={3}
                value={form.policies.returns}
                onChange={(e) => setPolicy('returns', e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="policy-terms" className="text-xs font-medium text-foreground">
                الشروط والأحكام
              </label>
              <textarea
                id="policy-terms"
                rows={3}
                value={form.policies.terms}
                onChange={(e) => setPolicy('terms', e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </CardContent>
        </Card>

        {/* Theme Colors & Font */}
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Palette className="h-4 w-4 text-primary" />
              الألوان والخطوط
            </CardTitle>
            <CardDescription>
              خصّص ألوان المتجر الرئيسية وخط العرض؛ تُطبَّق التغييرات فوراً عند الحفظ.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {(
                [
                  ['primary', 'اللون الأساسي'],
                  ['primaryForeground', 'لون النص على الأساسي'],
                  ['background', 'لون الخلفية'],
                  ['foreground', 'لون النص'],
                ] as const
              ).map(([key, label]) => {
                const safeColor = sanitizeHexColor(form.theme[key], DEFAULT_SITE_THEME[key]);
                return (
                  <div key={key} className="space-y-1.5">
                    <label htmlFor={`theme-${key}`} className="text-xs font-medium text-foreground">
                      {label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        aria-label={label}
                        value={safeColor.length === 7 ? safeColor : DEFAULT_SITE_THEME[key]}
                        onChange={(e) => setThemeField(key, e.target.value)}
                        className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-background p-0.5"
                      />
                      <Input
                        id={`theme-${key}`}
                        dir="ltr"
                        value={form.theme[key]}
                        onChange={(e) => setThemeField(key, e.target.value)}
                        placeholder={DEFAULT_SITE_THEME[key]}
                        className="font-mono text-xs"
                      />
                    </div>
                  </div>
                );
              })}

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="theme-font" className="text-xs font-medium text-foreground">
                  الخط
                </label>
                <select
                  id="theme-font"
                  value={form.theme.font}
                  onChange={(e) => setThemeField('font', e.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {ALLOWED_THEME_FONTS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-muted-foreground">قوالب سريعة:</span>
              {[
                {
                  name: 'كانسو الترابي',
                  theme: {
                    primary: '#c2551a',
                    primaryForeground: '#ffffff',
                    background: '#faf9f7',
                    foreground: '#18181b',
                    font: 'IBM Plex Sans Arabic',
                  },
                },
                {
                  name: 'برتقالي متجر',
                  theme: {
                    primary: '#f97316',
                    primaryForeground: '#ffffff',
                    background: '#fafafa',
                    foreground: '#171717',
                    font: 'Cairo',
                  },
                },
                {
                  name: 'زيتوني هادئ',
                  theme: {
                    primary: '#2f6f4e',
                    primaryForeground: '#ffffff',
                    background: '#f8faf8',
                    foreground: '#14241c',
                    font: 'Tajawal',
                  },
                },
                {
                  name: 'أزرق بحري',
                  theme: {
                    primary: '#1d4ed8',
                    primaryForeground: '#ffffff',
                    background: '#f8fafc',
                    foreground: '#0f172a',
                    font: 'Almarai',
                  },
                },
              ].map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, theme: { ...preset.theme } }))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface/60 px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: preset.theme.primary }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>

            <div
              className="rounded-xl border border-border p-4 flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: sanitizeHexColor(form.theme.background, DEFAULT_SITE_THEME.background),
                color: sanitizeHexColor(form.theme.foreground, DEFAULT_SITE_THEME.foreground),
                fontFamily: `"${sanitizeThemeFont(form.theme.font, DEFAULT_SITE_THEME.font)}", system-ui, sans-serif`,
              }}
            >
              <div>
                <p className="text-sm font-bold">{form.siteName || 'كانسو'}</p>
                <p className="text-xs opacity-75">{form.tagline || 'معاينة الألوان والخط المختار'}</p>
              </div>
              <span
                className="inline-flex h-9 items-center rounded-lg px-4 text-xs font-medium"
                style={{
                  backgroundColor: sanitizeHexColor(form.theme.primary, DEFAULT_SITE_THEME.primary),
                  color: sanitizeHexColor(
                    form.theme.primaryForeground,
                    DEFAULT_SITE_THEME.primaryForeground
                  ),
                }}
              >
                إضافة إلى السلة
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving} className="gap-2 min-h-[44px]">
            <Save className="h-4 w-4" />
            {saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات الموقع'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="gap-1.5 min-h-[44px] text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw className="h-4 w-4" />
            استعادة الافتراضي
          </Button>
        </div>
      </form>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle className="font-display">استعادة إعدادات الموقع</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground leading-relaxed">
            سيتم إعادة جميع حقول هوية المتجر والتواصل والشحن والسياسات إلى القيم الافتراضية دون المساس بإعدادات Whish Money أو المنتجات.
          </p>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              إلغاء
            </Button>
            <Button variant="destructive" onClick={handleConfirmReset}>
              استعادة الافتراضي
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
