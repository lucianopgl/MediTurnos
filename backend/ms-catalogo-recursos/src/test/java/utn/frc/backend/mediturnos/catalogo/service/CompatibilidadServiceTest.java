package utn.frc.backend.mediturnos.catalogo.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import utn.frc.backend.mediturnos.catalogo.entity.*;
import utn.frc.backend.mediturnos.catalogo.repository.BloqueoProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.HorarioProfesionalRepository;
import utn.frc.backend.mediturnos.common.dto.CompatibilidadRecursoDTO;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collections;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompatibilidadServiceTest {

    @Mock
    private ProfesionalService profesionalService;

    @Mock
    private ServicioService servicioService;

    @Mock
    private HorarioProfesionalRepository horarioProfesionalRepository;

    @Mock
    private BloqueoProfesionalRepository bloqueoProfesionalRepository;

    @InjectMocks
    private CompatibilidadService compatibilidadService;

    private Sede sedeCentro;
    private Consultorio box101;
    private Especialidad cardiologia;
    private Equipamiento ecografo;
    private Equipamiento ecg;
    private Servicio ecocardiograma;
    private Profesional drGonzalez;
    private HorarioProfesional horarioLunes;

    private final LocalDate fechaLunes = LocalDate.of(2026, 11, 16); // Lunes
    private final LocalTime horaInicio = LocalTime.of(9, 0);

    @BeforeEach
    void setUp() {
        sedeCentro = Sede.builder()
                .id(1L)
                .nombre("Sede Centro")
                .direccion("Av. Vélez Sarsfield 250")
                .activa(true)
                .build();

        box101 = Consultorio.builder()
                .id(1L)
                .sede(sedeCentro)
                .codigoNombre("Box 101")
                .operativo(true)
                .build();

        cardiologia = Especialidad.builder()
                .id(1L)
                .nombre("Cardiología")
                .activa(true)
                .build();

        ecografo = Equipamiento.builder()
                .id(1L)
                .sede(sedeCentro)
                .nombre("Ecógrafo Doppler Mindray #1")
                .codigoInventario("EQ-CEN-ECO-001")
                .operativo(true)
                .build();

        ecg = Equipamiento.builder()
                .id(2L)
                .sede(sedeCentro)
                .nombre("Electrocardiógrafo Digital #1")
                .codigoInventario("EQ-CEN-ECG-001")
                .operativo(true)
                .build();

        ecocardiograma = Servicio.builder()
                .id(2L)
                .especialidad(cardiologia)
                .nombre("Ecocardiograma Doppler Color Completo")
                .duracionMinutos(45)
                .costo(BigDecimal.valueOf(32000.00))
                .activo(true)
                .equipamientosRequeridos(Set.of(ecografo, ecg))
                .build();

        drGonzalez = Profesional.builder()
                .id(1L)
                .keycloakSub("sub-dr-gonzalez")
                .especialidad(cardiologia)
                .consultoriosAsignados(Set.of(box101))
                .matricula("MP-34501")
                .nombre("Carlos")
                .apellido("González")
                .email("dr.gonzalez@mediturnos.com.ar")
                .telefonoWhatsapp("+5493515550301")
                .activo(true)
                .serviciosHabilitados(Set.of(ecocardiograma))
                .build();

        horarioLunes = HorarioProfesional.builder()
                .id(1L)
                .profesional(drGonzalez)
                .diaSemana(DiaSemana.LUNES)
                .horaInicio(LocalTime.of(8, 0))
                .horaFin(LocalTime.of(14, 0))
                .modalidad(ModalidadAtencion.PRESENCIAL)
                .consultorio(box101)
                .activo(true)
                .build();
    }

    @Test
    @DisplayName("CV-01: Caso exitoso de validación RN-01 y RN-02 con entrega de IDs de recursos")
    void testEvaluarCompatibilidad_Exito() {
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.LUNES))
                .thenReturn(List.of(horarioLunes));
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaLunes, horaInicio, horaInicio.plusMinutes(45)))
                .thenReturn(Collections.emptyList());

        CompatibilidadRecursoDTO resultado = compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio);

        assertThat(resultado).isNotNull();
        assertThat(resultado.getProfesionalId()).isEqualTo(1L);
        assertThat(resultado.getServicioId()).isEqualTo(2L);
        assertThat(resultado.getDuracionMinutos()).isEqualTo(45);
        assertThat(resultado.getCosto()).isEqualByComparingTo("32000.00");
        assertThat(resultado.getModalidad()).isEqualTo(ModalidadAtencion.PRESENCIAL);
        assertThat(resultado.getSedeId()).isEqualTo(1L);
        assertThat(resultado.getSedeNombre()).isEqualTo("Sede Centro");
        assertThat(resultado.getConsultorioFijoId()).isEqualTo(1L);
        assertThat(resultado.getConsultorioCodigo()).isEqualTo("Box 101");
        assertThat(resultado.getEquipamientosIds()).containsExactly(1L, 2L);
        assertThat(resultado.getProfesionalNombreCompleto()).isEqualTo("Carlos González");
        assertThat(resultado.getProfesionalEmail()).isEqualTo("dr.gonzalez@mediturnos.com.ar");
        assertThat(resultado.getProfesionalTelefonoWhatsapp()).isEqualTo("+5493515550301");
    }

    @Test
    @DisplayName("RN-01: Falla si el profesional está inactivo")
    void testEvaluarCompatibilidad_ProfesionalInactivo() {
        drGonzalez.setActivo(false);
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("inactivo");
    }

    @Test
    @DisplayName("RN-01: Falla si el servicio no está habilitado para el profesional")
    void testEvaluarCompatibilidad_ServicioNoHabilitado() {
        drGonzalez.setServiciosHabilitados(Collections.emptySet());
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("no está habilitado");
    }

    @Test
    @DisplayName("RN-01: Falla si la franja horaria queda fuera de la plantilla semanal")
    void testEvaluarCompatibilidad_FueraDePlantilla() {
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        // Horario termina a las 14:00, pedimos a las 13:30 (13:30 + 45 min = 14:15 -> fuera)
        LocalTime horaTarde = LocalTime.of(13, 30);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.LUNES))
                .thenReturn(List.of(horarioLunes));

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaTarde))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("fuera de la plantilla semanal");
    }

    @Test
    @DisplayName("RN-01: Falla si existe un bloqueo puntual de agenda en la fecha y franja (CV-06)")
    void testEvaluarCompatibilidad_BloqueoVigente() {
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.LUNES))
                .thenReturn(List.of(horarioLunes));

        BloqueoProfesional bloqueo = BloqueoProfesional.builder()
                .id(1L)
                .profesional(drGonzalez)
                .fecha(fechaLunes)
                .horaInicio(LocalTime.of(8, 30))
                .horaFin(LocalTime.of(10, 30))
                .motivo("Congreso de Cardiología")
                .build();

        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaLunes, horaInicio, horaInicio.plusMinutes(45)))
                .thenReturn(List.of(bloqueo));

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("Congreso de Cardiología");
    }

    @Test
    @DisplayName("RN-02: Falla si el consultorio fijo está en mantenimiento")
    void testEvaluarCompatibilidad_ConsultorioEnMantenimiento() {
        box101.setOperativo(false);
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.LUNES))
                .thenReturn(List.of(horarioLunes));
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaLunes, horaInicio, horaInicio.plusMinutes(45)))
                .thenReturn(Collections.emptyList());

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("mantenimiento");
    }

    @Test
    @DisplayName("RN-02 / CV-03: Falla si un equipamiento requerido está en mantenimiento")
    void testEvaluarCompatibilidad_EquipamientoEnMantenimiento() {
        ecografo.setOperativo(false);
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.LUNES))
                .thenReturn(List.of(horarioLunes));
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaLunes, horaInicio, horaInicio.plusMinutes(45)))
                .thenReturn(Collections.emptyList());

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("EQ-CEN-ECO-001");
    }

    @Test
    @DisplayName("RN-02: Falla con CoherenciaSedeException si un equipamiento pertenece a otra sede")
    void testEvaluarCompatibilidad_EquipamientoDistintaSede() {
        Sede sedeCerro = Sede.builder().id(2L).nombre("Sede Cerro").activa(true).build();
        ecografo.setSede(sedeCerro);

        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.LUNES))
                .thenReturn(List.of(horarioLunes));
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaLunes, horaInicio, horaInicio.plusMinutes(45)))
                .thenReturn(Collections.emptyList());

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(CoherenciaSedeException.class)
                .hasMessageContaining("Incoherencia física");
    }

    @Test
    @DisplayName("RN-01: Falla si la especialidad está inactiva")
    void testEvaluarCompatibilidad_EspecialidadInactiva() {
        cardiologia.setActiva(false);
        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaLunes, horaInicio))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("especialidad médica")
                .hasMessageContaining("inactiva");
    }

    @Test
    @DisplayName("Multi-sede: bloque presencial en otra sede resuelve la sede/consultorio del horario y rechaza equipos de sede distinta")
    void testEvaluarCompatibilidad_MultiSede() {
        Sede sedeCerro = Sede.builder().id(2L).nombre("Sede Cerro").activa(true).build();
        Consultorio box201 = Consultorio.builder().id(4L).sede(sedeCerro).codigoNombre("Box 201").operativo(true).build();
        Servicio consultaClinica = Servicio.builder()
                .id(5L)
                .especialidad(cardiologia)
                .nombre("Consulta Cardiológica Clínica")
                .duracionMinutos(30)
                .costo(BigDecimal.valueOf(14000.00))
                .activo(true)
                .equipamientosRequeridos(Collections.emptySet())
                .build();
        drGonzalez.setConsultoriosAsignados(Set.of(box101, box201));
        drGonzalez.setServiciosHabilitados(Set.of(ecocardiograma, consultaClinica));

        LocalDate fechaJueves = LocalDate.of(2026, 11, 19);
        HorarioProfesional horarioJuevesCerro = HorarioProfesional.builder()
                .id(4L)
                .profesional(drGonzalez)
                .diaSemana(DiaSemana.JUEVES)
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(13, 0))
                .modalidad(ModalidadAtencion.PRESENCIAL)
                .consultorio(box201)
                .activo(true)
                .build();

        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(5L)).thenReturn(consultaClinica);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.JUEVES))
                .thenReturn(List.of(horarioJuevesCerro));
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaJueves, LocalTime.of(9, 0), LocalTime.of(9, 30)))
                .thenReturn(Collections.emptyList());
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaJueves, LocalTime.of(9, 0), LocalTime.of(9, 45)))
                .thenReturn(Collections.emptyList());

        CompatibilidadRecursoDTO resCerro = compatibilidadService.evaluarCompatibilidad(1L, 5L, fechaJueves, LocalTime.of(9, 0));
        assertThat(resCerro.getModalidad()).isEqualTo(ModalidadAtencion.PRESENCIAL);
        assertThat(resCerro.getSedeId()).isEqualTo(2L);
        assertThat(resCerro.getSedeNombre()).isEqualTo("Sede Cerro");
        assertThat(resCerro.getConsultorioFijoId()).isEqualTo(4L);
        assertThat(resCerro.getConsultorioCodigo()).isEqualTo("Box 201");

        // Ecocardiograma usa equipos de Sede Centro -> falla en Sede Cerro
        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaJueves, LocalTime.of(9, 0)))
                .isInstanceOf(CoherenciaSedeException.class)
                .hasMessageContaining("Incoherencia física");
    }

    @Test
    @DisplayName("DOMICILIO: permite servicios sin equipamiento físico y rechaza servicios con equipamiento (RN-02)")
    void testEvaluarCompatibilidad_Domicilio() {
        Servicio consultaSinEquipo = Servicio.builder()
                .id(5L)
                .especialidad(cardiologia)
                .nombre("Consulta Cardiológica Clínica")
                .duracionMinutos(30)
                .costo(BigDecimal.valueOf(14000.00))
                .activo(true)
                .equipamientosRequeridos(Collections.emptySet())
                .build();
        drGonzalez.setServiciosHabilitados(Set.of(ecocardiograma, consultaSinEquipo));

        LocalDate fechaViernes = LocalDate.of(2026, 11, 20);
        HorarioProfesional horarioViernesDomicilio = HorarioProfesional.builder()
                .id(5L)
                .profesional(drGonzalez)
                .diaSemana(DiaSemana.VIERNES)
                .horaInicio(LocalTime.of(9, 0))
                .horaFin(LocalTime.of(13, 0))
                .modalidad(ModalidadAtencion.DOMICILIO)
                .consultorio(null)
                .activo(true)
                .build();

        when(profesionalService.buscarEntidadPorId(1L)).thenReturn(drGonzalez);
        when(servicioService.buscarEntidadPorId(5L)).thenReturn(consultaSinEquipo);
        when(servicioService.buscarEntidadPorId(2L)).thenReturn(ecocardiograma);
        when(horarioProfesionalRepository.findByProfesionalIdAndDiaSemanaAndActivoTrue(1L, DiaSemana.VIERNES))
                .thenReturn(List.of(horarioViernesDomicilio));
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaViernes, LocalTime.of(9, 0), LocalTime.of(9, 30)))
                .thenReturn(Collections.emptyList());
        when(bloqueoProfesionalRepository.findSolapamientos(1L, fechaViernes, LocalTime.of(9, 0), LocalTime.of(9, 45)))
                .thenReturn(Collections.emptyList());

        CompatibilidadRecursoDTO resDomicilio = compatibilidadService.evaluarCompatibilidad(1L, 5L, fechaViernes, LocalTime.of(9, 0));
        assertThat(resDomicilio.getModalidad()).isEqualTo(ModalidadAtencion.DOMICILIO);
        assertThat(resDomicilio.getSedeId()).isNull();
        assertThat(resDomicilio.getConsultorioFijoId()).isNull();
        assertThat(resDomicilio.getEquipamientosIds()).isEmpty();

        assertThatThrownBy(() -> compatibilidadService.evaluarCompatibilidad(1L, 2L, fechaViernes, LocalTime.of(9, 0)))
                .isInstanceOf(CoherenciaSedeException.class)
                .hasMessageContaining("domicilio");
    }
}
