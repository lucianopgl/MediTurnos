import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, Card, TurnoStatusBadge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatArs, formatTimeShort, toLocalIsoDate } from '@/lib/scheduleUtils';
import { ESTADO_TURNO_META } from '@/styles/designTokens';
import type { TurnoResponseDTO } from '@/types/api';

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

export interface TurnosCalendarViewProps {
  turnos: TurnoResponseDTO[];
  getServiceName: (turno: TurnoResponseDTO) => string;
  getSubtitle: (turno: TurnoResponseDTO) => string;
  renderActions?: (turno: TurnoResponseDTO) => ReactNode;
  loading?: boolean;
  className?: string;
}

function toLocalIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatMonthTitle(month: Date): string {
  const formatted = new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric',
  }).format(month);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatReadableDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  const formatted = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function getDotClass(estado: TurnoResponseDTO['estado']): string {
  return ESTADO_TURNO_META.find((m) => m.estado === estado)?.dotClass ?? 'bg-muted';
}

function pickInitialDate(turnos: TurnoResponseDTO[], todayIso: string): string {
  const activeUpcoming = [...turnos]
    .filter(
      (t) =>
        t.fecha >= todayIso &&
        (t.estado === 'CONFIRMADO' ||
          t.estado === 'RESERVADO' ||
          t.estado === 'PENDIENTE_REPROGRAMACION'),
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (activeUpcoming.length > 0) return activeUpcoming[0].fecha;

  const anyUpcoming = [...turnos]
    .filter((t) => t.fecha >= todayIso)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (anyUpcoming.length > 0) return anyUpcoming[0].fecha;

  if (turnos.length > 0) {
    return [...turnos].sort((a, b) => b.fecha.localeCompare(a.fecha))[0].fecha;
  }
  return todayIso;
}

export function TurnosCalendarView({
  turnos,
  getServiceName,
  getSubtitle,
  renderActions,
  loading = false,
  className,
}: TurnosCalendarViewProps) {
  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const suggestedDate = useMemo(() => pickInitialDate(turnos, todayIso), [turnos, todayIso]);

  const [hasInteracted, setHasInteracted] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => suggestedDate);
  const [month, setMonth] = useState<Date>(() => {
    const base = new Date(`${suggestedDate}T12:00:00`);
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    if (!loading && !hasInteracted) {
      setSelectedDate(suggestedDate);
      const base = new Date(`${suggestedDate}T12:00:00`);
      setMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    }
  }, [loading, hasInteracted, suggestedDate]);

  const turnosByDate = useMemo(() => {
    const map = new Map<string, TurnoResponseDTO[]>();
    for (const turno of turnos) {
      const existing = map.get(turno.fecha) ?? [];
      existing.push(turno);
      map.set(turno.fecha, existing);
    }
    for (const [key, list] of map.entries()) {
      map.set(
        key,
        [...list].sort((a, b) => a.horaInicio.localeCompare(b.horaInicio)),
      );
    }
    return map;
  }, [turnos]);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1);
  const leadingEmptyDays = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: Array<{ day: number; iso: string } | null> = [];
  for (let i = 0; i < leadingEmptyDays; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, iso: toLocalIso(year, monthIndex, day) });
  }

  const dayTurnos = turnosByDate.get(selectedDate) ?? [];

  if (loading) {
    return (
      <Card>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-lg bg-surface-card lg:col-span-6" />
          <div className="h-72 animate-pulse rounded-lg bg-surface-card lg:col-span-6" />
        </div>
      </Card>
    );
  }

  return (
    <Card variant="elevated" padding="none" className={cn('overflow-hidden', className)}>
      <div className="grid grid-cols-1 divide-y divide-hairline lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Columna izquierda: calendario mensual */}
        <div className="space-y-4 p-4 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-title-md text-ink">{formatMonthTitle(month)}</h3>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setHasInteracted(true);
                  const now = new Date();
                  setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(todayIso);
                }}
              >
                Hoy
              </Button>
              <Button
                variant="icon"
                aria-label="Mes anterior"
                onClick={() => {
                  setHasInteracted(true);
                  setMonth(new Date(year, monthIndex - 1, 1));
                }}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                variant="icon"
                aria-label="Mes siguiente"
                onClick={() => {
                  setHasInteracted(true);
                  setMonth(new Date(year, monthIndex + 1, 1));
                }}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_LABELS.map((label) => (
              <div key={label} className="text-caption py-1.5 text-muted">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Calendario de mis turnos">
            {cells.map((cell, idx) => {
              if (!cell) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="aspect-square w-full max-w-11 justify-self-center"
                    aria-hidden="true"
                  />
                );
              }
              const items = turnosByDate.get(cell.iso) ?? [];
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;

              return (
                <div key={cell.iso} className="flex items-center justify-center">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${cell.iso} (${items.length} turnos)`}
                    onClick={() => {
                      setHasInteracted(true);
                      setSelectedDate(cell.iso);
                    }}
                    className={cn(
                      'relative flex aspect-square min-h-10 w-full max-w-11 flex-col items-center justify-center rounded-md transition-colors duration-150',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                      isSelected
                        ? 'bg-brand-accent text-on-primary'
                        : isToday
                          ? 'border border-brand-accent-border bg-brand-accent-soft text-brand-accent'
                          : items.length > 0
                            ? 'border border-hairline bg-canvas text-ink hover:border-brand-accent/60'
                            : 'border border-transparent bg-canvas text-body hover:border-hairline',
                    )}
                  >
                    <span className="font-mono-tabular leading-none">{cell.day}</span>
                    {items.length > 0 && (
                      <span className="mt-1 flex items-center gap-0.5" aria-hidden="true">
                        {items.slice(0, 3).map((t) => (
                          <span
                            key={t.id}
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              isSelected ? 'bg-on-primary' : getDotClass(t.estado),
                            )}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-hairline-soft pt-3 text-caption text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              Confirmado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
              Pendiente de pago
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-info" aria-hidden="true" />
              Reprogramar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-muted" aria-hidden="true" />
              Cancelado
            </span>
          </div>
        </div>

        {/* Columna derecha: turnos del día seleccionado */}
        <div className="space-y-4 bg-surface-soft/50 p-4 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
              <h3 className="truncate text-title-sm text-ink">
                {formatReadableDate(selectedDate)}
              </h3>
            </div>
            <span className="font-mono-tabular shrink-0 text-caption text-muted">
              {dayTurnos.length} {dayTurnos.length === 1 ? 'turno' : 'turnos'}
            </span>
          </div>

          {dayTurnos.length === 0 ? (
            <div className="rounded-lg border border-hairline bg-canvas px-5 py-10 text-center">
              <div className="text-title-sm text-ink">Sin turnos para este día</div>
              <p className="text-body-sm mt-1 text-muted">
                Seleccioná una fecha marcada con punto de color para ver el detalle y gestionar tu
                cita.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dayTurnos.map((turno) => (
                <div
                  key={turno.id}
                  className="space-y-3 rounded-lg border border-hairline bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                      <span className="font-mono-tabular text-ink">
                        {formatTimeShort(turno.horaInicio)} – {formatTimeShort(turno.horaFin)} hs
                      </span>
                    </div>
                    <TurnoStatusBadge estado={turno.estado} />
                  </div>

                  <div>
                    <div className="text-title-sm text-ink">{getServiceName(turno)}</div>
                    <div className="text-body-sm text-muted">{getSubtitle(turno)}</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline-soft pt-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-ink">
                        {formatArs(turno.costoAcordado)}
                      </span>
                      <span className="text-caption text-muted">
                        · {turno.pagado ? 'Abonado' : 'Pendiente de pago'}
                      </span>
                    </div>
                    {renderActions && (
                      <div className="flex flex-wrap items-center gap-2">
                        {renderActions(turno)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
