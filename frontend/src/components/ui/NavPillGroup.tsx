import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface NavPillItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface NavPillGroupProps<T extends string> {
  items: Array<NavPillItem<T>>;
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  className?: string;
}

export function NavPillGroup<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className,
}: NavPillGroupProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-hairline-soft bg-surface-soft p-1.5 sm:inline-flex sm:w-auto sm:flex-wrap sm:overflow-visible sm:rounded-pill',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-2 text-body-sm font-medium transition-all duration-150 sm:min-h-9',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
              'disabled:cursor-not-allowed disabled:opacity-50',
              isActive
                ? 'bg-canvas text-ink shadow-subtle'
                : 'bg-transparent text-muted hover:text-ink',
            )}
          >
            {item.icon && (
              <span className="shrink-0" aria-hidden="true">
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'font-mono-tabular rounded-pill px-1.5 py-0.5 text-caption leading-none',
                  isActive
                    ? 'bg-brand-accent-soft text-brand-accent'
                    : 'bg-surface-card text-muted',
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
