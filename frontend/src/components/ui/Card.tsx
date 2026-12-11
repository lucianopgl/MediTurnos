import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type CardVariant = 'default' | 'soft' | 'elevated';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'bg-canvas border border-hairline rounded-lg',
  soft: 'bg-surface-card rounded-lg',
  elevated: 'bg-canvas border border-hairline rounded-xl shadow-subtle',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
};

export function Card({
  variant = 'default',
  padding = 'md',
  title,
  subtitle,
  action,
  className,
  children,
  ...props
}: CardProps) {
  const hasHeader = Boolean(title || subtitle || action);

  return (
    <div className={cn(VARIANT_CLASSES[variant], PADDING_CLASSES[padding], className)} {...props}>
      {hasHeader && (
        <div
          className={cn(
            'flex flex-wrap items-start justify-between gap-4',
            padding === 'none' ? 'px-6 pt-6 pb-4' : 'mb-4',
          )}
        >
          <div className="min-w-0">
            {title && <h3 className="text-title-md text-ink">{title}</h3>}
            {subtitle && <p className="text-body-sm mt-1 text-muted">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
