package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.ServicioRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ServicioResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Equipamiento;
import utn.frc.backend.mediturnos.catalogo.entity.Especialidad;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ServicioRepository;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class ServicioService {

    private final ServicioRepository servicioRepository;
    private final EspecialidadService especialidadService;
    private final EquipamientoService equipamientoService;
    private final ProfesionalRepository profesionalRepository;

    @Transactional
    public ServicioResponseDTO registrarServicio(ServicioRequestDTO request) {
        Especialidad especialidad = especialidadService.buscarEntidadPorId(request.getEspecialidadId());
        if (Boolean.FALSE.equals(especialidad.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede registrar un servicio para una especialidad inactiva");
        }

        Set<Equipamiento> equipamientos = resolverYValidarEquipamientos(request.getEquipamientosIds());

        Servicio servicio = Servicio.builder()
                .especialidad(especialidad)
                .nombre(request.getNombre().trim())
                .descripcion(request.getDescripcion() != null ? request.getDescripcion().trim() : null)
                .duracionMinutos(request.getDuracionMinutos())
                .costo(request.getCosto())
                .activo(request.getActivo() != null ? request.getActivo() : true)
                .equipamientosRequeridos(equipamientos)
                .build();

        Servicio guardado = servicioRepository.save(servicio);
        log.info("Servicio registrado con id={}: {}", guardado.getId(), guardado.getNombre());
        return mapToDTO(guardado);
    }

    @Transactional(readOnly = true)
    public List<ServicioResponseDTO> listarServicios(Long especialidadId, Boolean activo) {
        List<Servicio> servicios = servicioRepository.searchByFiltros(especialidadId, activo);
        return servicios.stream().map(this::mapToDTO).toList();
    }

    @Transactional(readOnly = true)
    public ServicioResponseDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional
    public ServicioResponseDTO actualizarServicio(Long id, ServicioRequestDTO request) {
        Servicio servicio = buscarEntidadPorId(id);
        Especialidad nuevaEspecialidad = especialidadService.buscarEntidadPorId(request.getEspecialidadId());
        boolean cambiaEspecialidad = !servicio.getEspecialidad().getId().equals(nuevaEspecialidad.getId());

        if (cambiaEspecialidad && Boolean.FALSE.equals(nuevaEspecialidad.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede reasignar un servicio a una especialidad inactiva");
        }

        Set<Equipamiento> nuevosEquipamientos = resolverYValidarEquipamientos(request.getEquipamientosIds());

        List<Profesional> profesionales = profesionalRepository.findAllWithDetailsByServicioId(id);
        if (cambiaEspecialidad) {
            for (Profesional profesional : profesionales) {
                if (!nuevaEspecialidad.getId().equals(profesional.getEspecialidad().getId())) {
                    throw new ReglaNegocioException("El servicio está habilitado para el profesional '"
                            + profesional.getNombre() + " " + profesional.getApellido()
                            + "' cuya especialidad es '" + profesional.getEspecialidad().getNombre() + "'");
                }
            }
        }

        if (!nuevosEquipamientos.isEmpty()) {
            Long sedeEquiposId = nuevosEquipamientos.iterator().next().getSede().getId();
            for (Profesional profesional : profesionales) {
                boolean tieneConsultorioEnSede = profesional.getConsultoriosAsignados().stream()
                        .anyMatch(c -> sedeEquiposId.equals(c.getSede().getId()));
                if (!tieneConsultorioEnSede) {
                    throw new CoherenciaSedeException("Incoherencia física de sede: el servicio está habilitado para el profesional '"
                            + profesional.getNombre() + " " + profesional.getApellido()
                            + "', quien no posee consultorios asignados en la sede id=" + sedeEquiposId);
                }
            }
        }

        servicio.setEspecialidad(nuevaEspecialidad);
        servicio.setNombre(request.getNombre().trim());
        servicio.setDescripcion(request.getDescripcion() != null ? request.getDescripcion().trim() : null);
        servicio.setDuracionMinutos(request.getDuracionMinutos());
        servicio.setCosto(request.getCosto());
        servicio.getEquipamientosRequeridos().clear();
        servicio.getEquipamientosRequeridos().addAll(nuevosEquipamientos);

        Servicio actualizado = servicioRepository.save(servicio);
        log.info("Servicio actualizado id={}: {}", actualizado.getId(), actualizado.getNombre());
        return mapToDTO(actualizado);
    }

    @Transactional
    public ServicioResponseDTO actualizarEstado(Long id, Boolean activo) {
        Servicio servicio = buscarEntidadPorId(id);
        if (Boolean.TRUE.equals(activo) && Boolean.FALSE.equals(servicio.getEspecialidad().getActiva())) {
            throw new RecursoNoDisponibleException("No se puede reactivar un servicio cuya especialidad está inactiva");
        }
        servicio.setActivo(activo);
        Servicio actualizado = servicioRepository.save(servicio);
        log.info("Servicio id={} actualizó activo={}", id, activo);
        return mapToDTO(actualizado);
    }

    @Transactional
    public void eliminarServicio(Long id) {
        Servicio servicio = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(servicio.getActivo())) {
            throw new RecursoNoDisponibleException(
                    "Debe realizar la baja lógica del servicio antes de eliminarlo físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        List<Profesional> profesionales = profesionalRepository.findAllWithDetailsByServicioId(id);
        if (!profesionales.isEmpty()) {
            for (Profesional profesional : profesionales) {
                profesional.getServiciosHabilitados().removeIf(s -> id.equals(s.getId()));
            }
            profesionalRepository.saveAllAndFlush(profesionales);
        }

        servicio.getEquipamientosRequeridos().clear();
        servicioRepository.saveAndFlush(servicio);
        servicioRepository.delete(servicio);
        servicioRepository.flush();
        log.info("Servicio id={} eliminado físicamente", id);
    }

    private Set<Equipamiento> resolverYValidarEquipamientos(List<Long> equipamientosIds) {
        Set<Equipamiento> equipamientos = new HashSet<>();
        if (equipamientosIds != null && !equipamientosIds.isEmpty()) {
            equipamientos.addAll(equipamientoService.buscarEntidadesPorIds(equipamientosIds));
            if (equipamientos.size() > 1) {
                Long primeraSedeId = equipamientos.iterator().next().getSede().getId();
                boolean mismaSede = equipamientos.stream()
                        .allMatch(eq -> primeraSedeId.equals(eq.getSede().getId()));
                if (!mismaSede) {
                    throw new CoherenciaSedeException(
                            "Incoherencia física de sede: todos los equipamientos requeridos por un mismo servicio deben pertenecer a la misma sede");
                }
            }
        }
        return equipamientos;
    }

    @Transactional(readOnly = true)
    public Servicio buscarEntidadPorId(Long id) {
        return servicioRepository.findWithDetailsById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el servicio con id: " + id));
    }

    @Transactional(readOnly = true)
    public List<Servicio> buscarEntidadesPorIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Set<Long> uniqueIds = Set.copyOf(ids);
        List<Servicio> encontrados = servicioRepository.findAllByIdIn(uniqueIds);
        if (encontrados.size() != uniqueIds.size()) {
            throw new RecursoNoEncontradoException("Uno o más identificadores de servicio no existen en el catálogo");
        }
        return encontrados;
    }

    public ServicioResponseDTO mapToDTO(Servicio servicio) {
        return ServicioResponseDTO.builder()
                .id(servicio.getId())
                .especialidadId(servicio.getEspecialidad().getId())
                .especialidadNombre(servicio.getEspecialidad().getNombre())
                .nombre(servicio.getNombre())
                .descripcion(servicio.getDescripcion())
                .duracionMinutos(servicio.getDuracionMinutos())
                .costo(servicio.getCosto())
                .activo(servicio.getActivo())
                .equipamientosRequeridos(
                        servicio.getEquipamientosRequeridos().stream()
                                .map(equipamientoService::mapToDTO)
                                .toList()
                )
                .build();
    }
}
