package utn.frc.backend.mediturnos.catalogo;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import utn.frc.backend.mediturnos.catalogo.dto.*;
import utn.frc.backend.mediturnos.catalogo.repository.*;
import utn.frc.backend.mediturnos.catalogo.service.*;
import utn.frc.backend.mediturnos.common.dto.BloqueoAgendaRequestDTO;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakAdminClient;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;

@SpringBootTest
@ActiveProfiles("test")
class CatalogoAbmcIntegrationTest {

    @Autowired
    private SedeService sedeService;
    @Autowired
    private ConsultorioService consultorioService;
    @Autowired
    private EquipamientoService equipamientoService;
    @Autowired
    private EspecialidadService especialidadService;
    @Autowired
    private ServicioService servicioService;
    @Autowired
    private ProfesionalService profesionalService;

    @Autowired
    private BloqueoProfesionalRepository bloqueoProfesionalRepository;
    @Autowired
    private HorarioProfesionalRepository horarioProfesionalRepository;
    @Autowired
    private ProfesionalRepository profesionalRepository;
    @Autowired
    private ServicioRepository servicioRepository;
    @Autowired
    private EquipamientoRepository equipamientoRepository;
    @Autowired
    private ConsultorioRepository consultorioRepository;
    @Autowired
    private EspecialidadRepository especialidadRepository;
    @Autowired
    private SedeRepository sedeRepository;

    @MockBean
    private KeycloakAdminClient keycloakAdminClient;

    @MockBean
    private JwtDecoder jwtDecoder;

    private SedeResponseDTO sedeCentro;
    private SedeResponseDTO sedeCerro;
    private ConsultorioResponseDTO boxCentro;
    private EquipamientoResponseDTO ecografoCentro;
    private EspecialidadResponseDTO cardiologia;
    private ServicioResponseDTO ecocardiograma;
    private ProfesionalResponseDTO drGonzalez;

    @BeforeEach
    void limpiarYPrepararBase() {
        bloqueoProfesionalRepository.deleteAll();
        horarioProfesionalRepository.deleteAll();
        profesionalRepository.deleteAll();
        servicioRepository.deleteAll();
        equipamientoRepository.deleteAll();
        consultorioRepository.deleteAll();
        especialidadRepository.deleteAll();
        sedeRepository.deleteAll();

        sedeCentro = sedeService.registrarSede(SedeRequestDTO.builder()
                .nombre("Sede Centro")
                .direccion("Av. Vélez Sarsfield 250")
                .telefono("351-420-1000")
                .build());
        sedeCerro = sedeService.registrarSede(SedeRequestDTO.builder()
                .nombre("Sede Cerro")
                .direccion("Av. Rafael Núñez 4150")
                .telefono("351-481-2000")
                .build());

        boxCentro = consultorioService.registrarConsultorio(ConsultorioRequestDTO.builder()
                .sedeId(sedeCentro.getId())
                .codigoNombre("Box 101")
                .build());

        ecografoCentro = equipamientoService.registrarEquipamiento(EquipamientoRequestDTO.builder()
                .sedeId(sedeCentro.getId())
                .nombre("Ecógrafo Doppler")
                .codigoInventario("EQ-001")
                .build());

        cardiologia = especialidadService.registrarEspecialidad(EspecialidadRequestDTO.builder()
                .nombre("Cardiología")
                .descripcion("Estudios cardiovasculares")
                .build());

        ecocardiograma = servicioService.registrarServicio(ServicioRequestDTO.builder()
                .especialidadId(cardiologia.getId())
                .nombre("Ecocardiograma Doppler")
                .duracionMinutos(45)
                .costo(BigDecimal.valueOf(32000.00))
                .equipamientosIds(List.of(ecografoCentro.getId()))
                .build());

        drGonzalez = profesionalService.registrarProfesional(ProfesionalRequestDTO.builder()
                .keycloakSub("sub-dr-gonzalez")
                .especialidadId(cardiologia.getId())
                .consultoriosIds(List.of(boxCentro.getId()))
                .matricula("MP-34501")
                .nombre("Carlos")
                .apellido("González")
                .email("dr.gonzalez@mediturnos.com.ar")
                .telefonoWhatsapp("+5493515550301")
                .serviciosIds(List.of(ecocardiograma.getId()))
                .build());
    }

