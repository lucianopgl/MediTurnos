import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type AlertBannerVariant = 'info' | 'warning' | 'error' | 'success';

export interface AlertBannerProps {
  variant: AlertBannerVariant;
  title?: string;
  children: ReactNode;
  correlationId?: string;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const VARIANT_CLASSES: Record<AlertBannerVariant, string> = {
  info: 'bg-info-soft text-info-ink border border-info',
  warning: 'bg-warning-soft text-warning-ink border border-warning',
  error: 'bg-error-soft text-error-ink border border-error',
  success: 'bg-success-soft text-success-ink border border-success',
};

const VARIANT_ICONS: Record<AlertBannerVariant, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  error: AlertCircle,
  success: CheckCircle2,
};

export function AlertBanner({
  variant,
  title,
  children,
  correlationId,
  action,
  onDismiss,
  className,
}: AlertBannerProps) {
  const Icon = VARIANT_ICONS[variant];
  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={cn('rounded-lg p-4 text-body-sm', VARIANT_CLASSES[variant], className)}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          {title && <div className="font-semibold">{title}</div>}
          <div>{children}</div>
          {correlationId && (
            <div className="pt-1">
              <code className="text-code text-xs opacity-90">
                X-Correlation-Id: {correlationId}
              </code>
            </div>
          )}
          {action && <div className="pt-2">{action}</div>}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar alerta"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-75 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
