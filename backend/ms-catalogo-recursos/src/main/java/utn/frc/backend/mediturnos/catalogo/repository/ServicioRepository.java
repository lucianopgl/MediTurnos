package utn.frc.backend.mediturnos.catalogo.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ServicioRepository extends JpaRepository<Servicio, Long> {

    @EntityGraph(attributePaths = {"equipamientosRequeridos", "equipamientosRequeridos.sede", "especialidad"})
    @Query("SELECT DISTINCT s FROM Servicio s WHERE (:especialidadId IS NULL OR s.especialidad.id = :especialidadId) " +
           "AND (:activo IS NULL OR s.activo = :activo)")
    List<Servicio> searchByFiltros(@Param("especialidadId") Long especialidadId, @Param("activo") Boolean activo);

    @EntityGraph(attributePaths = {"equipamientosRequeridos", "equipamientosRequeridos.sede", "especialidad"})
    @Query("SELECT s FROM Servicio s WHERE s.id = :id")
    Optional<Servicio> findWithDetailsById(@Param("id") Long id);

    List<Servicio> findAllByIdIn(Collection<Long> ids);

    @EntityGraph(attributePaths = {"equipamientosRequeridos", "equipamientosRequeridos.sede", "especialidad"})
    @Query("SELECT DISTINCT s FROM Servicio s WHERE s.especialidad.id = :especialidadId")
    List<Servicio> findAllWithDetailsByEspecialidadId(@Param("especialidadId") Long especialidadId);

    @EntityGraph(attributePaths = {"equipamientosRequeridos", "equipamientosRequeridos.sede", "especialidad"})
    @Query("SELECT DISTINCT s FROM Servicio s JOIN s.equipamientosRequeridos eq WHERE eq.id = :equipamientoId")
    List<Servicio> findAllWithDetailsByEquipamientoId(@Param("equipamientoId") Long equipamientoId);

    @EntityGraph(attributePaths = {"equipamientosRequeridos", "equipamientosRequeridos.sede", "especialidad"})
    @Query("SELECT DISTINCT s FROM Servicio s JOIN s.equipamientosRequeridos eq WHERE eq.sede.id = :sedeId")
    List<Servicio> findAllWithDetailsByEquipamientoSedeId(@Param("sedeId") Long sedeId);
}
