package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.reservas.entity.SaldoFavorPacienteProfesional;

import java.util.List;
import java.util.Optional;

public interface SaldoFavorRepository extends JpaRepository<SaldoFavorPacienteProfesional, Long> {

    @EntityGraph(attributePaths = {"paciente"})
    Optional<SaldoFavorPacienteProfesional> findByPacienteIdAndProfesionalId(Long pacienteId, Long profesionalId);

    @EntityGraph(attributePaths = {"paciente"})
    List<SaldoFavorPacienteProfesional> findByProfesionalId(Long profesionalId);

    @EntityGraph(attributePaths = {"paciente"})
    List<SaldoFavorPacienteProfesional> findByPacienteId(Long pacienteId);
}
