package utn.frc.backend.mediturnos.reservas.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import utn.frc.backend.mediturnos.reservas.entity.CategoriaClienteProfesional;

import java.util.List;
import java.util.Optional;

public interface CategoriaClienteRepository extends JpaRepository<CategoriaClienteProfesional, Long> {

    List<CategoriaClienteProfesional> findByProfesionalIdOrderByIdAsc(Long profesionalId);

    List<CategoriaClienteProfesional> findByProfesionalIdAndActivoTrueOrderByPorcentajeDescuentoAscIdAsc(Long profesionalId);

    Optional<CategoriaClienteProfesional> findByProfesionalIdAndEsPorDefectoTrue(Long profesionalId);

    boolean existsByProfesionalIdAndNombreIgnoreCase(Long profesionalId, String nombre);

    boolean existsByProfesionalIdAndNombreIgnoreCaseAndIdNot(Long profesionalId, String nombre, Long id);

    boolean existsByProfesionalId(Long profesionalId);
}
