import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeVariant = 'neutral' | 'accent' | 'orange' | 'pink' | 'violet' | 'emerald';

export interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-card text-ink',
  accent: 'bg-brand-accent-soft text-brand-accent border border-brand-accent-border',
  orange: 'bg-surface-card text-ink border border-hairline',
  pink: 'bg-surface-card text-ink border border-hairline',
  violet: 'bg-surface-card text-ink border border-hairline',
  emerald: 'bg-surface-card text-ink border border-hairline',
};

const DOT_CLASSES: Partial<Record<BadgeVariant, string>> = {
  orange: 'bg-badge-orange',
  pink: 'bg-badge-pink',
  violet: 'bg-badge-violet',
  emerald: 'bg-badge-emerald',
};

export function Badge({ variant = 'neutral', className, children }: BadgeProps) {
  const dotClass = DOT_CLASSES[variant];

  return (
    <span
      className={cn(
        'text-caption inline-flex items-center gap-1.5 rounded-pill px-3 py-1 whitespace-nowrap',
        BADGE_CLASSES[variant],
        className,
      )}
    >
      {dotClass && <span className={cn('h-2 w-2 rounded-full shrink-0', dotClass)} aria-hidden="true" />}
      {children}
    </span>
  );
}
