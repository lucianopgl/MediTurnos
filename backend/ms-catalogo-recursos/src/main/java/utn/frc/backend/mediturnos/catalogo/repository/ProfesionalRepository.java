package utn.frc.backend.mediturnos.catalogo.repository;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProfesionalRepository extends JpaRepository<Profesional, Long> {

    boolean existsByKeycloakSub(String keycloakSub);

    boolean existsByMatriculaIgnoreCase(String matricula);

    boolean existsByMatriculaIgnoreCaseAndIdNot(String matricula, Long id);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    boolean existsByConsultoriosAsignadosId(Long consultorioId);

    boolean existsByConsultoriosAsignadosSedeId(Long sedeId);

    boolean existsByEspecialidadId(Long especialidadId);

    Optional<Profesional> findByKeycloakSub(String keycloakSub);

    @EntityGraph(attributePaths = {"serviciosHabilitados", "consultoriosAsignados", "consultoriosAsignados.sede", "especialidad"})
    Optional<Profesional> findWithDetailsByKeycloakSub(String keycloakSub);

    @EntityGraph(attributePaths = {"serviciosHabilitados", "consultoriosAsignados", "consultoriosAsignados.sede", "especialidad"})
    @Query("SELECT DISTINCT p FROM Profesional p " +
           "LEFT JOIN p.serviciosHabilitados s " +
           "WHERE (:especialidadId IS NULL OR p.especialidad.id = :especialidadId) " +
           "AND (:servicioId IS NULL OR s.id = :servicioId) " +
           "AND (:sedeId IS NULL OR EXISTS (SELECT c.id FROM Consultorio c WHERE c MEMBER OF p.consultoriosAsignados AND c.sede.id = :sedeId) " +
           "     OR EXISTS (SELECT h.id FROM HorarioProfesional h WHERE h.profesional = p AND h.activo = true " +
           "                AND h.modalidad = utn.frc.backend.mediturnos.common.enums.ModalidadAtencion.PRESENCIAL " +
           "                AND h.consultorio.sede.id = :sedeId)) " +
           "AND (:soloDomicilio = false " +
           "     OR EXISTS (SELECT h2.id FROM HorarioProfesional h2 WHERE h2.profesional = p AND h2.activo = true " +
           "                AND h2.modalidad = utn.frc.backend.mediturnos.common.enums.ModalidadAtencion.DOMICILIO)) " +
           "AND (:soloPresencial = false " +
           "     OR SIZE(p.consultoriosAsignados) > 0 " +
           "     OR EXISTS (SELECT h3.id FROM HorarioProfesional h3 WHERE h3.profesional = p AND h3.activo = true " +
           "                AND h3.modalidad = utn.frc.backend.mediturnos.common.enums.ModalidadAtencion.PRESENCIAL)) " +
           "AND (:activo IS NULL OR p.activo = :activo)")
    List<Profesional> searchByFiltros(@Param("especialidadId") Long especialidadId,
                                     @Param("servicioId") Long servicioId,
                                     @Param("sedeId") Long sedeId,
                                     @Param("soloDomicilio") boolean soloDomicilio,
                                     @Param("soloPresencial") boolean soloPresencial,
                                     @Param("activo") Boolean activo);

    @EntityGraph(attributePaths = {"serviciosHabilitados", "consultoriosAsignados", "consultoriosAsignados.sede", "especialidad"})
    @Query("SELECT p FROM Profesional p WHERE p.id = :id")
    Optional<Profesional> findWithDetailsById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"serviciosHabilitados", "serviciosHabilitados.equipamientosRequeridos", "serviciosHabilitados.equipamientosRequeridos.sede", "consultoriosAsignados", "consultoriosAsignados.sede", "especialidad"})
    @Query("SELECT DISTINCT p FROM Profesional p JOIN p.consultoriosAsignados c WHERE c.id = :consultorioId")
    List<Profesional> findAllWithFullDetailsByConsultorioId(@Param("consultorioId") Long consultorioId);

    @EntityGraph(attributePaths = {"serviciosHabilitados", "consultoriosAsignados", "consultoriosAsignados.sede", "especialidad"})
    @Query("SELECT DISTINCT p FROM Profesional p JOIN p.serviciosHabilitados s WHERE s.id = :servicioId")
    List<Profesional> findAllWithDetailsByServicioId(@Param("servicioId") Long servicioId);

    @EntityGraph(attributePaths = {"serviciosHabilitados", "consultoriosAsignados", "consultoriosAsignados.sede", "especialidad"})
    @Query("SELECT DISTINCT p FROM Profesional p JOIN p.serviciosHabilitados s WHERE s.id IN :servicioIds")
    List<Profesional> findAllWithDetailsByServicioIdIn(@Param("servicioIds") Collection<Long> servicioIds);
}
