import type { UserRole } from '@/components/ui';
import type { EstadoTurno } from '@/styles/designTokens';

export type DiaSemana =
  | 'LUNES'
  | 'MARTES'
  | 'MIERCOLES'
  | 'JUEVES'
  | 'VIERNES'
  | 'SABADO'
  | 'DOMINGO';

export type EstadoPago = 'APROBADO' | 'RECHAZADO';
export type ModalidadAtencion = 'PRESENCIAL' | 'DOMICILIO';
export type CanalNotificacion = 'TELEGRAM' | 'EMAIL' | 'GOOGLE_CALENDAR';
export type TipoAlertaNotificacion = 'RESERVA' | 'CONFIRMACION' | 'CANCELACION' | 'REPROGRAMACION';
export type EstadoEnvioNotificacion = 'ENVIADO' | 'ERROR';

export interface ErrorResponseDTO {
  timestamp?: string;
  status: number;
  error: string;
  ruleCode?: string;
  message: string;
  path?: string;
  correlationId?: string;
  validationErrors?: Record<string, string>;
}

export interface CompatibilidadRecursoDTO {
  profesionalId: number;
  servicioId: number;
  duracionMinutos: number;
  costo: number;
  modalidad: ModalidadAtencion;
  sedeId?: number | null;
  sedeNombre?: string | null;
  consultorioFijoId?: number | null;
  consultorioCodigo?: string | null;
  equipamientosIds: number[];
}

export interface SedeRequestDTO {
  nombre: string;
  direccion: string;
  telefono?: string;
  activa?: boolean;
}

export interface SedeResponseDTO {
  id: number;
  nombre: string;
  direccion: string;
  telefono?: string | null;
  activa: boolean;
}

export interface ConsultorioRequestDTO {
  sedeId: number;
  codigoNombre: string;
  operativo?: boolean;
}

export interface ConsultorioResponseDTO {
  id: number;
  sedeId: number;
  sedeNombre: string;
  codigoNombre: string;
  operativo: boolean;
}

export interface EquipamientoRequestDTO {
  sedeId: number;
  nombre: string;
  codigoInventario: string;
  operativo?: boolean;
}

export interface EquipamientoResponseDTO {
  id: number;
  sedeId: number;
  sedeNombre: string;
  nombre: string;
  codigoInventario: string;
  operativo: boolean;
}

export interface EstadoOperativoRequestDTO {
  operativo: boolean;
}

export interface EstadoActivoRequestDTO {
  activo: boolean;
}

export type TipoRecursoCatalogo =
  | 'SEDE'
  | 'CONSULTORIO'
  | 'EQUIPAMIENTO'
  | 'ESPECIALIDAD'
  | 'SERVICIO'
  | 'PROFESIONAL';

export interface ImpactoRecursoTurnosDTO {
  tipoRecurso: TipoRecursoCatalogo;
  recursoId: number;
  totalTurnosHistoricos: number;
  turnosFuturosActivos: number;
  eliminacionFisicaPermitida: boolean;
}

export interface EstadoRecursoCatalogoRequestDTO {
  activo: boolean;
  reprogramarTurnosFuturos?: boolean;
  motivo?: string;
}

export interface EstadoRecursoCatalogoResponseDTO {
  tipoRecurso: TipoRecursoCatalogo;
  recursoId: number;
  activo: boolean;
  reprogramacionAplicada: boolean;
  cantidadTurnosAfectados: number;
  turnosAfectadosIds: number[];
}

export interface EspecialidadRequestDTO {
  nombre: string;
  descripcion?: string;
  activa?: boolean;
}

export interface EspecialidadResponseDTO {
  id: number;
  nombre: string;
  descripcion?: string | null;
  activa: boolean;
}

export interface ServicioRequestDTO {
  especialidadId: number;
  nombre: string;
  descripcion?: string;
  duracionMinutos: number;
  costo: number;
  activo?: boolean;
  equipamientosIds?: number[];
}

export interface ServicioResponseDTO {
  id: number;
  especialidadId: number;
  especialidadNombre: string;
  nombre: string;
  descripcion?: string | null;
  duracionMinutos: number;
  costo: number;
  activo: boolean;
  equipamientosRequeridos: EquipamientoResponseDTO[];
}

export interface ProfesionalRequestDTO {
  keycloakSub?: string;
  username?: string;
  password?: string;
  especialidadId: number;
  consultoriosIds?: number[];
  matricula: string;
  nombre: string;
  apellido: string;
  email: string;
  telefonoWhatsapp?: string;
  activo?: boolean;
  serviciosIds?: number[];
}

