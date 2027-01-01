import React, { useRef, useState } from 'react';
import { QrCode, Upload, Trash2, Save, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeWhatsAppNumber, useSettingsStore } from '@/lib/settings-store';
import { resizeImageToDataUrl } from '@/components/admin/image-upload-utils';
import { sanitizeText, sanitizeUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function WhishSettingsPanel() {
  const whishAccountName = useSettingsStore((s) => s.whishAccountName);
  const whishPhone = useSettingsStore((s) => s.whishPhone);
  const whishQrImage = useSettingsStore((s) => s.whishQrImage);
  const storeWhatsapp = useSettingsStore((s) => s.storeWhatsapp);
  const paymentNote = useSettingsStore((s) => s.paymentNote);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [accountName, setAccountName] = useState(whishAccountName);
  const [phone, setPhone] = useState(whishPhone);
  const [qrImage, setQrImage] = useState(whishQrImage);
  const [whatsapp, setWhatsapp] = useState(storeWhatsapp);
  const [note, setNote] = useState(paymentNote);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 700, 0.9);
      setQrImage(dataUrl);
      toast.success('تم رفع صورة باركود Whish Money.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر قراءة صورة الباركود.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const safeQr = qrImage.trim() ? sanitizeUrl(qrImage.trim()) : '';
    if (qrImage.trim() && !safeQr) {
      toast.error('رابط صورة الباركود غير صالح.');
      return;
    }
    const cleanWhatsapp = normalizeWhatsAppNumber(whatsapp);
    if (whatsapp.trim() && cleanWhatsapp.length < 8) {
      toast.error('يرجى إدخال رقم واتساب صحيح مع رمز الدولة (مثال: 96170000000).');
      return;
    }

    updateSettings({
      whishAccountName: sanitizeText(accountName, 80) || 'متجر كانسو',
      whishPhone: sanitizeText(phone, 40),
      whishQrImage: safeQr,
      storeWhatsapp: cleanWhatsapp,
      paymentNote: sanitizeText(note, 360),
    });
    toast.success('تم حفظ إعدادات الدفع عبر Whish Money وتحديث الفاتورة فوراً.');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          إعدادات الدفع (Whish Money)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          أضف باركود حسابك في Whish Money ورقم واتساب المدير لاستلام الفواتير وإيصالات التحويل وتأكيدها للمشتري.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <QrCode className="h-4 w-4 text-primary" />
              بيانات حساب Whish Money والباركود
            </CardTitle>
            <CardDescription>
              تظهر هذه البيانات للمشتري فور الضغط على «الدفع عبر Whish Money».
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">اسم الحساب في Whish Money</label>
                <Input
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="مثال: متجر كانسو"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">رقم حساب / هاتف Whish Money</label>
                <Input
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="70 000 000"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">صورة الباركود (QR Code) الخاصة بـ Whish Money</label>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="h-40 w-40 shrink-0 rounded-xl border border-border bg-white p-2 flex items-center justify-center overflow-hidden">
                  {qrImage ? (
                    <img
                      src={sanitizeUrl(qrImage)}
                      alt="باركود Whish Money"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-muted-foreground space-y-1 px-2">
                      <QrCode className="mx-auto h-8 w-8 opacity-40" />
                      <p className="text-[11px] leading-snug">لم يُرفع باركود بعد</p>
                    </div>
                  )}
                </div>

                <div className="flex-1 w-full space-y-2.5">
                  <Input
                    dir="ltr"
                    value={qrImage.startsWith('data:') ? '' : qrImage}
                    onChange={(e) => setQrImage(e.target.value)}
                    placeholder="أو الصق رابط صورة QR (https://...)"
                  />
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleQrUpload}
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
                      {uploading ? 'جارٍ الرفع...' : 'رفع صورة الباركود'}
                    </Button>
                    {qrImage && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setQrImage('')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    التقط صورة واضحة لرمز QR من داخل تطبيق Whish Money وارفعها هنا لتظهر للمشتري على الفاتورة.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-primary" />
              واتساب المدير وتعليمات الفاتورة
            </CardTitle>
            <CardDescription>
              الرقم الذي يُرسل إليه المشتري الفاتورة وإيصال الدفع، ونص التعليمات الذي يظهر أسفل الباركود.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">رقم واتساب مدير المتجر (مع رمز الدولة دون +)</label>
              <Input
                dir="ltr"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="96170000000"
              />
              <p className="text-xs text-muted-foreground">
                مثال: <span dir="ltr" className="font-mono">96170123456</span> للبنان أو{' '}
                <span dir="ltr" className="font-mono">966501234567</span> للسعودية.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">تعليمات الدفع الظاهرة في الفاتورة</label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="gap-2 min-h-[44px]">
          <Save className="h-4 w-4" />
          حفظ إعدادات الدفع
        </Button>
      </form>
    </div>
  );
}