    @Test
    @DisplayName("Edición (PUT) de Sede, Consultorio, Equipamiento, Especialidad, Servicio y Profesional validando coherencia RN-02")
    void debeEditarEntidadesMaestrasYValidarCoherencia() {
        SedeResponseDTO sedeEditada = sedeService.actualizarSede(sedeCentro.getId(), SedeRequestDTO.builder()
                .nombre("Sede Centro Renovada")
                .direccion("Av. Vélez Sarsfield 300")
                .telefono("351-420-9999")
                .activa(false) // PUT no debe alterar estado activo
                .build());
        assertThat(sedeEditada.getNombre()).isEqualTo("Sede Centro Renovada");
        assertThat(sedeEditada.getActiva()).isTrue();

        // Editar Sede con nombre ya usado por otra sede debe fallar con 422 ReglaNegocioException
        assertThatThrownBy(() -> sedeService.actualizarSede(sedeCentro.getId(), SedeRequestDTO.builder()
                .nombre("Sede Cerro")
                .direccion("Otra Dir")
                .build()))
                .isInstanceOf(ReglaNegocioException.class);

        // Mover consultorio a Sede Cerro debe fallar por coherencia RN-02 con equipamiento del servicio habilitado
        assertThatThrownBy(() -> consultorioService.actualizarConsultorio(boxCentro.getId(), ConsultorioRequestDTO.builder()
                .sedeId(sedeCerro.getId())
                .codigoNombre("Box 101")
                .build()))
                .isInstanceOf(CoherenciaSedeException.class);

        // Mover equipamiento a Sede Cerro también debe fallar por coherencia RN-02
        assertThatThrownBy(() -> equipamientoService.actualizarEquipamiento(ecografoCentro.getId(), EquipamientoRequestDTO.builder()
                .sedeId(sedeCerro.getId())
                .nombre("Ecógrafo Doppler")
                .codigoInventario("EQ-001")
                .build()))
                .isInstanceOf(CoherenciaSedeException.class);

        // Editar Servicio con equipamiento de Sede Cerro debe fallar porque el profesional atiende en Sede Centro
        EquipamientoResponseDTO equipoCerro = equipamientoService.registrarEquipamiento(EquipamientoRequestDTO.builder()
                .sedeId(sedeCerro.getId())
                .nombre("Holter Cerro")
                .codigoInventario("EQ-CER-01")
                .build());
        assertThatThrownBy(() -> servicioService.actualizarServicio(ecocardiograma.getId(), ServicioRequestDTO.builder()
                .especialidadId(cardiologia.getId())
                .nombre("Ecocardiograma")
                .duracionMinutos(40)
                .costo(BigDecimal.valueOf(35000.00))
                .equipamientosIds(List.of(equipoCerro.getId()))
                .build()))
                .isInstanceOf(CoherenciaSedeException.class);

        // Editar Especialidad, Servicio y Profesional dentro de la misma sede debe ser exitoso
        EspecialidadResponseDTO espEditada = especialidadService.actualizarEspecialidad(cardiologia.getId(),
                EspecialidadRequestDTO.builder().nombre("Cardiología Clínica").descripcion("Integral").build());
        assertThat(espEditada.getNombre()).isEqualTo("Cardiología Clínica");

        ServicioResponseDTO srvEditado = servicioService.actualizarServicio(ecocardiograma.getId(),
                ServicioRequestDTO.builder()
                        .especialidadId(cardiologia.getId())
                        .nombre("Ecocardiograma 3D")
                        .duracionMinutos(50)
                        .costo(BigDecimal.valueOf(40000.00))
                        .equipamientosIds(List.of(ecografoCentro.getId()))
                        .build());
        assertThat(srvEditado.getNombre()).isEqualTo("Ecocardiograma 3D");
        assertThat(srvEditado.getDuracionMinutos()).isEqualTo(50);

        ProfesionalResponseDTO profEditado = profesionalService.actualizarProfesional(drGonzalez.getId(),
                ProfesionalEdicionRequestDTO.builder()
                        .especialidadId(cardiologia.getId())
                        .consultoriosIds(List.of(boxCentro.getId()))
                        .matricula("MP-34501")
                        .nombre("Carlos Alberto")
                        .apellido("González")
                        .email("dr.gonzalez@mediturnos.com.ar")
                        .telefonoWhatsapp("+5493515550399")
                        .serviciosIds(null) // conserva servicios actuales
                        .build());
        assertThat(profEditado.getNombre()).isEqualTo("Carlos Alberto");
        assertThat(profEditado.getServiciosHabilitadosIds()).containsExactly(ecocardiograma.getId());
    }

