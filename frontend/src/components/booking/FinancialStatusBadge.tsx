import { cn } from '@/lib/cn';
import type { EstadoCuotaPack, EstadoFinancieroPack } from '@/types/api';

const FINANCIERO_CONFIG: Record<
  EstadoFinancieroPack,
  { label: string; classes: string }
> = {
  AL_DIA: {
    label: 'Al día',
    classes: 'bg-success-soft text-success-ink',
  },
  ADELANTADO: {
    label: 'Adelantado',
    classes: 'bg-info-soft text-info-ink',
  },
  ATRASADO: {
    label: 'Atrasado',
    classes: 'bg-error-soft text-error-ink',
  },
};

export function FinancialStatusBadge({
  estado,
  className,
}: {
  estado: EstadoFinancieroPack;
  className?: string;
}) {
  const cfg = FINANCIERO_CONFIG[estado] ?? FINANCIERO_CONFIG.AL_DIA;
  return (
    <span
      className={cn(
        'text-caption inline-flex items-center rounded-pill px-3 py-1 whitespace-nowrap',
        cfg.classes,
        className,
      )}
    >
      {cfg.label}
    </span>
  );
}

const CUOTA_CONFIG: Record<EstadoCuotaPack, { label: string; classes: string }> = {
  PAGADA: {
    label: 'Pagada',
    classes: 'bg-success-soft text-success-ink',
  },
  PARCIAL: {
    label: 'Parcial',
    classes: 'bg-warning-soft text-warning-ink',
  },
  PENDIENTE: {
    label: 'Pendiente',
    classes: 'bg-surface-card text-muted',
  },
};

export function CuotaStatusBadge({
  estado,
  className,
}: {
  estado: EstadoCuotaPack;
  className?: string;
}) {
  const cfg = CUOTA_CONFIG[estado] ?? CUOTA_CONFIG.PENDIENTE;
  return (
    <span
      className={cn(
        'text-caption inline-flex items-center rounded-pill px-2.5 py-0.5 whitespace-nowrap',
        cfg.classes,
        className,
      )}
    >
      {cfg.label}
    </span>
  );
}
