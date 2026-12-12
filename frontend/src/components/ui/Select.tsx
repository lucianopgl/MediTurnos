import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  success?: string;
  options?: SelectOption[];
  placeholder?: string;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    id,
    label,
    helperText,
    error,
    success,
    options,
    placeholder,
    containerClassName,
    className,
    required,
    children,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const feedbackMessage = error ?? success ?? helperText;
  const feedbackId = feedbackMessage ? `${selectId}-feedback` : undefined;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label htmlFor={selectId} className="block text-body-sm font-medium text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-error" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={feedbackId}
          className={cn(
            'h-11 sm:h-10 w-full truncate appearance-none rounded-md border bg-canvas pl-3.5 pr-10 text-base sm:text-body-sm text-ink',
            'transition-colors duration-150 focus:outline-none',
            'disabled:cursor-not-allowed disabled:bg-surface-card disabled:text-muted-soft',
            error
              ? 'border-error focus:border-error focus:ring-2 focus:ring-error-soft'
              : success
                ? 'border-success focus:border-success focus:ring-2 focus:ring-success-soft'
                : 'border-hairline focus:border-brand-accent focus:ring-2 focus:ring-brand-accent-soft',
            className,
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
      </div>
      {feedbackMessage && (
        <p
          id={feedbackId}
          className={cn(
            'text-caption',
            error ? 'text-error-ink' : success ? 'text-success-ink' : 'text-muted',
          )}
        >
          {feedbackMessage}
        </p>
      )}
    </div>
  );
});
