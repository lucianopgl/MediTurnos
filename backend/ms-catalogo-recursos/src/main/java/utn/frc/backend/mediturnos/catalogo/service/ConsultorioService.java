package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.ConsultorioRequestDTO;
import utn.frc.backend.mediturnos.catalogo.dto.ConsultorioResponseDTO;
import utn.frc.backend.mediturnos.catalogo.entity.Consultorio;
import utn.frc.backend.mediturnos.catalogo.entity.Equipamiento;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Sede;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.ConsultorioRepository;
import utn.frc.backend.mediturnos.catalogo.repository.HorarioProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ConsultorioService {

    private final ConsultorioRepository consultorioRepository;
    private final SedeService sedeService;
    private final ProfesionalRepository profesionalRepository;
    private final HorarioProfesionalRepository horarioProfesionalRepository;

    @Transactional
    public ConsultorioResponseDTO registrarConsultorio(ConsultorioRequestDTO request) {
        Sede sede = sedeService.buscarEntidadPorId(request.getSedeId());
        if (Boolean.FALSE.equals(sede.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede registrar un consultorio en una sede inactiva");
        }

        String codigoNorm = request.getCodigoNombre().trim();
        if (consultorioRepository.existsBySedeIdAndCodigoNombreIgnoreCase(request.getSedeId(), codigoNorm)) {
            throw new ReglaNegocioException("Ya existe un consultorio con el código/nombre '"
                    + codigoNorm + "' en la sede " + sede.getNombre());
        }

        Consultorio consultorio = Consultorio.builder()
                .sede(sede)
                .codigoNombre(codigoNorm)
                .operativo(request.getOperativo() != null ? request.getOperativo() : true)
                .build();

        Consultorio guardado = consultorioRepository.save(consultorio);
        log.info("Consultorio registrado con id={} en sede={}", guardado.getId(), sede.getId());
        return mapToDTO(guardado);
    }

    @Transactional(readOnly = true)
    public ConsultorioResponseDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional
    public ConsultorioResponseDTO actualizarConsultorio(Long id, ConsultorioRequestDTO request) {
        Consultorio consultorio = buscarEntidadPorId(id);
        Sede nuevaSede = sedeService.buscarEntidadPorId(request.getSedeId());
        boolean cambiaSede = !consultorio.getSede().getId().equals(nuevaSede.getId());

        if (cambiaSede && Boolean.FALSE.equals(nuevaSede.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede reasignar un consultorio a una sede inactiva");
        }

        String codigoNorm = request.getCodigoNombre().trim();
        if (consultorioRepository.existsBySedeIdAndCodigoNombreIgnoreCaseAndIdNot(nuevaSede.getId(), codigoNorm, id)) {
            throw new ReglaNegocioException("Ya existe otro consultorio con el código/nombre '"
                    + codigoNorm + "' en la sede " + nuevaSede.getNombre());
        }

        if (cambiaSede) {
            List<Profesional> profesionales = profesionalRepository.findAllWithFullDetailsByConsultorioId(id);
            for (Profesional profesional : profesionales) {
                Set<Long> sedesDespuesDeMover = profesional.getConsultoriosAsignados().stream()
                        .map(c -> id.equals(c.getId()) ? nuevaSede.getId() : c.getSede().getId())
                        .collect(Collectors.toSet());
                for (Servicio servicio : profesional.getServiciosHabilitados()) {
                    for (Equipamiento equipamiento : servicio.getEquipamientosRequeridos()) {
                        if (!sedesDespuesDeMover.contains(equipamiento.getSede().getId())) {
                            throw new CoherenciaSedeException("Incoherencia física de sede: el profesional '"
                                    + profesional.getNombre() + " " + profesional.getApellido()
                                    + "' realiza el servicio '" + servicio.getNombre()
                                    + "' con el equipamiento '" + equipamiento.getNombre()
                                    + "' ubicado en la sede id=" + equipamiento.getSede().getId());
                        }
                    }
                }
            }
        }

        consultorio.setSede(nuevaSede);
        consultorio.setCodigoNombre(codigoNorm);

        Consultorio actualizado = consultorioRepository.save(consultorio);
        log.info("Consultorio actualizado id={} en sede={}", actualizado.getId(), nuevaSede.getId());
        return mapToDTO(actualizado);
    }

    @Transactional
    public ConsultorioResponseDTO actualizarEstadoOperativo(Long id, Boolean operativo) {
        Consultorio consultorio = buscarEntidadPorId(id);
        consultorio.setOperativo(operativo);
        Consultorio actualizado = consultorioRepository.save(consultorio);
        log.info("Consultorio id={} actualizó operativo={}", id, operativo);
        return mapToDTO(actualizado);
    }

    @Transactional
    public void eliminarConsultorio(Long id) {
        Consultorio consultorio = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(consultorio.getOperativo())) {
            throw new RecursoNoDisponibleException(
                    "Debe poner el consultorio en baja lógica (operativo=false) antes de eliminarlo físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        if (profesionalRepository.existsByConsultoriosAsignadosId(id)
                || horarioProfesionalRepository.existsByConsultorioId(id)) {
            throw new RecursoNoDisponibleException(
                    "No se puede eliminar físicamente el consultorio porque tiene profesionales o bloques horarios asociados",
                    HttpStatus.CONFLICT,
                    "INTEGRIDAD_CATALOGO"
            );
        }

        consultorioRepository.delete(consultorio);
        consultorioRepository.flush();
        log.info("Consultorio id={} eliminado físicamente", id);
    }

    @Transactional(readOnly = true)
    public List<ConsultorioResponseDTO> listarConsultorios(Long sedeId, Boolean operativo) {
        List<Consultorio> consultorios;
        if (sedeId != null && operativo != null) {
            consultorios = consultorioRepository.findBySedeIdAndOperativo(sedeId, operativo);
        } else if (sedeId != null) {
            consultorios = consultorioRepository.findBySedeId(sedeId);
        } else if (operativo != null) {
            consultorios = consultorioRepository.findByOperativo(operativo);
        } else {
            consultorios = consultorioRepository.findAll();
        }
        return consultorios.stream().map(this::mapToDTO).toList();
    }

    @Transactional(readOnly = true)
    public Consultorio buscarEntidadPorId(Long id) {
        return consultorioRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el consultorio con id: " + id));
    }

    @Transactional(readOnly = true)
    public List<Consultorio> buscarEntidadesPorIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Set<Long> uniqueIds = Set.copyOf(ids);
        List<Consultorio> encontrados = consultorioRepository.findAllByIdIn(uniqueIds);
        if (encontrados.size() != uniqueIds.size()) {
            throw new RecursoNoEncontradoException("Uno o más identificadores de consultorio no existen en el catálogo");
        }
        return encontrados;
    }

    public ConsultorioResponseDTO mapToDTO(Consultorio consultorio) {
        return ConsultorioResponseDTO.builder()
                .id(consultorio.getId())
                .sedeId(consultorio.getSede().getId())
                .sedeNombre(consultorio.getSede().getNombre())
                .codigoNombre(consultorio.getCodigoNombre())
                .operativo(consultorio.getOperativo())
                .build();
    }
}
