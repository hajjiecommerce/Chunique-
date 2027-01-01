import { Toaster as SonnerToaster } from 'sonner';
import { useCartStore } from '@/lib/cart-store';

export function Toaster() {
  const theme = useCartStore((s) => s.theme);

  return (
    <SonnerToaster
      theme={theme}
      dir="rtl"
      position="top-center"
      toastOptions={{
        className:
          'border border-border bg-card text-foreground shadow-lg font-sans text-sm rounded-xl text-right',
        descriptionClassName: 'text-muted-foreground text-xs',
      }}
    />
  );
}
