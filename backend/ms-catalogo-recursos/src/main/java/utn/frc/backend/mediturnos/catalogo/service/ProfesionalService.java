package utn.frc.backend.mediturnos.catalogo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.*;
import utn.frc.backend.mediturnos.catalogo.entity.*;
import utn.frc.backend.mediturnos.catalogo.repository.BloqueoProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.HorarioProfesionalRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.common.dto.BloqueoAgendaRequestDTO;
import utn.frc.backend.mediturnos.common.enums.DiaSemana;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakAdminClient;
import utn.frc.backend.mediturnos.common.keycloak.KeycloakUserRegistrationDTO;

import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProfesionalService {

    private final ProfesionalRepository profesionalRepository;
    private final EspecialidadService especialidadService;
    private final ConsultorioService consultorioService;
    private final ServicioService servicioService;
    private final HorarioProfesionalRepository horarioProfesionalRepository;
    private final BloqueoProfesionalRepository bloqueoProfesionalRepository;
    private final KeycloakAdminClient keycloakAdminClient;

    @Transactional
    public ProfesionalResponseDTO registrarProfesional(ProfesionalRequestDTO request) {
        boolean tienePassword = request.getPassword() != null && !request.getPassword().isBlank();
        boolean tieneKeycloakSub = request.getKeycloakSub() != null && !request.getKeycloakSub().isBlank();

        if (!tienePassword && !tieneKeycloakSub) {
            throw new ReglaNegocioException(
                    "Debe indicar una contraseña inicial para crear la cuenta del profesional (o un keycloakSub existente)",
                    HttpStatus.BAD_REQUEST,
                    "FUNC-03"
            );
        }

        String matriculaNorm = request.getMatricula().trim();
        String emailNorm = request.getEmail().trim().toLowerCase();
        String nombreNorm = request.getNombre().trim();
        String apellidoNorm = request.getApellido().trim();
        String telefonoNorm = (request.getTelefonoWhatsapp() != null && !request.getTelefonoWhatsapp().isBlank())
                ? request.getTelefonoWhatsapp().trim()
                : null;

        if (!tienePassword && profesionalRepository.existsByKeycloakSub(request.getKeycloakSub().trim())) {
            throw new ReglaNegocioException("Ya existe un profesional asociado al keycloak_sub: " + request.getKeycloakSub());
        }
        if (profesionalRepository.existsByMatriculaIgnoreCase(matriculaNorm)) {
            throw new ReglaNegocioException("Ya existe un profesional con la matrícula: " + matriculaNorm);
        }
        if (profesionalRepository.existsByEmailIgnoreCase(emailNorm)) {
            throw new ReglaNegocioException("Ya existe un profesional con el email: " + emailNorm);
        }

        Especialidad especialidad = especialidadService.buscarEntidadPorId(request.getEspecialidadId());
        if (Boolean.FALSE.equals(especialidad.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede asignar una especialidad inactiva al profesional");
        }

        Consultorio consultorio = consultorioService.buscarEntidadPorId(request.getConsultorioFijoId());
        if (Boolean.FALSE.equals(consultorio.getSede().getActiva())) {
            throw new RecursoNoDisponibleException("La sede del consultorio fijo asignado no está activa");
        }

        Set<Servicio> servicios = new HashSet<>();
        if (request.getServiciosIds() != null && !request.getServiciosIds().isEmpty()) {
            servicios.addAll(servicioService.buscarEntidadesPorIds(request.getServiciosIds()));
            validarCoherenciaSedeYServicios(especialidad, consultorio, servicios, true);
        }

        String keycloakSub;
        boolean creadoEnKeycloak = false;
        if (tienePassword) {
            String username = (request.getUsername() != null && !request.getUsername().isBlank())
                    ? request.getUsername().trim()
                    : emailNorm;
            keycloakSub = keycloakAdminClient.crearUsuarioConRol(KeycloakUserRegistrationDTO.builder()
                    .username(username)
                    .email(emailNorm)
                    .firstName(nombreNorm)
                    .lastName(apellidoNorm)
                    .password(request.getPassword())
                    .roleName("ROL_PROFESIONAL")
                    .build());
            creadoEnKeycloak = true;
        } else {
            keycloakSub = request.getKeycloakSub().trim();
        }

        Profesional profesional = Profesional.builder()
                .keycloakSub(keycloakSub)
                .especialidad(especialidad)
                .consultorioFijo(consultorio)
                .matricula(matriculaNorm)
                .nombre(nombreNorm)
                .apellido(apellidoNorm)
                .email(emailNorm)
                .telefonoWhatsapp(telefonoNorm)
                .activo(request.getActivo() != null ? request.getActivo() : true)
                .serviciosHabilitados(servicios)
                .build();

        try {
            Profesional guardado = profesionalRepository.saveAndFlush(profesional);
            log.info("Profesional registrado con id={}: {} {}", guardado.getId(), guardado.getNombre(), guardado.getApellido());
            return mapToDTO(guardado);
        } catch (RuntimeException ex) {
            if (creadoEnKeycloak) {
                keycloakAdminClient.eliminarUsuario(keycloakSub);
            }
            throw ex;
        }
    }

    @Transactional
    public ProfesionalResponseDTO actualizarProfesional(Long id, ProfesionalEdicionRequestDTO request) {
        Profesional profesional = buscarEntidadPorId(id);

        String matriculaNorm = request.getMatricula().trim();
        String emailNorm = request.getEmail().trim().toLowerCase();
        String nombreNorm = request.getNombre().trim();
        String apellidoNorm = request.getApellido().trim();
        String telefonoNorm = (request.getTelefonoWhatsapp() != null && !request.getTelefonoWhatsapp().isBlank())
                ? request.getTelefonoWhatsapp().trim()
                : null;

        if (profesionalRepository.existsByMatriculaIgnoreCaseAndIdNot(matriculaNorm, id)) {
            throw new ReglaNegocioException("Ya existe otro profesional con la matrícula: " + matriculaNorm);
        }
        if (profesionalRepository.existsByEmailIgnoreCaseAndIdNot(emailNorm, id)) {
            throw new ReglaNegocioException("Ya existe otro profesional con el email: " + emailNorm);
        }

        Especialidad nuevaEspecialidad = especialidadService.buscarEntidadPorId(request.getEspecialidadId());
        if (!nuevaEspecialidad.getId().equals(profesional.getEspecialidad().getId())
                && Boolean.FALSE.equals(nuevaEspecialidad.getActiva())) {
            throw new RecursoNoDisponibleException("No se puede asignar una especialidad inactiva al profesional");
        }

        Consultorio nuevoConsultorio = consultorioService.buscarEntidadPorId(request.getConsultorioFijoId());
        if (!nuevoConsultorio.getId().equals(profesional.getConsultorioFijo().getId())
                && Boolean.FALSE.equals(nuevoConsultorio.getSede().getActiva())) {
            throw new RecursoNoDisponibleException("La sede del consultorio fijo asignado no está activa");
        }

        if (request.getServiciosIds() != null) {
            Set<Servicio> nuevosServicios = new HashSet<>(servicioService.buscarEntidadesPorIds(request.getServiciosIds()));
            validarCoherenciaSedeYServicios(nuevaEspecialidad, nuevoConsultorio, nuevosServicios, true);
            profesional.getServiciosHabilitados().clear();
            profesional.getServiciosHabilitados().addAll(nuevosServicios);
        } else {
            validarCoherenciaSedeYServicios(nuevaEspecialidad, nuevoConsultorio, profesional.getServiciosHabilitados(), false);
        }

        profesional.setEspecialidad(nuevaEspecialidad);
        profesional.setConsultorioFijo(nuevoConsultorio);
        profesional.setMatricula(matriculaNorm);
        profesional.setNombre(nombreNorm);
        profesional.setApellido(apellidoNorm);
        profesional.setEmail(emailNorm);
        profesional.setTelefonoWhatsapp(telefonoNorm);

        Profesional actualizado = profesionalRepository.save(profesional);
        log.info("Profesional actualizado id={}: {} {}", actualizado.getId(), actualizado.getNombre(), actualizado.getApellido());
        return mapToDTO(actualizado);
    }

    @Transactional
    public ProfesionalResponseDTO actualizarEstado(Long id, Boolean activo) {
        Profesional profesional = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(activo)) {
            if (Boolean.FALSE.equals(profesional.getEspecialidad().getActiva())) {
                throw new RecursoNoDisponibleException("No se puede reactivar el profesional porque su especialidad está inactiva");
            }
            if (Boolean.FALSE.equals(profesional.getConsultorioFijo().getSede().getActiva())) {
                throw new RecursoNoDisponibleException("No se puede reactivar el profesional porque la sede de su consultorio fijo está inactiva");
            }
        }

        profesional.setActivo(activo);
        Profesional actualizado = profesionalRepository.saveAndFlush(profesional);
        keycloakAdminClient.actualizarEstadoUsuario(profesional.getKeycloakSub(), activo);
        log.info("Profesional id={} actualizó activo={}", id, activo);
        return mapToDTO(actualizado);
    }

    @Transactional
    public void eliminarProfesional(Long id) {
        Profesional profesional = buscarEntidadPorId(id);

        if (Boolean.TRUE.equals(profesional.getActivo())) {
            throw new RecursoNoDisponibleException(
                    "Debe realizar la baja lógica del profesional antes de eliminarlo físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        String keycloakSub = profesional.getKeycloakSub();
        horarioProfesionalRepository.deleteByProfesionalId(id);
        horarioProfesionalRepository.flush();
        bloqueoProfesionalRepository.deleteByProfesionalId(id);
        bloqueoProfesionalRepository.flush();

        profesional.getServiciosHabilitados().clear();
        profesionalRepository.saveAndFlush(profesional);

        profesionalRepository.delete(profesional);
        profesionalRepository.flush();
        keycloakAdminClient.eliminarUsuario(keycloakSub);
        log.info("Profesional id={} eliminado físicamente junto a su agenda y cuenta asociada", id);
    }

    @Transactional
    public ProfesionalResponseDTO actualizarServiciosHabilitados(Long profesionalId, List<Long> serviciosIds) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        List<Servicio> servicios = servicioService.buscarEntidadesPorIds(serviciosIds);

        validarCoherenciaSedeYServicios(profesional.getEspecialidad(), profesional.getConsultorioFijo(), new HashSet<>(servicios), true);

        profesional.getServiciosHabilitados().clear();
        profesional.getServiciosHabilitados().addAll(servicios);

        Profesional actualizado = profesionalRepository.save(profesional);
        log.info("Servicios actualizados para profesional id={}: {} servicios habilitados",
                profesionalId, servicios.size());
        return mapToDTO(actualizado);
    }

    @Transactional(readOnly = true)
    public List<ProfesionalResponseDTO> listarProfesionales(Long especialidadId, Long servicioId, Boolean activo) {
        List<Profesional> profesionales = profesionalRepository.searchByFiltros(especialidadId, servicioId, activo);
        return profesionales.stream().map(this::mapToDTO).toList();
    }

    @Transactional(readOnly = true)
    public ProfesionalResponseDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional(readOnly = true)
    public ProfesionalResponseDTO obtenerMiPerfil() {
        String keycloakSub = obtenerSubjectAutenticado();
        Profesional profesional = profesionalRepository.findWithDetailsByKeycloakSub(keycloakSub)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el perfil del profesional autenticado"));
        return mapToDTO(profesional);
    }

    @Transactional
    public ProfesionalResponseDTO actualizarMiPerfil(ProfesionalPerfilUpdateRequestDTO request) {
        String keycloakSub = obtenerSubjectAutenticado();
        Profesional profesional = profesionalRepository.findWithDetailsByKeycloakSub(keycloakSub)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el perfil del profesional autenticado"));
        profesional.setTelefonoWhatsapp(request.getTelefonoWhatsapp().trim());
        Profesional guardado = profesionalRepository.save(profesional);
        log.info("Perfil actualizado para profesional id={} (teléfono={})", guardado.getId(), guardado.getTelefonoWhatsapp());
        return mapToDTO(guardado);
    }

    @Transactional(readOnly = true)
    public Profesional buscarEntidadPorId(Long id) {
        return profesionalRepository.findWithDetailsById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el profesional con id: " + id));
    }

    // =========================================================================
    // PLANTILLA HORARIA Y BLOQUEOS PUNTUALES DE AGENDA (RN-01, RN-06, FUNC-10)
    // =========================================================================

    @Transactional
    public HorarioProfesionalResponseDTO registrarHorario(Long profesionalId, HorarioProfesionalRequestDTO request) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);

        if (!request.getHoraFin().isAfter(request.getHoraInicio())) {
            throw new ReglaNegocioException("La hora de fin debe ser posterior a la hora de inicio", HttpStatus.BAD_REQUEST, "RN-01");
        }

        boolean activo = request.getActivo() != null ? request.getActivo() : true;
        if (activo) {
            validarNoSolapamientoHorario(profesionalId, request.getDiaSemana(), request.getHoraInicio(), request.getHoraFin(), null);
        }

        HorarioProfesional horario = HorarioProfesional.builder()
                .profesional(profesional)
                .diaSemana(request.getDiaSemana())
                .horaInicio(request.getHoraInicio())
                .horaFin(request.getHoraFin())
                .activo(activo)
                .build();

        HorarioProfesional guardado = horarioProfesionalRepository.save(horario);
        log.info("Horario registrado para profesional id={}: {} {} - {}",
                profesionalId, guardado.getDiaSemana(), guardado.getHoraInicio(), guardado.getHoraFin());

        return mapHorarioToDTO(guardado);
    }

    @Transactional
    public HorarioProfesionalResponseDTO actualizarHorario(Long profesionalId,
                                                           Long horarioId,
                                                           HorarioProfesionalRequestDTO request) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);

        HorarioProfesional horario = buscarHorarioDelProfesional(profesionalId, horarioId);

        if (!request.getHoraFin().isAfter(request.getHoraInicio())) {
            throw new ReglaNegocioException("La hora de fin debe ser posterior a la hora de inicio", HttpStatus.BAD_REQUEST, "RN-01");
        }

        boolean nuevoActivo = request.getActivo() != null ? request.getActivo() : horario.getActivo();
        if (nuevoActivo) {
            validarNoSolapamientoHorario(profesionalId, request.getDiaSemana(), request.getHoraInicio(), request.getHoraFin(), horarioId);
        }

        horario.setDiaSemana(request.getDiaSemana());
        horario.setHoraInicio(request.getHoraInicio());
        horario.setHoraFin(request.getHoraFin());
        horario.setActivo(nuevoActivo);

        HorarioProfesional actualizado = horarioProfesionalRepository.save(horario);
        log.info("Horario id={} actualizado para profesional id={}: {} {} - {} (activo={})",
                horarioId, profesionalId, actualizado.getDiaSemana(), actualizado.getHoraInicio(), actualizado.getHoraFin(), actualizado.getActivo());
        return mapHorarioToDTO(actualizado);
    }

    @Transactional
    public HorarioProfesionalResponseDTO actualizarEstadoHorario(Long profesionalId, Long horarioId, Boolean activo) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);

        HorarioProfesional horario = buscarHorarioDelProfesional(profesionalId, horarioId);

        if (Boolean.TRUE.equals(activo)) {
            validarNoSolapamientoHorario(profesionalId, horario.getDiaSemana(), horario.getHoraInicio(), horario.getHoraFin(), horarioId);
        }

        horario.setActivo(activo);
        HorarioProfesional actualizado = horarioProfesionalRepository.save(horario);
        log.info("Horario id={} de profesional id={} actualizó activo={}", horarioId, profesionalId, activo);
        return mapHorarioToDTO(actualizado);
    }

    @Transactional
    public void eliminarHorario(Long profesionalId, Long horarioId) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);

        HorarioProfesional horario = buscarHorarioDelProfesional(profesionalId, horarioId);
        if (Boolean.TRUE.equals(horario.getActivo())) {
            throw new RecursoNoDisponibleException(
                    "Debe dar de baja lógica el bloque horario (activo=false) antes de eliminarlo físicamente",
                    HttpStatus.CONFLICT,
                    "BAJA_LOGICA_REQUERIDA"
            );
        }

        horarioProfesionalRepository.delete(horario);
        horarioProfesionalRepository.flush();
        log.info("Horario id={} eliminado físicamente para profesional id={}", horarioId, profesionalId);
    }

    @Transactional(readOnly = true)
    public AgendaProfesionalResponseDTO obtenerAgenda(Long profesionalId) {
        Profesional profesional = buscarEntidadPorId(profesionalId);

        List<HorarioProfesionalResponseDTO> horarios = horarioProfesionalRepository
                .findByProfesionalId(profesionalId).stream()
                .map(this::mapHorarioToDTO)
                .toList();

        List<BloqueoAgendaResponseDTO> bloqueos = bloqueoProfesionalRepository
                .findByProfesionalId(profesionalId).stream()
                .map(this::mapBloqueoToDTO)
                .toList();

        return AgendaProfesionalResponseDTO.builder()
                .profesionalId(profesional.getId())
                .profesionalNombreCompleto(profesional.getNombre() + " " + profesional.getApellido())
                .horariosSemanales(horarios)
                .bloqueos(bloqueos)
                .build();
    }

    @Transactional
    public BloqueoAgendaResponseDTO registrarBloqueo(Long profesionalId, BloqueoAgendaRequestDTO request) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);
        if (Boolean.FALSE.equals(profesional.getActivo())) {
            throw new ReglaNegocioException("No se puede registrar un bloqueo para un profesional inactivo");
        }

        if (!request.getHoraFin().isAfter(request.getHoraInicio())) {
            throw new ReglaNegocioException("La hora de fin del bloqueo debe ser posterior a la hora de inicio", HttpStatus.BAD_REQUEST, "RN-06");
        }

        BloqueoProfesional bloqueo = BloqueoProfesional.builder()
                .profesional(profesional)
                .fecha(request.getFecha())
                .horaInicio(request.getHoraInicio())
                .horaFin(request.getHoraFin())
                .motivo(request.getMotivo() != null ? request.getMotivo().trim() : "Bloqueo de agenda médica")
                .build();

        BloqueoProfesional guardado = bloqueoProfesionalRepository.save(bloqueo);
        log.info("Bloqueo registrado para profesional id={} fecha={} franja=[{}, {}]: {}",
                profesionalId, guardado.getFecha(), guardado.getHoraInicio(), guardado.getHoraFin(), guardado.getMotivo());

        return mapBloqueoToDTO(guardado);
    }

    @Transactional
    public BloqueoAgendaResponseDTO actualizarBloqueo(Long profesionalId,
                                                      Long bloqueoId,
                                                      BloqueoAgendaRequestDTO request) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);

        BloqueoProfesional bloqueo = buscarBloqueoDelProfesional(profesionalId, bloqueoId);

        if (!request.getHoraFin().isAfter(request.getHoraInicio())) {
            throw new ReglaNegocioException("La hora de fin del bloqueo debe ser posterior a la hora de inicio", HttpStatus.BAD_REQUEST, "RN-06");
        }

        bloqueo.setFecha(request.getFecha());
        bloqueo.setHoraInicio(request.getHoraInicio());
        bloqueo.setHoraFin(request.getHoraFin());
        bloqueo.setMotivo(request.getMotivo() != null ? request.getMotivo().trim() : "Bloqueo de agenda médica");

        BloqueoProfesional actualizado = bloqueoProfesionalRepository.save(bloqueo);
        log.info("Bloqueo id={} actualizado para profesional id={} fecha={} franja=[{}, {}]",
                bloqueoId, profesionalId, actualizado.getFecha(), actualizado.getHoraInicio(), actualizado.getHoraFin());
        return mapBloqueoToDTO(actualizado);
    }

    @Transactional
    public void eliminarBloqueo(Long profesionalId, Long bloqueoId) {
        Profesional profesional = buscarEntidadPorId(profesionalId);
        verificarPropiedadProfesionalSiNoEsAdmin(profesional);

        BloqueoProfesional bloqueo = buscarBloqueoDelProfesional(profesionalId, bloqueoId);
        bloqueoProfesionalRepository.delete(bloqueo);
        bloqueoProfesionalRepository.flush();
        log.info("Bloqueo id={} eliminado físicamente para profesional id={}", bloqueoId, profesionalId);
    }

    // =========================================================================
    // VALIDACIONES DE COHERENCIA Y MAPEOS
    // =========================================================================

    private HorarioProfesional buscarHorarioDelProfesional(Long profesionalId, Long horarioId) {
        return horarioProfesionalRepository.findByIdAndProfesionalId(horarioId, profesionalId)
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "No se encontró el horario con id: " + horarioId + " para el profesional id: " + profesionalId));
    }

    private BloqueoProfesional buscarBloqueoDelProfesional(Long profesionalId, Long bloqueoId) {
        return bloqueoProfesionalRepository.findByIdAndProfesionalId(bloqueoId, profesionalId)
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "No se encontró el bloqueo con id: " + bloqueoId + " para el profesional id: " + profesionalId));
    }

    private void validarNoSolapamientoHorario(Long profesionalId,
                                              DiaSemana diaSemana,
                                              LocalTime horaInicio,
                                              LocalTime horaFin,
                                              Long horarioExcluidoId) {
        List<HorarioProfesional> horariosDia = horarioProfesionalRepository
                .findByProfesionalIdAndDiaSemanaAndActivoTrue(profesionalId, diaSemana);

        for (HorarioProfesional h : horariosDia) {
            if (horarioExcluidoId != null && horarioExcluidoId.equals(h.getId())) {
                continue;
            }
            if (horaInicio.isBefore(h.getHoraFin()) && horaFin.isAfter(h.getHoraInicio())) {
                throw new ReglaNegocioException("Existe superposición horaria con otro bloque configurado para el "
                        + diaSemana + " (" + h.getHoraInicio() + " - " + h.getHoraFin() + ")");
            }
        }
    }

    private void verificarPropiedadProfesionalSiNoEsAdmin(Profesional profesional) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            boolean esAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));
            boolean esProfesional = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_PROFESIONAL"));
            if (esProfesional && !esAdmin && auth.getPrincipal() instanceof Jwt jwt) {
                if (jwt.getSubject() != null && !jwt.getSubject().equals(profesional.getKeycloakSub())) {
                    throw new AccessDeniedException("Un profesional solo puede gestionar su propia agenda y bloqueos horarios");
                }
            }
        }
    }

    private void validarCoherenciaSedeYServicios(Especialidad especialidad,
                                                 Consultorio consultorio,
                                                 Set<Servicio> servicios,
                                                 boolean exigirServiciosActivos) {
        Long sedeConsultorioId = consultorio.getSede().getId();
        for (Servicio servicio : servicios) {
            if (exigirServiciosActivos && Boolean.FALSE.equals(servicio.getActivo())) {
                throw new RecursoNoDisponibleException("No se puede habilitar el servicio inactivo '" + servicio.getNombre() + "'");
            }
            if (!especialidad.getId().equals(servicio.getEspecialidad().getId())) {
                throw new ReglaNegocioException("El servicio '" + servicio.getNombre()
                        + "' no pertenece a la especialidad '" + especialidad.getNombre() + "' del profesional");
            }
            for (Equipamiento equipamiento : servicio.getEquipamientosRequeridos()) {
                if (!sedeConsultorioId.equals(equipamiento.getSede().getId())) {
                    throw new CoherenciaSedeException("Incoherencia física de sede: el consultorio fijo pertenece a la sede id="
                            + sedeConsultorioId + ", pero el equipamiento '" + equipamiento.getNombre()
                            + "' requerido por el servicio '" + servicio.getNombre()
                            + "' pertenece a la sede id=" + equipamiento.getSede().getId());
                }
            }
        }
    }

    private String obtenerSubjectAutenticado() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return jwt.getSubject();
        }
        throw new RecursoNoEncontradoException("No se encontró contexto de autenticación JWT válido");
    }

    public ProfesionalResponseDTO mapToDTO(Profesional profesional) {
        return ProfesionalResponseDTO.builder()
                .id(profesional.getId())
                .keycloakSub(profesional.getKeycloakSub())
                .especialidadId(profesional.getEspecialidad().getId())
                .especialidadNombre(profesional.getEspecialidad().getNombre())
                .consultorioFijoId(profesional.getConsultorioFijo().getId())
                .consultorioCodigo(profesional.getConsultorioFijo().getCodigoNombre())
                .sedeId(profesional.getConsultorioFijo().getSede().getId())
                .sedeNombre(profesional.getConsultorioFijo().getSede().getNombre())
                .matricula(profesional.getMatricula())
                .nombre(profesional.getNombre())
                .apellido(profesional.getApellido())
                .email(profesional.getEmail())
                .telefonoWhatsapp(profesional.getTelefonoWhatsapp())
                .activo(profesional.getActivo())
                .serviciosHabilitadosIds(
                        profesional.getServiciosHabilitados().stream()
                                .map(Servicio::getId)
                                .toList()
                )
                .build();
    }

    public HorarioProfesionalResponseDTO mapHorarioToDTO(HorarioProfesional h) {
        return HorarioProfesionalResponseDTO.builder()
                .id(h.getId())
                .profesionalId(h.getProfesional().getId())
                .diaSemana(h.getDiaSemana())
                .horaInicio(h.getHoraInicio())
                .horaFin(h.getHoraFin())
                .activo(h.getActivo())
                .build();
    }

    public BloqueoAgendaResponseDTO mapBloqueoToDTO(BloqueoProfesional b) {
        return BloqueoAgendaResponseDTO.builder()
                .id(b.getId())
                .profesionalId(b.getProfesional().getId())
                .fecha(b.getFecha())
                .horaInicio(b.getHoraInicio())
                .horaFin(b.getHoraFin())
                .motivo(b.getMotivo())
                .build();
    }
}