export interface ProfesionalResponseDTO {
  id: number;
  keycloakSub: string;
  especialidadId: number;
  especialidadNombre: string;
  consultorios: ConsultorioResponseDTO[];
  atiendeDomicilio: boolean;
  matricula: string;
  nombre: string;
  apellido: string;
  email: string;
  telefonoWhatsapp?: string | null;
  activo: boolean;
  serviciosHabilitadosIds: number[];
}

export interface ProfesionalPerfilUpdateRequestDTO {
  telefonoWhatsapp: string;
}

export interface ProfesionalEdicionRequestDTO {
  especialidadId: number;
  consultoriosIds?: number[];
  matricula: string;
  nombre: string;
  apellido: string;
  email: string;
  telefonoWhatsapp?: string;
  serviciosIds?: number[];
}

export interface ProfesionalServiciosRequestDTO {
  serviciosIds: number[];
}

export interface ProfesionalConsultoriosRequestDTO {
  consultoriosIds: number[];
}

export interface HorarioProfesionalRequestDTO {
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  modalidad?: ModalidadAtencion;
  consultorioId?: number | null;
  activo?: boolean;
}

export interface HorarioProfesionalResponseDTO {
  id: number;
  profesionalId: number;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  modalidad: ModalidadAtencion;
  consultorioId?: number | null;
  consultorioCodigo?: string | null;
  sedeId?: number | null;
  sedeNombre?: string | null;
  activo: boolean;
}

export interface BloqueoAgendaRequestDTO {
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
}

export interface BloqueoAgendaResponseDTO {
  id: number;
  profesionalId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
}

export interface AgendaProfesionalResponseDTO {
  profesionalId: number;
  profesionalNombreCompleto: string;
  horariosSemanales: HorarioProfesionalResponseDTO[];
  bloqueos: BloqueoAgendaResponseDTO[];
}

export interface PacienteRequestDTO {
  keycloakSub?: string;
  dni: string;
  nombre: string;
  apellido: string;
  email: string;
  telefonoWhatsapp: string;
  direccion?: string;
}

export interface RegistroPacienteRequestDTO {
  username: string;
  password: string;
  dni: string;
  nombre: string;
  apellido: string;
  email: string;
  telefonoWhatsapp: string;
  direccion?: string;
}

export interface PacientePerfilUpdateRequestDTO {
  telefonoWhatsapp: string;
  direccion?: string;
}

export interface PacienteResponseDTO {
  id: number;
  keycloakSub: string;
  dni: string;
  nombre: string;
  apellido: string;
  email: string;
  telefonoWhatsapp: string;
  direccion?: string | null;
  cantidadPenalizaciones: number;
  activo: boolean;
  fechaAlta: string;
}

export interface TurnoRequestDTO {
  pacienteId?: number;
  profesionalId: number;
  servicioId: number;
  fecha: string;
  horaInicio: string;
  direccionDomicilio?: string;
}

export interface TurnoResponseDTO {
  id: number;
  pacienteId: number;
  pacienteNombreCompleto: string;
  profesionalId: number;
  servicioId: number;
  consultorioId?: number | null;
  sedeId?: number | null;
  modalidad: ModalidadAtencion;
  direccionDomicilio?: string | null;
  equipamientosIds: number[];
  fecha: string;
  horaInicio: string;
  horaFin: string;
  costoAcordado: number;
  estado: EstadoTurno;
  pagado: boolean;
  fechaCreacion: string;
  fechaActualizacion?: string | null;
}

export interface PagoRequestDTO {
  comprobanteReferencia: string;
  medioPago: string;
  monto: number;
}

export interface PagoResponseDTO {
  id: number;
  turnoId: number;
  comprobanteReferencia: string;
  medioPago: string;
  monto: number;
  estadoPago: EstadoPago;
  fechaPago: string;
  estadoTurnoActual: EstadoTurno;
}

export interface ReprogramacionTurnoRequestDTO {
  nuevaFecha: string;
  nuevaHoraInicio: string;
  direccionDomicilio?: string;
}

export interface CancelacionBloqueProfesionalRequestDTO {
  profesionalId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
}

export interface CancelacionBloqueProfesionalResponseDTO {
  profesionalId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  motivo: string;
  cantidadTurnosAfectados: number;
  turnosAfectadosIds: number[];
}

export interface CierreAtencionRequestDTO {
  asistio: boolean;
}

export interface NotificacionResponseDTO {
  id: number;
  turnoId?: number | null;
  pacienteId: number;
  canal: CanalNotificacion;
  destinatario: string;
  tipoAlerta: TipoAlertaNotificacion;
  estadoEnvio: EstadoEnvioNotificacion;
  detalleMensaje: string;
  fechaEnvio: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  sub: string;
  username: string;
  fullName: string;
  email?: string;
  roles: UserRole[];
  primaryRole: UserRole | null;
}
