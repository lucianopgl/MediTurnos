package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.reservas.entity.PacienteCategoriaProfesional;

import java.util.List;
import java.util.Optional;

public interface PacienteCategoriaRepository extends JpaRepository<PacienteCategoriaProfesional, Long> {

    @EntityGraph(attributePaths = {"categoria", "paciente"})
    Optional<PacienteCategoriaProfesional> findByPacienteIdAndProfesionalId(Long pacienteId, Long profesionalId);

    @EntityGraph(attributePaths = {"categoria", "paciente"})
    List<PacienteCategoriaProfesional> findByProfesionalId(Long profesionalId);

    @EntityGraph(attributePaths = {"categoria", "paciente"})
    List<PacienteCategoriaProfesional> findByPacienteId(Long pacienteId);

    long countByCategoriaId(Long categoriaId);
}
