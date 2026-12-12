package utn.frc.backend.mediturnos.catalogo.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import utn.frc.backend.mediturnos.catalogo.dto.PackOfertaRequestDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Especialidad;
import utn.frc.backend.mediturnos.catalogo.entity.PackOferta;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.PackOfertaRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PackOfertaServiceTest {

    @Mock
    private PackOfertaRepository packOfertaRepository;
    @Mock
    private ProfesionalRepository profesionalRepository;
    @Mock
    private ProfesionalService profesionalService;
    @Mock
    private ServicioService servicioService;

    @InjectMocks
    private PackOfertaService packOfertaService;

    private Profesional prof1;
    private Profesional prof2;
    private Servicio servHabilitado;
    private Servicio servNoHabilitado;

    @BeforeEach
    void setUp() {
        Especialidad esp = Especialidad.builder().id(1L).nombre("Cardiología").activa(true).build();
        servHabilitado = Servicio.builder()
                .id(5L)
                .especialidad(esp)
                .nombre("Consulta Cardiológica Clínica")
                .duracionMinutos(30)
                .costo(new BigDecimal("14000.00"))
                .activo(true)
                .build();
        servNoHabilitado = Servicio.builder()
                .id(4L)
                .especialidad(esp)
                .nombre("Consulta Clínica General")
                .duracionMinutos(30)
                .costo(new BigDecimal("12000.00"))
                .activo(true)
                .build();

        prof1 = Profesional.builder()
                .id(1L)
                .keycloakSub("sub-prof-1")
                .nombre("Carlos")
                .apellido("González")
                .serviciosHabilitados(Set.of(servHabilitado))
                .activo(true)
                .build();

        prof2 = Profesional.builder()
                .id(2L)
                .keycloakSub("sub-prof-2")
                .nombre("Laura")
                .apellido("Martínez")
                .serviciosHabilitados(Set.of(servHabilitado))
                .activo(true)
                .build();
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    private void mockAuth(String sub, String role) {
        Jwt jwt = Jwt.withTokenValue("tok")
                .header("alg", "none")
                .subject(sub)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
        Authentication auth = new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority(role)));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @Test
    @DisplayName("Profesional autenticado crea su oferta de pack para servicio habilitado")
    void testProfesionalCreaPackExitoso() {
        mockAuth("sub-prof-1", "ROL_PROFESIONAL");
        when(profesionalRepository.findWithDetailsByKeycloakSub("sub-prof-1")).thenReturn(Optional.of(prof1));
        when(servicioService.buscarEntidadPorId(5L)).thenReturn(servHabilitado);
        when(packOfertaRepository.save(any(PackOferta.class))).thenAnswer(i -> {
            PackOferta p = i.getArgument(0);
            p.setId(10L);
            return p;
        });

        PackOfertaRequestDTO req = PackOfertaRequestDTO.builder()
                .servicioId(5L)
                .nombre("Pack 4 Controles")
                .cantidadSesiones(4)
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotasDefault(4)
                .diasVigencia(90)
                .build();

        PackOfertaDTO res = packOfertaService.registrar(req);

        assertEquals(10L, res.getId());
        assertEquals(1L, res.getProfesionalId());
        assertEquals(new BigDecimal("14000.00"), res.getPrecioListaUnitario());
        assertEquals(new BigDecimal("48000.00"), res.getPrecioTotal());
        assertTrue(res.getActivo());
    }

    @Test
    @DisplayName("Rechaza crear pack si el servicio no está habilitado para el profesional")
    void testRechazaServicioNoHabilitado() {
        mockAuth("sub-prof-1", "ROL_PROFESIONAL");
        when(profesionalRepository.findWithDetailsByKeycloakSub("sub-prof-1")).thenReturn(Optional.of(prof1));
        when(servicioService.buscarEntidadPorId(4L)).thenReturn(servNoHabilitado);

        PackOfertaRequestDTO req = PackOfertaRequestDTO.builder()
                .servicioId(4L)
                .nombre("Pack Inválido")
                .cantidadSesiones(4)
                .precioTotal(new BigDecimal("40000.00"))
                .cantidadCuotasDefault(4)
                .build();

        assertThrows(ReglaNegocioException.class, () -> packOfertaService.registrar(req));
        verify(packOfertaRepository, never()).save(any());
    }

    @Test
    @DisplayName("Rechaza crear pack si cantidadCuotasDefault supera cantidadSesiones")
    void testRechazaCuotasMayoresASesiones() {
        mockAuth("sub-prof-1", "ROL_PROFESIONAL");
        when(profesionalRepository.findWithDetailsByKeycloakSub("sub-prof-1")).thenReturn(Optional.of(prof1));
        when(servicioService.buscarEntidadPorId(5L)).thenReturn(servHabilitado);

        PackOfertaRequestDTO req = PackOfertaRequestDTO.builder()
                .servicioId(5L)
                .nombre("Pack Cuotas Inválidas")
                .cantidadSesiones(3)
                .precioTotal(new BigDecimal("36000.00"))
                .cantidadCuotasDefault(5)
                .build();

        assertThrows(ReglaNegocioException.class, () -> packOfertaService.registrar(req));
    }

    @Test
    @DisplayName("Un profesional no puede modificar el pack de otro profesional")
    void testProfesionalNoModificaPackAjeno() {
        mockAuth("sub-prof-1", "ROL_PROFESIONAL");
        PackOferta packAjeno = PackOferta.builder()
                .id(3L)
                .profesional(prof2)
                .servicio(servHabilitado)
                .nombre("Pack Dra. Martínez")
                .cantidadSesiones(4)
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotasDefault(4)
                .activo(true)
                .build();

        when(packOfertaRepository.findWithDetailsById(3L)).thenReturn(Optional.of(packAjeno));

        assertThrows(AccessDeniedException.class, () -> packOfertaService.actualizarEstado(3L, false));
    }
}
