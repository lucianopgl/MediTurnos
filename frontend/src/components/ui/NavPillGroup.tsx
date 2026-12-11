import { cn } from '@/lib/cn';

export interface NavPillItem<T extends string> {
  id: T;
  label: string;
  count?: number;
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
        'inline-flex flex-wrap items-center gap-1 rounded-pill border border-hairline-soft bg-surface-soft p-1.5',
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
              'inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-body-sm font-medium transition-all duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
              'disabled:cursor-not-allowed disabled:opacity-50',
              isActive
                ? 'bg-canvas text-ink shadow-subtle'
                : 'bg-transparent text-muted hover:text-ink',
            )}
          >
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
