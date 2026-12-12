package utn.frc.backend.mediturnos.catalogo.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import utn.frc.backend.mediturnos.catalogo.config.CustomSecurityExceptionHandler;
import utn.frc.backend.mediturnos.catalogo.config.SecurityConfig;
import utn.frc.backend.mediturnos.catalogo.dto.BloqueoAgendaResponseDTO;
import utn.frc.backend.mediturnos.catalogo.dto.EstadoActivoRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.EstadoOperativoRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.HorarioProfesionalRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.HorarioProfesionalResponseDTO;
import utn.frc.backend.mediturnos.catalogo.dto.PackOfertaRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalConsultoriosRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalEdicionRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalPerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalResponseDTO;
import utn.frc.backend.mediturnos.catalogo.dto.SedeRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.SedeResponseDTO;
import utn.frc.backend.mediturnos.catalogo.service.*;
import utn.frc.backend.mediturnos.common.dto.BloqueoAgendaRequestDTO;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest
@ActiveProfiles("test")
@Import({SecurityConfig.class, CustomSecurityExceptionHandler.class})
class CatalogoControllersSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private SedeService sedeService;

    @MockBean
    private ConsultorioService consultorioService;

    @MockBean
    private EquipamientoService equipamientoService;

    @MockBean
    private EspecialidadService especialidadService;

    @MockBean
    private ServicioService servicioService;

    @MockBean
    private ProfesionalService profesionalService;

    @MockBean
    private CompatibilidadService compatibilidadService;

    @MockBean
    private PackOfertaService packOfertaService;

    @Test
    @DisplayName("CV-08: Petición sin token JWT a GET /api/catalogo/sedes retorna 401 Unauthorized")
    void testGetSedes_SinToken_Retorna401() throws Exception {
        mockMvc.perform(get("/api/catalogo/sedes")
                        .header("X-Correlation-Id", "test-corr-001"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.ruleCode").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.correlationId").value("test-corr-001"));
    }

    @Test
    @DisplayName("CV-08: Petición con ROL_PACIENTE a endpoint exclusivo de admin retorna 403 Forbidden")
    void testPostSede_ConRolPaciente_Retorna403() throws Exception {
        SedeRequestDTO request = SedeRequestDTO.builder()
                .nombre("Nueva Sede")
                .direccion("Calle Falsa 123")
                .activa(true)
                .build();

        mockMvc.perform(post("/api/catalogo/sedes")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request))
                        .header("X-Correlation-Id", "test-corr-002"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.ruleCode").value("FORBIDDEN"))
                .andExpect(jsonPath("$.correlationId").value("test-corr-002"));
    }

    @Test
    @DisplayName("CV-08: Petición con ROL_PACIENTE a PATCH estado-operativo retorna 403 Forbidden")
    void testPatchEquipamiento_ConRolPaciente_Retorna403() throws Exception {
        EstadoOperativoRequestDTO request = new EstadoOperativoRequestDTO(false);

        mockMvc.perform(patch("/api/catalogo/equipamientos/1/estado-operativo")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("CV-08: Petición con ROL_ADMIN a POST /api/catalogo/sedes retorna 201 Created")
    void testPostSede_ConRolAdmin_Retorna201() throws Exception {
        SedeRequestDTO request = SedeRequestDTO.builder()
                .nombre("Sede Norte")
                .direccion("Av. Juan B. Justo 5000")
                .activa(true)
                .build();

        SedeResponseDTO response = SedeResponseDTO.builder()
                .id(3L)
                .nombre("Sede Norte")
                .direccion("Av. Juan B. Justo 5000")
                .activa(true)
                .build();

        when(sedeService.registrarSede(any())).thenReturn(response);

        mockMvc.perform(post("/api/catalogo/sedes")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(3L))
                .andExpect(jsonPath("$.nombre").value("Sede Norte"));
    }

    @Test
    @DisplayName("GET /api/catalogo/sedes con ROL_PACIENTE retorna 200 OK")
    void testGetSedes_ConRolPaciente_Retorna200() throws Exception {
        when(sedeService.listarSedes(null)).thenReturn(List.of(
                SedeResponseDTO.builder().id(1L).nombre("Sede Centro").build()
        ));

        mockMvc.perform(get("/api/catalogo/sedes")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].nombre").value("Sede Centro"));
    }

    @Test
    @DisplayName("GET y PATCH /api/catalogo/profesionales/mi-perfil restringidos a ROL_PROFESIONAL")
    void testMiPerfilProfesionalSeguridad() throws Exception {
        ProfesionalResponseDTO dto = ProfesionalResponseDTO.builder()
                .id(1L)
                .nombre("Carlos")
                .apellido("González")
                .telefonoWhatsapp("+5493515550301")
                .build();
        when(profesionalService.obtenerMiPerfil()).thenReturn(dto);
        when(profesionalService.actualizarMiPerfil(any())).thenReturn(dto);

        // ROL_PACIENTE no puede acceder a /mi-perfil de profesional -> 403
        mockMvc.perform(get("/api/catalogo/profesionales/mi-perfil")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isForbidden());

        // ROL_PROFESIONAL accede a GET y PATCH /mi-perfil -> 200 OK
        mockMvc.perform(get("/api/catalogo/profesionales/mi-perfil")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telefonoWhatsapp").value("+5493515550301"));

        ProfesionalPerfilUpdateRequestDTO updateReq = ProfesionalPerfilUpdateRequestDTO.builder()
                .telefonoWhatsapp("+5493515559999")
                .build();
        mockMvc.perform(patch("/api/catalogo/profesionales/mi-perfil")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk());

        // Cualquier usuario autenticado puede consultar GET /api/catalogo/profesionales/{id}
        when(profesionalService.obtenerPorId(1L)).thenReturn(dto);
        mockMvc.perform(get("/api/catalogo/profesionales/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1L));
    }

    @Test
    @DisplayName("Seguridad ABMC: ROL_PACIENTE recibe 403 en PUT, PATCH estado y DELETE de catálogo")
    void testAbmcEndpoints_ConRolPaciente_Retorna403() throws Exception {
        SedeRequestDTO sedeReq = SedeRequestDTO.builder().nombre("Sede X").direccion("Dir 123").build();
        EstadoActivoRequestDTO estadoReq = new EstadoActivoRequestDTO(false);
        ProfesionalEdicionRequestDTO profReq = ProfesionalEdicionRequestDTO.builder()
                .especialidadId(1L)
                .consultoriosIds(List.of(1L))
                .matricula("MP-1")
                .nombre("A")
                .apellido("B")
                .email("a@b.com")
                .build();

        mockMvc.perform(put("/api/catalogo/sedes/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sedeReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/catalogo/sedes/1/estado")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(estadoReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/catalogo/sedes/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/catalogo/profesionales/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(profReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/catalogo/profesionales/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/catalogo/profesionales/1/horarios/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Seguridad ABMC: ROL_ADMIN puede editar, cambiar estado y eliminar recursos maestros")
    void testAbmcEndpoints_ConRolAdmin_Retorna200Y204() throws Exception {
        SedeRequestDTO sedeReq = SedeRequestDTO.builder().nombre("Sede Editada").direccion("Dir 456").build();
        SedeResponseDTO sedeResp = SedeResponseDTO.builder().id(1L).nombre("Sede Editada").activa(false).build();
        EstadoActivoRequestDTO estadoReq = new EstadoActivoRequestDTO(false);

        when(sedeService.actualizarSede(eq(1L), any())).thenReturn(sedeResp);
        when(sedeService.actualizarEstado(1L, false)).thenReturn(sedeResp);
        doNothing().when(sedeService).eliminarSede(1L);
        doNothing().when(especialidadService).eliminarEspecialidad(1L);
        doNothing().when(servicioService).eliminarServicio(1L);
        doNothing().when(profesionalService).eliminarProfesional(1L);

        mockMvc.perform(put("/api/catalogo/sedes/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sedeReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Sede Editada"));

        mockMvc.perform(patch("/api/catalogo/sedes/1/estado")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(estadoReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activa").value(false));

        mockMvc.perform(delete("/api/catalogo/sedes/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/catalogo/especialidades/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/catalogo/servicios/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/catalogo/profesionales/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN"))))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("Seguridad ABMC: ROL_PROFESIONAL gestiona horarios/bloqueos pero recibe 403 al intentar DELETE /profesionales/{id}")
    void testAbmcAgenda_ConRolProfesional() throws Exception {
        HorarioProfesionalRequestDTO horarioReq = HorarioProfesionalRequestDTO.builder()
                .diaSemana(DiaSemana.LUNES)
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(13, 0))
                .build();
        HorarioProfesionalResponseDTO horarioResp = HorarioProfesionalResponseDTO.builder()
                .id(10L)
                .profesionalId(1L)
                .diaSemana(DiaSemana.LUNES)
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(13, 0))
                .activo(false)
                .build();
        BloqueoAgendaRequestDTO bloqueoReq = BloqueoAgendaRequestDTO.builder()
                .fecha(LocalDate.of(2026, 12, 20))
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(11, 0))
                .motivo("Congreso")
                .build();
        BloqueoAgendaResponseDTO bloqueoResp = BloqueoAgendaResponseDTO.builder()
                .id(20L)
                .profesionalId(1L)
                .motivo("Congreso")
                .build();

        when(profesionalService.actualizarHorario(eq(1L), eq(10L), any())).thenReturn(horarioResp);
        when(profesionalService.actualizarEstadoHorario(1L, 10L, false)).thenReturn(horarioResp);
        doNothing().when(profesionalService).eliminarHorario(1L, 10L);
        when(profesionalService.actualizarBloqueo(eq(1L), eq(20L), any())).thenReturn(bloqueoResp);
        doNothing().when(profesionalService).eliminarBloqueo(1L, 20L);

        mockMvc.perform(put("/api/catalogo/profesionales/1/horarios/10")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(horarioReq)))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/catalogo/profesionales/1/horarios/10/estado")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new EstadoActivoRequestDTO(false))))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/catalogo/profesionales/1/horarios/10")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(put("/api/catalogo/profesionales/1/bloqueos/20")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bloqueoReq)))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/catalogo/profesionales/1/bloqueos/20")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL"))))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/catalogo/profesionales/1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL"))))
                .andExpect(status().isForbidden());

        // Gestión de consultorios propios (PUT /profesionales/{id}/consultorios)
        ProfesionalConsultoriosRequestDTO consReq = ProfesionalConsultoriosRequestDTO.builder()
                .consultoriosIds(List.of(1L, 4L))
                .build();
        when(profesionalService.actualizarConsultoriosAsignados(eq(1L), any()))
                .thenReturn(ProfesionalResponseDTO.builder().id(1L).build());

        mockMvc.perform(put("/api/catalogo/profesionales/1/consultorios")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(consReq)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/catalogo/profesionales/1/consultorios")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_ADMIN")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(consReq)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/catalogo/profesionales/1/consultorios")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(consReq)))
                .andExpect(status().isForbidden());

        // Ofertas de Packs de Sesiones (/api/catalogo/packs)
        PackOfertaRequestDTO packReq = PackOfertaRequestDTO.builder()
                .servicioId(5L)
                .nombre("Pack 4 Sesiones")
                .cantidadSesiones(4)
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotasDefault(4)
                .diasVigencia(90)
                .build();
        PackOfertaDTO packResp = PackOfertaDTO.builder()
                .id(1L)
                .profesionalId(1L)
                .servicioId(5L)
                .nombre("Pack 4 Sesiones")
                .cantidadSesiones(4)
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotasDefault(4)
                .activo(true)
                .build();

        when(packOfertaService.listar(null, null, null)).thenReturn(List.of(packResp));
        when(packOfertaService.registrar(any())).thenReturn(packResp);

        mockMvc.perform(get("/api/catalogo/packs")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Pack 4 Sesiones"));

        mockMvc.perform(post("/api/catalogo/packs")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PACIENTE")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(packReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/catalogo/packs")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROL_PROFESIONAL")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(packReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1L));
    }
}
