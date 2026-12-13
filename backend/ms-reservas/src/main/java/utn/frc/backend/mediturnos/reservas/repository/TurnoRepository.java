package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.entity.Turno;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface TurnoRepository extends JpaRepository<Turno, Long>, JpaSpecificationExecutor<Turno> {

    @Override
    @EntityGraph(attributePaths = {"paciente", "packPaciente"})
    List<Turno> findAll(Specification<Turno> spec);

    @EntityGraph(attributePaths = {"paciente", "packPaciente"})
    List<Turno> findByProfesionalIdOrderByFechaDescHoraInicioDesc(Long profesionalId);

    @EntityGraph(attributePaths = {"paciente", "packPaciente"})
    List<Turno> findByPacienteIdOrderByFechaDescHoraInicioDesc(Long pacienteId);

    @EntityGraph(attributePaths = {"paciente", "packPaciente"})
    List<Turno> findByPackPacienteIdOrderByFechaAscHoraInicioAsc(Long packPacienteId);

    @Query("""
        SELECT DISTINCT pac FROM Turno t
        JOIN t.paciente pac
        WHERE t.profesionalId = :profesionalId
          AND pac.activo = true
        ORDER BY pac.apellido ASC, pac.nombre ASC
    """)
    List<Paciente> buscarPacientesConTurnosPorProfesional(@Param("profesionalId") Long profesionalId);

    // 1. Colisión de Profesional (RN-03)
    @Query("""
        SELECT COUNT(t) > 0 FROM Turno t
        WHERE t.fecha = :fecha
          AND t.profesionalId = :profesionalId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND t.horaInicio < :horaFin AND t.horaFin > :horaInicio
          AND (:turnoExcluidoId IS NULL OR t.id <> :turnoExcluidoId)
    """)
    boolean existeColisionProfesional(
            @Param("profesionalId") Long profesionalId,
            @Param("fecha") LocalDate fecha,
            @Param("horaInicio") LocalTime horaInicio,
            @Param("horaFin") LocalTime horaFin,
            @Param("turnoExcluidoId") Long turnoExcluidoId
    );

    // 2. Colisión de Consultorio Fijo Compartido (N:1) (RN-03)
    @Query("""
        SELECT COUNT(t) > 0 FROM Turno t
        WHERE t.fecha = :fecha
          AND t.consultorioId = :consultorioId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND t.horaInicio < :horaFin AND t.horaFin > :horaInicio
          AND (:turnoExcluidoId IS NULL OR t.id <> :turnoExcluidoId)
    """)
    boolean existeColisionConsultorio(
            @Param("consultorioId") Long consultorioId,
            @Param("fecha") LocalDate fecha,
            @Param("horaInicio") LocalTime horaInicio,
            @Param("horaFin") LocalTime horaFin,
            @Param("turnoExcluidoId") Long turnoExcluidoId
    );

    // 3. Colisión de Equipamientos de Diagnóstico (N:N) (RN-03)
    @Query("""
        SELECT COUNT(DISTINCT te.equipamientoId) > 0 FROM Turno t
        JOIN t.equipamientos te
        WHERE t.fecha = :fecha
          AND te.equipamientoId IN :equipamientosIds
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND t.horaInicio < :horaFin AND t.horaFin > :horaInicio
          AND (:turnoExcluidoId IS NULL OR t.id <> :turnoExcluidoId)
    """)
    boolean existeColisionEquipamientos(
            @Param("equipamientosIds") List<Long> equipamientosIds,
            @Param("fecha") LocalDate fecha,
            @Param("horaInicio") LocalTime horaInicio,
            @Param("horaFin") LocalTime horaFin,
            @Param("turnoExcluidoId") Long turnoExcluidoId
    );

    // 4. Colisión de Paciente (RN-03)
    @Query("""
        SELECT COUNT(t) > 0 FROM Turno t
        WHERE t.fecha = :fecha
          AND t.paciente.id = :pacienteId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND t.horaInicio < :horaFin AND t.horaFin > :horaInicio
          AND (:turnoExcluidoId IS NULL OR t.id <> :turnoExcluidoId)
    """)
    boolean existeColisionPaciente(
            @Param("pacienteId") Long pacienteId,
            @Param("fecha") LocalDate fecha,
            @Param("horaInicio") LocalTime horaInicio,
            @Param("horaFin") LocalTime horaFin,
            @Param("turnoExcluidoId") Long turnoExcluidoId
    );

    // Turnos afectados por bloqueo puntual de agenda médica (RN-06)
    @Query("""
        SELECT t FROM Turno t
        WHERE t.profesionalId = :profesionalId
          AND t.fecha = :fecha
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND t.horaInicio < :horaFin AND t.horaFin > :horaInicio
    """)
    List<Turno> buscarTurnosAfectadosPorBloqueo(
            @Param("profesionalId") Long profesionalId,
            @Param("fecha") LocalDate fecha,
            @Param("horaInicio") LocalTime horaInicio,
            @Param("horaFin") LocalTime horaFin
    );

    // Conteos históricos por recurso de catálogo (protección de eliminación física)
    long countBySedeId(Long sedeId);

    long countByConsultorioId(Long consultorioId);

    long countByServicioId(Long servicioId);

    long countByProfesionalId(Long profesionalId);

    @Query("""
        SELECT COUNT(DISTINCT t.id) FROM Turno t
        JOIN t.equipamientos te
        WHERE te.equipamientoId = :equipamientoId
    """)
    long countByEquipamientoId(@Param("equipamientoId") Long equipamientoId);

    long countByServicioIdIn(List<Long> serviciosIds);

    long countByProfesionalIdIn(List<Long> profesionalesIds);

    @Query("""
        SELECT COUNT(DISTINCT t.id) FROM Turno t
        WHERE t.servicioId IN :serviciosIds OR t.profesionalId IN :profesionalesIds
    """)
    long countByServicioIdInOrProfesionalIdIn(
            @Param("serviciosIds") List<Long> serviciosIds,
            @Param("profesionalesIds") List<Long> profesionalesIds
    );

    // Consultas de turnos futuros activos (RESERVADO / CONFIRMADO) para baja lógica orquestada
    @Query("""
        SELECT t FROM Turno t
        WHERE t.sedeId = :sedeId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorSede(
            @Param("sedeId") Long sedeId,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT t FROM Turno t
        WHERE t.consultorioId = :consultorioId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorConsultorio(
            @Param("consultorioId") Long consultorioId,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT DISTINCT t FROM Turno t
        JOIN t.equipamientos te
        WHERE te.equipamientoId = :equipamientoId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorEquipamiento(
            @Param("equipamientoId") Long equipamientoId,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT t FROM Turno t
        WHERE t.servicioId = :servicioId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorServicio(
            @Param("servicioId") Long servicioId,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT t FROM Turno t
        WHERE t.profesionalId = :profesionalId
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorProfesional(
            @Param("profesionalId") Long profesionalId,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT t FROM Turno t
        WHERE t.servicioId IN :serviciosIds
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorServicios(
            @Param("serviciosIds") List<Long> serviciosIds,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT t FROM Turno t
        WHERE t.profesionalId IN :profesionalesIds
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorProfesionales(
            @Param("profesionalesIds") List<Long> profesionalesIds,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );

    @Query("""
        SELECT DISTINCT t FROM Turno t
        WHERE (t.servicioId IN :serviciosIds OR t.profesionalId IN :profesionalesIds)
          AND t.estado IN (utn.frc.backend.mediturnos.common.enums.EstadoTurno.RESERVADO, utn.frc.backend.mediturnos.common.enums.EstadoTurno.CONFIRMADO)
          AND (t.fecha > :hoy OR (t.fecha = :hoy AND t.horaFin > :ahora))
    """)
    List<Turno> buscarTurnosFuturosActivosPorServiciosOProfesionales(
            @Param("serviciosIds") List<Long> serviciosIds,
            @Param("profesionalesIds") List<Long> profesionalesIds,
            @Param("hoy") LocalDate hoy,
            @Param("ahora") LocalTime ahora
    );
}
