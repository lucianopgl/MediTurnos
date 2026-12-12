package utn.frc.backend.mediturnos.catalogo.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalPerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ProfesionalResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Consultorio;
import utn.frc.backend.mediturnos.catalogo.entity.Especialidad;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Sede;
import utn.frc.backend.mediturnos.catalogo.repository.BloqueoProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.HorarioProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakAdminClient;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakUserRegistrationDTO;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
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

    @BeforeEach
    void setUp() {
        Sede sede = Sede.builder().id(1L).nombre("Sede Centro").activa(true).build();
        box101 = Consultorio.builder().id(1L).sede(sede).codigoNombre("Box 101").operativo(true).build();
        cardiologia = Especialidad.builder().id(1L).nombre("Cardiología").activa(true).build();
    }

    @Test
    @DisplayName("HU-02: Registrar profesional con contraseña crea cuenta en Keycloak con ROL_PROFESIONAL")
    void debeCrearCuentaEnKeycloakAlRegistrarProfesionalConPassword() {
        when(profesionalRepository.existsByMatriculaIgnoreCase("MP-99001")).thenReturn(false);
        when(profesionalRepository.existsByEmailIgnoreCase("nuevo@mediturnos.com.ar")).thenReturn(false);
        when(especialidadService.buscarEntidadPorId(1L)).thenReturn(cardiologia);
        when(consultorioService.buscarEntidadPorId(1L)).thenReturn(box101);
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
                .consultorioFijoId(1L)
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
        when(consultorioService.buscarEntidadPorId(1L)).thenReturn(box101);
        when(keycloakAdminClient.crearUsuarioConRol(any())).thenReturn("kc-prof-uuid-rollback");
        when(profesionalRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("error BD"));

        ProfesionalRequestDTO request = ProfesionalRequestDTO.builder()
                .password("ClaveSegura2026")
                .especialidadId(1L)
                .consultorioFijoId(1L)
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
        when(consultorioService.buscarEntidadPorId(1L)).thenReturn(box101);
        when(profesionalRepository.saveAndFlush(any(Profesional.class))).thenAnswer(inv -> {
            Profesional p = inv.getArgument(0);
            p.setId(20L);
            return p;
        });

        ProfesionalRequestDTO request = ProfesionalRequestDTO.builder()
                .keycloakSub("existing-sub-123")
                .especialidadId(1L)
                .consultorioFijoId(1L)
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
                .consultorioFijoId(1L)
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
                .consultorioFijo(box101)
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
}
