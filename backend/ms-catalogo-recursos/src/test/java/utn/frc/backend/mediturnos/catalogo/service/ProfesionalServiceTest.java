package utn.frc.backend.mediturnos.catalogo.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import utn.frc.backend.mediturnos.catalogo.dto.HorarioProfesionalRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.HorarioProfesionalResponseDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalPerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Consultorio;
import utn.frc.backend.mediturnos.catalogo.entity.Especialidad;
import utn.frc.backend.mediturnos.catalogo.entity.HorarioProfesional;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Sede;
import utn.frc.backend.mediturnos.catalogo.repository.BloqueoProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.HorarioProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakAdminClient;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakUserRegistrationDTO;

import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProfesionalServiceTest {

    @Mock
    private ProfesionalRepository profesionalRepository;

    @Mock
    private EspecialidadService especialidadService;

    @Mock
    private ConsultorioService consultorioService;

    @Mock
    private ServicioService servicioService;

    @Mock
    private HorarioProfesionalRepository horarioProfesionalRepository;

    @Mock
    private BloqueoProfesionalRepository bloqueoProfesionalRepository;

    @Mock
    private KeycloakAdminClient keycloakAdminClient;

    @InjectMocks
    private ProfesionalService profesionalService;

    private Especialidad cardiologia;
    private Consultorio box101;
    private Consultorio box201;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        Sede sede = Sede.builder().id(1L).nombre("Sede Centro").activa(true).build();
        Sede sedeCerro = Sede.builder().id(2L).nombre("Sede Cerro").activa(true).build();
        box101 = Consultorio.builder().id(1L).sede(sede).codigoNombre("Box 101").operativo(true).build();
        box201 = Consultorio.builder().id(4L).sede(sedeCerro).codigoNombre("Box 201").operativo(true).build();
        cardiologia = Especialidad.builder().id(1L).nombre("Cardiología").activa(true).build();
    }

    @Test
    @DisplayName("HU-02: Registrar profesional con contraseña crea cuenta en Keycloak con ROL_PROFESIONAL")
    void debeCrearCuentaEnKeycloakAlRegistrarProfesionalConPassword() {
        when(profesionalRepository.existsByMatriculaIgnoreCase("MP-99001")).thenReturn(false);
        when(profesionalRepository.existsByEmailIgnoreCase("nuevo@mediturnos.com.ar")).thenReturn(false);
        when(especialidadService.buscarEntidadPorId(1L)).thenReturn(cardiologia);
        when(consultorioService.buscarEntidadesPorIds(List.of(1L))).thenReturn(List.of(box101));
        when(keycloakAdminClient.crearUsuarioConRol(any(KeycloakUserRegistrationDTO.class)))
                .thenReturn("kc-prof-uuid-001");
        when(profesionalRepository.saveAndFlush(any(Profesional.class))).thenAnswer(inv -> {
            Profesional p = inv.getArgument(0);
            p.setId(15L);
            return p;
        });

        ProfesionalRequestDTO request = ProfesionalRequestDTO.builder()
                .username("dr.nuevo")
                .password("ClaveSegura2026")
                .especialidadId(1L)
                .consultoriosIds(List.of(1L))
                .matricula("MP-99001")
                .nombre("Mario")
                .apellido("Sosa")
                .email("nuevo@mediturnos.com.ar")
                .telefonoWhatsapp("+5493515559900")
                .serviciosIds(List.of())
                .build();

        ProfesionalResponseDTO response = profesionalService.registrarProfesional(request);

        assertEquals(15L, response.getId());
        assertEquals("kc-prof-uuid-001", response.getKeycloakSub());
        assertEquals("+5493515559900", response.getTelefonoWhatsapp());
        assertEquals(1, response.getConsultorios().size());
        assertEquals(1L, response.getConsultorios().getFirst().getId());
        verify(keycloakAdminClient).crearUsuarioConRol(argThat(dto ->
                "dr.nuevo".equals(dto.getUsername()) && "ROL_PROFESIONAL".equals(dto.getRoleName())));
        verify(keycloakAdminClient, never()).eliminarUsuario(any());
    }

    @Test
    @DisplayName("HU-02: Si falla la persistencia en BD luego de crear usuario en Keycloak, ejecuta rollback compensatorio")
    void debeEjecutarRollbackEnKeycloakSiFallaPersistenciaEnBD() {
        when(profesionalRepository.existsByMatriculaIgnoreCase("MP-99002")).thenReturn(false);
        when(profesionalRepository.existsByEmailIgnoreCase("falla@mediturnos.com.ar")).thenReturn(false);
        when(especialidadService.buscarEntidadPorId(1L)).thenReturn(cardiologia);
        when(consultorioService.buscarEntidadesPorIds(List.of(1L))).thenReturn(List.of(box101));
        when(keycloakAdminClient.crearUsuarioConRol(any())).thenReturn("kc-prof-uuid-rollback");
        when(profesionalRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("error BD"));

        ProfesionalRequestDTO request = ProfesionalRequestDTO.builder()
                .password("ClaveSegura2026")
                .especialidadId(1L)
                .consultoriosIds(List.of(1L))
                .matricula("MP-99002")
                .nombre("Ana")
                .apellido("Ruiz")
                .email("falla@mediturnos.com.ar")
                .build();

        assertThrows(DataIntegrityViolationException.class, () -> profesionalService.registrarProfesional(request));
        verify(keycloakAdminClient).eliminarUsuario("kc-prof-uuid-rollback");
    }

    @Test
    @DisplayName("Retrocompatibilidad: Registrar profesional enviando keycloakSub sin contraseña no invoca Keycloak")
    void debePermitirRegistroRetrocompatibleConKeycloakSub() {
        when(profesionalRepository.existsByKeycloakSub("existing-sub-123")).thenReturn(false);
        when(profesionalRepository.existsByMatriculaIgnoreCase("MP-11111")).thenReturn(false);
        when(profesionalRepository.existsByEmailIgnoreCase("legacy@mediturnos.com.ar")).thenReturn(false);
        when(especialidadService.buscarEntidadPorId(1L)).thenReturn(cardiologia);
        when(consultorioService.buscarEntidadesPorIds(List.of(1L))).thenReturn(List.of(box101));
        when(profesionalRepository.saveAndFlush(any(Profesional.class))).thenAnswer(inv -> {
            Profesional p = inv.getArgument(0);
            p.setId(20L);
            return p;
        });

        ProfesionalRequestDTO request = ProfesionalRequestDTO.builder()
                .keycloakSub("existing-sub-123")
                .especialidadId(1L)
                .consultoriosIds(List.of(1L))
                .matricula("MP-11111")
                .nombre("Luis")
                .apellido("Gómez")
                .email("legacy@mediturnos.com.ar")
                .build();

        ProfesionalResponseDTO response = profesionalService.registrarProfesional(request);

        assertEquals("existing-sub-123", response.getKeycloakSub());
        verifyNoInteractions(keycloakAdminClient);
    }

    @Test
    @DisplayName("Validación: Rechaza con 400 si no se envía ni password ni keycloakSub")
    void debeRechazarSiFaltanPasswordYKeycloakSub() {
        ProfesionalRequestDTO request = ProfesionalRequestDTO.builder()
                .especialidadId(1L)
                .consultoriosIds(List.of(1L))
                .matricula("MP-00001")
                .nombre("Sin")
                .apellido("Acceso")
                .email("sin@mediturnos.com.ar")
                .build();

        assertThrows(ReglaNegocioException.class, () -> profesionalService.registrarProfesional(request));
        verifyNoInteractions(keycloakAdminClient);
    }

    @Test
    @DisplayName("HU-03: actualizarMiPerfil actualiza telefonoWhatsapp del profesional autenticado")
    void debeActualizarTelefonoDelProfesionalAutenticado() {
        Jwt jwt = mock(Jwt.class);
        when(jwt.getSubject()).thenReturn("sub-prof-01");
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(jwt);
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(ctx);

        Profesional prof = Profesional.builder()
                .id(1L)
                .keycloakSub("sub-prof-01")
                .especialidad(cardiologia)
                .consultoriosAsignados(new HashSet<>(Set.of(box101)))
                .matricula("MP-34501")
                .nombre("Carlos")
                .apellido("González")
                .email("dr@test.com")
                .activo(true)
                .build();

        when(profesionalRepository.findWithDetailsByKeycloakSub("sub-prof-01")).thenReturn(Optional.of(prof));
        when(profesionalRepository.save(any(Profesional.class))).thenAnswer(inv -> inv.getArgument(0));

        ProfesionalResponseDTO updated = profesionalService.actualizarMiPerfil(
                new ProfesionalPerfilUpdateRequestDTO("+5493515551234"));

        assertEquals("+5493515551234", updated.getTelefonoWhatsapp());
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Multi-sede: permite registrar profesional sin consultorios físicos (0 consultorios, solo domicilio)")
    void debePermitirRegistrarProfesionalSinConsultorios() {
        when(profesionalRepository.existsByKeycloakSub("sub-dom-01")).thenReturn(false);
        when(profesionalRepository.existsByMatriculaIgnoreCase("MP-DOM-1")).thenReturn(false);
        when(profesionalRepository.existsByEmailIgnoreCase("dom@mediturnos.com.ar")).thenReturn(false);
        when(especialidadService.buscarEntidadPorId(1L)).thenReturn(cardiologia);
        when(consultorioService.buscarEntidadesPorIds(List.of())).thenReturn(List.of());
        when(profesionalRepository.saveAndFlush(any(Profesional.class))).thenAnswer(inv -> {
            Profesional p = inv.getArgument(0);
            p.setId(30L);
            return p;
        });

        ProfesionalResponseDTO response = profesionalService.registrarProfesional(ProfesionalRequestDTO.builder()
                .keycloakSub("sub-dom-01")
                .especialidadId(1L)
                .consultoriosIds(List.of())
                .matricula("MP-DOM-1")
                .nombre("Elena")
                .apellido("Domínguez")
                .email("dom@mediturnos.com.ar")
                .build());

        assertTrue(response.getConsultorios().isEmpty());
    }

    @Test
    @DisplayName("Autonomía profesional: ROL_PROFESIONAL actualiza sus propios consultorios, bloquea ajenos y rechaza quitar consultorio con horario activo")
    void debeGestionarConsultoriosConPropiedadYProtegerHorariosActivos() {
        Jwt jwt = mock(Jwt.class);
        when(jwt.getSubject()).thenReturn("sub-prof-01");
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(jwt);
        doReturn(List.of(new SimpleGrantedAuthority("ROL_PROFESIONAL"))).when(auth).getAuthorities();
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(ctx);

        Profesional prof = Profesional.builder()
                .id(1L)
                .keycloakSub("sub-prof-01")
                .especialidad(cardiologia)
                .consultoriosAsignados(new HashSet<>(Set.of(box101)))
                .serviciosHabilitados(new HashSet<>())
                .matricula("MP-34501")
                .nombre("Carlos")
                .apellido("González")
                .email("dr@test.com")
                .activo(true)
                .build();

        when(profesionalRepository.findWithDetailsById(1L)).thenReturn(Optional.of(prof));
        when(consultorioService.buscarEntidadesPorIds(List.of(1L, 4L))).thenReturn(List.of(box101, box201));
        when(profesionalRepository.save(any(Profesional.class))).thenAnswer(inv -> inv.getArgument(0));

        ProfesionalResponseDTO agregado = profesionalService.actualizarConsultoriosAsignados(1L, List.of(1L, 4L));
        assertEquals(2, agregado.getConsultorios().size());

        // Intento de quitar box101 cuando tiene horario activo -> 409 Conflict
        when(consultorioService.buscarEntidadesPorIds(List.of(4L))).thenReturn(List.of(box201));
        when(horarioProfesionalRepository.existsByProfesionalIdAndConsultorioIdAndActivoTrue(1L, 1L)).thenReturn(true);
        assertThrows(RecursoNoDisponibleException.class,
                () -> profesionalService.actualizarConsultoriosAsignados(1L, List.of(4L)));

        // Intento sobre otro profesional -> AccessDeniedException
        Profesional otro = Profesional.builder()
                .id(2L)
                .keycloakSub("sub-otro-prof")
                .especialidad(cardiologia)
                .consultoriosAsignados(new HashSet<>())
                .build();
        when(profesionalRepository.findWithDetailsById(2L)).thenReturn(Optional.of(otro));
        assertThrows(AccessDeniedException.class,
                () -> profesionalService.actualizarConsultoriosAsignados(2L, List.of(1L)));

        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Horarios: valida consultorio asignado en PRESENCIAL y rechaza consultorioId en DOMICILIO")
    void debeValidarUbicacionAlRegistrarHorarios() {
        Profesional prof = Profesional.builder()
                .id(1L)
                .keycloakSub("sub-prof-01")
                .especialidad(cardiologia)
                .consultoriosAsignados(new HashSet<>(Set.of(box101)))
                .matricula("MP-34501")
                .nombre("Carlos")
                .apellido("González")
                .email("dr@test.com")
                .activo(true)
                .build();

        when(profesionalRepository.findWithDetailsById(1L)).thenReturn(Optional.of(prof));
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(any(), any()))
                .thenReturn(List.of());
        when(horarioProfesionalRepository.save(any(HorarioProfesional.class))).thenAnswer(inv -> {
            HorarioProfesional h = inv.getArgument(0);
            h.setId(100L);
            return h;
        });

        // Presencial con consultorio asignado -> OK
        HorarioProfesionalResponseDTO okPresencial = profesionalService.registrarHorario(1L, HorarioProfesionalRequestDTO.builder()
                .diaSemana(DiaSemana.LUNES)
                .horaInicio(LocalTime.of(8, 0))
                .horaFin(LocalTime.of(12, 0))
                .modalidad(ModalidadAtencion.PRESENCIAL)
                .consultorioId(1L)
                .build());
        assertEquals(ModalidadAtencion.PRESENCIAL, okPresencial.getModalidad());
        assertEquals(1L, okPresencial.getConsultorioId());

        // Domicilio sin consultorio -> OK
        HorarioProfesionalResponseDTO okDomicilio = profesionalService.registrarHorario(1L, HorarioProfesionalRequestDTO.builder()
                .diaSemana(DiaSemana.MARTES)
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(13, 0))
                .modalidad(ModalidadAtencion.DOMICILIO)
                .build());
        assertEquals(ModalidadAtencion.DOMICILIO, okDomicilio.getModalidad());
        assertNull(okDomicilio.getConsultorioId());

        // Presencial con consultorio NO asignado -> 422 ReglaNegocioException
        assertThrows(ReglaNegocioException.class, () -> profesionalService.registrarHorario(1L,
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.MIERCOLES)
                        .horaInicio(LocalTime.of(8, 0))
                        .horaFin(LocalTime.of(12, 0))
                        .modalidad(ModalidadAtencion.PRESENCIAL)
                        .consultorioId(4L)
                        .build()));

        // Domicilio enviando consultorioId -> 400 ReglaNegocioException
        assertThrows(ReglaNegocioException.class, () -> profesionalService.registrarHorario(1L,
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.JUEVES)
                        .horaInicio(LocalTime.of(8, 0))
                        .horaFin(LocalTime.of(12, 0))
                        .modalidad(ModalidadAtencion.DOMICILIO)
                        .consultorioId(1L)
                        .build()));
    }
}
