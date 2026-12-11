import { Calendar, ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Avatar, Button, Card, TurnoStatusBadge } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  addDaysIso,
  formatArs,
  formatFullDateLabel,
  formatTimeShort,
  formatWeekRangeLabel,
  getMondayOfWeekIso,
  getWeekDaysIso,
  toLocalIsoDate,
} from '@/lib/scheduleUtils';
import { ESTADO_TURNO_META } from '@/styles/designTokens';
import type { TurnoResponseDTO } from '@/types/api';

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

export interface WeeklyTurnosCalendarProps {
  turnos: TurnoResponseDTO[];
  getPrimaryLabel: (turno: TurnoResponseDTO) => string;
  getSecondaryLabel: (turno: TurnoResponseDTO) => string;
  getLocationLabel?: (turno: TurnoResponseDTO) => string;
  renderDetailActions?: (turno: TurnoResponseDTO) => ReactNode;
  focusDateIso?: string;
  loading?: boolean;
  emptyDayHint?: string;
  className?: string;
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

export function WeeklyTurnosCalendar({
  turnos,
  getPrimaryLabel,
  getSecondaryLabel,
  getLocationLabel,
  renderDetailActions,
  focusDateIso,
  loading = false,
  emptyDayHint,
  className,
}: WeeklyTurnosCalendarProps) {
  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const suggestedDate = useMemo(() => pickInitialDate(turnos, todayIso), [turnos, todayIso]);
  const initialDate = focusDateIso || suggestedDate;

  const [hasInteracted, setHasInteracted] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => initialDate);
  const [weekStartIso, setWeekStartIso] = useState<string>(() => getMondayOfWeekIso(initialDate));
  const [highlightedTurnoId, setHighlightedTurnoId] = useState<number | null>(null);

  useEffect(() => {
    if (focusDateIso) {
      setSelectedDate(focusDateIso);
      setWeekStartIso(getMondayOfWeekIso(focusDateIso));
      setHighlightedTurnoId(null);
    }
  }, [focusDateIso]);

  useEffect(() => {
    if (!loading && !hasInteracted && !focusDateIso) {
      setSelectedDate(suggestedDate);
      setWeekStartIso(getMondayOfWeekIso(suggestedDate));
    }
  }, [loading, hasInteracted, focusDateIso, suggestedDate]);

  const weekDays = useMemo(() => getWeekDaysIso(weekStartIso), [weekStartIso]);

  const turnosByDate = useMemo(() => {
    const map = new Map<string, TurnoResponseDTO[]>();
    for (const turno of turnos) {
      const list = map.get(turno.fecha) ?? [];
      list.push(turno);
      map.set(turno.fecha, list);
    }
    for (const [key, list] of map.entries()) {
      map.set(
        key,
        [...list].sort((a, b) => a.horaInicio.localeCompare(b.horaInicio)),
      );
    }
    return map;
  }, [turnos]);

  const weekTotal = useMemo(
    () => weekDays.reduce((acc, dayIso) => acc + (turnosByDate.get(dayIso)?.length ?? 0), 0),
    [weekDays, turnosByDate],
  );

  const dayTurnos = turnosByDate.get(selectedDate) ?? [];

  const handleSelectDay = (dayIso: string, turnoId?: number) => {
    setHasInteracted(true);
    setSelectedDate(dayIso);
    setHighlightedTurnoId(turnoId ?? null);
  };

  const handleShiftWeek = (deltaDays: number) => {
    setHasInteracted(true);
    const nextMonday = addDaysIso(weekStartIso, deltaDays);
    setWeekStartIso(nextMonday);
    const nextDays = getWeekDaysIso(nextMonday);
    const dayWithTurnos = nextDays.find((d) => (turnosByDate.get(d)?.length ?? 0) > 0);
    setSelectedDate(dayWithTurnos ?? nextMonday);
    setHighlightedTurnoId(null);
  };

  const handleGoThisWeek = () => {
    setHasInteracted(true);
    const currentMonday = getMondayOfWeekIso(todayIso);
    setWeekStartIso(currentMonday);
    setSelectedDate(todayIso);
    setHighlightedTurnoId(null);
  };

