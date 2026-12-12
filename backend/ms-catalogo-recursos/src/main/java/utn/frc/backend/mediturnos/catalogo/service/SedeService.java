package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.SedeRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.SedeResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Consultorio;
import utn.frc.backend.mediturnos.catalogo.entity.Equipamiento;
import utn.frc.backend.mediturnos.catalogo.entity.Sede;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.*;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class SedeService {

    private final SedeRepository sedeRepository;
    private final ConsultorioRepository consultorioRepository;
    private final EquipamientoRepository equipamientoRepository;
    private final ProfesionalRepository profesionalRepository;
    private final ServicioRepository servicioRepository;
    private final HorarioProfesionalRepository horarioProfesionalRepository;

    @Transactional
    public SedeResponseDTO registrarSede(SedeRequestDTO request) {
        String nombreNorm = request.getNombre().trim();
        if (sedeRepository.existsByNombreIgnoreCase(nombreNorm)) {
            throw new ReglaNegocioException("Ya existe una sede registrada con el nombre: " + nombreNorm);
        }

        Sede sede = Sede.builder()
                .nombre(nombreNorm)
                .direccion(request.getDireccion().trim())
                .telefono(request.getTelefono() != null ? request.getTelefono().trim() : null)
                .activa(request.getActiva() != null ? request.getActiva() : true)
                .build();

        Sede guardada = sedeRepository.save(sede);
        log.info("Sede registrada con id={}: {}", guardada.getId(), guardada.getNombre());
        return mapToDTO(guardada);
    }

    @Transactional(readOnly = true)
    public List<SedeResponseDTO> listarSedes(Boolean activa) {
        List<Sede> sedes = activa != null
                ? sedeRepository.findByActiva(activa)
                : sedeRepository.findAll();
        return sedes.stream().map(this::mapToDTO).toList();
    }

    @Transactional(readOnly = true)
    public SedeResponseDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional
    public SedeResponseDTO actualizarSede(Long id, SedeRequestDTO request) {
        Sede sede = buscarEntidadPorId(id);
        String nombreNorm = request.getNombre().trim();

        if (sedeRepository.existsByNombreIgnoreCaseAndIdNot(nombreNorm, id)) {
            throw new ReglaNegocioException("Ya existe otra sede registrada con el nombre: " + nombreNorm);
        }

        sede.setNombre(nombreNorm);
        sede.setDireccion(request.getDireccion().trim());
        sede.setTelefono(request.getTelefono() != null ? request.getTelefono().trim() : null);

        Sede actualizada = sedeRepository.save(sede);
        log.info("Sede actualizada id={}: {}", actualizada.getId(), actualizada.getNombre());
        return mapToDTO(actualizada);
    }

    @Transactional
    public SedeResponseDTO actualizarEstado(Long id, Boolean activa) {
        Sede sede = buscarEntidadPorId(id);
        sede.setActiva(activa);
        Sede actualizada = sedeRepository.save(sede);
        log.info("Sede id={} actualizó activa={}", id, activa);
        return mapToDTO(actualizada);
    }

    @Transactional
    public void eliminarSede(Long id) {
        Sede sede = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(sede.getActiva())) {
            throw new RecursoNoDisponibleException(
                    "Debe realizar la baja lógica de la sede antes de eliminarla físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        if (profesionalRepository.existsByConsultoriosAsignadosSedeId(id)
                || horarioProfesionalRepository.existsByConsultorioSedeId(id)) {
            throw new RecursoNoDisponibleException(
                    "No se puede eliminar físicamente la sede porque existen profesionales o bloques horarios asignados a consultorios de esta sede",
                    HttpStatus.CONFLICT,
                    "INTEGRIDAD_CATALOGO"
            );
        }

        List<Servicio> serviciosConEquipos = servicioRepository.findAllWithDetailsByEquipamientoSedeId(id);
        boolean tieneServicioActivo = serviciosConEquipos.stream()
                .anyMatch(s -> Boolean.TRUE.equals(s.getActivo()));
        if (tieneServicioActivo) {
            throw new RecursoNoDisponibleException(
                    "No se puede eliminar físicamente la sede porque uno o más servicios activos requieren equipamientos alojados en ella",
                    HttpStatus.CONFLICT,
                    "INTEGRIDAD_CATALOGO"
            );
        }

        if (!serviciosConEquipos.isEmpty()) {
            for (Servicio servicio : serviciosConEquipos) {
                servicio.getEquipamientosRequeridos().removeIf(eq -> id.equals(eq.getSede().getId()));
            }
            servicioRepository.saveAllAndFlush(serviciosConEquipos);
        }

        List<Equipamiento> equipamientos = equipamientoRepository.findBySedeId(id);
        if (!equipamientos.isEmpty()) {
            equipamientoRepository.deleteAll(equipamientos);
            equipamientoRepository.flush();
        }

        List<Consultorio> consultorios = consultorioRepository.findBySedeId(id);
        if (!consultorios.isEmpty()) {
            consultorioRepository.deleteAll(consultorios);
            consultorioRepository.flush();
        }

        sedeRepository.delete(sede);
        sedeRepository.flush();
        log.info("Sede id={} eliminada físicamente junto a sus consultorios y equipamientos", id);
    }

    @Transactional(readOnly = true)
    public Sede buscarEntidadPorId(Long id) {
        return sedeRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la sede con id: " + id));
    }

    public SedeResponseDTO mapToDTO(Sede sede) {
        return SedeResponseDTO.builder()
                .id(sede.getId())
                .nombre(sede.getNombre())
                .direccion(sede.getDireccion())
                .telefono(sede.getTelefono())
                .activa(sede.getActiva())
                .build();
    }
}
