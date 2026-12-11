import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  success?: string;
  mono?: boolean;
  leftIcon?: ReactNode;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    helperText,
    error,
    success,
    mono = false,
    leftIcon,
    containerClassName,
    className,
    required,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const feedbackMessage = error ?? success ?? helperText;
  const feedbackId = feedbackMessage ? `${inputId}-feedback` : undefined;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="block text-body-sm font-medium text-ink">
          {label}
          {required && (
            <span className="ml-0.5 text-error" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={feedbackId}
          className={cn(
            'min-h-11 sm:h-10 w-full rounded-md border bg-canvas px-3.5 text-ink placeholder:text-muted-soft',
            'transition-colors duration-150 focus:outline-none',
            'disabled:cursor-not-allowed disabled:bg-surface-card disabled:text-muted-soft',
            mono ? 'font-mono-tabular text-base sm:text-[14px]' : 'text-base sm:text-body-sm',
            leftIcon ? 'pl-10' : undefined,
            error
              ? 'border-error focus:border-error focus:ring-2 focus:ring-error-soft'
              : success
                ? 'border-success focus:border-success focus:ring-2 focus:ring-success-soft'
                : 'border-hairline focus:border-brand-accent focus:ring-2 focus:ring-brand-accent-soft',
            className,
          )}
          {...props}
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
