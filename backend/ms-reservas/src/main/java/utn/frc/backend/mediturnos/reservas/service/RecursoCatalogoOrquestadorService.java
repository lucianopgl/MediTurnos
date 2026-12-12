package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.TipoAlertaNotificacion;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoRequestDTO;
import utn.frc.backend.mediturnos.reservas.dto.EstadoRecursoCatalogoResponseDTO;
import utn.frc.backend.mediturnos.reservas.dto.ImpactoRecursoTurnosDTO;
import utn.frc.backend.mediturnos.reservas.dto.TipoRecursoCatalogo;
import utn.frc.backend.mediturnos.reservas.entity.Turno;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Orquesta consultas de impacto, bajas lógicas con reprogramación prioritaria y
 * eliminaciones físicas seguras sobre recursos del catálogo manteniendo ADR 001 y ADR 002.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RecursoCatalogoOrquestadorService {

    private final TurnoRepository turnoRepository;
    private final CatalogoClient catalogoClient;
    private final NotificacionService notificacionService;
    private final Clock clock;

    @Transactional(readOnly = true)
    public ImpactoRecursoTurnosDTO consultarImpacto(TipoRecursoCatalogo tipo, Long recursoId) {
        catalogoClient.verificarExistenciaRecurso(tipo, recursoId);

        long totalHistoricos = contarTurnosHistoricos(tipo, recursoId);
        List<Turno> futurosActivos = obtenerTurnosFuturosActivos(tipo, recursoId);

        return ImpactoRecursoTurnosDTO.builder()
                .tipoRecurso(tipo)
                .recursoId(recursoId)
                .totalTurnosHistoricos(totalHistoricos)
                .turnosFuturosActivos(futurosActivos.size())
                .eliminacionFisicaPermitida(totalHistoricos == 0)
                .build();
    }

    @Transactional
    public EstadoRecursoCatalogoResponseDTO actualizarEstadoRecurso(
            TipoRecursoCatalogo tipo,
            Long recursoId,
            EstadoRecursoCatalogoRequestDTO request) {

        boolean activo = Boolean.TRUE.equals(request.getActivo());
        catalogoClient.actualizarEstadoRecurso(tipo, recursoId, activo);

        boolean debeReprogramar = !activo && !Boolean.FALSE.equals(request.getReprogramarTurnosFuturos());
        if (!debeReprogramar) {
            return EstadoRecursoCatalogoResponseDTO.builder()
                    .tipoRecurso(tipo)
                    .recursoId(recursoId)
                    .activo(activo)
                    .reprogramacionAplicada(false)
                    .cantidadTurnosAfectados(0)
                    .turnosAfectadosIds(List.of())
                    .build();
        }

        List<Turno> turnosAfectados = obtenerTurnosFuturosActivos(tipo, recursoId);
        List<Long> idsAfectados = new ArrayList<>(turnosAfectados.size());
        String motivoDetalle = (request.getMotivo() != null && !request.getMotivo().isBlank())
                ? " Motivo: " + request.getMotivo().trim() + "."
                : "";

        for (Turno turno : turnosAfectados) {
            turno.setEstado(EstadoTurno.PENDIENTE_REPROGRAMACION);
            turnoRepository.save(turno);
            idsAfectados.add(turno.getId());

            String mensaje = String.format(
                    "Aviso importante: Su turno #%d para el %s a las %s hs pasó a PENDIENTE_REPROGRAMACION por indisponibilidad operativa de recurso (%s #%d).%s Dispone de prioridad para reprogramar sin costo adicional.",
                    turno.getId(),
                    turno.getFecha(),
                    turno.getHoraInicio(),
                    tipo.name().toLowerCase(),
                    recursoId,
                    motivoDetalle
            );
            notificacionService.enviarNotificacionResiliente(
                    turno,
                    turno.getPaciente(),
                    TipoAlertaNotificacion.REPROGRAMACION,
                    mensaje
            );
        }

        log.info("Baja lógica orquestada para {} #{}: {} turno(s) movido(s) a PENDIENTE_REPROGRAMACION",
                tipo, recursoId, idsAfectados.size());

        return EstadoRecursoCatalogoResponseDTO.builder()
                .tipoRecurso(tipo)
                .recursoId(recursoId)
                .activo(false)
                .reprogramacionAplicada(true)
                .cantidadTurnosAfectados(idsAfectados.size())
                .turnosAfectadosIds(idsAfectados)
                .build();
    }

    @Transactional
    public void eliminarRecursoSeguro(TipoRecursoCatalogo tipo, Long recursoId) {
        long totalHistoricos = contarTurnosHistoricos(tipo, recursoId);
        if (totalHistoricos > 0) {
            throw new ReglaNegocioException(
                    "No es posible eliminar físicamente " + tipo.name().toLowerCase() + " #" + recursoId
                            + " porque existen " + totalHistoricos
                            + " turno(s) registrado(s) en reservas que lo referencian. Conservá la baja lógica para preservar el historial clínico y de pagos.",
                    HttpStatus.CONFLICT,
                    "INTEGRIDAD_RESERVAS"
            );
        }

        catalogoClient.eliminarRecurso(tipo, recursoId);
        log.info("Eliminación física segura ejecutada sobre {} #{} (0 turnos históricos)", tipo, recursoId);
    }

    private long contarTurnosHistoricos(TipoRecursoCatalogo tipo, Long recursoId) {
        return switch (tipo) {
            case SEDE -> turnoRepository.countBySedeId(recursoId);
            case CONSULTORIO -> turnoRepository.countByConsultorioId(recursoId);
            case EQUIPAMIENTO -> turnoRepository.countByEquipamientoId(recursoId);
            case SERVICIO -> turnoRepository.countByServicioId(recursoId);
            case PROFESIONAL -> turnoRepository.countByProfesionalId(recursoId);
            case ESPECIALIDAD -> {
                List<Long> serviciosIds = catalogoClient.obtenerServiciosIdsPorEspecialidad(recursoId);
                List<Long> profesionalesIds = catalogoClient.obtenerProfesionalesIdsPorEspecialidad(recursoId);
                boolean hasServicios = serviciosIds != null && !serviciosIds.isEmpty();
                boolean hasProfesionales = profesionalesIds != null && !profesionalesIds.isEmpty();

                if (hasServicios && hasProfesionales) {
                    yield turnoRepository.countByServicioIdInOrProfesionalIdIn(serviciosIds, profesionalesIds);
                } else if (hasServicios) {
                    yield turnoRepository.countByServicioIdIn(serviciosIds);
                } else if (hasProfesionales) {
                    yield turnoRepository.countByProfesionalIdIn(profesionalesIds);
                } else {
                    yield 0L;
                }
            }
        };
    }

    private List<Turno> obtenerTurnosFuturosActivos(TipoRecursoCatalogo tipo, Long recursoId) {
        LocalDate hoy = LocalDate.now(clock);
        LocalTime ahora = LocalTime.now(clock);

        return switch (tipo) {
            case SEDE -> turnoRepository.buscarTurnosFuturosActivosPorSede(recursoId, hoy, ahora);
            case CONSULTORIO -> turnoRepository.buscarTurnosFuturosActivosPorConsultorio(recursoId, hoy, ahora);
            case EQUIPAMIENTO -> turnoRepository.buscarTurnosFuturosActivosPorEquipamiento(recursoId, hoy, ahora);
            case SERVICIO -> turnoRepository.buscarTurnosFuturosActivosPorServicio(recursoId, hoy, ahora);
            case PROFESIONAL -> turnoRepository.buscarTurnosFuturosActivosPorProfesional(recursoId, hoy, ahora);
            case ESPECIALIDAD -> {
                List<Long> serviciosIds = catalogoClient.obtenerServiciosIdsPorEspecialidad(recursoId);
                List<Long> profesionalesIds = catalogoClient.obtenerProfesionalesIdsPorEspecialidad(recursoId);
                boolean hasServicios = serviciosIds != null && !serviciosIds.isEmpty();
                boolean hasProfesionales = profesionalesIds != null && !profesionalesIds.isEmpty();

                if (hasServicios && hasProfesionales) {
                    yield turnoRepository.buscarTurnosFuturosActivosPorServiciosOProfesionales(
                            serviciosIds, profesionalesIds, hoy, ahora);
                } else if (hasServicios) {
                    yield turnoRepository.buscarTurnosFuturosActivosPorServicios(serviciosIds, hoy, ahora);
                } else if (hasProfesionales) {
                    yield turnoRepository.buscarTurnosFuturosActivosPorProfesionales(profesionalesIds, hoy, ahora);
                } else {
                    yield List.of();
                }
            }
        };
    }
}
