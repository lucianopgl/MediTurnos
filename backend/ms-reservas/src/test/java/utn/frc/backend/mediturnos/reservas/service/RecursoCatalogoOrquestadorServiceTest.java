package utn.frc.backend.mediturnos.reservas.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.TipoAlertaNotificacion;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.ImpactoRecursoTurnosDTO;
import utn.frc.backend.mediturnos.reservas.dto.TipoRecursoCatalogo;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.entity.Turno;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RecursoCatalogoOrquestadorServiceTest {

    @Mock
    private TurnoRepository turnoRepository;

    @Mock
    private CatalogoClient catalogoClient;

    @Mock
    private NotificacionService notificacionService;

    private Clock clock;
    private RecursoCatalogoOrquestadorService service;
    private Paciente paciente;

    @BeforeEach
    void setUp() {
        clock = Clock.fixed(Instant.parse("2026-11-15T10:00:00Z"), ZoneId.of("UTC"));
        service = new RecursoCatalogoOrquestadorService(turnoRepository, catalogoClient, notificacionService, clock);
        paciente = Paciente.builder()
                .id(1L)
                .keycloakSub("pac-sub-1")
                .nombre("Juan")
                .apellido("Pérez")
                .email("juan@test.com")
                .telefonoWhatsapp("+5493515550101")
                .build();
    }

    @Test
    @DisplayName("Consultar impacto de Sede devuelve conteos históricos y futuros activos")
    void consultarImpactoSede() {
        Turno futuro = Turno.builder()
                .id(10L)
                .paciente(paciente)
                .sedeId(1L)
                .fecha(LocalDate.of(2026, 11, 20))
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(9, 30))
                .estado(EstadoTurno.RESERVADO)
                .costoAcordado(BigDecimal.TEN)
                .build();

        when(turnoRepository.countBySedeId(1L)).thenReturn(3L);
        when(turnoRepository.buscarTurnosFuturosActivosPorSede(eq(1L), any(LocalDate.class), any(LocalTime.class)))
                .thenReturn(List.of(futuro));

        ImpactoRecursoTurnosDTO impacto = service.consultarImpacto(TipoRecursoCatalogo.SEDE, 1L);

        verify(catalogoClient).verificarExistenciaRecurso(TipoRecursoCatalogo.SEDE, 1L);
        assertEquals(TipoRecursoCatalogo.SEDE, impacto.getTipoRecurso());
        assertEquals(3L, impacto.getTotalTurnosHistoricos());
        assertEquals(1, impacto.getTurnosFuturosActivos());
        assertFalse(impacto.isEliminacionFisicaPermitida());
    }

    @Test
    @DisplayName("Consultar impacto de Especialidad sin servicios ni profesionales evita consultas IN vacías")
    void consultarImpactoEspecialidadVacia() {
        when(catalogoClient.obtenerServiciosIdsPorEspecialidad(99L)).thenReturn(List.of());
        when(catalogoClient.obtenerProfesionalesIdsPorEspecialidad(99L)).thenReturn(List.of());

        ImpactoRecursoTurnosDTO impacto = service.consultarImpacto(TipoRecursoCatalogo.ESPECIALIDAD, 99L);

        assertEquals(0L, impacto.getTotalTurnosHistoricos());
        assertEquals(0, impacto.getTurnosFuturosActivos());
        assertTrue(impacto.isEliminacionFisicaPermitida());
        verifyNoInteractions(turnoRepository);
    }

    @Test
    @DisplayName("Consultar impacto de Especialidad combina servicios y profesionales relacionados")
    void consultarImpactoEspecialidadConHijos() {
        when(catalogoClient.obtenerServiciosIdsPorEspecialidad(2L)).thenReturn(List.of(10L, 11L));
        when(catalogoClient.obtenerProfesionalesIdsPorEspecialidad(2L)).thenReturn(List.of(5L));
        when(turnoRepository.countByServicioIdInOrProfesionalIdIn(List.of(10L, 11L), List.of(5L))).thenReturn(2L);
        when(turnoRepository.buscarTurnosFuturosActivosPorServiciosOProfesionales(
                eq(List.of(10L, 11L)), eq(List.of(5L)), any(LocalDate.class), any(LocalTime.class)))
                .thenReturn(List.of());

        ImpactoRecursoTurnosDTO impacto = service.consultarImpacto(TipoRecursoCatalogo.ESPECIALIDAD, 2L);

        assertEquals(2L, impacto.getTotalTurnosHistoricos());
        assertEquals(0, impacto.getTurnosFuturosActivos());
        assertFalse(impacto.isEliminacionFisicaPermitida());
    }

    @Test
    @DisplayName("Baja lógica orquestada con reprogramación pasa turnos futuros a PENDIENTE_REPROGRAMACION y notifica")
    void bajaLogicaOrquestadaReprogramaYNotifica() {
        Turno turno1 = Turno.builder()
                .id(101L)
                .paciente(paciente)
                .consultorioId(3L)
                .fecha(LocalDate.of(2026, 11, 22))
                .horaInicio(LocalTime.of(10, 0))
                .horaFin(LocalTime.of(10, 30))
                .estado(EstadoTurno.CONFIRMADO)
                .build();

        when(turnoRepository.buscarTurnosFuturosActivosPorConsultorio(eq(3L), any(LocalDate.class), any(LocalTime.class)))
                .thenReturn(List.of(turno1));
        when(turnoRepository.save(any(Turno.class))).thenAnswer(inv -> inv.getArgument(0));

        EstadoRecursoCatalogoRequestDTO request = EstadoRecursoCatalogoRequestDTO.builder()
                .activo(false)
                .reprogramarTurnosFuturos(true)
                .motivo("Mantenimiento eléctrico")
                .build();

        EstadoRecursoCatalogoResponseDTO response = service.actualizarEstadoRecurso(
                TipoRecursoCatalogo.CONSULTORIO, 3L, request);

        verify(catalogoClient).actualizarEstadoRecurso(TipoRecursoCatalogo.CONSULTORIO, 3L, false);
        assertFalse(response.getActivo());
        assertTrue(response.isReprogramacionAplicada());
        assertEquals(1, response.getCantidadTurnosAfectados());
        assertEquals(List.of(101L), response.getTurnosAfectadosIds());
        assertEquals(EstadoTurno.PENDIENTE_REPROGRAMACION, turno1.getEstado());
        verify(notificacionService).enviarNotificacionResiliente(
                eq(turno1), eq(paciente), eq(TipoAlertaNotificacion.REPROGRAMACION),
                argThat(msg -> msg.contains("Mantenimiento eléctrico")));
    }

    @Test
    @DisplayName("Baja lógica con reprogramarTurnosFuturos=false o reactivación no modifica turnos")
    void bajaLogicaSinReprogramacionYReactivacion() {
        EstadoRecursoCatalogoResponseDTO respSinReprog = service.actualizarEstadoRecurso(
                TipoRecursoCatalogo.EQUIPAMIENTO, 4L,
                EstadoRecursoCatalogoRequestDTO.builder().activo(false).reprogramarTurnosFuturos(false).build());

        assertFalse(respSinReprog.isReprogramacionAplicada());
        assertEquals(0, respSinReprog.getCantidadTurnosAfectados());

        EstadoRecursoCatalogoResponseDTO respReactivacion = service.actualizarEstadoRecurso(
                TipoRecursoCatalogo.EQUIPAMIENTO, 4L,
                EstadoRecursoCatalogoRequestDTO.builder().activo(true).build());

        assertTrue(respReactivacion.getActivo());
        assertFalse(respReactivacion.isReprogramacionAplicada());
        verify(catalogoClient).actualizarEstadoRecurso(TipoRecursoCatalogo.EQUIPAMIENTO, 4L, false);
        verify(catalogoClient).actualizarEstadoRecurso(TipoRecursoCatalogo.EQUIPAMIENTO, 4L, true);
        verifyNoInteractions(turnoRepository, notificacionService);
    }

    @Test
    @DisplayName("Eliminación física bloqueada con 409 INTEGRIDAD_RESERVAS cuando existen turnos históricos")
    void eliminarRecursoConTurnosBloqueado() {
        when(turnoRepository.countByProfesionalId(1L)).thenReturn(4L);

        ReglaNegocioException ex = assertThrows(ReglaNegocioException.class,
                () -> service.eliminarRecursoSeguro(TipoRecursoCatalogo.PROFESIONAL, 1L));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("INTEGRIDAD_RESERVAS", ex.getRuleCode());
        verify(catalogoClient, never()).eliminarRecurso(any(), anyLong());
    }

    @Test
    @DisplayName("Eliminación física delega a catálogo cuando no existen turnos históricos en reservas")
    void eliminarRecursoSinTurnosDelegadoACatalogo() {
        when(turnoRepository.countByServicioId(7L)).thenReturn(0L);

        service.eliminarRecursoSeguro(TipoRecursoCatalogo.SERVICIO, 7L);

        verify(catalogoClient).eliminarRecurso(TipoRecursoCatalogo.SERVICIO, 7L);
    }
}
