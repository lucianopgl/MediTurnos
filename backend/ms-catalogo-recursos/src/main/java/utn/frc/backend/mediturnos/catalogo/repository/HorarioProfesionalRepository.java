package utn.frc.backend.mediturnos.catalogo.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utn.frc.backend.mediturnos.catalogo.entity.HorarioProfesional;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;

import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface HorarioProfesionalRepository extends JpaRepository<HorarioProfesional, Long> {

    @EntityGraph(attributePaths = {"consultorio", "consultorio.sede"})
    List<HorarioProfesional> findByProfesionalIdAndActivoTrue(Long profesionalId);

    @EntityGraph(attributePaths = {"consultorio", "consultorio.sede"})
    List<HorarioProfesional> findByProfesionalIdAndDiaSemanaAndActivoTrue(Long profesionalId, DiaSemana diaSemana);

    @EntityGraph(attributePaths = {"consultorio", "consultorio.sede"})
    List<HorarioProfesional> findByProfesionalId(Long profesionalId);

    @EntityGraph(attributePaths = {"consultorio", "consultorio.sede"})
    Optional<HorarioProfesional> findByIdAndProfesionalId(Long id, Long profesionalId);

    boolean existsByProfesionalIdAndConsultorioIdAndActivoTrue(Long profesionalId, Long consultorioId);

    boolean existsByConsultorioId(Long consultorioId);

    boolean existsByConsultorioSedeId(Long sedeId);

    boolean existsByProfesionalIdAndActivoTrueAndModalidad(Long profesionalId, ModalidadAtencion modalidad);

    @Query("SELECT DISTINCT h.profesional.id FROM HorarioProfesional h WHERE h.activo = true AND h.modalidad = :modalidad")
    Set<Long> findProfesionalIdsConModalidadActiva(@Param("modalidad") ModalidadAtencion modalidad);

    void deleteByProfesionalId(Long profesionalId);
}
