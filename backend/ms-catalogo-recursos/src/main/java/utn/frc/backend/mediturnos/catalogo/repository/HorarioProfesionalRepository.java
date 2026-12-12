package utn.frc.backend.mediturnos.catalogo.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.catalogo.entity.HorarioProfesional;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;

import java.util.List;
import java.util.Optional;

public interface HorarioProfesionalRepository extends JpaRepository<HorarioProfesional, Long> {

    List<HorarioProfesional> findByProfesionalIdAndActivoTrue(Long profesionalId);

    List<HorarioProfesional> findByProfesionalIdAndDiaSemanaAndActivoTrue(Long profesionalId, DiaSemana diaSemana);

    List<HorarioProfesional> findByProfesionalId(Long profesionalId);

    Optional<HorarioProfesional> findByIdAndProfesionalId(Long id, Long profesionalId);

    void deleteByProfesionalId(Long profesionalId);
}
