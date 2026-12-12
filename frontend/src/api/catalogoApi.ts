import type {
  AgendaProfesionalResponseDTO,
  BloqueoAgendaRequestDTO,
  BloqueoAgendaResponseDTO,
  CompatibilidadRecursoDTO,
  ConsultorioRequestDTO,
  ConsultorioResponseDTO,
  EquipamientoRequestDTO,
  EquipamientoResponseDTO,
  EspecialidadRequestDTO,
  EspecialidadResponseDTO,
  EstadoActivoRequestDTO,
  EstadoOperativoRequestDTO,
  HorarioProfesionalRequestDTO,
  HorarioProfesionalResponseDTO,
  ModalidadAtencion,
  PackOfertaDTO,
  PackOfertaRequestDTO,
  ProfesionalConsultoriosRequestDTO,
  ProfesionalEdicionRequestDTO,
  ProfesionalPerfilUpdateRequestDTO,
  ProfesionalRequestDTO,
  ProfesionalResponseDTO,
  ProfesionalServiciosRequestDTO,
  SedeRequestDTO,
  SedeResponseDTO,
  ServicioRequestDTO,
  ServicioResponseDTO,
} from '@/types/api';
import { apiRequest } from './httpClient';

export const catalogoApi = {
  // Sedes (FUNC-01 + ABMC)
  listarSedes: (activa?: boolean) =>
    apiRequest<SedeResponseDTO[]>('/catalogo/sedes', {
      query: { activa },
    }),
  obtenerSede: (id: number) => apiRequest<SedeResponseDTO>(`/catalogo/sedes/${id}`),
  crearSede: (payload: SedeRequestDTO) =>
    apiRequest<SedeResponseDTO>('/catalogo/sedes', {
      method: 'POST',
      body: payload,
    }),
  actualizarSede: (id: number, payload: SedeRequestDTO) =>
    apiRequest<SedeResponseDTO>(`/catalogo/sedes/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoSede: (id: number, payload: EstadoActivoRequestDTO) =>
    apiRequest<SedeResponseDTO>(`/catalogo/sedes/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarSede: (id: number) =>
    apiRequest<void>(`/catalogo/sedes/${id}`, {
      method: 'DELETE',
    }),

  // Consultorios (FUNC-01 + ABMC)
  listarConsultorios: (params?: { sedeId?: number; operativo?: boolean }) =>
    apiRequest<ConsultorioResponseDTO[]>('/catalogo/consultorios', {
      query: params,
    }),
  obtenerConsultorio: (id: number) =>
    apiRequest<ConsultorioResponseDTO>(`/catalogo/consultorios/${id}`),
  crearConsultorio: (payload: ConsultorioRequestDTO) =>
    apiRequest<ConsultorioResponseDTO>('/catalogo/consultorios', {
      method: 'POST',
      body: payload,
    }),
  actualizarConsultorio: (id: number, payload: ConsultorioRequestDTO) =>
    apiRequest<ConsultorioResponseDTO>(`/catalogo/consultorios/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoConsultorio: (id: number, payload: EstadoOperativoRequestDTO) =>
    apiRequest<ConsultorioResponseDTO>(`/catalogo/consultorios/${id}/estado-operativo`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarConsultorio: (id: number) =>
    apiRequest<void>(`/catalogo/consultorios/${id}`, {
      method: 'DELETE',
    }),

  // Equipamientos (FUNC-01 + ABMC)
  listarEquipamientos: (params?: { sedeId?: number; operativo?: boolean }) =>
    apiRequest<EquipamientoResponseDTO[]>('/catalogo/equipamientos', {
      query: params,
    }),
  obtenerEquipamiento: (id: number) =>
    apiRequest<EquipamientoResponseDTO>(`/catalogo/equipamientos/${id}`),
  crearEquipamiento: (payload: EquipamientoRequestDTO) =>
    apiRequest<EquipamientoResponseDTO>('/catalogo/equipamientos', {
      method: 'POST',
      body: payload,
    }),
  actualizarEquipamiento: (id: number, payload: EquipamientoRequestDTO) =>
    apiRequest<EquipamientoResponseDTO>(`/catalogo/equipamientos/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoEquipamiento: (id: number, payload: EstadoOperativoRequestDTO) =>
    apiRequest<EquipamientoResponseDTO>(`/catalogo/equipamientos/${id}/estado-operativo`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarEquipamiento: (id: number) =>
    apiRequest<void>(`/catalogo/equipamientos/${id}`, {
      method: 'DELETE',
    }),

  // Especialidades (FUNC-02 + ABMC)
  listarEspecialidades: (activa?: boolean) =>
    apiRequest<EspecialidadResponseDTO[]>('/catalogo/especialidades', {
      query: { activa },
    }),
  obtenerEspecialidad: (id: number) =>
    apiRequest<EspecialidadResponseDTO>(`/catalogo/especialidades/${id}`),
  crearEspecialidad: (payload: EspecialidadRequestDTO) =>
    apiRequest<EspecialidadResponseDTO>('/catalogo/especialidades', {
      method: 'POST',
      body: payload,
    }),
  actualizarEspecialidad: (id: number, payload: EspecialidadRequestDTO) =>
    apiRequest<EspecialidadResponseDTO>(`/catalogo/especialidades/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoEspecialidad: (id: number, payload: EstadoActivoRequestDTO) =>
    apiRequest<EspecialidadResponseDTO>(`/catalogo/especialidades/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarEspecialidad: (id: number) =>
    apiRequest<void>(`/catalogo/especialidades/${id}`, {
      method: 'DELETE',
    }),

  // Servicios (FUNC-02 + ABMC)
  listarServicios: (params?: { especialidadId?: number; activo?: boolean }) =>
    apiRequest<ServicioResponseDTO[]>('/catalogo/servicios', {
      query: params,
    }),
  obtenerServicio: (id: number) => apiRequest<ServicioResponseDTO>(`/catalogo/servicios/${id}`),
  crearServicio: (payload: ServicioRequestDTO) =>
    apiRequest<ServicioResponseDTO>('/catalogo/servicios', {
      method: 'POST',
      body: payload,
    }),
  actualizarServicio: (id: number, payload: ServicioRequestDTO) =>
    apiRequest<ServicioResponseDTO>(`/catalogo/servicios/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoServicio: (id: number, payload: EstadoActivoRequestDTO) =>
    apiRequest<ServicioResponseDTO>(`/catalogo/servicios/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarServicio: (id: number) =>
    apiRequest<void>(`/catalogo/servicios/${id}`, {
      method: 'DELETE',
    }),

  // Profesionales, Horarios y Bloqueos (FUNC-03, FUNC-04, FUNC-10 + ABMC)
  listarProfesionales: (params?: {
    especialidadId?: number;
    servicioId?: number;
    sedeId?: number;
    modalidad?: ModalidadAtencion;
    activo?: boolean;
  }) =>
    apiRequest<ProfesionalResponseDTO[]>('/catalogo/profesionales', {
      query: params,
    }),
  crearProfesional: (payload: ProfesionalRequestDTO) =>
    apiRequest<ProfesionalResponseDTO>('/catalogo/profesionales', {
      method: 'POST',
      body: payload,
    }),
  actualizarProfesional: (id: number, payload: ProfesionalEdicionRequestDTO) =>
    apiRequest<ProfesionalResponseDTO>(`/catalogo/profesionales/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoProfesional: (id: number, payload: EstadoActivoRequestDTO) =>
    apiRequest<ProfesionalResponseDTO>(`/catalogo/profesionales/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarProfesional: (id: number) =>
    apiRequest<void>(`/catalogo/profesionales/${id}`, {
      method: 'DELETE',
    }),
  obtenerMiPerfilProfesional: () =>
    apiRequest<ProfesionalResponseDTO>('/catalogo/profesionales/mi-perfil'),
  actualizarMiPerfilProfesional: (payload: ProfesionalPerfilUpdateRequestDTO) =>
    apiRequest<ProfesionalResponseDTO>('/catalogo/profesionales/mi-perfil', {
      method: 'PATCH',
      body: payload,
    }),
  actualizarServiciosProfesional: (id: number, payload: ProfesionalServiciosRequestDTO) =>
    apiRequest<ProfesionalResponseDTO>(`/catalogo/profesionales/${id}/servicios`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarConsultoriosProfesional: (id: number, payload: ProfesionalConsultoriosRequestDTO) =>
    apiRequest<ProfesionalResponseDTO>(`/catalogo/profesionales/${id}/consultorios`, {
      method: 'PUT',
      body: payload,
    }),
  obtenerAgendaProfesional: (id: number) =>
    apiRequest<AgendaProfesionalResponseDTO>(`/catalogo/profesionales/${id}/horarios`),
  registrarHorarioProfesional: (id: number, payload: HorarioProfesionalRequestDTO) =>
    apiRequest<HorarioProfesionalResponseDTO>(`/catalogo/profesionales/${id}/horarios`, {
      method: 'POST',
      body: payload,
    }),
  actualizarHorarioProfesional: (
    profesionalId: number,
    horarioId: number,
    payload: HorarioProfesionalRequestDTO,
  ) =>
    apiRequest<HorarioProfesionalResponseDTO>(
      `/catalogo/profesionales/${profesionalId}/horarios/${horarioId}`,
      {
        method: 'PUT',
        body: payload,
      },
    ),
  actualizarEstadoHorarioProfesional: (
    profesionalId: number,
    horarioId: number,
    payload: EstadoActivoRequestDTO,
  ) =>
    apiRequest<HorarioProfesionalResponseDTO>(
      `/catalogo/profesionales/${profesionalId}/horarios/${horarioId}/estado`,
      {
        method: 'PATCH',
        body: payload,
      },
    ),
  eliminarHorarioProfesional: (profesionalId: number, horarioId: number) =>
    apiRequest<void>(`/catalogo/profesionales/${profesionalId}/horarios/${horarioId}`, {
      method: 'DELETE',
    }),
  registrarBloqueoProfesional: (id: number, payload: BloqueoAgendaRequestDTO) =>
    apiRequest<BloqueoAgendaResponseDTO>(`/catalogo/profesionales/${id}/bloqueos`, {
      method: 'POST',
      body: payload,
    }),
  actualizarBloqueoProfesional: (
    profesionalId: number,
    bloqueoId: number,
    payload: BloqueoAgendaRequestDTO,
  ) =>
    apiRequest<BloqueoAgendaResponseDTO>(
      `/catalogo/profesionales/${profesionalId}/bloqueos/${bloqueoId}`,
      {
        method: 'PUT',
        body: payload,
      },
    ),
  eliminarBloqueoProfesional: (profesionalId: number, bloqueoId: number) =>
    apiRequest<void>(`/catalogo/profesionales/${profesionalId}/bloqueos/${bloqueoId}`, {
      method: 'DELETE',
    }),

  // Compatibilidad Estática/Parametrizada (FUNC-05 / RN-01 / RN-02)
  evaluarCompatibilidad: (params: {
    profesionalId: number;
    servicioId: number;
    fecha: string;
    horaInicio: string;
  }) =>
    apiRequest<CompatibilidadRecursoDTO>('/catalogo/compatibilidad', {
      query: params,
    }),

  // Ofertas de Packs de Sesiones
  listarPacks: (params?: { profesionalId?: number; servicioId?: number; activo?: boolean }) =>
    apiRequest<PackOfertaDTO[]>('/catalogo/packs', {
      query: params,
    }),
  obtenerPack: (id: number) => apiRequest<PackOfertaDTO>(`/catalogo/packs/${id}`),
  crearPack: (payload: PackOfertaRequestDTO) =>
    apiRequest<PackOfertaDTO>('/catalogo/packs', {
      method: 'POST',
      body: payload,
    }),
  actualizarPack: (id: number, payload: PackOfertaRequestDTO) =>
    apiRequest<PackOfertaDTO>(`/catalogo/packs/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  actualizarEstadoPack: (id: number, payload: EstadoActivoRequestDTO) =>
    apiRequest<PackOfertaDTO>(`/catalogo/packs/${id}/estado`, {
      method: 'PATCH',
      body: payload,
    }),
  eliminarPack: (id: number) =>
    apiRequest<void>(`/catalogo/packs/${id}`, {
      method: 'DELETE',
    }),
};
