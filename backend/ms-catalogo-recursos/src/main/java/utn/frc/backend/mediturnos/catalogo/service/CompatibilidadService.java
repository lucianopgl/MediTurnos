package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.entity.*;
import utn.frc.backend.mediturnos.catalogo.repository.BloqueoProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.HorarioProfesionalRepository;
import utn.frc.backend.mediturnos.common.dto.CompatibilidadRecursoDTO;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class CompatibilidadService {

    private final ProfesionalService profesionalService;
    private final ServicioService servicioService;
    private final HorarioProfesionalRepository horarioProfesionalRepository;
    private final BloqueoProfesionalRepository bloqueoProfesionalRepository;

    /**
     * Evalúa las reglas estáticas y parametrizadas RN-01 y RN-02 para un intento de reserva
     * y retorna el snapshot de recursos requeridos para validar no colisión (RN-03) en ms-reservas.
     */
    @Transactional(readOnly = true)
    public CompatibilidadRecursoDTO evaluarCompatibilidad(Long profesionalId,
                                                         Long servicioId,
                                                         LocalDate fecha,
                                                         LocalTime horaInicio) {
        log.info("Evaluando compatibilidad: profesionalId={}, servicioId={}, fecha={}, horaInicio={}",
                profesionalId, servicioId, fecha, horaInicio);

        // =====================================================================
        // REGLA RN-01: Habilitación y plantilla horaria del profesional
        // =====================================================================

        Profesional profesional = profesionalService.buscarEntidadPorId(profesionalId);
        if (Boolean.FALSE.equals(profesional.getActivo())) {
            throw new ReglaNegocioException("El profesional " + profesional.getNombre() + " "
                    + profesional.getApellido() + " se encuentra inactivo");
        }

        if (Boolean.FALSE.equals(profesional.getEspecialidad().getActiva())) {
            throw new ReglaNegocioException("La especialidad médica '" + profesional.getEspecialidad().getNombre()
                    + "' del profesional se encuentra inactiva");
        }

        Servicio servicio = servicioService.buscarEntidadPorId(servicioId);
        if (Boolean.FALSE.equals(servicio.getActivo())) {
            throw new ReglaNegocioException("El servicio médico '" + servicio.getNombre() + "' se encuentra inactivo");
        }
        if (Boolean.FALSE.equals(servicio.getEspecialidad().getActiva())) {
            throw new ReglaNegocioException("La especialidad médica '" + servicio.getEspecialidad().getNombre()
                    + "' del servicio se encuentra inactiva");
        }

        boolean habilitado = profesional.getServiciosHabilitados().stream()
                .anyMatch(s -> s.getId().equals(servicioId));
        if (!habilitado) {
            throw new ReglaNegocioException("El profesional no está habilitado para realizar el servicio '"
                    + servicio.getNombre() + "'");
        }

        LocalTime horaFin = horaInicio.plusMinutes(servicio.getDuracionMinutos());
        DiaSemana diaSemana = DiaSemana.from(fecha);

        // Verificar si la franja [horaInicio, horaFin] está dentro de algún bloque activo de la plantilla semanal
        List<HorarioProfesional> horariosDia = horarioProfesionalRepository
                .findByProfesionalIdAndDiaSemanaAndActivoTrue(profesionalId, diaSemana);

        HorarioProfesional horarioAplicable = horariosDia.stream()
                .filter(h -> !horaInicio.isBefore(h.getHoraInicio()) && !horaFin.isAfter(h.getHoraFin()))
                .findFirst()
                .orElseThrow(() -> new ReglaNegocioException("El horario solicitado (" + diaSemana + " " + horaInicio
                        + " a " + horaFin + ") se encuentra fuera de la plantilla semanal de atención del profesional"));

        // Verificar que no existan bloqueos de agenda en la fecha y franja solicitada
        List<BloqueoProfesional> solapamientosBloqueo = bloqueoProfesionalRepository
                .findSolapamientos(profesionalId, fecha, horaInicio, horaFin);

        if (!solapamientosBloqueo.isEmpty()) {
            BloqueoProfesional bloqueo = solapamientosBloqueo.getFirst();
            throw new ReglaNegocioException("La agenda del profesional se encuentra bloqueada en esa fecha y franja ("
                    + bloqueo.getHoraInicio() + " a " + bloqueo.getHoraFin() + "): " + bloqueo.getMotivo());
        }

        // =====================================================================
        // REGLA RN-02: Modalidad, estado operativo y coherencia de sede física
        // =====================================================================

        ModalidadAtencion modalidad = horarioAplicable.getModalidad() != null
                ? horarioAplicable.getModalidad()
                : ModalidadAtencion.PRESENCIAL;

        if (modalidad == ModalidadAtencion.DOMICILIO) {
            if (!servicio.getEquipamientosRequeridos().isEmpty()) {
                throw new CoherenciaSedeException("Incoherencia física de modalidad: el servicio '"
                        + servicio.getNombre() + "' requiere equipamiento médico en sede y no puede realizarse a domicilio");
            }

            log.info("Compatibilidad de catálogo (DOMICILIO) validada exitosamente para profesionalId={}, servicioId={}",
                    profesionalId, servicioId);

            return CompatibilidadRecursoDTO.builder()
                    .profesionalId(profesional.getId())
                    .servicioId(servicio.getId())
                    .duracionMinutos(servicio.getDuracionMinutos())
                    .costo(servicio.getCosto())
                    .modalidad(ModalidadAtencion.DOMICILIO)
                    .sedeId(null)
                    .sedeNombre(null)
                    .consultorioFijoId(null)
                    .consultorioCodigo(null)
                    .equipamientosIds(List.of())
                    .profesionalNombreCompleto(profesional.getNombre() + " " + profesional.getApellido())
                    .profesionalEmail(profesional.getEmail())
                    .profesionalTelefonoWhatsapp(profesional.getTelefonoWhatsapp())
                    .build();
        }

        Consultorio consultorio = horarioAplicable.getConsultorio();
        if (consultorio == null) {
            throw new ReglaNegocioException("El bloque horario presencial no posee un consultorio asignado");
        }
        Sede sede = consultorio.getSede();

        if (Boolean.FALSE.equals(sede.getActiva())) {
            throw new RecursoNoDisponibleException("La sede '" + sede.getNombre() + "' se encuentra inactiva",
                    HttpStatus.CONFLICT);
        }

        if (Boolean.FALSE.equals(consultorio.getOperativo())) {
            throw new RecursoNoDisponibleException("El consultorio asignado '" + consultorio.getCodigoNombre()
                    + "' se encuentra en mantenimiento (no operativo)", HttpStatus.CONFLICT);
        }

        List<Long> equipamientosIds = servicio.getEquipamientosRequeridos().stream()
                .peek(eq -> {
                    // Coherencia física de sede
                    if (!sede.getId().equals(eq.getSede().getId())) {
                        throw new CoherenciaSedeException("Incoherencia física: el equipamiento '" + eq.getNombre()
                                + "' pertenece a la sede id=" + eq.getSede().getId()
                                + ", mientras que el consultorio del horario pertenece a la sede id=" + sede.getId());
                    }
                    // Estado operativo
                    if (Boolean.FALSE.equals(eq.getOperativo())) {
                        throw new RecursoNoDisponibleException("El equipamiento requerido '" + eq.getNombre()
                                + "' (" + eq.getCodigoInventario() + ") se encuentra en mantenimiento (no operativo)", HttpStatus.CONFLICT);
                    }
                })
                .map(Equipamiento::getId)
                .sorted()
                .toList();

        log.info("Compatibilidad de catálogo (PRESENCIAL) validada exitosamente para profesionalId={}, servicioId={}, consultorioId={}",
                profesionalId, servicioId, consultorio.getId());

        return CompatibilidadRecursoDTO.builder()
                .profesionalId(profesional.getId())
                .servicioId(servicio.getId())
                .duracionMinutos(servicio.getDuracionMinutos())
                .costo(servicio.getCosto())
                .modalidad(ModalidadAtencion.PRESENCIAL)
                .sedeId(sede.getId())
                .sedeNombre(sede.getNombre())
                .consultorioFijoId(consultorio.getId())
                .consultorioCodigo(consultorio.getCodigoNombre())
                .equipamientosIds(equipamientosIds)
                .profesionalNombreCompleto(profesional.getNombre() + " " + profesional.getApellido())
                .profesionalEmail(profesional.getEmail())
                .profesionalTelefonoWhatsapp(profesional.getTelefonoWhatsapp())
                .build();
    }
}
