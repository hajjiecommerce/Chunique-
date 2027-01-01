import React, { useRef, useState } from 'react';
import { Download, Copy, Upload, RotateCcw, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useCatalogStore } from '@/lib/catalog-store';
import { getSiteSettingsJson, useSettingsStore } from '@/lib/settings-store';
import { formatOrderDate } from '@/lib/utils';
import type { Category, Product, SiteSettings } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function PublishPanel() {
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const hasUnpublishedChanges = useCatalogStore((s) => s.hasUnpublishedChanges);
  const lastPublishedAt = useCatalogStore((s) => s.lastPublishedAt);
  const markPublished = useCatalogStore((s) => s.markPublished);
  const importCatalog = useCatalogStore((s) => s.importCatalog);
  const resetDefaults = useCatalogStore((s) => s.resetDefaults);
  const settingsState = useSettingsStore();
  const importSiteSettings = useSettingsStore((s) => s.importSiteSettings);
  const siteSettingsJson = getSiteSettingsJson(settingsState);

  const [resetOpen, setResetOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const handleExportProducts = () => {
    downloadJsonFile('products.json', products);
    markPublished();
    toast.success('تم تنزيل ملف products.json.');
  };

  const handleExportCategories = () => {
    downloadJsonFile('categories.json', categories);
    markPublished();
    toast.success('تم تنزيل ملف categories.json.');
  };

  const handleExportSettings = () => {
    downloadJsonFile('settings.json', siteSettingsJson);
    toast.success('تم تنزيل ملف settings.json.');
  };

  const handleExportBundle = () => {
    downloadJsonFile('kanso-catalog-backup.json', {
      categories,
      products,
      settings: siteSettingsJson,
    });
    markPublished();
    toast.success('تم تنزيل النسخة الاحتياطية الكاملة.');
  };

  const handleCopyJson = async (label: string, data: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      toast.success(`تم نسخ ${label} إلى الحافظة.`);
    } catch {
      toast.error('تعذر النسخ إلى الحافظة.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as
        | { products?: Product[]; categories?: Category[]; settings?: Partial<SiteSettings>; siteName?: string; policies?: SiteSettings['policies'] }
        | Product[]
        | Category[];

      if (Array.isArray(parsed)) {
        const looksLikeProduct = parsed.length === 0 || 'price' in parsed[0];
        const res = importCatalog(
          looksLikeProduct
            ? { products: parsed as Product[] }
            : { categories: parsed as Category[] }
        );
        if (res.ok) toast.success(res.message);
        else toast.error(res.message);
      } else if ('siteName' in parsed && !('products' in parsed) && !('categories' in parsed)) {
        const res = importSiteSettings(parsed as Partial<SiteSettings>);
        if (res.ok) toast.success(res.message);
        else toast.error(res.message);
      } else {
        const messages: string[] = [];
        if (Array.isArray(parsed.products) || Array.isArray(parsed.categories)) {
          const res = importCatalog(parsed);
          if (res.ok) messages.push(res.message);
          else toast.error(res.message);
        }
        if (parsed.settings) {
          const sRes = importSiteSettings(parsed.settings);
          if (sRes.ok) messages.push(sRes.message);
          else toast.error(sRes.message);
        }
        if (messages.length > 0) {
          toast.success(messages.join(' '));
        } else if (!parsed.settings) {
          toast.error('صيغة ملف JSON غير صالحة.');
        }
      }
    } catch {
      toast.error('تعذر قراءة الملف. تأكد أنه ملف JSON صالح.');
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = () => {
    resetDefaults();
    setResetOpen(false);
    toast.success('تمت استعادة البيانات الافتراضية للمتجر.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          النشر والتصدير
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          صدّر بيانات الكتالوج بصيغة JSON لاستبدال الملفات في مجلد{' '}
          <span dir="ltr" className="font-mono text-xs">data/</span>{' '}
          أو استورد نسخة احتياطية محفوظة.
        </p>
      </div>

      {/* Sync status card */}
      <Card className="border bg-card">
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {hasUnpublishedChanges ? (
              <AlertCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            )}
            <div>
              <h2 className="text-sm font-bold text-foreground">
                {hasUnpublishedChanges
                  ? 'توجد تعديلات محلية لم تُصدَّر بعد'
                  : 'جميع التعديلات محدّثة ومصدّرة'}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {lastPublishedAt
                  ? `آخر تصدير: ${formatOrderDate(lastPublishedAt)}`
                  : 'لم يتم تصدير نسخة بعد'}
                {' · '}
                {products.length} منتج · {categories.filter((c) => c.slug !== 'all').length} تصنيف
              </p>
            </div>
          </div>
          <Button onClick={handleExportBundle} className="gap-1.5 min-h-[40px] shrink-0">
            <Download className="h-4 w-4" />
            تصدير النسخة الكاملة
          </Button>
        </CardContent>
      </Card>

      {/* Individual JSON exports */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              <span dir="ltr" className="font-mono">products.json</span>
            </CardTitle>
            <CardDescription>
              يحتوي على {products.length} منتج بكامل الأسعار والمخزون والصور.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportProducts}>
              <Download className="h-4 w-4" />
              تنزيل الملف
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => handleCopyJson('products.json', products)}
            >
              <Copy className="h-4 w-4" />
              نسخ JSON
            </Button>
          </CardContent>
        </Card>

        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              <span dir="ltr" className="font-mono">categories.json</span>
            </CardTitle>
            <CardDescription>
              يحتوي على {categories.length} تصنيف مع الترتيب وحالة الظهور.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportCategories}>
              <Download className="h-4 w-4" />
              تنزيل الملف
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => handleCopyJson('categories.json', categories)}
            >
              <Copy className="h-4 w-4" />
              نسخ JSON
            </Button>
          </CardContent>
        </Card>

        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              <span dir="ltr" className="font-mono">settings.json</span>
            </CardTitle>
            <CardDescription>
              يحتوي على اسم الموقع والشعار والتواصل والشحن والسياسات.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportSettings}>
              <Download className="h-4 w-4" />
              تنزيل الملف
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => handleCopyJson('settings.json', siteSettingsJson)}
            >
              <Copy className="h-4 w-4" />
              نسخ JSON
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Import & Reset */}
      <Card className="border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-bold">الاستيراد والاستعادة</CardTitle>
          <CardDescription>
            يمكنك رفع ملف <span dir="ltr" className="font-mono text-xs">products.json</span> أو{' '}
            <span dir="ltr" className="font-mono text-xs">categories.json</span> أو{' '}
            <span dir="ltr" className="font-mono text-xs">settings.json</span> أو نسخة احتياطية كاملة، أو إعادة المتجر للبيانات الافتراضية.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button
            variant="outline"
            className="gap-1.5 min-h-[40px]"
            onClick={() => importRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            استيراد ملف JSON
          </Button>
          <Button
            variant="ghost"
            className="gap-1.5 min-h-[40px] text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw className="h-4 w-4" />
            استعادة البيانات الافتراضية
          </Button>
        </CardContent>
      </Card>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle className="font-display">استعادة البيانات الافتراضية</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground leading-relaxed">
            سيتم حذف جميع التعديلات المحلية على المنتجات والتصنيفات والعودة إلى الكتالوج الأصلي. هل تريد المتابعة؟
          </p>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              إلغاء
            </Button>
            <Button variant="destructive" onClick={handleReset}>
              استعادة الافتراضي
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
