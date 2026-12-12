import type { EstadoTurno } from '@/styles/designTokens';
import type {
  CancelacionBloqueProfesionalRequestDTO,
  CancelacionBloqueProfesionalResponseDTO,
  CierreAtencionRequestDTO,
  EstadoEnvioNotificacion,
  EstadoRecursoCatalogoRequestDTO,
  EstadoRecursoCatalogoResponseDTO,
  ImpactoRecursoTurnosDTO,
  ModalidadAtencion,
  NotificacionResponseDTO,
  PacientePerfilUpdateRequestDTO,
  PacienteRequestDTO,
  PacienteResponseDTO,
  PagoRequestDTO,
  PagoResponseDTO,
  RegistroPacienteRequestDTO,
  ReprogramacionTurnoRequestDTO,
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
        body: { asistio: payload.asistio },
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
};
