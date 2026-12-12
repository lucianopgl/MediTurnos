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
  EstadoOperativoRequestDTO,
  HorarioProfesionalRequestDTO,
  HorarioProfesionalResponseDTO,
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
  // Sedes (FUNC-01)
  listarSedes: (activa?: boolean) =>
    apiRequest<SedeResponseDTO[]>('/catalogo/sedes', {
      query: { activa },
    }),
  crearSede: (payload: SedeRequestDTO) =>
    apiRequest<SedeResponseDTO>('/catalogo/sedes', {
      method: 'POST',
      body: payload,
    }),

  // Consultorios (FUNC-01)
  listarConsultorios: (params?: { sedeId?: number; operativo?: boolean }) =>
    apiRequest<ConsultorioResponseDTO[]>('/catalogo/consultorios', {
      query: params,
    }),
  crearConsultorio: (payload: ConsultorioRequestDTO) =>
    apiRequest<ConsultorioResponseDTO>('/catalogo/consultorios', {
      method: 'POST',
      body: payload,
    }),
  actualizarEstadoConsultorio: (id: number, payload: EstadoOperativoRequestDTO) =>
    apiRequest<ConsultorioResponseDTO>(`/catalogo/consultorios/${id}/estado-operativo`, {
      method: 'PATCH',
      body: payload,
    }),

  // Equipamientos (FUNC-01)
  listarEquipamientos: (params?: { sedeId?: number; operativo?: boolean }) =>
    apiRequest<EquipamientoResponseDTO[]>('/catalogo/equipamientos', {
      query: params,
    }),
  crearEquipamiento: (payload: EquipamientoRequestDTO) =>
    apiRequest<EquipamientoResponseDTO>('/catalogo/equipamientos', {
      method: 'POST',
      body: payload,
    }),
  actualizarEstadoEquipamiento: (id: number, payload: EstadoOperativoRequestDTO) =>
    apiRequest<EquipamientoResponseDTO>(`/catalogo/equipamientos/${id}/estado-operativo`, {
      method: 'PATCH',
      body: payload,
    }),

  // Especialidades (FUNC-02)
  listarEspecialidades: (activa?: boolean) =>
    apiRequest<EspecialidadResponseDTO[]>('/catalogo/especialidades', {
      query: { activa },
    }),
  crearEspecialidad: (payload: EspecialidadRequestDTO) =>
    apiRequest<EspecialidadResponseDTO>('/catalogo/especialidades', {
      method: 'POST',
      body: payload,
    }),

  // Servicios (FUNC-02)
  listarServicios: (params?: { especialidadId?: number; activo?: boolean }) =>
    apiRequest<ServicioResponseDTO[]>('/catalogo/servicios', {
      query: params,
    }),
  crearServicio: (payload: ServicioRequestDTO) =>
    apiRequest<ServicioResponseDTO>('/catalogo/servicios', {
      method: 'POST',
      body: payload,
    }),

  // Profesionales, Horarios y Bloqueos (FUNC-03, FUNC-04, FUNC-10)
  listarProfesionales: (params?: {
    especialidadId?: number;
    servicioId?: number;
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
  obtenerAgendaProfesional: (id: number) =>
    apiRequest<AgendaProfesionalResponseDTO>(`/catalogo/profesionales/${id}/horarios`),
  registrarHorarioProfesional: (id: number, payload: HorarioProfesionalRequestDTO) =>
    apiRequest<HorarioProfesionalResponseDTO>(`/catalogo/profesionales/${id}/horarios`, {
      method: 'POST',
      body: payload,
    }),
  registrarBloqueoProfesional: (id: number, payload: BloqueoAgendaRequestDTO) =>
    apiRequest<BloqueoAgendaResponseDTO>(`/catalogo/profesionales/${id}/bloqueos`, {
      method: 'POST',
      body: payload,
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
};