  if (loading) {
    return (
      <Card>
        <div className="space-y-4">
          <div className="h-9 w-64 animate-pulse rounded-md bg-surface-card" />
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-7">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div key={idx} className="h-44 animate-pulse rounded-lg bg-surface-card" />
            ))}
          </div>
          <div className="h-36 animate-pulse rounded-lg bg-surface-card" />
        </div>
      </Card>
    );
  }

  return (
    <Card variant="elevated" padding="none" className={cn('overflow-hidden', className)}>
      {/* Cabecera semanal */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-title-md text-ink">{formatWeekRangeLabel(weekStartIso)}</h3>
          <span className="rounded-pill border border-hairline bg-surface-soft px-3 py-0.5 font-mono-tabular text-caption text-body">
            {weekTotal} {weekTotal === 1 ? 'turno esta semana' : 'turnos esta semana'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={handleGoThisWeek}>
            Esta semana
          </Button>
          <Button
            variant="icon"
            aria-label="Semana anterior"
            onClick={() => handleShiftWeek(-7)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="icon"
            aria-label="Semana siguiente"
            onClick={() => handleShiftWeek(7)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Vista móvil y tablet: selector compacto de 7 días */}
      <div className="grid grid-cols-7 gap-1.5 p-3 sm:p-4 lg:hidden">
        {weekDays.map((dayIso, idx) => {
          const items = turnosByDate.get(dayIso) ?? [];
          const isSelected = dayIso === selectedDate;
          const isToday = dayIso === todayIso;
          const dayNum = Number(dayIso.slice(8, 10));

          return (
            <button
              key={dayIso}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${WEEKDAY_LABELS[idx]} ${dayNum} (${items.length} turnos)`}
              onClick={() => handleSelectDay(dayIso)}
              className={cn(
                'flex min-h-14 flex-col items-center justify-center rounded-md border px-1 py-2 transition-colors duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                isSelected
                  ? 'border-brand-accent bg-brand-accent text-on-primary'
                  : isToday
                    ? 'border-brand-accent-border bg-brand-accent-soft text-brand-accent'
                    : 'border-hairline bg-canvas text-ink hover:border-brand-accent/60',
              )}
            >
              <span
                className={cn(
                  'text-[11px] font-medium uppercase tracking-wide',
                  isSelected ? 'text-on-primary/90' : 'text-muted',
                )}
              >
                {WEEKDAY_LABELS[idx]}
              </span>
              <span className="font-mono-tabular mt-0.5 text-body-sm font-semibold leading-none">
                {dayNum}
              </span>
              <div className="mt-1.5 flex h-2 items-center gap-0.5" aria-hidden="true">
                {items.slice(0, 3).map((t) => (
                  <span
                    key={t.id}
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isSelected ? 'bg-on-primary' : getDotClass(t.estado),
                    )}
                  />
                ))}
                {items.length > 3 && (
                  <span
                    className={cn(
                      'font-mono-tabular text-[10px] leading-none',
                      isSelected ? 'text-on-primary' : 'text-muted',
                    )}
                  >
                    +
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Vista escritorio (>= lg): grilla semanal de 7 columnas */}
      <div
        className="hidden divide-x divide-hairline lg:grid lg:grid-cols-7"
        role="grid"
        aria-label="Agenda semanal"
      >
        {weekDays.map((dayIso, idx) => {
          const items = turnosByDate.get(dayIso) ?? [];
          const isSelected = dayIso === selectedDate;
          const isToday = dayIso === todayIso;
          const dayNum = Number(dayIso.slice(8, 10));

          return (
            <div
              key={dayIso}
              className={cn(
                'flex min-w-0 flex-col',
                isSelected ? 'bg-brand-accent-soft/25' : 'bg-canvas',
              )}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectDay(dayIso)}
                className={cn(
                  'flex items-center justify-between border-b border-hairline px-3 py-2.5 text-left transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-accent/30',
                  isSelected
                    ? 'border-b-brand-accent-border bg-brand-accent-soft/70'
                    : 'bg-surface-soft hover:bg-surface-card/70',
                )}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-caption font-medium text-muted">
                    {WEEKDAY_LABELS[idx]}
                  </span>
                  <span
                    className={cn(
                      'font-mono-tabular inline-flex h-6 w-6 items-center justify-center rounded-full text-caption font-semibold',
                      isSelected
                        ? 'bg-brand-accent text-on-primary'
                        : isToday
                          ? 'border border-brand-accent-border bg-brand-accent-soft text-brand-accent'
                          : 'text-ink',
                    )}
                  >
                    {dayNum}
                  </span>
                </div>

                {items.length > 0 && (
                  <span
                    className={cn(
                      'font-mono-tabular rounded-pill px-1.5 py-0.5 text-[11px] leading-none',
                      isSelected
                        ? 'bg-brand-accent text-on-primary'
                        : 'bg-surface-card text-muted',
                    )}
                  >
                    {items.length}
                  </span>
                )}
              </button>

              <div className="flex max-h-80 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
                {items.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center py-8 text-center text-caption text-muted-soft">
                    Sin turnos
                  </div>
                ) : (
                  items.map((turno) => {
                    const isCardActive = highlightedTurnoId === turno.id;
                    return (
                      <button
                        key={turno.id}
                        type="button"
                        onClick={() => handleSelectDay(dayIso, turno.id)}
                        className={cn(
                          'w-full rounded-md border p-2 text-left transition-colors duration-150',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                          isCardActive
                            ? 'border-brand-accent bg-brand-accent-soft/80'
                            : 'border-hairline bg-canvas hover:border-brand-accent/60 hover:bg-surface-soft',
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn('h-2 w-2 shrink-0 rounded-full', getDotClass(turno.estado))}
                            aria-hidden="true"
                          />
                          <span className="font-mono-tabular text-[11px] font-medium text-brand-accent">
                            {formatTimeShort(turno.horaInicio)}–{formatTimeShort(turno.horaFin)}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-caption font-medium text-ink">
                          {getPrimaryLabel(turno)}
                        </div>
                        <div className="truncate text-[11px] text-muted">
                          {getSecondaryLabel(turno)}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Panel inferior: detalle del día seleccionado */}
      <div className="space-y-4 border-t border-hairline bg-surface-soft/50 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
            <h4 className="truncate text-title-sm text-ink">
              {formatFullDateLabel(selectedDate)}
            </h4>
            {selectedDate === todayIso && (
              <span className="rounded-pill border border-brand-accent-border bg-brand-accent-soft px-2.5 py-0.5 text-caption text-brand-accent">
                Hoy
              </span>
            )}
          </div>
          <span className="font-mono-tabular shrink-0 text-caption text-muted">
            {dayTurnos.length} {dayTurnos.length === 1 ? 'turno' : 'turnos'}
          </span>
        </div>

        {dayTurnos.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-canvas px-5 py-8 text-center">
            <div className="text-title-sm text-ink">Sin turnos agendados para este día</div>
            <p className="text-body-sm mt-1 text-muted">
              {emptyDayHint ??
                'Seleccioná otro día de la semana o navegá entre semanas para revisar la agenda.'}
            </p>
            {weekTotal === 0 && turnos.length > 0 && (
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setHasInteracted(true);
                    setSelectedDate(suggestedDate);
                    setWeekStartIso(getMondayOfWeekIso(suggestedDate));
                    setHighlightedTurnoId(null);
                  }}
                >
                  Ir al próximo turno agendado
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {dayTurnos.map((turno) => {
              const location = getLocationLabel ? getLocationLabel(turno) : '';
              const isHighlighted = highlightedTurnoId === turno.id;

              return (
                <div
                  key={turno.id}
                  className={cn(
                    'space-y-3 rounded-lg border bg-canvas p-4 transition-shadow duration-150',
                    isHighlighted
                      ? 'border-brand-accent-border ring-1 ring-brand-accent/25'
                      : 'border-hairline',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                      <span className="font-mono-tabular font-medium text-ink">
                        {formatTimeShort(turno.horaInicio)} – {formatTimeShort(turno.horaFin)} hs
                      </span>
                    </div>
                    <TurnoStatusBadge estado={turno.estado} />
                  </div>

                  <div className="flex items-start gap-3">
                    <Avatar name={turno.pacienteNombreCompleto} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-title-sm text-ink">
                        {getPrimaryLabel(turno)}
                      </div>
                      <div className="text-body-sm text-muted">{getSecondaryLabel(turno)}</div>
                      {location && (
                        <div className="mt-1 inline-flex items-center gap-1 text-caption text-muted">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{location}</span>
                        </div>
                      )}
                    </div>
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
                    {renderDetailActions && (
                      <div className="flex flex-wrap items-center gap-2">
                        {renderDetailActions(turno)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Leyenda de estados */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-hairline-soft bg-canvas px-4 py-3 text-caption text-muted sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
          Confirmado / Atendido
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
          <span className="h-2 w-2 rounded-full bg-error" aria-hidden="true" />
          Ausente / Tardío
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-muted" aria-hidden="true" />
          Cancelado
        </span>
      </div>
    </Card>
  );
}
