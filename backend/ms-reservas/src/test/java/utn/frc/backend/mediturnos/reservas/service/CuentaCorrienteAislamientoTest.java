package utn.frc.backend.mediturnos.reservas.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import utn.frc.backend.mediturnos.common.enums.EstadoCuotaPack;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.ContactoProfesionalDTO;
import utn.frc.backend.mediturnos.reservas.dto.CuentaCorrienteClienteDTO;
import utn.frc.backend.mediturnos.reservas.dto.MiCuentaPacienteDTO;
import utn.frc.backend.mediturnos.reservas.entity.CuotaPack;
import utn.frc.backend.mediturnos.reservas.entity.PackPaciente;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.repository.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CuentaCorrienteAislamientoTest {

    @Mock private PacienteRepository pacienteRepository;
    @Mock private TurnoRepository turnoRepository;
    @Mock private PagoRepository pagoRepository;
    @Mock private PackPacienteRepository packPacienteRepository;
    @Mock private PacienteCategoriaRepository pacienteCategoriaRepository;
    @Mock private SaldoFavorRepository saldoFavorRepository;
    @Mock private CategoriaClienteService categoriaClienteService;
    @Mock private SaldoFavorService saldoFavorService;
    @Mock private PacienteService pacienteService;
    @Mock private TurnoService turnoService;
    @Mock private CatalogoClient catalogoClient;

    private PackPacienteService packPacienteService;
    private CuentaCorrienteService cuentaCorrienteService;
    private Paciente paciente;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-15T10:00:00Z"), ZoneId.of("UTC"));
        packPacienteService = new PackPacienteService(
                packPacienteRepository, pagoRepository, turnoRepository,
                pacienteService, saldoFavorService, catalogoClient, clock
        );
        cuentaCorrienteService = new CuentaCorrienteService(
                pacienteRepository, turnoRepository, pagoRepository, packPacienteRepository,
                pacienteCategoriaRepository, saldoFavorRepository, categoriaClienteService,
                packPacienteService, saldoFavorService, pacienteService, turnoService, catalogoClient
        );
        paciente = Paciente.builder()
                .id(1L)
                .keycloakSub("pac-1")
                .dni("40111222")
                .nombre("Juan")
                .apellido("Pérez")
                .activo(true)
                .build();
    }

    @AfterEach
    void clear() {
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
    @DisplayName("Aislamiento por profesional: mismo paciente ATRASADO con Prof 1 y ADELANTADO con Prof 2 sin cruzar saldos")
    void testAislamientoCuentaCorrientePorProfesional() {
        mockAuth("pac-1", "ROL_PACIENTE");
        when(pacienteService.obtenerEntidadAutenticada()).thenReturn(paciente);

        PackPaciente packProf1Atrasado = PackPaciente.builder()
                .id(1L)
                .paciente(paciente)
                .profesionalId(1L)
                .servicioId(5L)
                .nombrePack("Pack Dr. González")
                .cantidadSesionesTotal(4)
                .sesionesConsumidas(2)
                .sesionesEjecutadas(2)
                .precioListaUnitario(new BigDecimal("14000.00"))
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotas(4)
                .montoPagado(new BigDecimal("18000.00"))
                .saldoPendiente(new BigDecimal("30000.00"))
                .estado(EstadoPackPaciente.ACTIVO)
                .cuotas(List.of(
                        CuotaPack.builder().id(1L).numeroCuota(1).sesionReferencia(1).montoEsperado(new BigDecimal("12000.00")).montoPagado(new BigDecimal("12000.00")).saldoPendiente(BigDecimal.ZERO).estado(EstadoCuotaPack.PAGADA).build(),
                        CuotaPack.builder().id(2L).numeroCuota(2).sesionReferencia(2).montoEsperado(new BigDecimal("12000.00")).montoPagado(new BigDecimal("6000.00")).saldoPendiente(new BigDecimal("6000.00")).estado(EstadoCuotaPack.PARCIAL).build()
                ))
                .build();

        PackPaciente packProf2Adelantado = PackPaciente.builder()
                .id(2L)
                .paciente(paciente)
                .profesionalId(2L)
                .servicioId(5L)
                .nombrePack("Pack Dra. Martínez")
                .cantidadSesionesTotal(4)
                .sesionesConsumidas(1)
                .sesionesEjecutadas(1)
                .precioListaUnitario(new BigDecimal("14000.00"))
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotas(4)
                .montoPagado(new BigDecimal("24000.00"))
                .saldoPendiente(new BigDecimal("24000.00"))
                .estado(EstadoPackPaciente.ACTIVO)
                .cuotas(List.of(
                        CuotaPack.builder().id(5L).numeroCuota(1).sesionReferencia(1).montoEsperado(new BigDecimal("12000.00")).montoPagado(new BigDecimal("12000.00")).saldoPendiente(BigDecimal.ZERO).estado(EstadoCuotaPack.PAGADA).build(),
                        CuotaPack.builder().id(6L).numeroCuota(2).sesionReferencia(2).montoEsperado(new BigDecimal("12000.00")).montoPagado(new BigDecimal("12000.00")).saldoPendiente(BigDecimal.ZERO).estado(EstadoCuotaPack.PAGADA).build(),
                        CuotaPack.builder().id(7L).numeroCuota(3).sesionReferencia(3).montoEsperado(new BigDecimal("12000.00")).montoPagado(BigDecimal.ZERO).saldoPendiente(new BigDecimal("12000.00")).estado(EstadoCuotaPack.PENDIENTE).build()
                ))
                .build();

        when(packPacienteRepository.findByPacienteIdOrderByFechaCompraDesc(1L))
                .thenReturn(List.of(packProf1Atrasado, packProf2Adelantado));
        when(turnoRepository.findByPacienteIdOrderByFechaDescHoraInicioDesc(1L)).thenReturn(List.of());
        when(pagoRepository.findByPacienteIdOrderByFechaPagoDesc(1L)).thenReturn(List.of());
        when(pacienteCategoriaRepository.findByPacienteId(1L)).thenReturn(List.of());
        when(saldoFavorRepository.findByPacienteId(1L)).thenReturn(List.of());

        when(categoriaClienteService.resolverTarifaEfectiva(1L, 1L, BigDecimal.ZERO))
                .thenReturn(new CategoriaClienteService.TarifaCalculada(2L, "Habitual", new BigDecimal("15.00"), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO));
        when(categoriaClienteService.resolverTarifaEfectiva(1L, 2L, BigDecimal.ZERO))
                .thenReturn(new CategoriaClienteService.TarifaCalculada(4L, "Esporádico", new BigDecimal("0.00"), BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO));

        when(saldoFavorService.obtenerSaldo(1L, 1L)).thenReturn(new BigDecimal("0.00"));
        when(saldoFavorService.obtenerSaldo(1L, 2L)).thenReturn(new BigDecimal("4000.00"));

        lenient().when(catalogoClient.obtenerContactoProfesional(1L))
                .thenReturn(ContactoProfesionalDTO.builder().id(1L).nombre("Carlos").apellido("González").build());
        lenient().when(catalogoClient.obtenerContactoProfesional(2L))
                .thenReturn(ContactoProfesionalDTO.builder().id(2L).nombre("Laura").apellido("Martínez").build());

        MiCuentaPacienteDTO miCuenta = cuentaCorrienteService.obtenerMiCuentaPaciente();

        assertEquals(2, miCuenta.getCuentasPorProfesional().size());
        CuentaCorrienteClienteDTO ctaProf1 = miCuenta.getCuentasPorProfesional().stream()
                .filter(c -> c.getProfesionalId().equals(1L)).findFirst().orElseThrow();
        CuentaCorrienteClienteDTO ctaProf2 = miCuenta.getCuentasPorProfesional().stream()
                .filter(c -> c.getProfesionalId().equals(2L)).findFirst().orElseThrow();

        // Con Prof 1: ATRASADO ($6.000), saldoFavor $0, categoría oculta para ROL_PACIENTE
        assertEquals(EstadoFinancieroPack.ATRASADO, ctaProf1.getEstadoCuenta());
        assertEquals(new BigDecimal("6000.00"), ctaProf1.getSaldoAtrasado());
        assertEquals(new BigDecimal("0.00"), ctaProf1.getSaldoFavor());
        assertNull(ctaProf1.getCategoriaId());
        assertNull(ctaProf1.getCategoriaNombre());
        assertNull(ctaProf1.getPorcentajeDescuento());
        assertEquals(2, ctaProf1.getPacks().get(0).getCuotaActualNumero());

        // Con Prof 2: ADELANTADO ($0 atrasado), saldoFavor $4.000, categoría oculta para ROL_PACIENTE
        assertEquals(EstadoFinancieroPack.ADELANTADO, ctaProf2.getEstadoCuenta());
        assertEquals(new BigDecimal("0.00"), ctaProf2.getSaldoAtrasado());
        assertEquals(new BigDecimal("4000.00"), ctaProf2.getSaldoFavor());
        assertNull(ctaProf2.getCategoriaId());
        assertNull(ctaProf2.getCategoriaNombre());
        assertNull(ctaProf2.getPorcentajeDescuento());
        assertEquals(3, ctaProf2.getPacks().get(0).getCuotaActualNumero());

        // Y en la vista del Profesional 1 únicamente aparece su saldo y sus pacientes con turnos/packs (sí ve la categoría)
        mockAuth("prof-1", "ROL_PROFESIONAL");
        when(catalogoClient.obtenerMiPerfilProfesional()).thenReturn(ContactoProfesionalDTO.builder().id(1L).build());
        when(packPacienteRepository.findByProfesionalIdOrderByFechaCompraDesc(1L)).thenReturn(List.of(packProf1Atrasado));
        when(turnoRepository.findByProfesionalIdOrderByFechaDescHoraInicioDesc(1L)).thenReturn(List.of());
        when(pagoRepository.findByProfesionalIdOrderByFechaPagoDesc(1L)).thenReturn(List.of());

        List<CuentaCorrienteClienteDTO> listadoProf1 = cuentaCorrienteService.listarCuentasCorrientesProfesional(null);
        assertEquals(1, listadoProf1.size());
        assertEquals(EstadoFinancieroPack.ATRASADO, listadoProf1.get(0).getEstadoCuenta());
        assertEquals("Habitual", listadoProf1.get(0).getCategoriaNombre());
        assertEquals(new BigDecimal("30000.00"), listadoProf1.get(0).getSaldoPendientePacks());
        assertEquals(new BigDecimal("0.00"), listadoProf1.get(0).getSaldoFavor());
    }
}
