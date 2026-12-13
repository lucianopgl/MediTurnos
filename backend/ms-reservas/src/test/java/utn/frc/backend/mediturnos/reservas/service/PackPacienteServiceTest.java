package utn.frc.backend.mediturnos.reservas.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;
import utn.frc.backend.mediturnos.common.enums.EstadoCuotaPack;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.ContactoProfesionalDTO;
import utn.frc.backend.mediturnos.reservas.dto.DevolucionSesionPackRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PackPacienteRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PackPacienteResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.PagoPackRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.PagoResponseDTO;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.entity.PackPaciente;
import utn.frc.backend.mediturnos.reservas.entity.Pago;
import utn.frc.backend.mediturnos.reservas.entity.Turno;
import utn.frc.backend.mediturnos.reservas.repository.PackPacienteRepository;
import utn.frc.backend.mediturnos.reservas.repository.PagoRepository;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PackPacienteServiceTest {

    @Mock
    private PackPacienteRepository packPacienteRepository;
    @Mock
    private PagoRepository pagoRepository;
    @Mock
    private TurnoRepository turnoRepository;
    @Mock
    private PacienteService pacienteService;
    @Mock
    private SaldoFavorService saldoFavorService;
    @Mock
    private CatalogoClient catalogoClient;

    private PackPacienteService packPacienteService;
    private Paciente paciente;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-11-15T10:00:00Z"), ZoneId.of("UTC"));
        packPacienteService = new PackPacienteService(
                packPacienteRepository, pagoRepository, turnoRepository,
                pacienteService, saldoFavorService, catalogoClient, clock
        );
        paciente = Paciente.builder()
                .id(1L)
                .keycloakSub("pac-sub-1")
                .nombre("Juan")
                .apellido("Pérez")
                .activo(true)
                .build();
    }

    @AfterEach
    void tearDown() {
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
    @DisplayName("Adquirir pack genera plan de cuotas flexible y permite detectar ATRASADO vs ADELANTADO y cuota actual")
    void testPlanCuotasYTrazabilidadAtrasadoAdelantado() {
        mockAuth("pac-sub-1", "ROL_PACIENTE");
        when(pacienteService.obtenerEntidadAutenticada()).thenReturn(paciente);
        when(catalogoClient.obtenerPackOferta(1L)).thenReturn(PackOfertaDTO.builder()
                .id(1L)
                .profesionalId(1L)
                .servicioId(5L)
                .nombre("Pack 4 Controles")
                .cantidadSesiones(4)
                .precioListaUnitario(new BigDecimal("14000.00"))
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotasDefault(4)
                .diasVigencia(90)
                .activo(true)
                .build());
        when(packPacienteRepository.save(any(PackPaciente.class))).thenAnswer(inv -> {
            PackPaciente p = inv.getArgument(0);
            p.setId(50L);
            return p;
        });

        PackPacienteResponseDTO pack = packPacienteService.otorgarOAdquirirPack(PackPacienteRequestDTO.builder()
                .packOfertaId(1L)
                .cantidadCuotas(4)
                .medioPagoPreferido("mercadopago_qr")
                .build());

        assertEquals(4, pack.getCuotas().size());
        assertEquals(EstadoFinancieroPack.AL_DIA, pack.getEstadoFinanciero());
        assertEquals(1, pack.getCuotaActualNumero());
        assertEquals(new BigDecimal("8000.00"), pack.getAhorroEstimado());
        assertEquals("MERCADOPAGO_QR", pack.getMedioPagoPreferido());

        // Simular que ya asistió 2 sesiones y pagó $18.000 ($12.000 Cuota 1 + $6.000 parcial Cuota 2)
        PackPaciente entity = PackPaciente.builder()
                .id(50L)
                .paciente(paciente)
                .profesionalId(1L)
                .servicioId(5L)
                .nombrePack("Pack 4 Controles")
                .cantidadSesionesTotal(4)
                .sesionesConsumidas(2)
                .sesionesEjecutadas(2)
                .precioListaUnitario(new BigDecimal("14000.00"))
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotas(4)
                .montoPagado(new BigDecimal("0.00"))
                .saldoPendiente(new BigDecimal("48000.00"))
                .estado(EstadoPackPaciente.ACTIVO)
                .cuotas(new java.util.ArrayList<>())
                .build();
        for (int k = 1; k <= 4; k++) {
            entity.getCuotas().add(utn.frc.backend.mediturnos.reservas.entity.CuotaPack.builder()
                    .id((long) k)
                    .packPaciente(entity)
                    .numeroCuota(k)
                    .sesionReferencia(k)
                    .montoEsperado(new BigDecimal("12000.00"))
                    .montoPagado(BigDecimal.ZERO)
                    .saldoPendiente(new BigDecimal("12000.00"))
                    .estado(EstadoCuotaPack.PENDIENTE)
                    .build());
        }

        when(packPacienteRepository.findWithDetailsById(50L)).thenReturn(Optional.of(entity));
        when(pagoRepository.save(any(Pago.class))).thenAnswer(i -> {
            Pago p = i.getArgument(0);
            p.setId(300L);
            return p;
        });

        // El paciente no puede registrar pagos sobre su pack (exclusivo del profesional/admin)
        assertThrows(AccessDeniedException.class, () -> packPacienteService.registrarPagoPack(50L, PagoPackRequestDTO.builder()
                .monto(new BigDecimal("18000.00"))
                .medioPago("EFECTIVO")
                .build()));

        // El profesional confirma pago parcial de $18.000 -> cubre Cuota 1 completa y $6.000 de Cuota 2 -> ATRASADO ($6.000)
        mockAuth("prof-sub-1", "ROL_PROFESIONAL");
        when(catalogoClient.obtenerMiPerfilProfesional())
                .thenReturn(ContactoProfesionalDTO.builder().id(1L).build());

        PagoResponseDTO pagoParcial = packPacienteService.registrarPagoPack(50L, PagoPackRequestDTO.builder()
                .monto(new BigDecimal("18000.00"))
                .medioPago("EFECTIVO")
                .build());

        assertEquals(EstadoFinancieroPack.ATRASADO, pagoParcial.getEstadoFinancieroPack());
        assertTrue(pagoParcial.getResumenCuotaActual().contains("Cuota 2 de 4"));
        assertEquals(2, pagoParcial.getImputaciones().size());

        // Luego adelanta $35.000 (solo restaban $30.000 del pack -> $5.000 a saldo a favor)
        when(saldoFavorService.acreditar(paciente, 1L, new BigDecimal("5000.00")))
                .thenReturn(new BigDecimal("5000.00"));
        PagoResponseDTO pagoAdelanto = packPacienteService.registrarPagoPack(50L, PagoPackRequestDTO.builder()
                .monto(new BigDecimal("35000.00"))
                .build());

        assertEquals(new BigDecimal("30000.00"), pagoAdelanto.getMontoAplicado());
        assertEquals(new BigDecimal("5000.00"), pagoAdelanto.getExcedenteSaldoFavor());
        assertEquals(new BigDecimal("5000.00"), pagoAdelanto.getSaldoFavorActual());
        assertEquals(EstadoFinancieroPack.ADELANTADO, pagoAdelanto.getEstadoFinancieroPack());
    }

    @Test
    @DisplayName("Devolución manual de sesión AUSENTE al pack es idempotente y respeta rol profesional")
    void testDevolverSesionPackAusente() {
        mockAuth("prof-sub-1", "ROL_PROFESIONAL");
        when(catalogoClient.obtenerMiPerfilProfesional())
                .thenReturn(ContactoProfesionalDTO.builder().id(1L).build());

        PackPaciente pack = PackPaciente.builder()
                .id(50L)
                .paciente(paciente)
                .profesionalId(1L)
                .servicioId(5L)
                .nombrePack("Pack 4")
                .cantidadSesionesTotal(4)
                .sesionesConsumidas(2)
                .sesionesEjecutadas(2)
                .precioListaUnitario(new BigDecimal("14000.00"))
                .precioTotal(new BigDecimal("48000.00"))
                .cantidadCuotas(4)
                .montoPagado(new BigDecimal("24000.00"))
                .saldoPendiente(new BigDecimal("24000.00"))
                .estado(EstadoPackPaciente.ACTIVO)
                .cuotas(List.of())
                .build();
        Turno turnoAusente = Turno.builder()
                .id(77L)
                .paciente(paciente)
                .profesionalId(1L)
                .packPaciente(pack)
                .estado(EstadoTurno.AUSENTE)
                .sesionPackDevuelta(false)
                .build();

        when(packPacienteRepository.findWithDetailsById(50L)).thenReturn(Optional.of(pack));
        when(turnoRepository.findById(77L)).thenReturn(Optional.of(turnoAusente));
        when(packPacienteRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        PackPacienteResponseDTO resp = packPacienteService.devolverSesionPack(50L,
                DevolucionSesionPackRequestDTO.builder().turnoId(77L).motivo("Justificado").build());

        assertEquals(1, resp.getSesionesConsumidas());
        assertEquals(1, resp.getSesionesEjecutadas());
        assertTrue(turnoAusente.getSesionPackDevuelta());

        // Segundo intento sobre el mismo turno -> conflicto
        assertThrows(ReglaNegocioException.class, () -> packPacienteService.devolverSesionPack(50L,
                DevolucionSesionPackRequestDTO.builder().turnoId(77L).build()));
    }
}
