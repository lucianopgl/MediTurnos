import { Building2, CalendarCheck, Clock, Cpu, DoorOpen, Stethoscope } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';

export interface ResourceSummaryEquipment {
  nombre: string;
  operativo: boolean;
}

export interface ResourceSummaryCardProps {
  profesionalNombre: string;
  especialidad: string;
  servicioNombre: string;
  duracionMinutos: number;
  costo: number;
  sedeNombre: string;
  sedeDireccion?: string;
  sedeActiva?: boolean;
  consultorioNombre: string;
  consultorioOperativo?: boolean;
  equipamientos?: ResourceSummaryEquipment[];
  selectedDateLabel?: string | null;
  selectedHora?: string | null;
  sinDobleCobro?: boolean;
  className?: string;
}

function formatArsCurrency(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function ResourceSummaryCard({
  profesionalNombre,
  especialidad,
  servicioNombre,
  duracionMinutos,
  costo,
  sedeNombre,
  sedeDireccion,
  sedeActiva = true,
  consultorioNombre,
  consultorioOperativo = true,
  equipamientos = [],
  selectedDateLabel,
  selectedHora,
  sinDobleCobro = false,
  className,
}: ResourceSummaryCardProps) {
  return (
    <div className={cn('space-y-5', className)}>
      <div className="flex items-center gap-3">
        <Avatar name={profesionalNombre} size="lg" tone="accent" />
        <div className="min-w-0">
          <div className="truncate text-title-md text-ink">{profesionalNombre}</div>
          <div className="mt-0.5">
            <Badge variant="emerald">{especialidad}</Badge>
          </div>
        </div>
      </div>

      <div className="space-y-1 border-t border-hairline-soft pt-4">
        <div className="flex items-center gap-2 text-title-sm text-ink">
          <Stethoscope className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>{servicioNombre}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {duracionMinutos} min
          </span>
          <span className="font-mono-tabular text-title-sm text-ink">
            {formatArsCurrency(costo)}
          </span>
        </div>
      </div>

      <div className="space-y-3 border-t border-hairline-soft pt-4 text-body-sm">
        <div className="flex items-start gap-2.5">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-medium text-ink">
              <span>{sedeNombre}</span>
              {!sedeActiva && <Badge variant="orange">Inactiva</Badge>}
            </div>
            {sedeDireccion && <div className="text-caption text-muted">{sedeDireccion}</div>}
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <DoorOpen className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-body-sm font-medium text-ink">{consultorioNombre}</span>
              <span
                className={cn(
                  'text-caption rounded-pill px-2 py-0.5',
                  consultorioOperativo
                    ? 'bg-success-soft text-success-ink'
                    : 'bg-error-soft text-error-ink',
                )}
              >
                {consultorioOperativo ? 'Operativo' : 'Mantenimiento'}
              </span>
            </div>
            <div className="text-caption text-muted">Consultorio fijo asignado (N:1)</div>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="text-body-sm font-medium text-ink">Equipamientos requeridos (N:N)</div>
            {equipamientos.length === 0 ? (
              <div className="text-caption text-muted">No requiere equipamiento adicional</div>
            ) : (
              <ul className="space-y-1">
                {equipamientos.map((eq) => (
                  <li key={eq.nombre} className="flex items-center justify-between gap-2 text-caption">
                    <span className="truncate text-body">{eq.nombre}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-pill px-2 py-0.5',
                        eq.operativo
                          ? 'bg-success-soft text-success-ink'
                          : 'bg-error-soft text-error-ink',
                      )}
                    >
                      {eq.operativo ? 'Operativo' : 'Fuera de servicio'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {(selectedDateLabel || selectedHora) && (
        <div className="rounded-lg border border-brand-accent-border bg-brand-accent-soft px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-caption font-medium text-brand-accent">
            <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Franja seleccionada</span>
          </div>
          <div className="mt-1 font-mono-tabular text-ink">
            {selectedDateLabel ?? 'Fecha pendiente'}
            {selectedHora ? ` · ${selectedHora} hs` : ''}
          </div>
        </div>
      )}

      {sinDobleCobro && (
        <AlertBanner variant="info" title="Reprogramación prioritaria (RN-07)">
          Pago ya acreditado — Sin doble cobro. Se conserva el arancel original.
        </AlertBanner>
      )}
    </div>
  );
}
