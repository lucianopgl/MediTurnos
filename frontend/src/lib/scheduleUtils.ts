import type { TimeSlotItem } from '@/components/booking';
import type {
  AgendaProfesionalResponseDTO,
  DiaSemana,
  TurnoResponseDTO,
} from '@/types/api';

export const DIA_SEMANA_ORDER: DiaSemana[] = [
  'LUNES',
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
  'DOMINGO',
];

export const DIA_SEMANA_LABELS: Record<DiaSemana, string> = {
  LUNES: 'Lunes',
  MARTES: 'Martes',
  MIERCOLES: 'Miércoles',
  JUEVES: 'Jueves',
  VIERNES: 'Viernes',
  SABADO: 'Sábado',
  DOMINGO: 'Domingo',
};

export const DIA_SEMANA_TO_JS_DAY: Record<DiaSemana, number> = {
  DOMINGO: 0,
  LUNES: 1,
  MARTES: 2,
  MIERCOLES: 3,
  JUEVES: 4,
  VIERNES: 5,
  SABADO: 6,
};

const JS_DAY_TO_DIA_SEMANA: Record<number, DiaSemana> = {
  0: 'DOMINGO',
  1: 'LUNES',
  2: 'MARTES',
  3: 'MIERCOLES',
  4: 'JUEVES',
  5: 'VIERNES',
  6: 'SABADO',
};

export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayOfWeekIso(isoDate: string): string {
  const base = new Date(`${isoDate}T12:00:00`);
  const mondayOffset = (base.getDay() + 6) % 7;
  base.setDate(base.getDate() - mondayOffset);
  return toLocalIsoDate(base);
}

export function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00`);
  base.setDate(base.getDate() + days);
  return toLocalIsoDate(base);
}

export function getWeekDaysIso(mondayIso: string): string[] {
  return Array.from({ length: 7 }, (_, idx) => addDaysIso(mondayIso, idx));
}

export function formatWeekRangeLabel(mondayIso: string): string {
  const start = new Date(`${mondayIso}T12:00:00`);
  const sundayIso = addDaysIso(mondayIso, 6);
  const end = new Date(`${sundayIso}T12:00:00`);

  const sameMonth =
    start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();

  const shortMonthFmt = new Intl.DateTimeFormat('es-AR', { month: 'short' });
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = shortMonthFmt.format(start).replace(/\.$/, '');
  const endMonth = shortMonthFmt.format(end).replace(/\.$/, '');

  if (sameMonth) {
    return `${startDay} – ${endDay} ${endMonth} ${end.getFullYear()}`;
  }
  if (sameYear) {
    return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${end.getFullYear()}`;
  }
  return `${startDay} ${startMonth} ${start.getFullYear()} – ${endDay} ${endMonth} ${end.getFullYear()}`;
}

export function formatFullDateLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00`);
  const formatted = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatTimeShort(time: string): string {
  if (!time) return '';
  return time.slice(0, 5);
}

export function formatArs(value: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(value);
}

export function parseTimeMinutes(time: string): number {
  const parts = time.split(':').map((n) => Number.parseInt(n, 10));
  const hours = parts[0] || 0;
  const mins = parts[1] || 0;
  return hours * 60 + mins;
}

export function formatMinutesToHHmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getDiaSemanaFromIso(fechaIso: string): DiaSemana {
  const d = new Date(`${fechaIso}T12:00:00`);
  return JS_DAY_TO_DIA_SEMANA[d.getDay()];
}

export function getAvailableJsDays(agenda: AgendaProfesionalResponseDTO | null): number[] {
  if (!agenda) return [];
  const days = new Set<number>();
  for (const horario of agenda.horariosSemanales) {
    if (horario.activo) {
      days.add(DIA_SEMANA_TO_JS_DAY[horario.diaSemana]);
    }
  }
  return Array.from(days);
}

export function buildSlotsForDate(
  agenda: AgendaProfesionalResponseDTO | null,
  fechaIso: string,
  duracionMinutos: number,
  busyTurnos: TurnoResponseDTO[] = [],
): TimeSlotItem[] {
  if (!agenda || !fechaIso || duracionMinutos <= 0) return [];

  const targetDay = getDiaSemanaFromIso(fechaIso);
  const matchingRanges = agenda.horariosSemanales.filter(
    (h) => h.activo && h.diaSemana === targetDay,
  );

  if (matchingRanges.length === 0) return [];

  const bloqueosDelDia = agenda.bloqueos.filter((b) => b.fecha === fechaIso);
  const turnosActivosDelDia = busyTurnos.filter(
    (t) =>
      t.fecha === fechaIso &&
      (t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO'),
  );

  const slotMap = new Map<string, TimeSlotItem>();

  for (const range of matchingRanges) {
    const rangeStart = parseTimeMinutes(range.horaInicio);
    const rangeEnd = parseTimeMinutes(range.horaFin);

    for (let cursor = rangeStart; cursor + duracionMinutos <= rangeEnd; cursor += duracionMinutos) {
      const slotEnd = cursor + duracionMinutos;
      const horaInicio = formatMinutesToHHmm(cursor);
      const horaFin = formatMinutesToHHmm(slotEnd);

      const bloqueo = bloqueosDelDia.find((b) => {
        const bStart = parseTimeMinutes(b.horaInicio);
        const bEnd = parseTimeMinutes(b.horaFin);
        return cursor < bEnd && slotEnd > bStart;
      });

      if (bloqueo) {
        slotMap.set(horaInicio, {
          horaInicio,
          horaFin,
          status: 'blocked',
          reason: 'Horario no disponible',
        });
        continue;
      }

      const colision = turnosActivosDelDia.find((t) => {
        const tStart = parseTimeMinutes(t.horaInicio);
        const tEnd = parseTimeMinutes(t.horaFin);
        return cursor < tEnd && slotEnd > tStart;
      });

      if (colision) {
        slotMap.set(horaInicio, {
          horaInicio,
          horaFin,
          status: 'busy',
          reason: 'Horario ocupado',
        });
        continue;
      }

      if (!slotMap.has(horaInicio)) {
        slotMap.set(horaInicio, {
          horaInicio,
          horaFin,
          status: 'available',
        });
      }
    }
  }

  return Array.from(slotMap.values()).sort((a, b) =>
    a.horaInicio.localeCompare(b.horaInicio),
  );
}

export function hoursUntilAppointment(fecha: string, horaInicio: string): number {
  const shortTime = formatTimeShort(horaInicio) || '00:00';
  const target = new Date(`${fecha}T${shortTime}:00`);
  const diffMs = target.getTime() - Date.now();
  return diffMs / (1000 * 60 * 60);
}
