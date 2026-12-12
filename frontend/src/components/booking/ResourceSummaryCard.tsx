import { Building2, CalendarCheck, Clock, Cpu, DoorOpen, Home, MapPin, Stethoscope } from 'lucide-react';
import { AlertBanner } from '@/components/ui/AlertBanner';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import type { ModalidadAtencion } from '@/types/api';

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
  precioLista?: number;
  porcentajeDescuento?: number;
  categoriaClienteNombre?: string | null;
  packNombre?: string | null;
  modalidad?: ModalidadAtencion;
  sedeNombre?: string | null;
  sedeDireccion?: string | null;
  sedeActiva?: boolean;
  consultorioNombre?: string | null;
  consultorioOperativo?: boolean;
  direccionDomicilio?: string | null;
  ubicacionesDisponibles?: string[];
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
  precioLista,
  porcentajeDescuento,
  categoriaClienteNombre,
  packNombre,
  modalidad,
  sedeNombre,
  sedeDireccion,
  sedeActiva = true,
  consultorioNombre,
  consultorioOperativo = true,
  direccionDomicilio,
  ubicacionesDisponibles = [],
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
          {packNombre ? (
            <Badge variant="accent">Cubierto por {packNombre}</Badge>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {precioLista != null && precioLista > costo && (
                <span className="font-mono-tabular text-caption text-muted line-through">
                  {formatArsCurrency(precioLista)}
                </span>
              )}
              <span className="font-mono-tabular text-title-sm text-ink">
                {formatArsCurrency(costo)}
              </span>
              {porcentajeDescuento != null && porcentajeDescuento > 0 && categoriaClienteNombre && (
                <Badge variant="accent">
                  {categoriaClienteNombre} −{porcentajeDescuento}%
                </Badge>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t border-hairline-soft pt-4 text-body-sm">
        {modalidad === 'DOMICILIO' ? (
          <div className="flex items-start gap-2.5">
            <Home className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <Badge variant="accent">Atención a domicilio</Badge>
              <div className="text-caption text-muted">
                {direccionDomicilio || 'Vas a indicar la dirección de visita al confirmar el turno.'}
              </div>
            </div>
          </div>
        ) : sedeNombre ? (
          <>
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

            {consultorioNombre && (
              <div className="flex items-start gap-2.5">
                <DoorOpen className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body-sm font-medium text-ink">{consultorioNombre}</span>
                    {!consultorioOperativo && (
                      <span className="text-caption rounded-pill bg-error-soft px-2 py-0.5 text-error-ink">
                        En mantenimiento
                      </span>
                    )}
                  </div>
                  <div className="text-caption text-muted">Consultorio asignado</div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 space-y-1.5">
              <div className="text-body-sm font-medium text-ink">Ubicaciones de atención</div>
              {ubicacionesDisponibles.length > 0 ? (
                <ul className="space-y-1 text-caption text-muted">
                  {ubicacionesDisponibles.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <div className="text-caption text-muted">
                  Elegí un día y horario para ver la sede o modalidad asignada.
                </div>
              )}
            </div>
          </div>
        )}

        {equipamientos.length > 0 && (
          <div className="flex items-start gap-2.5">
            <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-body-sm font-medium text-ink">Equipamiento incluido</div>
              <ul className="space-y-1">
                {equipamientos.map((eq) => (
                  <li key={eq.nombre} className="flex items-center justify-between gap-2 text-caption">
                    <span className="truncate text-body">{eq.nombre}</span>
                    {!eq.operativo && (
                      <span className="shrink-0 rounded-pill bg-error-soft px-2 py-0.5 text-error-ink">
                        Fuera de servicio
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {(selectedDateLabel || selectedHora) && (
        <div className="rounded-lg border border-brand-accent-border bg-brand-accent-soft px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-caption font-medium text-brand-accent">
            <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Turno seleccionado</span>
          </div>
          <div className="mt-1 font-mono-tabular text-ink">
            {selectedDateLabel ?? 'Fecha pendiente'}
            {selectedHora ? ` · ${selectedHora} hs` : ''}
          </div>
        </div>
      )}

      {sinDobleCobro && (
        <AlertBanner variant="info" title="Turno ya abonado">
          Al elegir un nuevo horario no volverás a pagar.
        </AlertBanner>
      )}
    </div>
  );
}
