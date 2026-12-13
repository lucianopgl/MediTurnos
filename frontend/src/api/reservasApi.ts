import type { EstadoTurno } from '@/styles/designTokens';
import type {
  AsignarCategoriaPacienteRequestDTO,
  CancelacionBloqueProfesionalRequestDTO,
  CancelacionBloqueProfesionalResponseDTO,
  CategoriaClienteRequestDTO,
  CategoriaClienteResponseDTO,
  CierreAtencionRequestDTO,
  CuentaCorrienteClienteDTO,
  DevolucionSesionPackRequestDTO,
  EstadoEnvioNotificacion,
  EstadoPackPaciente,
  EstadoRecursoCatalogoRequestDTO,
  EstadoRecursoCatalogoResponseDTO,
  ImpactoRecursoTurnosDTO,
  MiCuentaPacienteDTO,
  ModalidadAtencion,
  NotificacionResponseDTO,
  PackPacienteRequestDTO,
  PackPacienteResponseDTO,
  PacientePerfilUpdateRequestDTO,
  PacienteRequestDTO,
  PacienteResponseDTO,
  PagoPackRequestDTO,
  PagoRequestDTO,
  PagoResponseDTO,
  RegistroPacienteRequestDTO,
  ReprogramacionTurnoRequestDTO,
  ResumenFinancieroProfesionalDTO,
  TarifaPacienteDTO,
  TipoRecursoCatalogo,
  TurnoRequestDTO,
  TurnoResponseDTO,
} from '@/types/api';
import { ApiError, apiRequest } from './httpClient';

