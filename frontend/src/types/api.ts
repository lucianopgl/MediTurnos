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
export type EstadoPackPaciente = 'ACTIVO' | 'COMPLETADO' | 'VENCIDO' | 'CANCELADO';
export type EstadoCuotaPack = 'PENDIENTE' | 'PARCIAL' | 'PAGADA';
export type EstadoFinancieroPack = 'AL_DIA' | 'ADELANTADO' | 'ATRASADO';
export type TipoPago = 'TURNO' | 'PACK_CUOTA';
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
  packPacienteId?: number | null;
  fecha: string;
  horaInicio: string;
  direccionDomicilio?: string;
  medioPagoPreferido?: string;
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
  precioLista: number;
  porcentajeDescuento: number;
  categoriaClienteNombre?: string | null;
  costoAcordado: number;
  montoPagado: number;
  saldoPendiente: number;
  packPacienteId?: number | null;
  packNombre?: string | null;
  numeroSesionPack?: number | null;
  packCantidadSesionesTotal?: number | null;
  packCuotaActualNumero?: number | null;
  packCantidadCuotas?: number | null;
  packEstadoFinanciero?: EstadoFinancieroPack | null;
  sesionPackDevuelta?: boolean;
  estado: EstadoTurno;
  pagado: boolean;
  medioPagoPreferido?: string | null;
  fechaCreacion: string;
  fechaActualizacion?: string | null;
}

export interface PagoRequestDTO {
  comprobanteReferencia?: string;
  medioPago?: string;
  monto: number;
  observaciones?: string;
}

export interface ImputacionCuotaDTO {
  cuotaPackId: number;
  numeroCuota: number;
  montoImputado: number;
  turnoId?: number | null;
  estadoCuotaResultante: EstadoCuotaPack;
}

export interface PagoResponseDTO {
  id: number;
  turnoId?: number | null;
  packPacienteId?: number | null;
  pacienteId?: number;
  profesionalId?: number;
  tipoPago: TipoPago;
  comprobanteReferencia: string;
  medioPago: string;
  monto: number;
  montoAplicado: number;
  excedenteSaldoFavor: number;
  estadoPago: EstadoPago;
  fechaPago: string;
  estadoTurnoActual?: EstadoTurno | null;
  saldoPendienteTurno?: number | null;
  saldoPendientePack?: number | null;
  saldoFavorActual?: number | null;
  estadoFinancieroPack?: EstadoFinancieroPack | null;
  resumenCuotaActual?: string | null;
  observaciones?: string | null;
  imputaciones?: ImputacionCuotaDTO[];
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
  registrarPago?: boolean;
  montoPago?: number;
  medioPago?: string;
  comprobanteReferencia?: string;
  cuotaNumeroPack?: number;
  observacionesPago?: string;
  devolverSesionPack?: boolean;
}

export interface PackOfertaRequestDTO {
  profesionalId?: number;
  servicioId: number;
  nombre: string;
  descripcion?: string;
  cantidadSesiones: number;
  precioTotal: number;
  cantidadCuotasDefault: number;
  diasVigencia?: number | null;
  activo?: boolean;
}

export interface PackOfertaDTO {
  id: number;
  profesionalId: number;
  profesionalNombreCompleto: string;
  servicioId: number;
  servicioNombre: string;
  precioListaUnitario: number;
  nombre: string;
  descripcion?: string | null;
  cantidadSesiones: number;
  precioTotal: number;
  cantidadCuotasDefault: number;
  diasVigencia?: number | null;
  activo: boolean;
}

export interface CategoriaClienteRequestDTO {
  profesionalId?: number;
  nombre: string;
  porcentajeDescuento: number;
  esPorDefecto?: boolean;
  activo?: boolean;
}

export interface CategoriaClienteResponseDTO {
  id: number;
  profesionalId: number;
  nombre: string;
  porcentajeDescuento: number;
  esPorDefecto: boolean;
  activo: boolean;
}

export interface AsignarCategoriaPacienteRequestDTO {
  profesionalId?: number;
  categoriaId: number;
  observaciones?: string;
}

