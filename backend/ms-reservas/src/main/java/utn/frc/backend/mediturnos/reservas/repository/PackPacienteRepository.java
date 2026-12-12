package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.reservas.entity.PackPaciente;

import java.util.List;
import java.util.Optional;

public interface PackPacienteRepository extends JpaRepository<PackPaciente, Long> {

    @EntityGraph(attributePaths = {"paciente", "cuotas"})
    Optional<PackPaciente> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"paciente", "cuotas"})
    List<PackPaciente> findByPacienteIdOrderByFechaCompraDesc(Long pacienteId);

    @EntityGraph(attributePaths = {"paciente", "cuotas"})
    List<PackPaciente> findByProfesionalIdOrderByFechaCompraDesc(Long profesionalId);

    @EntityGraph(attributePaths = {"paciente", "cuotas"})
    List<PackPaciente> findByPacienteIdAndProfesionalIdAndServicioIdAndEstadoOrderByFechaCompraAsc(
            Long pacienteId, Long profesionalId, Long servicioId, EstadoPackPaciente estado
    );

    @EntityGraph(attributePaths = {"paciente", "cuotas"})
    List<PackPaciente> findAllByOrderByFechaCompraDesc();
}
