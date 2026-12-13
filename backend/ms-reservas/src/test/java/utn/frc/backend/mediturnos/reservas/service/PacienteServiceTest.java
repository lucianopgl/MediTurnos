package utn.frc.backend.mediturnos.reservas.service;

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
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakAdminClient;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakUserRegistrationDTO;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.ContactoProfesionalDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacientePerfilUpdateRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PacienteResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.RegistroPacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.repository.PacienteRepository;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PacienteServiceTest {

    @Mock
    private PacienteRepository pacienteRepository;

    @Mock
    private KeycloakAdminClient keycloakAdminClient;

    @Mock
    private TurnoRepository turnoRepository;

    @Mock
    private CatalogoClient catalogoClient;

    @InjectMocks
    private PacienteService pacienteService;

    @Test
    @DisplayName("HU-01: registrarCuentaPaciente crea usuario en Keycloak con ROL_PACIENTE y persiste paciente")
    void debeRegistrarCuentaPacienteEnKeycloakYBaseDeDatos() {
        when(pacienteRepository.existsByDni("40999888")).thenReturn(false);
        when(pacienteRepository.existsByEmail("laura@test.com")).thenReturn(false);
        when(keycloakAdminClient.crearUsuarioConRol(any(KeycloakUserRegistrationDTO.class)))
                .thenReturn("kc-pac-uuid-001");
        when(pacienteRepository.saveAndFlush(any(Paciente.class))).thenAnswer(inv -> {
            Paciente p = inv.getArgument(0);
            p.setId(5L);
            return p;
        });

        RegistroPacienteRequestDTO request = RegistroPacienteRequestDTO.builder()
                .username("laura.pac")
                .password("ClaveSegura2026")
                .dni("40999888")
                .nombre("Laura")
                .apellido("Sánchez")
                .email("Laura@test.com")
                .telefonoWhatsapp("+5493515550888")
                .direccion("Av. Colón 1280")
                .build();

        PacienteResponseDTO response = pacienteService.registrarCuentaPaciente(request);

        assertEquals(5L, response.getId());
        assertEquals("kc-pac-uuid-001", response.getKeycloakSub());
        assertEquals("laura@test.com", response.getEmail());
        assertEquals("Av. Colón 1280", response.getDireccion());
        assertEquals(0, response.getCantidadPenalizaciones());
        verify(keycloakAdminClient).crearUsuarioConRol(argThat(dto ->
                "laura.pac".equals(dto.getUsername()) && "ROL_PACIENTE".equals(dto.getRoleName())));
        verify(keycloakAdminClient, never()).eliminarUsuario(any());
    }

    @Test
    @DisplayName("HU-01: DNI duplicado falla con 409 sin invocar a Keycloak")
    void debeRechazarDniDuplicadoSinInvocarKeycloak() {
        when(pacienteRepository.existsByDni("40111222")).thenReturn(true);

        RegistroPacienteRequestDTO request = RegistroPacienteRequestDTO.builder()
                .username("juan.dup")
                .password("ClaveSegura2026")
                .dni("40111222")
                .nombre("Juan")
                .apellido("Duplicado")
                .email("nuevo@test.com")
                .telefonoWhatsapp("+5493515550000")
                .build();

        assertThrows(RecursoNoDisponibleException.class, () -> pacienteService.registrarCuentaPaciente(request));
        verifyNoInteractions(keycloakAdminClient);
    }

    @Test
    @DisplayName("HU-01: Si falla persistencia en PostgreSQL, ejecuta rollback compensatorio en Keycloak")
    void debeEjecutarRollbackEnKeycloakSiFallaPersistencia() {
        when(pacienteRepository.existsByDni("40777666")).thenReturn(false);
        when(pacienteRepository.existsByEmail("errorbd@test.com")).thenReturn(false);
        when(keycloakAdminClient.crearUsuarioConRol(any())).thenReturn("kc-pac-rollback-002");
        when(pacienteRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("error BD"));

        RegistroPacienteRequestDTO request = RegistroPacienteRequestDTO.builder()
                .username("error.bd")
                .password("ClaveSegura2026")
                .dni("40777666")
                .nombre("Error")
                .apellido("BD")
                .email("errorbd@test.com")
                .telefonoWhatsapp("+5493515550777")
                .build();

        assertThrows(DataIntegrityViolationException.class, () -> pacienteService.registrarCuentaPaciente(request));
        verify(keycloakAdminClient).eliminarUsuario("kc-pac-rollback-002");
    }

    @Test
    @DisplayName("HU-03: actualizarMiPerfil actualiza el WhatsApp del paciente autenticado")
    void debeActualizarTelefonoDelPacienteAutenticado() {
        Jwt jwt = mock(Jwt.class);
        when(jwt.getSubject()).thenReturn("sub-pac-001");
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(jwt);
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(ctx);

        Paciente paciente = Paciente.builder()
                .id(1L)
                .keycloakSub("sub-pac-001")
                .dni("40111222")
                .nombre("Juan")
                .apellido("Pérez")
                .email("juan@test.com")
                .telefonoWhatsapp("+5493515550101")
                .activo(true)
                .build();

        when(pacienteRepository.findByKeycloakSub("sub-pac-001")).thenReturn(Optional.of(paciente));
        when(pacienteRepository.save(any(Paciente.class))).thenAnswer(inv -> inv.getArgument(0));

        PacienteResponseDTO updated = pacienteService.actualizarMiPerfil(
                PacientePerfilUpdateRequestDTO.builder()
                        .telefonoWhatsapp("+5493515559876")
                        .direccion("Bv. San Juan 450")
                        .build());

        assertEquals("+5493515559876", updated.getTelefonoWhatsapp());
        assertEquals("Bv. San Juan 450", updated.getDireccion());
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Profesional solo ve pacientes con turnos propios; Admin ve todos; búsqueda puntual por DNI funciona")
    void debeFiltrarPacientesPorRolYPermitirBusquedaPorDni() {
        Paciente pacConTurno = Paciente.builder()
                .id(1L).dni("40111222").nombre("Juan").apellido("Pérez").email("juan@test.com").activo(true)
                .build();
        Paciente pacSinTurno = Paciente.builder()
                .id(2L).dni("35123456").nombre("María").apellido("Gómez").email("maria@test.com").activo(true)
                .build();

        Authentication authProf = mock(Authentication.class);
        doReturn(List.of(new SimpleGrantedAuthority("ROL_PROFESIONAL"))).when(authProf).getAuthorities();
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(authProf);
        SecurityContextHolder.setContext(ctx);

        when(catalogoClient.obtenerMiPerfilProfesional())
                .thenReturn(ContactoProfesionalDTO.builder().id(2L).build());
        when(turnoRepository.buscarPacientesConTurnosPorProfesional(2L))
                .thenReturn(List.of(pacConTurno));

        List<PacienteResponseDTO> listaProf = pacienteService.listarPacientes(null);
        assertEquals(1, listaProf.size());
        assertEquals("Juan", listaProf.get(0).getNombre());
        verify(pacienteRepository, never()).findAllByOrderByApellidoAscNombreAsc();

        Authentication authAdmin = mock(Authentication.class);
        doReturn(List.of(new SimpleGrantedAuthority("ROL_ADMIN"))).when(authAdmin).getAuthorities();
        when(ctx.getAuthentication()).thenReturn(authAdmin);
        when(pacienteRepository.findAllByOrderByApellidoAscNombreAsc())
                .thenReturn(List.of(pacConTurno, pacSinTurno));

        List<PacienteResponseDTO> listaAdmin = pacienteService.listarPacientes(null);
        assertEquals(2, listaAdmin.size());

        when(pacienteRepository.findByDni("35123456")).thenReturn(Optional.of(pacSinTurno));
        PacienteResponseDTO porDni = pacienteService.obtenerPorDniExacto(" 35123456 ");
        assertEquals(2L, porDni.getId());

        when(pacienteRepository.findByDni("99999999")).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> pacienteService.obtenerPorDniExacto("99999999"));

        SecurityContextHolder.clearContext();
    }
}
