import { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, WifiOff, Check } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { toast } from 'sonner';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function PWARegister() {
  const isOnline = useOnlineStatus();
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          toast.success('التطبيق جاهز للعمل دون اتصال', {
            description: 'تم حفظ المنتجات والصفحات محلياً على جهازك.',
          });
        },
        onNeedRefresh() {
          toast('تحديث جديد متوفر', {
            description: 'أعد تحميل الصفحة للحصول على أحدث نسخة.',
          });
        },
      });
    } catch {
      // Service worker registration may be restricted inside some sandboxed frames
    }
  }, []);

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
    } else if (wasOffline) {
      setWasOffline(false);
      toast.success('تمت استعادة الاتصال', {
        description: 'أنت متصل بالإنترنت الآن.',
      });
    }
  }, [isOnline, wasOffline]);

  return null;
}

interface PWAInstallButtonProps {
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
  className?: string;
}

export function PWAInstallButton({
  variant = 'outline',
  size = 'sm',
  className,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground',
          className
        )}
      >
        <Check className="h-3.5 w-3.5 text-primary" />
        مثبّت
      </span>
    );
  }

  if (isInstallable) {
    return (
      <Button
        variant={variant}
        size={size}
        className={cn('whitespace-nowrap shrink-0', className)}
        onClick={async () => {
          const accepted = await install();
          if (accepted) {
            toast.success('تم تثبيت متجر كانسو', {
              description: 'يمكنك فتحه مباشرة من الشاشة الرئيسية.',
            });
          }
        }}
      >
        <Download className="h-3.5 w-3.5" />
        تثبيت التطبيق
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant={variant}
          size={size}
          className={cn('whitespace-nowrap shrink-0', className)}
          onClick={() => setShowIOSGuide(true)}
        >
          <Download className="h-3.5 w-3.5" />
          تثبيت التطبيق
        </Button>

        <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
          <DialogContent className="max-w-sm">
            <DialogHeader className="text-right">
              <DialogTitle>التثبيت على iPhone أو iPad</DialogTitle>
              <DialogDescription>
                أضف متجر كانسو إلى شاشتك الرئيسية لفتح أسرع وتصفح دون اتصال.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-4 text-sm text-foreground">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-foreground">
                  <Share className="h-4 w-4" />
                </span>
                <p className="leading-relaxed">
                  اضغط على زر <strong className="font-semibold">المشاركة</strong> في شريط Safari.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-foreground">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <p className="leading-relaxed">
                  مرّر للأسفل واختر <strong className="font-semibold">إضافة إلى الشاشة الرئيسية</strong>.
                </p>
              </div>
            </div>
            <Button
              className="mt-6 w-full"
              variant="secondary"
              onClick={() => setShowIOSGuide(false)}
            >
              تم
            </Button>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
}

export function OfflineIndicator({ onViewOffline }: { onViewOffline?: () => void }) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-xs text-foreground shadow-lg md:bottom-5 md:right-5 md:left-auto"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <WifiOff className="h-4 w-4 shrink-0 text-primary" />
        <span className="truncate font-medium">وضع عدم الاتصال · عرض البيانات المحفوظة</span>
      </div>
      {onViewOffline && (
        <button
          type="button"
          onClick={onViewOffline}
          className="whitespace-nowrap shrink-0 font-medium text-primary underline-offset-4 hover:underline"
        >
          التفاصيل
        </button>
      )}
    </div>
  );
}