export const reservasApi = {
  // Pacientes (FUNC-06 / HU-01 / HU-03)
  registrarCuentaPaciente: (payload: RegistroPacienteRequestDTO) =>
    apiRequest<PacienteResponseDTO>('/reservas/pacientes/registro', {
      method: 'POST',
      body: payload,
    }),
  registrarPaciente: (payload: PacienteRequestDTO) =>
    apiRequest<PacienteResponseDTO>('/reservas/pacientes', {
      method: 'POST',
      body: payload,
    }),
  obtenerMiPerfilPaciente: () =>
    apiRequest<PacienteResponseDTO>('/reservas/pacientes/mi-perfil'),
  actualizarMiPerfilPaciente: (payload: PacientePerfilUpdateRequestDTO) =>
    apiRequest<PacienteResponseDTO>('/reservas/pacientes/mi-perfil', {
      method: 'PATCH',
      body: payload,
    }),
  obtenerPacientePorId: (id: number) =>
    apiRequest<PacienteResponseDTO>(`/reservas/pacientes/${id}`),
  buscarPacientePorDni: (dni: string) =>
    apiRequest<PacienteResponseDTO>(`/reservas/pacientes/dni/${encodeURIComponent(dni.trim())}`),
  listarPacientes: (q?: string) =>
    apiRequest<PacienteResponseDTO[]>('/reservas/pacientes', {
      query: q ? { q } : undefined,
    }),

  // Turnos (FUNC-07, FUNC-08, FUNC-09, FUNC-10, FUNC-11, FUNC-12)
  solicitarTurno: (payload: TurnoRequestDTO) =>
    apiRequest<TurnoResponseDTO>('/reservas/turnos', {
      method: 'POST',
      body: payload,
    }),
  listarTurnos: (params?: {
    pacienteId?: number;
    profesionalId?: number;
    sedeId?: number;
    modalidad?: ModalidadAtencion;
    fecha?: string;
    estado?: EstadoTurno;
  }) =>
    apiRequest<TurnoResponseDTO[]>('/reservas/turnos', {
      query: params,
    }),
  obtenerTurnoPorId: (id: number) =>
    apiRequest<TurnoResponseDTO>(`/reservas/turnos/${id}`),
  registrarPagoTurno: (id: number, payload: PagoRequestDTO) =>
    apiRequest<PagoResponseDTO>(`/reservas/turnos/${id}/pagos`, {
      method: 'POST',
      body: payload,
    }),
  listarPagosTurno: (id: number) =>
    apiRequest<PagoResponseDTO[]>(`/reservas/turnos/${id}/pagos`),
  cancelarTurnoPaciente: (id: number) =>
    apiRequest<TurnoResponseDTO>(`/reservas/turnos/${id}/cancelacion`, {
      method: 'PATCH',
    }),
  cancelarBloqueProfesional: (payload: CancelacionBloqueProfesionalRequestDTO) =>
    apiRequest<CancelacionBloqueProfesionalResponseDTO>(
      '/reservas/turnos/cancelacion-bloque-profesional',
      {
        method: 'POST',
        body: payload,
      },
    ),
  reprogramarTurno: (id: number, payload: ReprogramacionTurnoRequestDTO) =>
    apiRequest<TurnoResponseDTO>(`/reservas/turnos/${id}/reprogramacion`, {
      method: 'PUT',
      body: payload,
    }),
  cerrarAtencion: async (
    id: number,
    payload: CierreAtencionRequestDTO,
  ): Promise<TurnoResponseDTO> => {
    try {
      return await apiRequest<TurnoResponseDTO>(`/reservas/turnos/${id}/cierre-atencion`, {
        method: 'PATCH',
        body: payload,
      });
    } catch (err) {
      const needsLegacyResultado =
        err instanceof ApiError &&
        err.status === 400 &&
        (Boolean(err.validationErrors?.resultado) ||
          err.message.toLowerCase().includes('resultado'));

      if (!needsLegacyResultado) {
        throw err;
      }

      return apiRequest<TurnoResponseDTO>(`/reservas/turnos/${id}/cierre-atencion`, {
        method: 'PATCH',
        body: { resultado: payload.asistio ? 'ATENDIDO' : 'AUSENTE' },
      });
    }
  },

  // Notificaciones (RN-08)
  listarNotificaciones: (params?: {
    estado?: EstadoEnvioNotificacion;
    pacienteId?: number;
  }) =>
    apiRequest<NotificacionResponseDTO[]>('/reservas/notificaciones', {
      query: params,
    }),

  // Orquestación de baja lógica / eliminación segura de recursos de catálogo
  consultarImpactoRecurso: (tipo: TipoRecursoCatalogo, id: number) =>
    apiRequest<ImpactoRecursoTurnosDTO>(`/reservas/recursos/${tipo}/${id}/impacto-turnos`),
  actualizarEstadoRecursoOrquestado: (
    tipo: TipoRecursoCatalogo,
    id: number,
    payload: EstadoRecursoCatalogoRequestDTO,
  ) =>
    apiRequest<EstadoRecursoCatalogoResponseDTO>(`/reservas/recursos/${tipo}/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarRecursoSeguro: (tipo: TipoRecursoCatalogo, id: number) =>
    apiRequest<void>(`/reservas/recursos/${tipo}/${id}`, {
      method: 'DELETE',
    }),

  // Categorías de Clientes, Descuentos y Tarifa
  listarCategoriasCliente: (profesionalId?: number) =>
    apiRequest<CategoriaClienteResponseDTO[]>('/reservas/categorias-cliente', {
      query: profesionalId != null ? { profesionalId } : undefined,
    }),
  crearCategoriaCliente: (payload: CategoriaClienteRequestDTO) =>
    apiRequest<CategoriaClienteResponseDTO>('/reservas/categorias-cliente', {
      method: 'POST',
      body: payload,
    }),
  actualizarCategoriaCliente: (id: number, payload: CategoriaClienteRequestDTO) =>
    apiRequest<CategoriaClienteResponseDTO>(`/reservas/categorias-cliente/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  eliminarCategoriaCliente: (id: number) =>
    apiRequest<void>(`/reservas/categorias-cliente/${id}`, {
      method: 'DELETE',
    }),
  asignarCategoriaPaciente: (pacienteId: number, payload: AsignarCategoriaPacienteRequestDTO) =>
    apiRequest<Record<string, unknown>>(`/reservas/pacientes/${pacienteId}/categoria-profesional`, {
      method: 'PUT',
      body: payload,
    }),
  obtenerTarifaPaciente: (pacienteId: number, profesionalId: number, servicioId: number) =>
    apiRequest<TarifaPacienteDTO>(`/reservas/pacientes/${pacienteId}/tarifa`, {
      query: { profesionalId, servicioId },
    }),

  // Packs de Sesiones y Cuotas
  listarPacksPaciente: (params?: {
    pacienteId?: number;
    profesionalId?: number;
    estado?: EstadoPackPaciente;
  }) =>
    apiRequest<PackPacienteResponseDTO[]>('/reservas/packs-paciente', {
      query: params,
    }),
  obtenerPackPaciente: (id: number) =>
    apiRequest<PackPacienteResponseDTO>(`/reservas/packs-paciente/${id}`),
  otorgarOAdquirirPack: (payload: PackPacienteRequestDTO) =>
    apiRequest<PackPacienteResponseDTO>('/reservas/packs-paciente', {
      method: 'POST',
      body: payload,
    }),
  registrarPagoPack: (packId: number, payload: PagoPackRequestDTO) =>
    apiRequest<PagoResponseDTO>(`/reservas/packs-paciente/${packId}/pagos`, {
      method: 'POST',
      body: payload,
    }),
  devolverSesionPack: (packId: number, payload: DevolucionSesionPackRequestDTO) =>
    apiRequest<PackPacienteResponseDTO>(`/reservas/packs-paciente/${packId}/sesiones-devolucion`, {
      method: 'PATCH',
      body: payload,
    }),

  // Cuentas Corrientes y Resumen Financiero Base
  listarCuentasCorrientes: (profesionalId?: number) =>
    apiRequest<CuentaCorrienteClienteDTO[]>('/reservas/cuentas-corrientes', {
      query: profesionalId != null ? { profesionalId } : undefined,
    }),
  obtenerMiCuentaPaciente: () =>
    apiRequest<MiCuentaPacienteDTO>('/reservas/cuentas-corrientes/mi-cuenta'),
  obtenerResumenFinanciero: (params?: {
    profesionalId?: number;
    desde?: string;
    hasta?: string;
  }) =>
    apiRequest<ResumenFinancieroProfesionalDTO>('/reservas/resumen-financiero', {
      query: params,
    }),
};
