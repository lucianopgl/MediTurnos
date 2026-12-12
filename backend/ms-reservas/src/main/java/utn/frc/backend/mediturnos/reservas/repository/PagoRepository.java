package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.reservas.entity.Pago;

import java.util.List;
import java.util.Optional;

public interface PagoRepository extends JpaRepository<Pago, Long> {

    Optional<Pago> findByComprobanteReferencia(String comprobanteReferencia);

    boolean existsByComprobanteReferencia(String comprobanteReferencia);

    @EntityGraph(attributePaths = {"turno", "packPaciente", "paciente", "imputaciones", "imputaciones.cuotaPack"})
    List<Pago> findByTurnoId(Long turnoId);

    @EntityGraph(attributePaths = {"turno", "packPaciente", "paciente", "imputaciones", "imputaciones.cuotaPack"})
    List<Pago> findByPackPacienteIdOrderByFechaPagoDesc(Long packPacienteId);

    @EntityGraph(attributePaths = {"turno", "packPaciente", "paciente", "imputaciones", "imputaciones.cuotaPack"})
    List<Pago> findByProfesionalIdOrderByFechaPagoDesc(Long profesionalId);

    @EntityGraph(attributePaths = {"turno", "packPaciente", "paciente", "imputaciones", "imputaciones.cuotaPack"})
    List<Pago> findByPacienteIdOrderByFechaPagoDesc(Long pacienteId);
}
