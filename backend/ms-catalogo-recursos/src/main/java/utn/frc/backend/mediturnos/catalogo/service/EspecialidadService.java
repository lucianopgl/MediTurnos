package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.EspecialidadRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.EspecialidadResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Especialidad;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.EspecialidadRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ServicioRepository;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class EspecialidadService {

    private final EspecialidadRepository especialidadRepository;
    private final ServicioRepository servicioRepository;
    private final ProfesionalRepository profesionalRepository;

    @Transactional
    public EspecialidadResponseDTO registrarEspecialidad(EspecialidadRequestDTO request) {
        String nombreNorm = request.getNombre().trim();
        if (especialidadRepository.existsByNombreIgnoreCase(nombreNorm)) {
            throw new ReglaNegocioException("Ya existe una especialidad registrada con el nombre: " + nombreNorm);
        }

        Especialidad especialidad = Especialidad.builder()
                .nombre(nombreNorm)
                .descripcion(request.getDescripcion() != null ? request.getDescripcion().trim() : null)
                .activa(request.getActiva() != null ? request.getActiva() : true)
                .build();

        Especialidad guardada = especialidadRepository.save(especialidad);
        log.info("Especialidad registrada con id={}: {}", guardada.getId(), guardada.getNombre());
        return mapToDTO(guardada);
    }

    @Transactional(readOnly = true)
    public List<EspecialidadResponseDTO> listarEspecialidades(Boolean activa) {
        List<Especialidad> lista = activa != null
                ? especialidadRepository.findByActiva(activa)
                : especialidadRepository.findAll();
        return lista.stream().map(this::mapToDTO).toList();
    }

    @Transactional(readOnly = true)
    public EspecialidadResponseDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional
    public EspecialidadResponseDTO actualizarEspecialidad(Long id, EspecialidadRequestDTO request) {
        Especialidad especialidad = buscarEntidadPorId(id);
        String nombreNorm = request.getNombre().trim();

        if (especialidadRepository.existsByNombreIgnoreCaseAndIdNot(nombreNorm, id)) {
            throw new ReglaNegocioException("Ya existe otra especialidad registrada con el nombre: " + nombreNorm);
        }

        especialidad.setNombre(nombreNorm);
        especialidad.setDescripcion(request.getDescripcion() != null ? request.getDescripcion().trim() : null);

        Especialidad actualizada = especialidadRepository.save(especialidad);
        log.info("Especialidad actualizada id={}: {}", actualizada.getId(), actualizada.getNombre());
        return mapToDTO(actualizada);
    }

    @Transactional
    public EspecialidadResponseDTO actualizarEstado(Long id, Boolean activa) {
        Especialidad especialidad = buscarEntidadPorId(id);
        especialidad.setActiva(activa);
        Especialidad actualizada = especialidadRepository.save(especialidad);
        log.info("Especialidad id={} actualizó activa={}", id, activa);
        return mapToDTO(actualizada);
    }

    @Transactional
    public void eliminarEspecialidad(Long id) {
        Especialidad especialidad = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(especialidad.getActiva())) {
            throw new RecursoNoDisponibleException(
                    "Debe realizar la baja lógica de la especialidad antes de eliminarla físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        if (profesionalRepository.existsByEspecialidadId(id)) {
            throw new RecursoNoDisponibleException(
                    "No se puede eliminar físicamente la especialidad porque tiene profesionales asociados",
                    HttpStatus.CONFLICT,
                    "INTEGRIDAD_CATALOGO"
            );
        }

        List<Servicio> servicios = servicioRepository.findAllWithDetailsByEspecialidadId(id);
        if (!servicios.isEmpty()) {
            Set<Long> servicioIds = new HashSet<>();
            for (Servicio servicio : servicios) {
                servicioIds.add(servicio.getId());
            }

            List<Profesional> profesionalesConServicios = profesionalRepository.findAllWithDetailsByServicioIdIn(servicioIds);
            if (!profesionalesConServicios.isEmpty()) {
                for (Profesional profesional : profesionalesConServicios) {
                    profesional.getServiciosHabilitados().removeIf(s -> servicioIds.contains(s.getId()));
                }
                profesionalRepository.saveAllAndFlush(profesionalesConServicios);
            }

            for (Servicio servicio : servicios) {
                servicio.getEquipamientosRequeridos().clear();
            }
            servicioRepository.saveAllAndFlush(servicios);
            servicioRepository.deleteAll(servicios);
            servicioRepository.flush();
        }

        especialidadRepository.delete(especialidad);
        especialidadRepository.flush();
        log.info("Especialidad id={} eliminada físicamente junto a sus {} servicios asociados", id, servicios.size());
    }

    @Transactional(readOnly = true)
    public Especialidad buscarEntidadPorId(Long id) {
        return especialidadRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró la especialidad con id: " + id));
    }

    public EspecialidadResponseDTO mapToDTO(Especialidad especialidad) {
        return EspecialidadResponseDTO.builder()
                .id(especialidad.getId())
                .nombre(especialidad.getNombre())
                .descripcion(especialidad.getDescripcion())
                .activa(especialidad.getActiva())
                .build();
    }
}
