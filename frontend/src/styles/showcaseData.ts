import type { TimeSlotItem } from '@/components/booking';
import type { UserRole } from '@/components/ui';
import type { EstadoTurno } from './designTokens';

export type ShowcaseTabId = 'booking' | 'primitives' | 'tokens';

export interface SampleTurnoRow {
  id: number;
  fecha: string;
  hora: string;
  paciente: string;
  profesional: string;
  servicio: string;
  sedeConsultorio: string;
  costo: string;
  estado: EstadoTurno;
}

export const SHOWCASE_TODAY_ISO = '2026-12-14';

export const SHOWCASE_BLOCKED_DATES = ['2026-12-18', '2026-12-24'];

export const SHOWCASE_SLOTS_BY_DATE: Record<string, TimeSlotItem[]> = {
  '2026-12-14': [
    { horaInicio: '08:30', horaFin: '09:15', status: 'busy', reason: 'Colisión Consultorio Box 101 (RN-03)' },
    { horaInicio: '09:15', horaFin: '10:00', status: 'available' },
    { horaInicio: '10:00', horaFin: '10:45', status: 'available' },
    { horaInicio: '10:45', horaFin: '11:30', status: 'blocked', reason: 'Ateneo médico (RN-06)' },
    { horaInicio: '11:30', horaFin: '12:15', status: 'available' },
    { horaInicio: '14:00', horaFin: '14:45', status: 'busy', reason: 'Equipo Ecógrafo asignado (RN-03)' },
  ],
  default: [
    { horaInicio: '08:30', horaFin: '09:15', status: 'available' },
    { horaInicio: '09:15', horaFin: '10:00', status: 'busy', reason: 'Turno confirmado previo (RN-03)' },
    { horaInicio: '10:00', horaFin: '10:45', status: 'available' },
    { horaInicio: '10:45', horaFin: '11:30', status: 'available' },
    { horaInicio: '11:30', horaFin: '12:15', status: 'blocked', reason: 'Bloqueo de agenda (RN-06)' },
    { horaInicio: '14:00', horaFin: '14:45', status: 'available' },
  ],
};

export const SAMPLE_TURNOS: SampleTurnoRow[] = [
  {
    id: 101,
    fecha: '2026-12-14',
    hora: '09:15',
    paciente: 'Juan Pérez',
    profesional: 'Dr. Carlos González',
    servicio: 'Ecocardiograma Doppler',
    sedeConsultorio: 'Sede Centro · Box 101',
    costo: '$28.500,00',
    estado: 'CONFIRMADO',
  },
  {
    id: 102,
    fecha: '2026-12-15',
    hora: '10:00',
    paciente: 'María Gómez',
    profesional: 'Dra. Laura Martínez',
    servicio: 'Consulta Cardiológica',
    sedeConsultorio: 'Sede Centro · Box 102',
    costo: '$15.000,00',
    estado: 'RESERVADO',
  },
  {
    id: 103,
    fecha: '2026-12-18',
    hora: '11:00',
    paciente: 'Juan Pérez',
    profesional: 'Dr. Carlos González',
    servicio: 'Ergometría 12 Derivaciones',
    sedeConsultorio: 'Sede Centro · Box 101',
    costo: '$34.200,00',
    estado: 'PENDIENTE_REPROGRAMACION',
  },
  {
    id: 104,
    fecha: '2026-12-11',
    hora: '16:00',
    paciente: 'Lucía Fernández',
    profesional: 'Dr. Carlos González',
    servicio: 'Consulta Cardiológica',
    sedeConsultorio: 'Sede Norte · Box 204',
    costo: '$15.000,00',
    estado: 'ATENDIDO',
  },
  {
    id: 105,
    fecha: '2026-12-10',
    hora: '08:30',
    paciente: 'Marcos Díaz',
    profesional: 'Dra. Laura Martínez',
    servicio: 'Electrocardiograma',
    sedeConsultorio: 'Sede Centro · Box 102',
    costo: '$12.000,00',
    estado: 'CANCELADO_PENALIZADO',
  },
  {
    id: 106,
    fecha: '2026-12-09',
    hora: '15:30',
    paciente: 'Sofía Ruiz',
    profesional: 'Dr. Carlos González',
    servicio: 'Consulta Cardiológica',
    sedeConsultorio: 'Sede Centro · Box 101',
    costo: '$15.000,00',
    estado: 'AUSENTE',
  },
  {
    id: 107,
    fecha: '2026-12-20',
    hora: '09:00',
    paciente: 'Ana Torres',
    profesional: 'Dra. Laura Martínez',
    servicio: 'Consulta Cardiológica',
    sedeConsultorio: 'Sede Centro · Box 102',
    costo: '$15.000,00',
    estado: 'CANCELADO_PACIENTE',
  },
];

export const ROLE_USER_PREVIEW: Record<UserRole, { name: string; subtitle: string }> = {
  ROL_PACIENTE: { name: 'Juan Pérez', subtitle: 'DNI 38.456.120 · 0 penalidades' },
  ROL_PROFESIONAL: { name: 'Dr. Carlos González', subtitle: 'Cardiología · MP 24.890' },
  ROL_ADMIN: { name: 'Luciano Admin', subtitle: 'Gestión Multi-Sede UTN FRC' },
};
