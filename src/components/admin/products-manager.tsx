import React, { useMemo, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Upload, Star, X, Layers, Boxes, Check, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '@/types';
import { useCatalogStore, type ProductInput } from '@/lib/catalog-store';
import { formatPrice, sanitizeText, sanitizeUrl } from '@/lib/utils';
import { resizeImageToDataUrl } from '@/components/admin/image-upload-utils';
import { analyzeProductImageWithGemini } from '@/lib/gemini-ai';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { ProductImage } from '@/components/product-image';

const EMPTY_FORM: ProductInput = {
  name: '',
  slug: '',
  sku: '',
  category: 'electronics',
  price: 0,
  basePrice: 0,
  compareAtPrice: null,
  stockCount: 10,
  rating: 4.5,
  featured: false,
  badge: '',
  shortDescription: '',
  description: '',
  image: '',
  gallery: [],
};

export function ProductsManager() {
  const products = useCatalogStore((s) => s.products);
  const categories = useCatalogStore((s) => s.categories);
  const addProduct = useCatalogStore((s) => s.addProduct);
  const updateProduct = useCatalogStore((s) => s.updateProduct);
  const deleteProduct = useCatalogStore((s) => s.deleteProduct);

  const editableCategories = useMemo(
    () => categories.filter((c) => c.slug !== 'all'),
    [categories]
  );

  const [activeTab, setActiveTab] = useState<'catalog' | 'inventory'>('catalog');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Local state for inline inventory editing
  const [inventoryEdits, setInventoryEdits] = useState<Record<string, number>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.categoryLabel} ${p.description}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [products, query, catFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: editableCategories[0]?.slug ?? 'electronics',
    });
    setDiscountPercent(0);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      category: p.category,
      price: p.price,
      basePrice: p.basePrice ?? (p.compareAtPrice && p.compareAtPrice > p.price ? p.compareAtPrice : p.price),
      compareAtPrice: p.compareAtPrice,
      stockCount: p.stockCount,
      rating: p.rating,
      featured: Boolean(p.featured),
      badge: p.badge ?? '',
      shortDescription: p.shortDescription,
      description: p.description,
      image: p.image,
      gallery: p.gallery ?? (p.image ? [p.image] : []),
    });
    if (p.compareAtPrice && p.compareAtPrice > p.price) {
      setDiscountPercent(Math.round((1 - p.price / p.compareAtPrice) * 100));
    } else {
      setDiscountPercent(0);
    }
    setError(null);
    setDialogOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files)) {
        try {
          const dataUrl = await resizeImageToDataUrl(file);
          uploaded.push(dataUrl);
        } catch (err) {
          const message = err instanceof Error ? err.message : `تعذر رفع ${file.name}.`;
          toast.error(message);
        }
      }
      if (uploaded.length > 0) {
        setForm((prev) => {
          const merged = [...(prev.gallery ?? (prev.image ? [prev.image] : [])), ...uploaded];
          return {
            ...prev,
            image: prev.image || merged[0],
            gallery: merged,
          };
        });
        toast.success(`تم رفع ${uploaded.length} صورة وضغطها بصيغة WebP.`);
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removeGalleryImage = (url: string) => {
    setForm((prev) => {
      const nextGallery = (prev.gallery ?? []).filter((item) => item !== url);
      const nextImage = prev.image === url ? (nextGallery[0] ?? '') : prev.image;
      return { ...prev, image: nextImage, gallery: nextGallery };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(form.name, 120);
    if (!cleanName) {
      setError('اسم المنتج مطلوب.');
      return;
    }
    const priceNum = Number(form.price);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setError('يرجى إدخال سعر صحيح.');
      return;
    }
    const stockNum = Math.floor(Number(form.stockCount));
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setError('يرجى إدخال كمية مخزون صحيحة.');
      return;
    }
    const safeImage = form.image.trim() ? sanitizeUrl(form.image.trim()) : '';
    if (form.image.trim() && !safeImage) {
      setError('رابط الصورة غير صالح. استخدم رابط https أو ارفع صورة محلية.');
      return;
    }
    const rawCompare =
      form.compareAtPrice !== null && Number(form.compareAtPrice) > 0
        ? Number(form.compareAtPrice)
        : null;
    const pct = Math.min(95, Math.max(0, Number(discountPercent) || 0));
    const base = Number(rawCompare || form.basePrice || priceNum);
    const finalPrice =
      pct > 0 ? Math.round(base * (1 - pct / 100) * 100) / 100 : priceNum;
    const finalCompareAtPrice =
      pct > 0 ? base : rawCompare && rawCompare > finalPrice ? rawCompare : null;

    const rawSlug = sanitizeText(form.slug || cleanName, 120)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (rawSlug && products.some((p) => p.slug === rawSlug && p.id !== editingId)) {
      setError('الرابط (slug) مستخدم مسبقاً.');
      return;
    }

    const sanitizedGallery = (form.gallery ?? [])
      .map((u) => sanitizeUrl(u.trim()))
      .filter(Boolean);
    const primaryImage = safeImage || sanitizedGallery[0] || '';
    const finalGallery = primaryImage
      ? Array.from(new Set([primaryImage, ...sanitizedGallery]))
      : [];

    const payload: ProductInput = {
      ...form,
      name: cleanName,
      slug: rawSlug || cleanName,
      sku: sanitizeText(form.sku, 40),
      price: finalPrice,
      basePrice: pct > 0 ? base : finalPrice,
      compareAtPrice: finalCompareAtPrice,
      discountPercent: pct > 0 ? pct : undefined,
      stockCount: stockNum,
      rating: Math.min(5, Math.max(1, Number(form.rating) || 4.5)),
      badge: sanitizeText(form.badge ?? '', 30),
      shortDescription: sanitizeText(form.shortDescription, 220),
      description: sanitizeText(form.description, 1000),
      image: primaryImage,
      gallery: finalGallery.length > 0 ? finalGallery : undefined,
    };

    if (editingId) {
      updateProduct(editingId, payload);
      toast.success('تم تحديث المنتج وحفظه في المتجر.');
    } else {
      addProduct(payload);
      toast.success('تمت إضافة المنتج الجديد إلى المتجر.');
    }
    setDialogOpen(false);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteProduct(pendingDelete.id);
    toast.success(`تم حذف "${pendingDelete.name}".`);
    setPendingDelete(null);
  };

  const handleStockChange = (productId: string, val: number) => {
    const qty = Math.max(0, Math.floor(val));
    setInventoryEdits((prev) => ({ ...prev, [productId]: qty }));
  };

  const saveSingleStock = (p: Product) => {
    const newStock = inventoryEdits[p.id];
    if (newStock === undefined || newStock === p.stockCount) return;
    updateProduct(p.id, { stockCount: newStock });
    toast.success(`تم تحديث مخزون "${p.name}" إلى ${newStock} قطعة.`);
  };

  const saveAllInventory = () => {
    let count = 0;
    Object.entries(inventoryEdits).forEach(([id, qty]) => {
      const p = products.find((item) => item.id === id);
      if (p && p.stockCount !== qty) {
        updateProduct(id, { stockCount: qty });
        count++;
      }
    });
    if (count > 0) {
      toast.success(`تم حفظ تحديثات المخزون لـ ${count} منتج بنجاح.`);
      setInventoryEdits({});
    } else {
      toast.info('لا توجد تغييرات جديدة للمخزون.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            إدارة المنتجات والمخزون
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            إدارة الكتالوج وإدارة كميات المخزون مباشرة من جدول التحكم الفوري.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-lg border bg-card p-1">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'catalog'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              الكتالوج
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'inventory'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Boxes className="h-3.5 w-3.5" />
              إدارة المخزون المباشر
            </button>
          </div>

          {activeTab === 'catalog' && (
            <Button onClick={openCreate} className="gap-1.5 min-h-[40px]">
              <Plus className="h-4 w-4" />
              إضافة منتج
            </Button>
          )}

          {activeTab === 'inventory' && Object.keys(inventoryEdits).length > 0 && (
            <Button onClick={saveAllInventory} className="gap-1.5 min-h-[40px]">
              <Check className="h-4 w-4" />
              حفظ كافة تعديلات المخزون
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="border bg-card">
        <CardContent className="p-3 sm:p-4 grid gap-3 sm:grid-cols-[1fr_200px]">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالاسم أو الرمز SKU..."
              className="pr-9 h-10"
            />
          </div>
          <select
            aria-label="تصفية حسب التصنيف"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">كل التصنيفات ({products.length})</option>
            {editableCategories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Catalog Tab */}
      {activeTab === 'catalog' && (
        <>
          {filtered.length === 0 ? (
            <Card className="border bg-card">
              <CardContent className="py-14 text-center text-sm text-muted-foreground">
                لا توجد منتجات مطابقة لبحثك.
              </CardContent>
            </Card>
          ) : (
            <Card className="border bg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 text-right font-medium">المنتج</th>
                      <th className="px-4 py-3 text-right font-medium hidden md:table-cell">التصنيف</th>
                      <th className="px-4 py-3 text-right font-medium">السعر</th>
                      <th className="px-4 py-3 text-right font-medium hidden sm:table-cell">المخزون</th>
                      <th className="px-4 py-3 text-right font-medium hidden lg:table-cell">التقييم</th>
                      <th className="px-4 py-3 text-left font-medium">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filtered.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <ProductImage
                              src={p.image}
                              alt={p.imageAlt || p.name}
                              className="h-12 w-12 shrink-0 rounded-md overflow-hidden bg-muted"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-foreground truncate max-w-[220px]">
                                  {p.name}
                                </span>
                                {p.featured && (
                                  <Star className="h-3.5 w-3.5 fill-primary text-primary shrink-0" />
                                )}
                              </div>
                              <p dir="ltr" className="font-mono text-xs text-muted-foreground text-right tabular-nums">
                                {p.sku}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                          {p.categoryLabel}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col items-end sm:items-start">
                            <span dir="ltr" className="font-mono font-semibold tabular-nums text-foreground">
                              {formatPrice(p.price)}
                            </span>
                            {p.compareAtPrice && p.compareAtPrice > p.price && (
                              <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground line-through">
                                {formatPrice(p.compareAtPrice)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell whitespace-nowrap">
                          <span
                            className={
                              p.stockCount === 0
                                ? 'font-medium text-destructive'
                                : p.stockCount <= 10
                                  ? 'font-medium text-primary'
                                  : 'text-foreground'
                            }
                          >
                            {p.stockCount === 0 ? 'نفد المخزون' : `${p.stockCount} قطعة`}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell whitespace-nowrap">
                          <span dir="ltr" className="font-mono tabular-nums text-muted-foreground">
                            {p.rating.toFixed(1)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`تعديل ${p.name}`}
                              className="h-9 w-9"
                              onClick={() => openEdit(p)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`حذف ${p.name}`}
                              className="h-9 w-9 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setPendingDelete(p)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* Inventory Management Tab */}
      {activeTab === 'inventory' && (
        <Card className="border bg-card overflow-hidden">
          <div className="p-4 border-b bg-muted/20 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">جدول إدارة المخزون المباشر</h2>
              <p className="text-xs text-muted-foreground">
                قم بتعديل الكميات مباشرة في الجدول وانقر على زر الحفظ بجانب المنتج أو الحفظ الجماعي بالأعلى.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-right font-medium">المنتج والرمز SKU</th>
                  <th className="px-4 py-3 text-right font-medium">التصنيف</th>
                  <th className="px-4 py-3 text-right font-medium">السعر</th>
                  <th className="px-4 py-3 text-center font-medium">الكمية الحالية</th>
                  <th className="px-4 py-3 text-center font-medium">تعديل المخزون الفوري</th>
                  <th className="px-4 py-3 text-left font-medium">حفظ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((p) => {
                  const currentStock = inventoryEdits[p.id] !== undefined ? inventoryEdits[p.id] : p.stockCount;
                  const isModified = inventoryEdits[p.id] !== undefined && inventoryEdits[p.id] !== p.stockCount;

                  return (
                    <tr key={`inv-${p.id}`} className={isModified ? 'bg-primary/5' : 'hover:bg-muted/20 transition-colors'}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <ProductImage
                            src={p.image}
                            alt={p.imageAlt || p.name}
                            className="h-10 w-10 shrink-0 rounded-md overflow-hidden bg-muted"
                          />
                          <div className="min-w-0">
                            <span className="font-medium text-foreground truncate block max-w-[220px]">
                              {p.name}
                            </span>
                            <span dir="ltr" className="font-mono text-xs text-muted-foreground block text-right tabular-nums">
                              {p.sku}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {p.categoryLabel}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span dir="ltr" className="font-mono font-semibold tabular-nums text-foreground">
                          {formatPrice(p.price)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                            currentStock === 0
                              ? 'bg-destructive/10 text-destructive'
                              : currentStock <= 10
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                : 'bg-primary/10 text-primary'
                          }`}
                        >
                          {currentStock === 0 ? 'نفد المخزون' : `${currentStock} قطعة`}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 text-xs font-mono"
                            onClick={() => handleStockChange(p.id, currentStock - 1)}
                          >
                            -
                          </Button>
                          <Input
                            dir="ltr"
                            type="number"
                            min={0}
                            step={1}
                            value={currentStock}
                            onChange={(e) => handleStockChange(p.id, Number(e.target.value) || 0)}
                            className="h-8 w-20 text-center font-mono text-xs tabular-nums"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 text-xs font-mono"
                            onClick={() => handleStockChange(p.id, currentStock + 1)}
                          >
                            +
                          </Button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-left whitespace-nowrap">
                        <Button
                          size="sm"
                          variant={isModified ? 'default' : 'outline'}
                          className="h-8 gap-1 text-xs"
                          disabled={!isModified}
                          onClick={() => saveSingleStock(p)}
                        >
                          <Check className="h-3.5 w-3.5" />
                          حفظ
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader className="text-right">
            <DialogTitle className="font-display text-lg">
              {editingId ? 'تعديل المنتج' : 'إضافة منتج جديد'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">اسم المنتج *</label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="مثال: سماعة رأس لاسلكية"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">التصنيف *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {editableCategories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">الرابط المختصر (Slug)</label>
                <Input
                  dir="ltr"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="wireless-headphones"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">رمز المنتج (SKU)</label>
                <Input
                  dir="ltr"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="KNS-101"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">الشارة (اختياري)</label>
                <Input
                  value={form.badge ?? ''}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="جديد / الأكثر مبيعاً"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid gap-4 grid-cols-2 sm:grid-cols-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">السعر ($) *</label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">السعر قبل الخصم</label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.compareAtPrice ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        compareAtPrice: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="—"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">نسبة الخصم %</label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={0}
                    max={95}
                    step={1}
                    value={discountPercent || ''}
                    onChange={(e) =>
                      setDiscountPercent(
                        e.target.value === ''
                          ? 0
                          : Math.min(95, Math.max(0, Number(e.target.value) || 0))
                      )
                    }
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">المخزون *</label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={0}
                    step={1}
                    value={form.stockCount}
                    onChange={(e) => setForm({ ...form, stockCount: Number(e.target.value) })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">التقييم (1-5)</label>
                  <Input
                    dir="ltr"
                    type="number"
                    min={1}
                    max={5}
                    step="0.1"
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                  />
                </div>
              </div>
              {discountPercent > 0 && Number(form.compareAtPrice || form.price) > 0 && (
                <p className="text-xs text-primary">
                  السعر بعد خصم {discountPercent}%:{' '}
                  <span dir="ltr" className="font-mono font-semibold tabular-nums">
                    {formatPrice(
                      Math.round(
                        Number(form.compareAtPrice || form.price) *
                          (1 - Math.min(95, Math.max(0, discountPercent)) / 100) *
                          100
                      ) / 100
                    )}
                  </span>{' '}
                  <span className="text-muted-foreground">
                    (السعر الأصلي المحفوظ:{' '}
                    <span dir="ltr" className="font-mono tabular-nums">
                      {formatPrice(Number(form.compareAtPrice || form.price))}
                    </span>
                    )
                  </span>
                </p>
              )}
            </div>

            {/* Image URL or Multi-File Local Upload */}
            <div className="space-y-2.5">
              <label className="text-xs font-medium text-foreground">
                صور المنتج {(form.gallery?.length ?? 0) > 0 ? `(${form.gallery?.length})` : ''}
              </label>
              <div className="flex flex-col sm:flex-row gap-3 items-start">
                <ProductImage
                  src={form.image}
                  alt={form.name || 'معاينة'}
                  className="h-20 w-20 shrink-0 rounded-lg border overflow-hidden bg-muted"
                />
                <div className="flex-1 w-full space-y-2">
                  <Input
                    dir="ltr"
                    value={form.image.startsWith('data:') ? '' : form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="رابط الصورة الرئيسية https://... أو /src/assets/images/..."
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploading}
                      className="gap-1.5"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? 'جارٍ الرفع...' : 'رفع صور متعددة من الجهاز'}
                    </Button>
                    {(form.image || (form.gallery?.length ?? 0) > 0) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setForm({ ...form, image: '', gallery: [] })}
                      >
                        مسح الكل
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {(form.gallery?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {form.gallery?.map((url, idx) => {
                    const isPrimary = url === form.image;
                    return (
                      <div
                        key={`${idx}-${url.slice(0, 24)}`}
                        className={`group relative h-16 w-16 rounded-lg border overflow-hidden bg-muted ${
                          isPrimary ? 'border-primary ring-2 ring-primary/30' : 'border-border'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, image: url }))}
                          title="تعيين كصورة رئيسية"
                          className="h-full w-full block"
                        >
                          <ProductImage src={url} alt={`صورة ${idx + 1}`} className="h-full w-full" />
                        </button>
                        <button
                          type="button"
                          aria-label="إزالة الصورة"
                          onClick={() => removeGalleryImage(url)}
                          className="absolute left-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-destructive transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {form.image && (
                <div className="pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={analyzingAi}
                    className="w-full gap-2 bg-gradient-to-r from-amber-500/10 via-primary/15 to-emerald-500/10 border border-primary/30 text-foreground hover:bg-primary/20 shadow-sm"
                    onClick={async () => {
                      try {
                        setAnalyzingAi(true);
                        setError(null);
                        const result = await analyzeProductImageWithGemini(form.image);
                        setForm((prev) => ({
                          ...prev,
                          name: prev.name || result.name,
                          shortDescription: prev.shortDescription || result.shortDescription,
                          description: prev.description || result.description,
                          category: result.categorySuggestion && editableCategories.some(c => c.slug === result.categorySuggestion) ? result.categorySuggestion : prev.category,
                        }));
                        toast.success('✨ تم تحليل صورة المنتج وتوليد الوصف بنجاح بواسطة الذكاء الاصطناعي!');
                      } catch (err) {
                        const msg = err instanceof Error ? err.message : 'تعذر تحليل الصورة.';
                        setError(msg);
                        toast.error(msg);
                      } finally {
                        setAnalyzingAi(false);
                      }
                    }}
                  >
                    <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                    {analyzingAi ? 'جارٍ تحليل الصورة بالذكاء الاصطناعي...' : '✨ تحليل وتوليد الوصف والتفاصيل بالذكاء الاصطناعي'}
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">وصف مختصر</label>
              <Input
                value={form.shortDescription}
                onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                placeholder="سطر موجز يظهر أسفل العنوان"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">الوصف التفصيلي</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="تفاصيل المنتج والمزايا..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              منتج مميز (يظهر أولاً في المتجر)
            </label>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit">{editingId ? 'حفظ التعديلات' : 'إضافة المنتج'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle className="font-display">تأكيد الحذف</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground leading-relaxed">
            هل أنت متأكد من حذف المنتج{' '}
            <strong className="text-foreground">{pendingDelete?.name}</strong>؟ سيُزال فوراً من المتجر.
          </p>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              إلغاء
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              حذف نهائي
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
