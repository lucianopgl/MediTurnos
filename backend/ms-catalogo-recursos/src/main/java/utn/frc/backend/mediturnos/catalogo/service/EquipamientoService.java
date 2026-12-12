package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.EquipamientoRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.EquipamientoResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Equipamiento;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Sede;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.EquipamientoRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ServicioRepository;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.Collection;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class EquipamientoService {

    private final EquipamientoRepository equipamientoRepository;
    private final SedeService sedeService;
    private final ServicioRepository servicioRepository;
    private final ProfesionalRepository profesionalRepository;

    @Transactional
    public EquipamientoResponseDTO registrarEquipamiento(EquipamientoRequestDTO request) {
        Sede sede = sedeService.buscarEntidadPorId(request.getSedeId());
        if (Boolean.FALSE.equals(sede.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede registrar equipamiento en una sede inactiva");
        }

        String codigoNorm = request.getCodigoInventario().trim();
        if (equipamientoRepository.existsByCodigoInventarioIgnoreCase(codigoNorm)) {
            throw new ReglaNegocioException("Ya existe un equipamiento registrado con el código de inventario: "
                    + codigoNorm);
        }

        Equipamiento equipamiento = Equipamiento.builder()
                .sede(sede)
                .nombre(request.getNombre().trim())
                .codigoInventario(codigoNorm)
                .operativo(request.getOperativo() != null ? request.getOperativo() : true)
                .build();

        Equipamiento guardado = equipamientoRepository.save(equipamiento);
        log.info("Equipamiento registrado con id={} en sede={}", guardado.getId(), sede.getId());
        return mapToDTO(guardado);
    }

    @Transactional(readOnly = true)
    public EquipamientoResponseDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional
    public EquipamientoResponseDTO actualizarEquipamiento(Long id, EquipamientoRequestDTO request) {
        Equipamiento equipamiento = buscarEntidadPorId(id);
        Sede nuevaSede = sedeService.buscarEntidadPorId(request.getSedeId());
        boolean cambiaSede = !equipamiento.getSede().getId().equals(nuevaSede.getId());

        if (cambiaSede && Boolean.FALSE.equals(nuevaSede.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede reasignar un equipamiento a una sede inactiva");
        }

        String codigoNorm = request.getCodigoInventario().trim();
        if (equipamientoRepository.existsByCodigoInventarioIgnoreCaseAndIdNot(codigoNorm, id)) {
            throw new ReglaNegocioException("Ya existe otro equipamiento registrado con el código de inventario: "
                    + codigoNorm);
        }

        if (cambiaSede) {
            List<Servicio> servicios = servicioRepository.findAllWithDetailsByEquipamientoId(id);
            for (Servicio servicio : servicios) {
                for (Equipamiento otro : servicio.getEquipamientosRequeridos()) {
                    if (!otro.getId().equals(id) && !nuevaSede.getId().equals(otro.getSede().getId())) {
                        throw new CoherenciaSedeException("Incoherencia física de sede: el servicio '"
                                + servicio.getNombre() + "' requiere también el equipamiento '"
                                + otro.getNombre() + "' en la sede id=" + otro.getSede().getId());
                    }
                }
                List<Profesional> profesionales = profesionalRepository.findAllWithDetailsByServicioId(servicio.getId());
                for (Profesional profesional : profesionales) {
                    boolean tieneConsultorioEnNuevaSede = profesional.getConsultoriosAsignados().stream()
                            .anyMatch(c -> nuevaSede.getId().equals(c.getSede().getId()));
                    if (!tieneConsultorioEnNuevaSede) {
                        throw new CoherenciaSedeException("Incoherencia física de sede: el profesional '"
                                + profesional.getNombre() + " " + profesional.getApellido()
                                + "' atiende el servicio '" + servicio.getNombre()
                                + "' pero no posee consultorios asignados en la sede destino id="
                                + nuevaSede.getId());
                    }
                }
            }
        }

        equipamiento.setSede(nuevaSede);
        equipamiento.setNombre(request.getNombre().trim());
        equipamiento.setCodigoInventario(codigoNorm);

        Equipamiento actualizado = equipamientoRepository.save(equipamiento);
        log.info("Equipamiento actualizado id={} en sede={}", actualizado.getId(), nuevaSede.getId());
        return mapToDTO(actualizado);
    }

    @Transactional
    public EquipamientoResponseDTO actualizarEstadoOperativo(Long id, Boolean operativo) {
        Equipamiento equipamiento = buscarEntidadPorId(id);
        equipamiento.setOperativo(operativo);
        Equipamiento actualizado = equipamientoRepository.save(equipamiento);
        log.info("Equipamiento id={} actualizó operativo={}", id, operativo);
        return mapToDTO(actualizado);
    }

    @Transactional
    public void eliminarEquipamiento(Long id) {
        Equipamiento equipamiento = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(equipamiento.getOperativo())) {
            throw new RecursoNoDisponibleException(
                    "Debe poner el equipamiento en baja lógica (operativo=false) antes de eliminarlo físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        List<Servicio> servicios = servicioRepository.findAllWithDetailsByEquipamientoId(id);
        boolean usadoPorServicioActivo = servicios.stream()
                .anyMatch(s -> Boolean.TRUE.equals(s.getActivo()));
        if (usadoPorServicioActivo) {
            throw new RecursoNoDisponibleException(
                    "No se puede eliminar físicamente el equipamiento porque es requerido por servicios activos",
                    HttpStatus.CONFLICT,
                    "INTEGRIDAD_CATALOGO"
            );
        }

        if (!servicios.isEmpty()) {
            for (Servicio servicio : servicios) {
                servicio.getEquipamientosRequeridos().removeIf(eq -> id.equals(eq.getId()));
            }
            servicioRepository.saveAllAndFlush(servicios);
        }

        equipamientoRepository.delete(equipamiento);
        equipamientoRepository.flush();
        log.info("Equipamiento id={} eliminado físicamente", id);
    }

    @Transactional(readOnly = true)
    public List<EquipamientoResponseDTO> listarEquipamientos(Long sedeId, Boolean operativo) {
        List<Equipamiento> lista;
        if (sedeId != null && operativo != null) {
            lista = equipamientoRepository.findBySedeIdAndOperativo(sedeId, operativo);
        } else if (sedeId != null) {
            lista = equipamientoRepository.findBySedeId(sedeId);
        } else if (operativo != null) {
            lista = equipamientoRepository.findByOperativo(operativo);
        } else {
            lista = equipamientoRepository.findAll();
        }
        return lista.stream().map(this::mapToDTO).toList();
    }

    @Transactional(readOnly = true)
    public Equipamiento buscarEntidadPorId(Long id) {
        return equipamientoRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el equipamiento con id: " + id));
    }

    @Transactional(readOnly = true)
    public List<Equipamiento> buscarEntidadesPorIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Set<Long> uniqueIds = Set.copyOf(ids);
        List<Equipamiento> encontrados = equipamientoRepository.findAllByIdIn(uniqueIds);
        if (encontrados.size() != uniqueIds.size()) {
            throw new RecursoNoEncontradoException("Uno o más identificadores de equipamiento no existen en el catálogo");
        }
        return encontrados;
    }

    public EquipamientoResponseDTO mapToDTO(Equipamiento equipamiento) {
        return EquipamientoResponseDTO.builder()
                .id(equipamiento.getId())
                .sedeId(equipamiento.getSede().getId())
                .sedeNombre(equipamiento.getSede().getNombre())
                .nombre(equipamiento.getNombre())
                .codigoInventario(equipamiento.getCodigoInventario())
                .operativo(equipamiento.getOperativo())
                .build();
    }
}
