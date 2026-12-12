import { Clock } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { ModalidadAtencion } from '@/types/api';

export type TimeSlotStatus = 'available' | 'busy' | 'blocked';

export interface TimeSlotItem {
  horaInicio: string;
  horaFin?: string;
  status: TimeSlotStatus;
  reason?: string;
  modalidad?: ModalidadAtencion;
  sedeId?: number | null;
  sedeNombre?: string | null;
  consultorioId?: number | null;
  consultorioCodigo?: string | null;
  locationTag?: string;
}

export interface TimeSlotPickerProps {
  slots: TimeSlotItem[];
  selectedHora: string | null;
  onSelectHora: (horaInicio: string) => void;
  dateLabel?: string;
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function TimeSlotPicker({
  slots,
  selectedHora,
  onSelectHora,
  dateLabel,
  loading = false,
  emptyMessage = 'No hay horarios disponibles para la fecha seleccionada.',
  className,
}: TimeSlotPickerProps) {
  return (
    <div className={cn('flex h-full flex-col justify-between gap-4', className)}>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-accent" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-title-sm text-ink">
              {dateLabel ? `Horarios · ${dateLabel}` : 'Horarios disponibles'}
            </h3>
          </div>
          {!loading && slots.length > 0 && (
            <span className="font-mono-tabular text-caption text-muted">
              {slots.filter((s) => s.status === 'available').length} libres
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`slot-skeleton-${idx}`}
                className="h-10 animate-pulse rounded-md bg-surface-card"
              />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-surface-soft px-4 py-8 text-center text-body-sm text-muted">
            {emptyMessage}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="listbox" aria-label="Franjas horarias">
            {slots.map((slot) => {
              const isSelected = slot.horaInicio === selectedHora && slot.status === 'available';
              const isBusy = slot.status === 'busy';
              const isBlocked = slot.status === 'blocked';
              const isDisabled = isBusy || isBlocked;

              return (
                <button
                  key={slot.horaInicio}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={isDisabled}
                  title={
                    isBusy
                      ? 'Horario ocupado'
                      : isBlocked
                        ? 'Horario no disponible'
                        : undefined
                  }
                  onClick={() => onSelectHora(slot.horaInicio)}
                  className={cn(
                    'flex min-h-11 sm:min-h-10 flex-col items-center justify-center rounded-md px-3.5 py-2 transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                    isSelected
                      ? 'border-[1.5px] border-brand-accent bg-brand-accent-soft text-brand-accent'
                      : isBlocked
                        ? 'cursor-not-allowed border border-hairline bg-error-soft text-error-ink'
                        : isBusy
                          ? 'cursor-not-allowed border border-hairline-soft bg-surface-card text-muted-soft'
                          : 'border border-hairline bg-canvas text-ink hover:border-brand-accent/60',
                  )}
                >
                  <span className={cn('font-mono-tabular', isBusy && 'line-through')}>
                    {slot.horaInicio}
                  </span>
                  {isBusy ? (
                    <span className="text-[11px] leading-tight">Ocupado</span>
                  ) : isBlocked ? (
                    <span className="text-[11px] leading-tight">Bloqueado</span>
                  ) : slot.locationTag ? (
                    <span
                      className={cn(
                        'max-w-full truncate text-[11px] leading-tight',
                        isSelected ? 'text-brand-accent' : 'text-muted',
                      )}
                    >
                      {slot.locationTag}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-hairline-soft pt-3 text-caption text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-hairline bg-canvas" aria-hidden="true" />
          Disponible
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-xs border border-brand-accent bg-brand-accent-soft"
            aria-hidden="true"
          />
          Seleccionado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-hairline-soft bg-surface-card" aria-hidden="true" />
          Ocupado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-hairline bg-error-soft" aria-hidden="true" />
          Bloqueado
        </span>
      </div>
    </div>
  );
}
