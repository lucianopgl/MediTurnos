package utn.frc.backend.mediturnos.catalogo.repository;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import utn.frc.backend.mediturnos.catalogo.entity.PackOferta;

import java.util.List;
import java.util.Optional;

public interface PackOfertaRepository extends JpaRepository<PackOferta, Long>, JpaSpecificationExecutor<PackOferta> {

    @Override
    @EntityGraph(attributePaths = {"profesional", "servicio"})
    List<PackOferta> findAll(Specification<PackOferta> spec, Sort sort);

    @EntityGraph(attributePaths = {"profesional", "servicio"})
    Optional<PackOferta> findWithDetailsById(Long id);
}
