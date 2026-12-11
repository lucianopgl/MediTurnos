import { cn } from '@/lib/cn';
import { ESTADO_TURNO_META, type EstadoTurno } from '@/styles/designTokens';

export interface TurnoStatusBadgeProps {
  estado: EstadoTurno;
  showDot?: boolean;
  className?: string;
}

export function TurnoStatusBadge({ estado, showDot = true, className }: TurnoStatusBadgeProps) {
  const meta =
    ESTADO_TURNO_META.find((item) => item.estado === estado) ?? ESTADO_TURNO_META[0];

  return (
    <span
      className={cn(
        'text-caption inline-flex items-center gap-1.5 rounded-pill px-3 py-1 whitespace-nowrap',
        meta.badgeClass,
        className,
      )}
    >
      {showDot && (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', meta.dotClass)} aria-hidden="true" />
      )}
      {meta.label}
    </span>
  );
}