    @Test
    @DisplayName("Baja en 2 fases: rechaza DELETE con 409 sobre entidades activas u operativas")
    void debeExigirBajaLogicaAntesDeBajaFisica() {
        assertThatThrownBy(() -> sedeService.eliminarSede(sedeCentro.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("baja lógica");

        assertThatThrownBy(() -> consultorioService.eliminarConsultorio(boxCentro.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("baja lógica");

        assertThatThrownBy(() -> equipamientoService.eliminarEquipamiento(ecografoCentro.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("baja lógica");

        assertThatThrownBy(() -> especialidadService.eliminarEspecialidad(cardiologia.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("baja lógica");

        assertThatThrownBy(() -> servicioService.eliminarServicio(ecocardiograma.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("baja lógica");

        assertThatThrownBy(() -> profesionalService.eliminarProfesional(drGonzalez.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("baja lógica");
    }

    @Test
    @DisplayName("Profesional: baja lógica sincroniza Keycloak, y baja física borra agenda + usuario Keycloak")
    void debeEjecutarBajaLogicaYFisicaEnProfesionalYAgenda() {
        HorarioProfesionalResponseDTO horario = profesionalService.registrarHorario(drGonzalez.getId(),
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.LUNES)
                        .horaInicio(LocalTime.of(8, 0))
                        .horaFin(LocalTime.of(12, 0))
                        .modalidad(ModalidadAtencion.PRESENCIAL)
                        .consultorioId(boxCentro.getId())
                        .build());

        // Editar horario extendiéndolo (no debe colisionar consigo mismo)
        HorarioProfesionalResponseDTO horarioEditado = profesionalService.actualizarHorario(drGonzalez.getId(), horario.getId(),
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.LUNES)
                        .horaInicio(LocalTime.of(8, 0))
                        .horaFin(LocalTime.of(14, 0))
                        .modalidad(ModalidadAtencion.PRESENCIAL)
                        .consultorioId(boxCentro.getId())
                        .build());
        assertThat(horarioEditado.getHoraFin()).isEqualTo(LocalTime.of(14, 0));

        // Horario en 2 fases: no permite DELETE mientras está activo
        assertThatThrownBy(() -> profesionalService.eliminarHorario(drGonzalez.getId(), horario.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class);

        profesionalService.actualizarEstadoHorario(drGonzalez.getId(), horario.getId(), false);
        profesionalService.eliminarHorario(drGonzalez.getId(), horario.getId());
        assertThat(horarioProfesionalRepository.findByProfesionalId(drGonzalez.getId())).isEmpty();

        // Bloqueo: edición + baja física directa
        BloqueoAgendaResponseDTO bloqueo = profesionalService.registrarBloqueo(drGonzalez.getId(),
                BloqueoAgendaRequestDTO.builder()
                        .fecha(LocalDate.of(2026, 12, 20))
                        .horaInicio(LocalTime.of(9, 0))
                        .horaFin(LocalTime.of(11, 0))
                        .motivo("Congreso")
                        .build());
        BloqueoAgendaResponseDTO bloqueoEditado = profesionalService.actualizarBloqueo(drGonzalez.getId(), bloqueo.getId(),
                BloqueoAgendaRequestDTO.builder()
                        .fecha(LocalDate.of(2026, 12, 21))
                        .horaInicio(LocalTime.of(10, 0))
                        .horaFin(LocalTime.of(12, 0))
                        .motivo("Congreso reprogramado")
                        .build());
        assertThat(bloqueoEditado.getMotivo()).isEqualTo("Congreso reprogramado");
        profesionalService.eliminarBloqueo(drGonzalez.getId(), bloqueo.getId());
        assertThat(bloqueoProfesionalRepository.findByProfesionalId(drGonzalez.getId())).isEmpty();

        // Registrar nuevo horario y bloqueo para validar que eliminarProfesional los borra en cascada
        profesionalService.registrarHorario(drGonzalez.getId(),
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.MARTES)
                        .horaInicio(LocalTime.of(9, 0))
                        .horaFin(LocalTime.of(13, 0))
                        .modalidad(ModalidadAtencion.PRESENCIAL)
                        .consultorioId(boxCentro.getId())
                        .build());
        profesionalService.registrarBloqueo(drGonzalez.getId(),
                BloqueoAgendaRequestDTO.builder()
                        .fecha(LocalDate.of(2026, 12, 22))
                        .horaInicio(LocalTime.of(9, 0))
                        .horaFin(LocalTime.of(10, 0))
                        .motivo("Capacitación")
                        .build());

        // Baja lógica -> Keycloak enabled=false; Reactivación -> enabled=true; Baja lógica -> Baja física
        profesionalService.actualizarEstado(drGonzalez.getId(), false);
        verify(keycloakAdminClient).actualizarEstadoUsuario("sub-dr-gonzalez", false);

        profesionalService.actualizarEstado(drGonzalez.getId(), true);
        verify(keycloakAdminClient).actualizarEstadoUsuario("sub-dr-gonzalez", true);

        profesionalService.actualizarEstado(drGonzalez.getId(), false);
        profesionalService.eliminarProfesional(drGonzalez.getId());

        verify(keycloakAdminClient).eliminarUsuario("sub-dr-gonzalez");
        assertThat(profesionalRepository.findById(drGonzalez.getId())).isEmpty();
        assertThat(horarioProfesionalRepository.findByProfesionalId(drGonzalez.getId())).isEmpty();
        assertThat(bloqueoProfesionalRepository.findByProfesionalId(drGonzalez.getId())).isEmpty();
    }

    @Test
    @DisplayName("Especialidad: cascada controlada elimina servicios solo si no hay profesionales")
    void debeAplicarCascadaControladaEnEspecialidad() {
        // Baja lógica de especialidad (conserva servicio activo hasta fase 2, pero bloquea si hay profesional)
        especialidadService.actualizarEstado(cardiologia.getId(), false);
        assertThatThrownBy(() -> especialidadService.eliminarEspecialidad(cardiologia.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("profesionales asociados");

        // Dar de baja lógica y física al profesional para liberar la especialidad
        profesionalService.actualizarEstado(drGonzalez.getId(), false);
        profesionalService.eliminarProfesional(drGonzalez.getId());

        // Ahora la baja física de la especialidad elimina en cascada sus servicios y vínculos servicio_equipamientos
        especialidadService.eliminarEspecialidad(cardiologia.getId());
        assertThat(especialidadRepository.findById(cardiologia.getId())).isEmpty();
        assertThat(servicioRepository.findById(ecocardiograma.getId())).isEmpty();
        assertThat(equipamientoRepository.findById(ecografoCentro.getId())).isPresent();
    }

    @Test
    @DisplayName("Equipamiento y Sede: bloquean baja física si hay servicios activos o profesionales, y permiten tras desactivarlos")
    void debeControlarIntegridadEnEquipamientoYSede() {
        // Baja lógica de equipamiento requerido por servicio activo
        equipamientoService.actualizarEstadoOperativo(ecografoCentro.getId(), false);
        assertThatThrownBy(() -> equipamientoService.eliminarEquipamiento(ecografoCentro.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("servicios activos");

        // Desactivar servicio -> ahora sí se puede eliminar físicamente el equipamiento desvinculándolo de servicio_equipamientos
        servicioService.actualizarEstado(ecocardiograma.getId(), false);
        equipamientoService.eliminarEquipamiento(ecografoCentro.getId());
        assertThat(equipamientoRepository.findById(ecografoCentro.getId())).isEmpty();

        // Registrar un equipamiento adicional antes de dar de baja la sede
        EquipamientoResponseDTO otroEquipo = equipamientoService.registrarEquipamiento(EquipamientoRequestDTO.builder()
                .sedeId(sedeCentro.getId())
                .nombre("ECG Auxiliar")
                .codigoInventario("EQ-AUX-01")
                .build());

        // Baja lógica de Sede Centro: bloqueada mientras exista el profesional en Box 101
        sedeService.actualizarEstado(sedeCentro.getId(), false);
        assertThatThrownBy(() -> sedeService.eliminarSede(sedeCentro.getId()))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("profesionales");

        // Dar de baja al profesional -> ahora Sede Centro borra en cascada Box 101 y cualquier equipamiento remanente
        profesionalService.actualizarEstado(drGonzalez.getId(), false);
        profesionalService.eliminarProfesional(drGonzalez.getId());

        sedeService.eliminarSede(sedeCentro.getId());
        assertThat(sedeRepository.findById(sedeCentro.getId())).isEmpty();
        assertThat(consultorioRepository.findById(boxCentro.getId())).isEmpty();
        assertThat(equipamientoRepository.findById(otroEquipo.getId())).isEmpty();
    }

    @Test
    @DisplayName("No permite reactivar un Servicio cuya Especialidad está inactiva")
    void noDebePermitirReactivarServicioConEspecialidadInactiva() {
        servicioService.actualizarEstado(ecocardiograma.getId(), false);
        especialidadService.actualizarEstado(cardiologia.getId(), false);

        assertThatThrownBy(() -> servicioService.actualizarEstado(ecocardiograma.getId(), true))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("especialidad está inactiva");

        // Si se reactiva la especialidad primero, ya permite reactivar el servicio
        especialidadService.actualizarEstado(cardiologia.getId(), true);
        ServicioResponseDTO reactivado = servicioService.actualizarEstado(ecocardiograma.getId(), true);
        assertThat(reactivado.getActivo()).isTrue();
    }

    @Test
    @DisplayName("Multi-sede y Domicilio: profesional atiende en múltiples sedes y a domicilio y responde filtros de búsqueda")
    void debeSoportarMultiSedeYDomicilioConFiltros() {
        ConsultorioResponseDTO boxCerro = consultorioService.registrarConsultorio(ConsultorioRequestDTO.builder()
                .sedeId(sedeCerro.getId())
                .codigoNombre("Box 201")
                .build());

        // Agregar Box 201 (Sede Cerro) al Dr. González
        ProfesionalResponseDTO conDosSedes = profesionalService.actualizarConsultoriosAsignados(
                drGonzalez.getId(), List.of(boxCentro.getId(), boxCerro.getId()));
        assertThat(conDosSedes.getConsultorios()).hasSize(2);

        // Registrar horario en Sede Cerro y otro a Domicilio
        HorarioProfesionalResponseDTO hCerro = profesionalService.registrarHorario(drGonzalez.getId(),
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.JUEVES)
                        .horaInicio(LocalTime.of(9, 0))
                        .horaFin(LocalTime.of(13, 0))
                        .modalidad(ModalidadAtencion.PRESENCIAL)
                        .consultorioId(boxCerro.getId())
                        .build());
        assertThat(hCerro.getSedeId()).isEqualTo(sedeCerro.getId());

        HorarioProfesionalResponseDTO hDom = profesionalService.registrarHorario(drGonzalez.getId(),
                HorarioProfesionalRequestDTO.builder()
                        .diaSemana(DiaSemana.VIERNES)
                        .horaInicio(LocalTime.of(9, 0))
                        .horaFin(LocalTime.of(12, 0))
                        .modalidad(ModalidadAtencion.DOMICILIO)
                        .build());
        assertThat(hDom.getModalidad()).isEqualTo(ModalidadAtencion.DOMICILIO);
        assertThat(hDom.getConsultorioId()).isNull();

        // Filtros de búsqueda por sede y modalidad
        assertThat(profesionalService.listarProfesionales(null, null, sedeCerro.getId(), null, true))
                .extracting(ProfesionalResponseDTO::getId)
                .containsExactly(drGonzalez.getId());
        assertThat(profesionalService.listarProfesionales(null, null, null, ModalidadAtencion.DOMICILIO, true))
                .hasSize(1)
                .first()
                .satisfies(p -> assertThat(p.getAtiendeDomicilio()).isTrue());

        // No permite quitar Box 201 mientras su horario activo siga apuntando a él
        assertThatThrownBy(() -> profesionalService.actualizarConsultoriosAsignados(
                drGonzalez.getId(), List.of(boxCentro.getId())))
                .isInstanceOf(RecursoNoDisponibleException.class)
                .hasMessageContaining("bloques horarios activos");

        // Desactivar horario de Box 201 -> ahora sí permite quitar Box 201
        profesionalService.actualizarEstadoHorario(drGonzalez.getId(), hCerro.getId(), false);
        ProfesionalResponseDTO soloCentro = profesionalService.actualizarConsultoriosAsignados(
                drGonzalez.getId(), List.of(boxCentro.getId()));
        assertThat(soloCentro.getConsultorios()).hasSize(1);
    }
}