export interface CuotaPackResponseDTO {
  id: number;
  numeroCuota: number;
  sesionReferencia: number;
  montoEsperado: number;
  montoPagado: number;
  saldoPendiente: number;
  estado: EstadoCuotaPack;
  fechaUltimoPago?: string | null;
  ultimoTurnoId?: number | null;
}

export interface PackPacienteRequestDTO {
  packOfertaId: number;
  pacienteId?: number;
  cantidadCuotas?: number;
  medioPagoPreferido?: string;
}

export interface PackPacienteResponseDTO {
  id: number;
  pacienteId: number;
  pacienteNombreCompleto: string;
  profesionalId: number;
  profesionalNombreCompleto?: string | null;
  servicioId: number;
  packOfertaId?: number | null;
  nombrePack: string;
  cantidadSesionesTotal: number;
  sesionesConsumidas: number;
  sesionesRestantes: number;
  sesionesEjecutadas: number;
  precioListaUnitario: number;
  precioTotal: number;
  ahorroEstimado: number;
  cantidadCuotas: number;
  montoPagado: number;
  saldoPendiente: number;
  estado: EstadoPackPaciente;
  medioPagoPreferido?: string | null;
  estadoFinanciero: EstadoFinancieroPack;
  saldoAtrasado: number;
  montoAdelantado: number;
  cuotasPagadasCount: number;
  cuotaActualNumero: number;
  ultimaCuotaPagadaNumero: number;
  resumenCuotaActual: string;
  fechaCompra: string;
  fechaVencimiento?: string | null;
  cuotas: CuotaPackResponseDTO[];
}

export interface PagoPackRequestDTO {
  comprobanteReferencia?: string;
  medioPago?: string;
  monto: number;
  cuotaNumero?: number;
  turnoId?: number;
  observaciones?: string;
}

export interface DevolucionSesionPackRequestDTO {
  turnoId: number;
  motivo?: string;
}

export interface TarifaPacienteDTO {
  pacienteId: number;
  profesionalId: number;
  servicioId: number;
  servicioNombre?: string | null;
  precioLista: number;
  categoriaClienteId?: number | null;
  categoriaClienteNombre?: string | null;
  porcentajeDescuento: number;
  montoDescuento: number;
  precioFinal: number;
  saldoFavorDisponible: number;
  packsActivosDisponibles: PackPacienteResponseDTO[];
}

export interface CuentaCorrienteClienteDTO {
  pacienteId: number;
  pacienteNombreCompleto: string;
  dni: string;
  email: string;
  telefonoWhatsapp: string;
  profesionalId: number;
  profesionalNombreCompleto: string;
  categoriaId?: number | null;
  categoriaNombre?: string | null;
  porcentajeDescuento?: number | null;
  saldoFavor: number;
  saldoPendienteTurnos: number;
  saldoPendientePacks: number;
  saldoPendienteTotal: number;
  saldoAtrasado: number;
  estadoCuenta: EstadoFinancieroPack;
  turnosConSaldo: TurnoResponseDTO[];
  packs: PackPacienteResponseDTO[];
  pagosRecientes: PagoResponseDTO[];
}

export interface MiCuentaPacienteDTO {
  pacienteId: number;
  pacienteNombreCompleto: string;
  saldoPendienteTotalGeneral: number;
  saldoAtrasadoTotalGeneral: number;
  saldoFavorTotalGeneral: number;
  cuentasPorProfesional: CuentaCorrienteClienteDTO[];
  pagosRecientes: PagoResponseDTO[];
}

export interface ResumenFinancieroProfesionalDTO {
  profesionalId: number;
  totalCobrado: number;
  totalCobradoEfectivo: number;
  totalCobradoOtrosMedios: number;
  saldoPendienteTurnos: number;
  saldoPendientePacks: number;
  saldoPendienteTotal: number;
  saldoAtrasadoTotal: number;
  saldoFavorVigenteClientes: number;
  totalBonificadoCategorias: number;
  totalAhorroPacks: number;
  sesionesAtendidas: number;
  turnosSueltosAtendidos: number;
  sesionesPackAtendidas: number;
  packsActivos: number;
  pacientesAtrasados: number;
  pacientesAlDia: number;
  pacientesAdelantados: number;
  movimientosRecientes: PagoResponseDTO[];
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
