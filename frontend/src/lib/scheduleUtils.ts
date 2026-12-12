import type { TimeSlotItem } from '@/components/booking';
import type {
  AgendaProfesionalResponseDTO,
  ConsultorioResponseDTO,
  DiaSemana,
  HorarioProfesionalResponseDTO,
  ModalidadAtencion,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

export type LocationFilter = 'ALL' | 'DOMICILIO' | { sedeId: number };

const DIA_SEMANA_ABBR: Record<DiaSemana, string> = {
  LUNES: 'Lun',
  MARTES: 'Mar',
  MIERCOLES: 'Mié',
  JUEVES: 'Jue',
  VIERNES: 'Vie',
  SABADO: 'Sáb',
  DOMINGO: 'Dom',
};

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

export function matchesLocationFilter(
  horario: HorarioProfesionalResponseDTO,
  locationFilter: LocationFilter = 'ALL',
): boolean {
  if (locationFilter === 'ALL') return true;
  if (locationFilter === 'DOMICILIO') return horario.modalidad === 'DOMICILIO';
  return horario.modalidad === 'PRESENCIAL' && horario.sedeId === locationFilter.sedeId;
}

export function getAvailableJsDays(
  agenda: AgendaProfesionalResponseDTO | null,
  locationFilter: LocationFilter = 'ALL',
): number[] {
  if (!agenda) return [];
  const days = new Set<number>();
  for (const horario of agenda.horariosSemanales) {
    if (horario.activo && matchesLocationFilter(horario, locationFilter)) {
      days.add(DIA_SEMANA_TO_JS_DAY[horario.diaSemana]);
    }
  }
  return Array.from(days);
}

export interface WeeklyLocationSummary {
  key: string;
  modalidad: ModalidadAtencion;
  label: string;
  daysLabel: string;
}

export function summarizeWeeklyLocations(
  agenda: AgendaProfesionalResponseDTO | null,
): WeeklyLocationSummary[] {
  if (!agenda) return [];
  const groups = new Map<
    string,
    { modalidad: ModalidadAtencion; label: string; days: Set<DiaSemana> }
  >();

  for (const h of agenda.horariosSemanales) {
    if (!h.activo) continue;
    const isDom = h.modalidad === 'DOMICILIO';
    const key = isDom ? 'DOMICILIO' : `SEDE:${h.sedeId ?? 'x'}:${h.consultorioId ?? 'x'}`;
    const label = isDom
      ? 'A domicilio'
      : [h.sedeNombre, h.consultorioCodigo].filter(Boolean).join(' · ') || 'Presencial en sede';
    const current = groups.get(key) ?? {
      modalidad: isDom ? 'DOMICILIO' : 'PRESENCIAL',
      label,
      days: new Set<DiaSemana>(),
    };
    current.days.add(h.diaSemana);
    groups.set(key, current);
  }

  return Array.from(groups.entries()).map(([key, g]) => {
    const orderedDays = DIA_SEMANA_ORDER.filter((d) => g.days.has(d)).map(
      (d) => DIA_SEMANA_ABBR[d],
    );
    return {
      key,
      modalidad: g.modalidad,
      label: g.label,
      daysLabel: orderedDays.join(', '),
    };
  });
}

export function formatProfesionalUbicacionesSummary(p: ProfesionalResponseDTO): string {
  const sedesUnicas = Array.from(
    new Set((p.consultorios ?? []).map((c) => c.sedeNombre).filter(Boolean)),
  );
  const parts: string[] = [];
  if (sedesUnicas.length === 1) {
    parts.push(sedesUnicas[0]);
  } else if (sedesUnicas.length > 1) {
    parts.push(`${sedesUnicas.length} sedes (${sedesUnicas.join(', ')})`);
  }
  if (p.atiendeDomicilio) {
    parts.push('A domicilio');
  }
  return parts.join(' · ') || 'Sin ubicación asignada';
}

export function formatTurnoUbicacion(
  turno: Pick<TurnoResponseDTO, 'modalidad' | 'direccionDomicilio' | 'sedeId' | 'consultorioId'>,
  sedeMap: Map<number, SedeResponseDTO>,
  consultorioMap?: Map<number, ConsultorioResponseDTO>,
): string {
  if (turno.modalidad === 'DOMICILIO') {
    return turno.direccionDomicilio
      ? `A domicilio · ${turno.direccionDomicilio}`
      : 'A domicilio';
  }
  const sedeNombre = turno.sedeId != null ? sedeMap.get(turno.sedeId)?.nombre : undefined;
  const consCodigo =
    turno.consultorioId != null ? consultorioMap?.get(turno.consultorioId)?.codigoNombre : undefined;
  return [sedeNombre, consCodigo].filter(Boolean).join(' · ') || 'Presencial en sede';
}

export function buildSlotsForDate(
  agenda: AgendaProfesionalResponseDTO | null,
  fechaIso: string,
  duracionMinutos: number,
  busyTurnos: TurnoResponseDTO[] = [],
  locationFilter: LocationFilter = 'ALL',
): TimeSlotItem[] {
  if (!agenda || !fechaIso || duracionMinutos <= 0) return [];

  const activeHorarios = agenda.horariosSemanales.filter((h) => h.activo);
  const distinctLocations = new Set(
    activeHorarios.map((h) =>
      h.modalidad === 'DOMICILIO' ? 'DOMICILIO' : `SEDE:${h.sedeId ?? 'x'}`,
    ),
  );
  const hasDomicilio = activeHorarios.some((h) => h.modalidad === 'DOMICILIO');
  const showLocationTag =
    locationFilter === 'ALL' && (distinctLocations.size > 1 || hasDomicilio);

  const targetDay = getDiaSemanaFromIso(fechaIso);
  const matchingRanges = activeHorarios.filter(
    (h) => h.diaSemana === targetDay && matchesLocationFilter(h, locationFilter),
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
    const isDomicilio = range.modalidad === 'DOMICILIO';
    const locationTag = showLocationTag
      ? isDomicilio
        ? 'A domicilio'
        : range.sedeNombre ?? range.consultorioCodigo ?? undefined
      : undefined;

    for (let cursor = rangeStart; cursor + duracionMinutos <= rangeEnd; cursor += duracionMinutos) {
      const slotEnd = cursor + duracionMinutos;
      const horaInicio = formatMinutesToHHmm(cursor);
      const horaFin = formatMinutesToHHmm(slotEnd);

      const commonMeta: Pick<
        TimeSlotItem,
        'modalidad' | 'sedeId' | 'sedeNombre' | 'consultorioId' | 'consultorioCodigo' | 'locationTag'
      > = {
        modalidad: range.modalidad ?? 'PRESENCIAL',
        sedeId: range.sedeId ?? null,
        sedeNombre: range.sedeNombre ?? null,
        consultorioId: range.consultorioId ?? null,
        consultorioCodigo: range.consultorioCodigo ?? null,
        locationTag,
      };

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
          ...commonMeta,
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
          ...commonMeta,
        });
        continue;
      }

      if (!slotMap.has(horaInicio)) {
        slotMap.set(horaInicio, {
          horaInicio,
          horaFin,
          status: 'available',
          ...commonMeta,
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
