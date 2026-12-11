import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

export interface CalendarGridProps {
  /** Mes visible actualmente (se toma año y mes locales). */
  month: Date;
  onMonthChange: (nextMonth: Date) => void;
  /** Fecha seleccionada en formato ISO local `YYYY-MM-DD`. */
  selectedDate: string | null;
  onSelectDate: (isoDate: string) => void;
  /** Fecha actual en formato `YYYY-MM-DD`. */
  todayIso?: string;
  /** Fecha mínima habilitada en formato `YYYY-MM-DD`. */
  minDateIso?: string;
  /**
   * Días de la semana habilitados según `Date.getDay()` (`0 = Domingo` .. `6 = Sábado`).
   * Si se omite, todos los días de la semana están permitidos salvo fechas pasadas/deshabilitadas.
   */
  availableDaysOfWeek?: number[];
  /** Fechas deshabilitadas en formato `YYYY-MM-DD`. */
  disabledDates?: string[];
  /** Fechas bloqueadas por `BLOQUEOS_PROFESIONAL` (`RN-06`) en formato `YYYY-MM-DD`. */
  blockedDates?: string[];
  className?: string;
}

function toLocalIso(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function getTodayLocalIso(): string {
  const now = new Date();
  return toLocalIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatMonthTitle(month: Date): string {
  const formatted = new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric',
  }).format(month);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function CalendarGrid({
  month,
  onMonthChange,
  selectedDate,
  onSelectDate,
  todayIso,
  minDateIso,
  availableDaysOfWeek,
  disabledDates = [],
  blockedDates = [],
  className,
}: CalendarGridProps) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const resolvedToday = todayIso ?? getTodayLocalIso();
  const resolvedMin = minDateIso ?? resolvedToday;

  const firstDayOfMonth = new Date(year, monthIndex, 1);
  // Convertir Date.getDay() (0=Dom..6=Sab) a índice lunes-primero (0=Lun..6=Dom)
  const leadingEmptyDays = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const disabledSet = new Set(disabledDates);
  const blockedSet = new Set(blockedDates);
  const allowedWeekdays = availableDaysOfWeek ? new Set(availableDaysOfWeek) : null;

  const cells: Array<{ day: number; iso: string; weekday: number } | null> = [];
  for (let i = 0; i < leadingEmptyDays; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(year, monthIndex, day);
    cells.push({
      day,
      iso: toLocalIso(year, monthIndex, day),
      weekday: d.getDay(),
    });
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-title-sm text-ink">{formatMonthTitle(month)}</h3>
        <div className="flex items-center gap-1.5">
          <Button
            variant="icon"
            aria-label="Mes anterior"
            onClick={() => onMonthChange(new Date(year, monthIndex - 1, 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="icon"
            aria-label="Mes siguiente"
            onClick={() => onMonthChange(new Date(year, monthIndex + 1, 1))}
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

      <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Calendario de turnos">
        {cells.map((cell, index) => {
          if (!cell) {
            return (
              <div
                key={`empty-${index}`}
                className="aspect-square w-full max-w-10 justify-self-center sm:h-10 sm:w-10"
                aria-hidden="true"
              />
            );
          }

          const isSelected = cell.iso === selectedDate;
          const isToday = cell.iso === resolvedToday;
          const isBlocked = blockedSet.has(cell.iso);
          const isBeforeMin = cell.iso < resolvedMin;
          const isWeekdayDisallowed =
            allowedWeekdays !== null && !allowedWeekdays.has(cell.weekday);
          const isDisabled =
            isBeforeMin || isWeekdayDisallowed || disabledSet.has(cell.iso) || isBlocked;

          return (
            <div key={cell.iso} className="flex items-center justify-center">
              <button
                type="button"
                disabled={isDisabled}
                aria-pressed={isSelected}
                aria-label={`${cell.iso}${isBlocked ? ' (Agenda bloqueada)' : isToday ? ' (Hoy)' : ''}`}
                title={isBlocked ? 'Fecha con agenda bloqueada' : undefined}
                onClick={() => onSelectDate(cell.iso)}
                className={cn(
                  'font-mono-tabular flex aspect-square min-h-9 w-full max-w-10 items-center justify-center rounded-md transition-colors duration-150 sm:h-10 sm:w-10',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                  isSelected
                    ? 'bg-brand-accent text-on-primary'
                    : isBlocked
                      ? 'bg-error-soft text-error-ink cursor-not-allowed'
                      : isDisabled
                        ? 'bg-transparent text-muted-soft cursor-not-allowed'
                        : isToday
                          ? 'border border-brand-accent-border bg-brand-accent-soft text-brand-accent hover:border-brand-accent'
                          : 'border border-transparent bg-canvas text-ink hover:border-hairline',
                )}
              >
                {cell.day}
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-hairline-soft pt-3 text-caption text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-brand-accent" aria-hidden="true" />
          Seleccionado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-xs border border-brand-accent-border bg-brand-accent-soft"
            aria-hidden="true"
          />
          Hoy
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-error-soft border border-error/40" aria-hidden="true" />
          Bloqueado
        </span>
      </div>
    </div>
  );
}
