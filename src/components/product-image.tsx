import { useState } from 'react';
import { Package } from 'lucide-react';
import { cn, sanitizeUrl } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}

export function ProductImage({
  src,
  alt,
  className,
  imgClassName,
  priority = false,
}: ProductImageProps) {
  const safeSrc = sanitizeUrl(src);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(!safeSrc);

  return (
    <div className={cn('relative overflow-hidden bg-surface', className)}>
      {!loaded && !failed && (
        <Skeleton className="absolute inset-0 h-full w-full rounded-none" />
      )}

      {failed ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface px-4 text-center text-muted-foreground"
          role="img"
          aria-label={alt}
        >
          <Package className="h-7 w-7 opacity-60" strokeWidth={1.5} />
          <span className="max-w-[180px] truncate text-xs">{alt}</span>
        </div>
      ) : (
        <img
          src={safeSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'h-full w-full object-cover transition-opacity duration-300',
            loaded ? 'opacity-100' : 'opacity-0',
            imgClassName
          )}
        />
      )}
    </div>
  );
}
