import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import type { AppRoute } from '@/types';
import { useSettingsStore } from '@/lib/settings-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface AdminGateProps {
  onNavigate: (route: AppRoute) => void;
  children: (props: { onLogout: () => Promise<void> }) => React.ReactNode;
}

interface SessionState {
  loading: boolean;
  authenticated: boolean;
  setupRequired: boolean;
}

export function AdminGate({ onNavigate, children }: AdminGateProps) {
  const siteName = useSettingsStore((s) => s.siteName);
  const [session, setSession] = useState<SessionState>({
    loading: true,
    authenticated: false,
    setupRequired: false,
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        setSession({ loading: false, authenticated: false, setupRequired: false });
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        setupRequired?: boolean;
      };
      setSession({
        loading: false,
        authenticated: Boolean(data.authenticated),
        setupRequired: Boolean(data.setupRequired),
      });
    } catch {
      setSession({ loading: false, authenticated: false, setupRequired: false });
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('يرجى إدخال كلمة المرور.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'كلمة المرور غير صحيحة');
        return;
      }
      setPassword('');
      setSession({ loading: false, authenticated: true, setupRequired: false });
      toast.success('تم تسجيل الدخول إلى لوحة التحكم.');
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim().length < 8) {
      setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'تعذر إعداد كلمة المرور.');
        await checkSession();
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setSession({ loading: false, authenticated: true, setupRequired: false });
      toast.success('تم حفظ كلمة مرور الإدارة وتسجيل الدخول بنجاح.');
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch {
      // ignore network failure on client logout reset
    }
    setPassword('');
    setConfirmPassword('');
    setError(null);
    await checkSession();
    toast.success('تم تسجيل الخروج من لوحة التحكم.');
  };

  if (session.loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-muted/30 px-4">
        <div className="text-center space-y-3">
          <Lock className="mx-auto h-8 w-8 text-primary animate-pulse" />
          <p className="text-sm text-muted-foreground">جارٍ التحقق من جلسة الإدارة...</p>
        </div>
      </div>
    );
  }

  if (session.authenticated) {
    return <>{children({ onLogout: handleLogout })}</>;
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-muted/30 px-4 py-10 text-right">
      <div className="w-full max-w-md space-y-4">
        <Card className="border bg-card">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {session.setupRequired ? (
                <KeyRound className="h-6 w-6" />
              ) : (
                <ShieldCheck className="h-6 w-6" />
              )}
            </div>
            <CardTitle className="font-display text-2xl font-bold">
              {session.setupRequired
                ? 'إعداد كلمة مرور لوحة التحكم'
                : `دخول لوحة تحكم ${siteName || 'كانسو'}`}
            </CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              {session.setupRequired
                ? 'أنشئ كلمة مرور أولى لحماية لوحة التحكم (أو أضف ADMIN_PASSWORD في إعدادات الأسرار).'
                : 'أدخل كلمة مرور الإدارة للمتابعة. تبقى الجلسة صالحة لمدة 12 ساعة.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form
              onSubmit={session.setupRequired ? handleSetup : handleLogin}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label htmlFor="admin-password" className="text-xs font-medium text-foreground">
                  {session.setupRequired ? 'كلمة المرور الجديدة (8 أحرف على الأقل)' : 'كلمة المرور'}
                </label>
                <div className="relative">
                  <Input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={session.setupRequired ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    dir="ltr"
                    className="pl-10 text-left"
                    autoFocus
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute inset-y-0 left-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {session.setupRequired && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-password-confirm"
                    className="text-xs font-medium text-foreground"
                  >
                    تأكيد كلمة المرور
                  </label>
                  <Input
                    id="admin-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    dir="ltr"
                    className="text-left"
                    required
                  />
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                >
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting
                  ? 'جارٍ التحقق...'
                  : session.setupRequired
                    ? 'حفظ كلمة المرور والدخول'
                    : 'تسجيل الدخول'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Button
          type="button"
          variant="ghost"
          className="w-full gap-1.5 text-muted-foreground"
          onClick={() => onNavigate({ view: 'home' })}
        >
          <ArrowRight className="h-4 w-4" />
          العودة إلى المتجر
        </Button>
      </div>
    </div>
  );
}
