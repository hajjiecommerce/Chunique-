import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function ChangePasswordForm() {
  const [managedByEnv, setManagedByEnv] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmNext, setConfirmNext] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/admin/session', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { managedByEnv?: boolean } | null) => {
        if (active && data?.managedByEnv) {
          setManagedByEnv(true);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!current) {
      setError('يرجى إدخال كلمة المرور الحالية.');
      return;
    }
    if (next.trim().length < 12) {
      setError('يجب أن تكون كلمة المرور الجديدة 12 حرفاً على الأقل.');
      return;
    }
    if (next !== confirmNext) {
      setError('كلمتا المرور الجديدتان غير متطابقتين.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ current, next: next.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'تعذر تحديث كلمة المرور.');
        return;
      }
      setCurrent('');
      setNext('');
      setConfirmNext('');
      toast.success('تم تغيير كلمة المرور بنجاح', {
        description: 'تم تجديد جلستك الحالية وإبطال جميع الجلسات السابقة.',
      });
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  if (managedByEnv) {
    return (
      <Card className="border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            كلمة مرور مُدارة عبر البيئة
          </CardTitle>
          <CardDescription className="leading-relaxed">
            كلمة مرور لوحة التحكم مضبوطة حالياً عبر متغير البيئة{' '}
            <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">ADMIN_PASSWORD</code>{' '}
            في إعدادات الأسرار. لتغييرها، حدّث قيمة المتغير في لوحة الأسرار وأعد تشغيل الخادم.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="border bg-card">
      <CardHeader>
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" />
          تغيير كلمة مرور الإدارة
        </CardTitle>
        <CardDescription>
          عند تغيير كلمة المرور، تبقى جلستك الحالية فقط وتُبطل كافة الجلسات المفتوحة على الأجهزة الأخرى فوراً.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="pw-current" className="text-xs font-medium text-foreground">
              كلمة المرور الحالية
            </label>
            <div className="relative">
              <Input
                id="pw-current"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                value={current}
                onChange={(e) => {
                  setCurrent(e.target.value);
                  if (error) setError(null);
                }}
                dir="ltr"
                className="pl-10 text-left"
                required
              />
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                aria-label={showPasswords ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}
                className="absolute inset-y-0 left-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
              >
                {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pw-next" className="text-xs font-medium text-foreground">
              كلمة المرور الجديدة (12 حرفاً على الأقل)
            </label>
            <Input
              id="pw-next"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              value={next}
              onChange={(e) => {
                setNext(e.target.value);
                if (error) setError(null);
              }}
              dir="ltr"
              className="text-left"
              minLength={12}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pw-confirm" className="text-xs font-medium text-foreground">
              تأكيد كلمة المرور الجديدة
            </label>
            <Input
              id="pw-confirm"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmNext}
              onChange={(e) => {
                setConfirmNext(e.target.value);
                if (error) setError(null);
              }}
              dir="ltr"
              className="text-left"
              minLength={12}
              required
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
            >
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'جارٍ التحديث...' : 'حفظ كلمة المرور الجديدة'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
