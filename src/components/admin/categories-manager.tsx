import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  FolderTree,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Category } from '@/types';
import { sortCategories, useCatalogStore, type CategoryInput } from '@/lib/catalog-store';
import { cn, sanitizeText, sanitizeUrl } from '@/lib/utils';
import { resizeImageToDataUrl } from '@/components/admin/image-upload-utils';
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

const EMPTY_CATEGORY: CategoryInput = {
  name: '',
  slug: '',
  description: '',
  image: '',
  order: 1,
  visible: true,
};

export function CategoriesManager() {
  const categories = useCatalogStore((s) => s.categories);
  const products = useCatalogStore((s) => s.products);
  const addCategory = useCatalogStore((s) => s.addCategory);
  const updateCategory = useCatalogStore((s) => s.updateCategory);
  const toggleCategoryVisibility = useCatalogStore((s) => s.toggleCategoryVisibility);
  const moveCategory = useCatalogStore((s) => s.moveCategory);
  const deleteCategory = useCatalogStore((s) => s.deleteCategory);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryInput>(EMPTY_CATEGORY);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const orderedCategories = useMemo(() => sortCategories(categories), [categories]);

  const getProductCount = (slug: string) =>
    slug === 'all' ? products.length : products.filter((p) => p.category === slug).length;

  const openCreate = () => {
    const nextOrder = orderedCategories.reduce(
      (max, c, idx) => Math.max(max, typeof c.order === 'number' ? c.order : idx),
      0
    ) + 1;
    setEditingId(null);
    setForm({ ...EMPTY_CATEGORY, order: nextOrder, visible: true });
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (c: Category, index: number) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      image: c.image ?? '',
      order: typeof c.order === 'number' ? c.order : index,
      visible: c.visible !== false,
    });
    setError(null);
    setDialogOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 700, 0.82);
      setForm((prev) => ({ ...prev, image: dataUrl }));
      toast.success('تم رفع صورة التصنيف.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر رفع الصورة.';
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(form.name, 80);
    if (!cleanName) {
      setError('اسم التصنيف مطلوب.');
      return;
    }
    const safeImage = form.image?.trim() ? sanitizeUrl(form.image.trim()) : '';
    if (form.image?.trim() && !safeImage) {
      setError('رابط الصورة غير صالح. استخدم رابط https أو ارفع صورة محلية.');
      return;
    }

    const rawSlug = sanitizeText(form.slug || cleanName, 60)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (rawSlug && categories.some((c) => c.slug === rawSlug && c.id !== editingId)) {
      setError('المعرّف (slug) مستخدم مسبقاً.');
      return;
    }

    const safeOrder =
      form.order !== undefined && Number.isFinite(Number(form.order))
        ? Math.max(0, Math.floor(Number(form.order)))
        : 0;

    const payload: CategoryInput = {
      name: cleanName,
      slug: rawSlug || cleanName,
      description: sanitizeText(form.description ?? '', 240),
      image: safeImage,
      order: safeOrder,
      visible: form.slug === 'all' ? true : form.visible !== false,
    };

    if (editingId) {
      updateCategory(editingId, payload);
      toast.success('تم تحديث التصنيف بنجاح.');
    } else {
      addCategory(payload);
      toast.success('تمت إضافة التصنيف الجديد.');
    }
    setDialogOpen(false);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const res = deleteCategory(pendingDelete.id);
    if (!res.ok) {
      toast.error(res.message ?? 'لا يمكن حذف هذا التصنيف.');
      setPendingDelete(null);
      return;
    }
    toast.success(`تم حذف تصنيف "${pendingDelete.name}".`);
    setPendingDelete(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            إدارة التصنيفات
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            تنظيم أقسام المتجر، التحكم بترتيب ظهورها، وإخفائها أو إظهارها للزوار.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-1.5 min-h-[40px] self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          إضافة تصنيف
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {orderedCategories.map((cat, index) => {
          const isAll = cat.slug === 'all';
          const isVisible = cat.visible !== false;
          const count = getProductCount(cat.slug);
          const canMoveUp = !isAll && index > 1;
          const canMoveDown = !isAll && index < orderedCategories.length - 1;
          const displayOrder = typeof cat.order === 'number' ? cat.order : index;

          return (
            <Card
              key={cat.id}
              className={cn(
                'border bg-card overflow-hidden flex flex-col transition-opacity',
                !isVisible && 'opacity-70'
              )}
            >
              <div className="aspect-[16/9] bg-muted relative overflow-hidden">
                {cat.image ? (
                  <ProductImage
                    src={cat.image}
                    alt={cat.name}
                    className="h-full w-full"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                    <FolderTree className="h-10 w-10" />
                  </div>
                )}
              </div>
              <CardContent className="p-4 flex flex-1 flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-foreground truncate">
                      {cat.name}
                    </h2>
                    <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                      {count} منتج
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span dir="ltr" className="font-mono truncate">
                      /{cat.slug}
                    </span>
                    <span className="tabular-nums shrink-0">
                      الترتيب: {displayOrder} · {isVisible ? 'ظاهر' : 'مخفي'}
                    </span>
                  </div>
                  {cat.description && (
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                      {cat.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 pt-2 border-t border-border/60">
                  {!isAll ? (
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={!canMoveUp}
                        aria-label={`تحريك ${cat.name} للأعلى`}
                        onClick={() => moveCategory(cat.id, 'up')}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={!canMoveDown}
                        aria-label={`تحريك ${cat.name} للأسفل`}
                        onClick={() => moveCategory(cat.id, 'down')}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={isVisible ? `إخفاء ${cat.name}` : `إظهار ${cat.name}`}
                        title={isVisible ? 'إخفاء من المتجر' : 'إظهار في المتجر'}
                        onClick={() => {
                          toggleCategoryVisibility(cat.id);
                          toast.success(
                            isVisible
                              ? `تم إخفاء "${cat.name}" من المتجر.`
                              : `تم إظهار "${cat.name}" في المتجر.`
                          );
                        }}
                      >
                        {isVisible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-muted-foreground px-1">أساسي</span>
                  )}

                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 h-8 px-2.5"
                      onClick={() => openEdit(cat, index)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </Button>
                    {!isAll && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 h-8 px-2.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setPendingDelete(cat)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader className="text-right">
            <DialogTitle className="font-display text-lg">
              {editingId ? 'تعديل التصنيف' : 'إضافة تصنيف جديد'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">اسم التصنيف *</label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="مثال: إكسسوارات"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">المعرّف (Slug)</label>
                <Input
                  dir="ltr"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="accessories"
                  disabled={editingId !== null && form.slug === 'all'}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">ترتيب العرض (Order)</label>
                <Input
                  dir="ltr"
                  type="number"
                  min={0}
                  value={form.order ?? 0}
                  onChange={(e) =>
                    setForm({ ...form, order: e.target.value as unknown as number })
                  }
                  disabled={editingId !== null && form.slug === 'all'}
                />
              </div>
            </div>

            {form.slug !== 'all' && (
              <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.visible !== false}
                  onChange={(e) => setForm({ ...form, visible: e.target.checked })}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>إظهار التصنيف في المتجر (Visible)</span>
              </label>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">الوصف (اختياري)</label>
              <Input
                value={form.description ?? ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="وصف قصير للتصنيف"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">صورة التصنيف (اختياري)</label>
              <Input
                dir="ltr"
                value={form.image?.startsWith('data:') ? '' : (form.image ?? '')}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                placeholder="https://... أو /src/assets/images/..."
              />
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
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
                  {uploading ? 'جارٍ الرفع...' : 'رفع صورة'}
                </Button>
                {form.image && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm({ ...form, image: '' })}
                  >
                    إزالة
                  </Button>
                )}
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit">{editingId ? 'حفظ التعديلات' : 'إضافة التصنيف'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-right">
            <DialogTitle className="font-display">تأكيد حذف التصنيف</DialogTitle>
          </DialogHeader>
          {pendingDelete && getProductCount(pendingDelete.slug) > 0 ? (
            <>
              <p className="text-sm text-muted-foreground leading-relaxed">
                لا يمكن حذف تصنيف{' '}
                <strong className="text-foreground">{pendingDelete.name}</strong>{' '}
                لأنه يحتوي على {getProductCount(pendingDelete.slug)} منتجات. انقل المنتجات أو احذفها أولاً.
              </p>
              <DialogFooter className="gap-2 pt-2">
                <Button onClick={() => setPendingDelete(null)}>حسناً</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground leading-relaxed">
                هل تريد حذف تصنيف{' '}
                <strong className="text-foreground">{pendingDelete?.name}</strong>؟
              </p>
              <DialogFooter className="gap-2 pt-2">
                <Button variant="outline" onClick={() => setPendingDelete(null)}>
                  إلغاء
                </Button>
                <Button variant="destructive" onClick={confirmDelete}>
                  حذف
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
