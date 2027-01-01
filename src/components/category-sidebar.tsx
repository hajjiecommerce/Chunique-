import { useState } from 'react';
import { Menu, ChevronLeft } from 'lucide-react';
import { getVisibleSortedCategories, useCatalogStore } from '@/lib/catalog-store';
import { ADMIN_ENABLED } from '@/lib/admin-route';
import type { AppRoute } from '@/types';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface CategorySidebarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function CategorySidebar({
  route,
  onNavigate,
}: CategorySidebarProps) {
  const [open, setOpen] = useState(false);
  const categories = useCatalogStore((s) => s.categories);
  const visibleCategories = getVisibleSortedCategories(categories);

  const handleSelect = (next: AppRoute) => {
    setOpen(false);
    onNavigate(next);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden shrink-0"
          aria-label="القائمة والتصنيفات"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>

      <SheetContent side="right" className="w-72 p-0 flex flex-col">
        <SheetHeader className="p-4 border-b border-border text-right">
          <div className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}site-icon.jpg`}
              alt="شعار الموقع"
              className="h-8 w-8 rounded-lg object-contain shrink-0 border border-border/80 bg-white p-0.5 shadow-xs"
            />
            <SheetTitle className="text-base font-bold">التصنيفات</SheetTitle>
          </div>
        </SheetHeader>

        <nav aria-label="تصنيفات الجوال" className="flex-1 overflow-y-auto p-4 space-y-1 text-right">
          {visibleCategories.map((c) => {
            const isActive =
              (c.slug === 'all' && route.view === 'home') ||
              (route.view === 'category' && route.slug === c.slug);

            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  handleSelect(
                    c.slug === 'all'
                      ? { view: 'home' }
                      : { view: 'category', slug: c.slug }
                  )
                }
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm transition-colors',
                  isActive
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-foreground hover:bg-surface'
                )}
              >
                <span>{c.name === 'الكل' ? 'الرئيسية — كل المنتجات' : c.name}</span>
                <ChevronLeft className="h-4 w-4 shrink-0 opacity-60" />
              </button>
            );
          })}

          {import.meta.env.VITE_STORE_ONLY !== 'true' ? (
            <>
              <Separator className="my-3" />

              <button
                type="button"
                onClick={() => handleSelect({ view: 'admin', section: 'overview' })}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm transition-colors',
                  route.view === 'admin'
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-foreground hover:bg-surface'
                )}
              >
                <span>لوحة التحكم</span>
                <ChevronLeft className="h-4 w-4 shrink-0 opacity-60" />
              </button>
            </>
          ) : null}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
