package utn.frc.backend.mediturnos.catalogo.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.catalogo.entity.Consultorio;

import java.util.Collection;
import java.util.List;

public interface ConsultorioRepository extends JpaRepository<Consultorio, Long> {

    @EntityGraph(attributePaths = {"sede"})
    List<Consultorio> findBySedeId(Long sedeId);

    @EntityGraph(attributePaths = {"sede"})
    List<Consultorio> findBySedeIdAndOperativo(Long sedeId, Boolean operativo);

    @EntityGraph(attributePaths = {"sede"})
    List<Consultorio> findByOperativo(Boolean operativo);

    @EntityGraph(attributePaths = {"sede"})
    List<Consultorio> findAllByIdIn(Collection<Long> ids);

    @Override
    @EntityGraph(attributePaths = {"sede"})
    List<Consultorio> findAll();

    boolean existsBySedeIdAndCodigoNombreIgnoreCase(Long sedeId, String codigoNombre);

    boolean existsBySedeIdAndCodigoNombreIgnoreCaseAndIdNot(Long sedeId, String codigoNombre, Long id);

    boolean existsBySedeId(Long sedeId);
}
