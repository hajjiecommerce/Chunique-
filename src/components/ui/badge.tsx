import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center whitespace-nowrap text-xs font-medium tracking-tight transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground rounded-md px-2 py-0.5',
        secondary: 'bg-surface text-surface-foreground rounded-md px-2 py-0.5',
        outline: 'border border-border text-muted-foreground rounded-md px-2 py-0.5',
        subtle: 'text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'subtle',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
