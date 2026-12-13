package utn.frc.backend.mediturnos.reservas.controller;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.ImpactoRecursoTurnosDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacientePerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacienteResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.RegistroPacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.TipoRecursoCatalogo;
import utn.frc.backend.mediturnos.reservas.service.CategoriaClienteService;
import utn.frc.backend.mediturnos.reservas.service.CuentaCorrienteService;
import utn.frc.backend.mediturnos.reservas.service.NotificacionService;
import utn.frc.backend.mediturnos.reservas.service.PacienteService;
import utn.frc.backend.mediturnos.reservas.service.PackPacienteService;
import utn.frc.backend.mediturnos.reservas.service.RecursoCatalogoOrquestadorService;
import utn.frc.backend.mediturnos.reservas.service.TurnoService;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReservasControllersSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private PacienteService pacienteService;

    @MockBean
    private TurnoService turnoService;

    @MockBean
    private NotificacionService notificacionService;

    @MockBean
    private RecursoCatalogoOrquestadorService recursoCatalogoOrquestadorService;

    @MockBean
    private CategoriaClienteService categoriaClienteService;

    @MockBean
    private PackPacienteService packPacienteService;

    @MockBean
    private CuentaCorrienteService cuentaCorrienteService;

    @Test
    @DisplayName("CV-08: Petición sin token JWT debe retornar 401 Unauthorized")
    void testAccesoSinAutenticacionRetorna401() throws Exception {
        mockMvc.perform(get("/api/reservas/notificaciones"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("CV-08: ROL_PACIENTE no tiene permisos para auditar notificaciones (exclusivo ADMIN) -> 403 Forbidden")
    @WithMockUser(username = "paciente", authorities = {"ROL_PACIENTE"})
    void testRolPacienteAccesoNotificacionesRetorna403() throws Exception {
        mockMvc.perform(get("/api/reservas/notificaciones"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("CV-08: ROL_PACIENTE no puede bloquear agenda médica (exclusivo PROFESIONAL / ADMIN) -> 403 Forbidden")
    @WithMockUser(username = "paciente", authorities = {"ROL_PACIENTE"})
    void testRolPacienteBloqueoAgendaRetorna403() throws Exception {
        mockMvc.perform(post("/api/reservas/turnos/cancelacion-bloque-profesional")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {
                            "profesionalId": 1,
                            "fecha": "2026-11-20",
                            "horaInicio": "08:00:00",
                            "horaFin": "12:00:00",
                            "motivo": "Congreso médico"
                        }
                        """))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("CV-08: ROL_ADMIN tiene acceso a la auditoría de notificaciones -> 200 OK")
    @WithMockUser(username = "admin", authorities = {"ROL_ADMIN"})
    void testRolAdminAccesoNotificacionesRetorna200() throws Exception {
        when(notificacionService.listarNotificaciones(null, null)).thenReturn(List.of());

        mockMvc.perform(get("/api/reservas/notificaciones"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("CV-08: Endpoint público /actuator/health accesible sin autenticación -> 200 OK")
    void testActuatorHealthPublico() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("HU-01: POST /api/reservas/pacientes/registro es público (sin token) y retorna 201 Created")
    void testRegistroPacientePublico() throws Exception {
        when(pacienteService.registrarCuentaPaciente(any(RegistroPacienteRequestDTO.class)))
                .thenReturn(PacienteResponseDTO.builder()
                        .id(10L)
                        .keycloakSub("kc-sub-10")
                        .nombre("Lucía")
                        .apellido("Fernández")
                        .email("lucia@test.com")
                        .telefonoWhatsapp("+5493515550999")
                        .build());

        mockMvc.perform(post("/api/reservas/pacientes/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {
                            "username": "lucia.f",
                            "password": "ClaveSegura2026",
                            "dni": "41222333",
                            "nombre": "Lucía",
                            "apellido": "Fernández",
                            "email": "lucia@test.com",
                            "telefonoWhatsapp": "+5493515550999"
                        }
                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(10L))
                .andExpect(jsonPath("$.keycloakSub").value("kc-sub-10"));
    }

    @Test
    @DisplayName("HU-03: PATCH /api/reservas/pacientes/mi-perfil restringido a ROL_PACIENTE")
    @WithMockUser(username = "prof", authorities = {"ROL_PROFESIONAL"})
    void testPatchMiPerfilPacienteConRolProfesionalRetorna403() throws Exception {
        mockMvc.perform(patch("/api/reservas/pacientes/mi-perfil")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {
                            "telefonoWhatsapp": "+5493515551111"
                        }
                        """))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HU-03: PATCH /api/reservas/pacientes/mi-perfil con ROL_PACIENTE retorna 200 OK")
    @WithMockUser(username = "paciente", authorities = {"ROL_PACIENTE"})
    void testPatchMiPerfilPacienteConRolPacienteRetorna200() throws Exception {
        when(pacienteService.actualizarMiPerfil(any(PacientePerfilUpdateRequestDTO.class)))
                .thenReturn(PacienteResponseDTO.builder()
                        .id(1L)
                        .telefonoWhatsapp("+5493515551111")
                        .build());

        mockMvc.perform(patch("/api/reservas/pacientes/mi-perfil")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {
                            "telefonoWhatsapp": "+5493515551111"
                        }
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telefonoWhatsapp").value("+5493515551111"));
    }

    @Test
    @DisplayName("MMP: Endpoints de orquestación /api/reservas/recursos/** restringidos a ROL_ADMIN")
    @WithMockUser(username = "paciente", authorities = {"ROL_PACIENTE"})
    void testOrquestadorRecursosBloqueadoParaPaciente() throws Exception {
        mockMvc.perform(get("/api/reservas/recursos/SEDE/1/impacto-turnos"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/reservas/recursos/SEDE/1/estado")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"activo\":false}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/reservas/recursos/SEDE/1"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("MMP: ROL_PROFESIONAL tampoco puede orquestar bajas de catálogo -> 403 Forbidden")
    @WithMockUser(username = "prof", authorities = {"ROL_PROFESIONAL"})
    void testOrquestadorRecursosBloqueadoParaProfesional() throws Exception {
        mockMvc.perform(patch("/api/reservas/recursos/EQUIPAMIENTO/1/estado")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"activo\":false}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("MMP: ROL_ADMIN puede consultar impacto, cambiar estado orquestado y eliminar seguro")
    @WithMockUser(username = "admin", authorities = {"ROL_ADMIN"})
    void testOrquestadorRecursosPermitidoParaAdmin() throws Exception {
        when(recursoCatalogoOrquestadorService.consultarImpacto(TipoRecursoCatalogo.SEDE, 1L))
                .thenReturn(ImpactoRecursoTurnosDTO.builder()
                        .tipoRecurso(TipoRecursoCatalogo.SEDE)
                        .recursoId(1L)
                        .totalTurnosHistoricos(2L)
                        .turnosFuturosActivos(1)
                        .eliminacionFisicaPermitida(false)
                        .build());

        when(recursoCatalogoOrquestadorService.actualizarEstadoRecurso(
                eq(TipoRecursoCatalogo.SEDE), eq(1L), any(EstadoRecursoCatalogoRequestDTO.class)))
                .thenReturn(EstadoRecursoCatalogoResponseDTO.builder()
                        .tipoRecurso(TipoRecursoCatalogo.SEDE)
                        .recursoId(1L)
                        .activo(false)
                        .reprogramacionAplicada(true)
                        .cantidadTurnosAfectados(1)
                        .turnosAfectadosIds(List.of(99L))
                        .build());

        doNothing().when(recursoCatalogoOrquestadorService).eliminarRecursoSeguro(TipoRecursoCatalogo.EQUIPAMIENTO, 5L);

        mockMvc.perform(get("/api/reservas/recursos/SEDE/1/impacto-turnos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTurnosHistoricos").value(2L))
                .andExpect(jsonPath("$.eliminacionFisicaPermitida").value(false));

        mockMvc.perform(patch("/api/reservas/recursos/SEDE/1/estado")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"activo\":false,\"reprogramarTurnosFuturos\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cantidadTurnosAfectados").value(1));

        mockMvc.perform(delete("/api/reservas/recursos/EQUIPAMIENTO/5"))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("Feature Packs y Pagos: seguridad de endpoints de categorías, packs y cuenta corriente")
    @WithMockUser(username = "paciente", authorities = {"ROL_PACIENTE"})
    void testSeguridadPacksYResumenParaPaciente() throws Exception {
        mockMvc.perform(post("/api/reservas/categorias-cliente")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"VIP\",\"porcentajeDescuento\":25}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/reservas/resumen-financiero"))
                .andExpect(status().isForbidden());

        when(cuentaCorrienteService.obtenerMiCuentaPaciente())
                .thenReturn(utn.frc.backend.mediturnos.reservas.dto.MiCuentaPacienteDTO.builder()
                        .pacienteId(1L)
                        .pacienteNombreCompleto("Juan Pérez")
                        .cuentasPorProfesional(List.of())
                        .pagosRecientes(List.of())
                        .build());

        mockMvc.perform(get("/api/reservas/cuentas-corrientes/mi-cuenta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pacienteId").value(1L));

        mockMvc.perform(get("/api/reservas/categorias-cliente"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/reservas/turnos/1/pagos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"medioPago\":\"EFECTIVO\",\"monto\":10000}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/reservas/packs-paciente/1/pagos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"medioPago\":\"EFECTIVO\",\"monto\":12000}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Gestión del profesional: puede buscar paciente por DNI, agendar, reprogramar y cancelar turnos")
    @WithMockUser(username = "prof", authorities = {"ROL_PROFESIONAL"})
    void testSeguridadGestionTurnosYBUsquedaDniParaProfesional() throws Exception {
        when(pacienteService.obtenerPorDniExacto("40111222"))
                .thenReturn(PacienteResponseDTO.builder().id(1L).dni("40111222").nombre("Juan").apellido("Pérez").build());

        mockMvc.perform(get("/api/reservas/pacientes/dni/40111222"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dni").value("40111222"));

        when(turnoService.solicitarTurno(any()))
                .thenReturn(utn.frc.backend.mediturnos.reservas.dto.TurnoResponseDTO.builder()
                        .id(20L).estado(utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO).build());

        mockMvc.perform(post("/api/reservas/turnos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pacienteId\":1,\"profesionalId\":1,\"servicioId\":5,\"fecha\":\"2026-11-20\",\"horaInicio\":\"10:00:00\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(20L));

        when(turnoService.reprogramarTurno(eq(20L), any()))
                .thenReturn(utn.frc.backend.mediturnos.reservas.dto.TurnoResponseDTO.builder()
                        .id(20L).estado(utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO).build());

        mockMvc.perform(put("/api/reservas/turnos/20/reprogramacion")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nuevaFecha\":\"2026-11-21\",\"nuevaHoraInicio\":\"11:00:00\"}"))
                .andExpect(status().isOk());

        when(turnoService.cancelarTurnoPaciente(20L))
                .thenReturn(utn.frc.backend.mediturnos.reservas.dto.TurnoResponseDTO.builder()
                        .id(20L).estado(utn.frc.backend.mediturnos.common.enums.EstadoTurno.CANCELADO_PACIENTE).build());

        mockMvc.perform(patch("/api/reservas/turnos/20/cancelacion"))
                .andExpect(status().isOk());
    }
}
