package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.dto.BloqueoAgendaRequestDTO;
import utn.frc.backend.mediturnos.common.dto.CompatibilidadRecursoDTO;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.common.enums.EstadoPago;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;
import utn.frc.backend.mediturnos.common.enums.TipoAlertaNotificacion;
import utn.frc.backend.mediturnos.common.enums.TipoPago;
import utn.frc.backend.mediturnos.common.exception.EstadoTurnoInvalidoException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.*;
import utn.frc.backend.mediturnos.reservas.entity.*;
import utn.frc.backend.mediturnos.reservas.repository.PackPacienteRepository;
import utn.frc.backend.mediturnos.reservas.repository.PagoRepository;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;
import utn.frc.backend.mediturnos.reservas.repository.TurnoSpecifications;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class TurnoService {

    private final TurnoRepository turnoRepository;
    private final PagoRepository pagoRepository;
    private final PacienteService pacienteService;
    private final ValidadorColisionService validadorColisionService;
    private final CatalogoClient catalogoClient;
    private final NotificacionService notificacionService;
    private final Clock clock;
    private final CategoriaClienteService categoriaClienteService;
    private final SaldoFavorService saldoFavorService;
    private final PackPacienteService packPacienteService;
    private final PackPacienteRepository packPacienteRepository;

    /**
     * Solicitar y reservar atómicamente un turno médico (FUNC-07 / RN-01, RN-02, RN-03, RN-08).
     * Soporta tarifa diferenciada por categoría de cliente o consumo de sesión de un pack activo.
     */
    @Transactional
    public TurnoResponseDTO solicitarTurno(TurnoRequestDTO request) {
        Paciente paciente = resolverPacienteParaOperacion(request.getPacienteId(), request.getProfesionalId());

        // 1. Validación de Catálogo (RN-01 y RN-02) vía RestClient síncrono
        CompatibilidadRecursoDTO compatibilidad = catalogoClient.obtenerCompatibilidad(
                request.getProfesionalId(),
                request.getServicioId(),
                request.getFecha(),
                request.getHoraInicio()
        );

        LocalTime horaFin = request.getHoraInicio().plusMinutes(compatibilidad.getDuracionMinutos());
        ModalidadAtencion modalidad = compatibilidad.getModalidad() != null
                ? compatibilidad.getModalidad()
                : ModalidadAtencion.PRESENCIAL;

        Long consultorioId = null;
        Long sedeId = null;
        String direccionDomicilio = null;

        if (modalidad == ModalidadAtencion.DOMICILIO) {
            direccionDomicilio = resolverDireccionDomicilio(request.getDireccionDomicilio(), null, paciente.getDireccion());
            if (direccionDomicilio == null) {
                throw new ReglaNegocioException(
                        "Debe indicar una dirección de visita para turnos en modalidad a domicilio",
                        HttpStatus.BAD_REQUEST,
                        "DOMICILIO_DIRECCION_REQUERIDA"
                );
            }
        } else {
            consultorioId = compatibilidad.getConsultorioFijoId();
            sedeId = compatibilidad.getSedeId();
        }

        // 2. Validación de No Colisión Horaria Tripartita y de Paciente en schema_reservas (RN-03)
        validadorColisionService.validarNoColision(
                paciente.getId(),
                compatibilidad.getProfesionalId(),
                consultorioId,
                compatibilidad.getEquipamientosIds(),
                request.getFecha(),
                request.getHoraInicio(),
                horaFin,
                null
        );

        // 3. Cálculo tarifario: Pack de sesiones (no acumula categoría) o tarifa suelta según categoría del paciente
        BigDecimal precioListaBase = compatibilidad.getCosto() != null
                ? compatibilidad.getCosto().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        PackPaciente packAsociado = null;
        Integer numeroSesionPack = null;
        BigDecimal precioLista = precioListaBase;
        BigDecimal porcentajeDescuento = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        String categoriaClienteNombre = "Esporádico";
        BigDecimal costoAcordado;
        BigDecimal saldoPendiente;
        EstadoTurno estadoInicial;
        boolean pagadoInicial;

        if (request.getPackPacienteId() != null) {
            packAsociado = packPacienteService.obtenerEntidadParaReserva(
                    request.getPackPacienteId(),
                    paciente.getId(),
                    compatibilidad.getProfesionalId(),
                    compatibilidad.getServicioId()
            );
            numeroSesionPack = packAsociado.getSesionesConsumidas() + 1;
            packAsociado.setSesionesConsumidas(numeroSesionPack);
            packPacienteRepository.save(packAsociado);

            categoriaClienteNombre = "Pack de sesiones";
            costoAcordado = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            saldoPendiente = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            estadoInicial = EstadoTurno.CONFIRMADO;
            pagadoInicial = true;
        } else {
            CategoriaClienteService.TarifaCalculada tarifa = categoriaClienteService.resolverTarifaEfectiva(
                    paciente.getId(),
                    compatibilidad.getProfesionalId(),
                    precioListaBase
            );
            if (tarifa != null) {
                precioLista = tarifa.precioLista();
                porcentajeDescuento = tarifa.porcentajeDescuento();
                categoriaClienteNombre = tarifa.categoriaNombre();
                costoAcordado = tarifa.precioFinal();
            } else {
                costoAcordado = precioListaBase;
            }
            saldoPendiente = costoAcordado;
            pagadoInicial = costoAcordado.compareTo(BigDecimal.ZERO) == 0;
            estadoInicial = pagadoInicial ? EstadoTurno.CONFIRMADO : EstadoTurno.RESERVADO;
        }

        // 4. Persistencia del Turno
        String medioPreferido = (request.getMedioPagoPreferido() != null && !request.getMedioPagoPreferido().isBlank())
                ? request.getMedioPagoPreferido().trim().toUpperCase(java.util.Locale.ROOT)
                : (packAsociado != null ? packAsociado.getMedioPagoPreferido() : null);

        Turno turno = Turno.builder()
                .paciente(paciente)
                .profesionalId(compatibilidad.getProfesionalId())
                .servicioId(compatibilidad.getServicioId())
                .consultorioId(consultorioId)
                .sedeId(sedeId)
                .modalidad(modalidad)
                .direccionDomicilio(direccionDomicilio)
                .fecha(request.getFecha())
                .horaInicio(request.getHoraInicio())
                .horaFin(horaFin)
                .precioLista(precioLista)
                .porcentajeDescuento(porcentajeDescuento)
                .categoriaClienteNombre(categoriaClienteNombre)
                .costoAcordado(costoAcordado)
                .montoPagado(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .saldoPendiente(saldoPendiente)
                .packPaciente(packAsociado)
                .numeroSesionPack(numeroSesionPack)
                .sesionPackDevuelta(false)
                .estado(estadoInicial)
                .pagado(pagadoInicial)
                .medioPagoPreferido(medioPreferido)
                .build();

        if (compatibilidad.getEquipamientosIds() != null) {
            for (Long eqId : compatibilidad.getEquipamientosIds()) {
                turno.agregarEquipamiento(eqId);
            }
        }

        Turno guardado = turnoRepository.save(turno);

        // 5. Despacho de Notificación Externa con Resiliencia (RN-08)
        String detalleUbicacion = modalidad == ModalidadAtencion.DOMICILIO
                ? String.format(" Modalidad: A domicilio (%s).", direccionDomicilio)
                : "";
        String detalleArancel = packAsociado != null
                ? String.format(" Sesión %d/%d del pack '%s'.",
                numeroSesionPack, packAsociado.getCantidadSesionesTotal(), packAsociado.getNombrePack())
                : String.format(" Monto a abonar: $%s.", guardado.getCostoAcordado());
        String mensaje = String.format("Reserva confirmada. Turno #%d para el %s a las %s hs.%s%s",
                guardado.getId(), guardado.getFecha(), guardado.getHoraInicio(), detalleUbicacion, detalleArancel);

        notificarConContactoProfesional(
                guardado, paciente, TipoAlertaNotificacion.RESERVA, mensaje,
                compatibilidad.getProfesionalEmail(),
                compatibilidad.getProfesionalNombreCompleto(),
                compatibilidad.getProfesionalTelefonoWhatsapp()
        );

        return mapToDTO(guardado);
    }

    /**
     * Registración de Pago de Turno Suelto (FUNC-08 / RN-04).
     * Soporta pago total (CV-04), pago parcial (confirma con saldo pendiente),
     * sobrepago (acredita excedente como saldo a favor por profesional),
     * medio EFECTIVO prioritario y consumo de SALDO_FAVOR.
     */
    @Transactional
    public PagoResponseDTO registrarPago(Long turnoId, PagoRequestDTO request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && hasRole(auth, "ROL_PACIENTE") && !hasRole(auth, "ROL_PROFESIONAL") && !hasRole(auth, "ROL_ADMIN")) {
            throw new AccessDeniedException("Solo un profesional o administrador puede registrar y confirmar pagos de turnos");
        }
        Turno turno = obtenerTurnoVerificandoAcceso(turnoId);
        return registrarPagoInterno(turno, request, true);
    }

    @Transactional
    public List<PagoResponseDTO> listarPagosTurno(Long turnoId) {
        Turno turno = obtenerTurnoVerificandoAcceso(turnoId);
        BigDecimal saldoFavorActual = saldoFavorService.obtenerSaldo(turno.getPaciente().getId(), turno.getProfesionalId());
        return pagoRepository.findByTurnoId(turno.getId()).stream()
                .map(p -> packPacienteService.mapPagoToDTO(
                        p,
                        null,
                        turno.getEstado(),
                        resolverSaldoPendienteActual(turno),
                        turno.getPackPaciente() != null ? turno.getPackPaciente().getSaldoPendiente() : null,
                        saldoFavorActual,
                        null,
                        null
                ))
                .toList();
    }

    /**
     * Cancelación de Turno por el Paciente con ventana de 24 hs (FUNC-09 / RN-05).
     * En turnos de pack: >= 24 hs devuelve la sesión al pack; < 24 hs la consume como penalizada.
     */
    @Transactional
    public TurnoResponseDTO cancelarTurnoPaciente(Long turnoId) {
        Turno turno = obtenerTurnoVerificandoAcceso(turnoId);

        if (turno.getEstado() != EstadoTurno.RESERVADO && turno.getEstado() != EstadoTurno.CONFIRMADO) {
            throw new EstadoTurnoInvalidoException(
                    "Solo se pueden cancelar turnos en estado RESERVADO o CONFIRMADO. Estado actual: " + turno.getEstado(),
                    "RN-05"
            );
        }

        LocalDateTime inicioTurno = LocalDateTime.of(turno.getFecha(), turno.getHoraInicio());
        LocalDateTime ahora = LocalDateTime.now(clock);

        if (inicioTurno.isBefore(ahora)) {
            throw new EstadoTurnoInvalidoException("No es posible cancelar un turno cuya fecha y hora ya transcurrieron", "RN-05");
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esGestion = hasRole(auth, "ROL_PROFESIONAL") || hasRole(auth, "ROL_ADMIN");
        boolean anticipado = esGestion || !ahora.plusHours(24).isAfter(inicioTurno);

        if (anticipado) {
            turno.setEstado(EstadoTurno.CANCELADO_PACIENTE);
            if (turno.getPackPaciente() != null && Boolean.FALSE.equals(turno.getSesionPackDevuelta())) {
                PackPaciente pack = turno.getPackPaciente();
                turno.setSesionPackDevuelta(true);
                pack.setSesionesConsumidas(Math.max(0, pack.getSesionesConsumidas() - 1));
                if (pack.getEstado() == EstadoPackPaciente.COMPLETADO
                        && pack.getSesionesConsumidas() < pack.getCantidadSesionesTotal()) {
                    pack.setEstado(EstadoPackPaciente.ACTIVO);
                }
                packPacienteRepository.save(pack);
            }
        } else {
            turno.setEstado(EstadoTurno.CANCELADO_PENALIZADO);
            Paciente paciente = turno.getPaciente();
            paciente.setCantidadPenalizaciones(paciente.getCantidadPenalizaciones() + 1);
            if (turno.getPackPaciente() != null) {
                PackPaciente pack = turno.getPackPaciente();
                pack.setSesionesEjecutadas((pack.getSesionesEjecutadas() != null ? pack.getSesionesEjecutadas() : 0) + 1);
                packPacienteService.actualizarEstadoPackSegunUsoYSaldo(pack);
                packPacienteRepository.save(pack);
            }
        }

        Turno guardado = turnoRepository.save(turno);

        String detallePenalidad = esGestion
                ? "cancelado por el consultorio sin penalización"
                : (anticipado ? "sin penalidad" : "con penalización por realizarse con menos de 24 hs de anticipación");
        String mensaje = String.format("El turno #%d del %s ha sido cancelado (%s).", guardado.getId(), guardado.getFecha(), detallePenalidad);
        ContactoProfesionalDTO contacto = obtenerContactoProfesionalResiliente(guardado.getProfesionalId());
        notificarConContactoProfesional(
                guardado, guardado.getPaciente(), TipoAlertaNotificacion.CANCELACION, mensaje,
                contacto != null ? contacto.getEmail() : null,
                contacto != null ? contacto.getNombreCompleto() : null,
                contacto != null ? contacto.getTelefonoWhatsapp() : null
        );

        return mapToDTO(guardado);
    }

    /**
     * Bloqueo de Agenda del Profesional y Alerta de Reprogramación (FUNC-10 / RN-06).
     */
    @Transactional
    public CancelacionBloqueProfesionalResponseDTO cancelarBloqueProfesional(CancelacionBloqueProfesionalRequestDTO request) {
        if (!request.getHoraFin().isAfter(request.getHoraInicio())) {
            throw new EstadoTurnoInvalidoException("La hora de fin debe ser posterior a la hora de inicio", HttpStatus.BAD_REQUEST, "RN-06");
        }

        BloqueoAgendaRequestDTO bloqueoDTO = BloqueoAgendaRequestDTO.builder()
                .fecha(request.getFecha())
                .horaInicio(request.getHoraInicio())
                .horaFin(request.getHoraFin())
                .motivo(request.getMotivo())
                .build();
        catalogoClient.registrarBloqueoAgenda(request.getProfesionalId(), bloqueoDTO);

        List<Turno> turnosAfectados = turnoRepository.buscarTurnosAfectadosPorBloqueo(
                request.getProfesionalId(),
                request.getFecha(),
                request.getHoraInicio(),
                request.getHoraFin()
        );

        List<Long> idsAfectados = new ArrayList<>();

        for (Turno t : turnosAfectados) {
            t.setEstado(EstadoTurno.PENDIENTE_REPROGRAMACION);
            turnoRepository.save(t);
            idsAfectados.add(t.getId());

            String mensaje = String.format("Aviso importante: Su turno #%d para el %s ha pasado a PENDIENTE_REPROGRAMACION por ausencia médica. Dispone de prioridad para reprogramar.",
                    t.getId(), t.getFecha());
            notificacionService.enviarNotificacionResiliente(t, t.getPaciente(), TipoAlertaNotificacion.REPROGRAMACION, mensaje);
        }

        return CancelacionBloqueProfesionalResponseDTO.builder()
                .profesionalId(request.getProfesionalId())
                .fecha(request.getFecha())
                .horaInicio(request.getHoraInicio())
                .horaFin(request.getHoraFin())
                .motivo(request.getMotivo())
                .cantidadTurnosAfectados(idsAfectados.size())
                .turnosAfectadosIds(idsAfectados)
                .build();
    }

    /**
     * Reprogramación Prioritaria de Turno Sin Doble Cobro (FUNC-11 / RN-07).
     */
    @Transactional
    public TurnoResponseDTO reprogramarTurno(Long turnoId, ReprogramacionTurnoRequestDTO request) {
        Turno turno = obtenerTurnoVerificandoAcceso(turnoId);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esGestion = hasRole(auth, "ROL_PROFESIONAL") || hasRole(auth, "ROL_ADMIN");

        if (esGestion) {
            if (turno.getEstado() != EstadoTurno.RESERVADO
                    && turno.getEstado() != EstadoTurno.CONFIRMADO
                    && turno.getEstado() != EstadoTurno.PENDIENTE_REPROGRAMACION) {
                throw new EstadoTurnoInvalidoException(
                        "Solo se pueden modificar turnos en estado RESERVADO, CONFIRMADO o PENDIENTE_REPROGRAMACION. Estado actual: " + turno.getEstado(),
                        "ESTADO_INVALIDO"
                );
            }
        } else if (turno.getEstado() != EstadoTurno.PENDIENTE_REPROGRAMACION) {
            throw new EstadoTurnoInvalidoException(
                    "Solo se pueden reprogramar turnos en estado PENDIENTE_REPROGRAMACION. Estado actual: " + turno.getEstado(),
                    "RN-07"
            );
        }

        CompatibilidadRecursoDTO compatibilidad = catalogoClient.obtenerCompatibilidad(
                turno.getProfesionalId(),
                turno.getServicioId(),
                request.getNuevaFecha(),
                request.getNuevaHoraInicio()
        );

        LocalTime nuevaHoraFin = request.getNuevaHoraInicio().plusMinutes(compatibilidad.getDuracionMinutos());
        ModalidadAtencion nuevaModalidad = compatibilidad.getModalidad() != null
                ? compatibilidad.getModalidad()
                : ModalidadAtencion.PRESENCIAL;

        Long nuevoConsultorioId = null;
        Long nuevaSedeId = null;
        String nuevaDireccionDomicilio = null;

        if (nuevaModalidad == ModalidadAtencion.DOMICILIO) {
            nuevaDireccionDomicilio = resolverDireccionDomicilio(
                    request.getDireccionDomicilio(),
                    turno.getDireccionDomicilio(),
                    turno.getPaciente() != null ? turno.getPaciente().getDireccion() : null
            );
            if (nuevaDireccionDomicilio == null) {
                throw new ReglaNegocioException(
                        "Debe indicar una dirección de visita para reprogramar a un horario a domicilio",
                        HttpStatus.BAD_REQUEST,
                        "DOMICILIO_DIRECCION_REQUERIDA"
                );
            }
        } else {
            nuevoConsultorioId = compatibilidad.getConsultorioFijoId();
            nuevaSedeId = compatibilidad.getSedeId();
        }

        validadorColisionService.validarNoColision(
                turno.getPaciente().getId(),
                compatibilidad.getProfesionalId(),
                nuevoConsultorioId,
                compatibilidad.getEquipamientosIds(),
                request.getNuevaFecha(),
                request.getNuevaHoraInicio(),
                nuevaHoraFin,
                turno.getId()
        );

        turno.setFecha(request.getNuevaFecha());
        turno.setHoraInicio(request.getNuevaHoraInicio());
        turno.setHoraFin(nuevaHoraFin);
        turno.setModalidad(nuevaModalidad);
        turno.setDireccionDomicilio(nuevaDireccionDomicilio);
        turno.setConsultorioId(nuevoConsultorioId);
        turno.setSedeId(nuevaSedeId);

        if (compatibilidad.getEquipamientosIds() != null) {
            turno.getEquipamientos().removeIf(eq -> !compatibilidad.getEquipamientosIds().contains(eq.getEquipamientoId()));
            for (Long eqId : compatibilidad.getEquipamientosIds()) {
                boolean yaExiste = turno.getEquipamientos().stream().anyMatch(eq -> eq.getEquipamientoId().equals(eqId));
                if (!yaExiste) {
                    turno.agregarEquipamiento(eqId);
                }
            }
        } else {
            turno.getEquipamientos().clear();
        }

        boolean tieneAbonoOPack = Boolean.TRUE.equals(turno.getPagado())
                || (turno.getMontoPagado() != null && turno.getMontoPagado().compareTo(BigDecimal.ZERO) > 0)
                || turno.getPackPaciente() != null;
        turno.setEstado(tieneAbonoOPack ? EstadoTurno.CONFIRMADO : EstadoTurno.RESERVADO);

        Turno guardado = turnoRepository.save(turno);

        String mensaje = String.format("Su turno #%d fue reprogramado con éxito para el %s a las %s hs. Estado actual: %s.",
                guardado.getId(), guardado.getFecha(), guardado.getHoraInicio(), guardado.getEstado());
        notificarConContactoProfesional(
                guardado, guardado.getPaciente(), TipoAlertaNotificacion.REPROGRAMACION, mensaje,
                compatibilidad.getProfesionalEmail(),
                compatibilidad.getProfesionalNombreCompleto(),
                compatibilidad.getProfesionalTelefonoWhatsapp()
        );

        return mapToDTO(guardado);
    }

    /**
     * Cierre de Atención Médica por el Profesional (FUNC-12).
     * Permite atender turnos CONFIRMADO o RESERVADO (dejando saldo pendiente si no pagó aún),
     * cobrar inline en efectivo/otros medios al finalizar el turno (imputando a cuota si es pack),
     * o devolver la sesión al pack ante una ausencia justificada.
     */
    @Transactional
    public TurnoResponseDTO cerrarAtencion(Long turnoId, CierreAtencionRequestDTO request) {
        Turno turno = turnoRepository.findById(turnoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Turno no encontrado con id: " + turnoId));

        verificarPropiedadProfesionalEnCierre(turno);

        if (turno.getEstado() != EstadoTurno.CONFIRMADO && turno.getEstado() != EstadoTurno.RESERVADO) {
            throw new EstadoTurnoInvalidoException(
                    "Solo se puede registrar el cierre de atención sobre turnos CONFIRMADOS o RESERVADOS. Estado actual: " + turno.getEstado(),
                    "ESTADO_INVALIDO"
            );
        }

        if (request.getAsistio() == null) {
            throw new EstadoTurnoInvalidoException("Debe indicar si el paciente asistió a la consulta", HttpStatus.BAD_REQUEST, "ESTADO_INVALIDO");
        }

        if (Boolean.TRUE.equals(request.getAsistio())) {
            turno.setEstado(EstadoTurno.ATENDIDO);
            // Inicializar saldoPendiente consistente para turnos sueltos con $0 pagado
            if (turno.getPackPaciente() == null && Boolean.FALSE.equals(turno.getPagado())
                    && (turno.getSaldoPendiente() == null || turno.getSaldoPendiente().compareTo(BigDecimal.ZERO) == 0)) {
                BigDecimal pagadoPrev = turno.getMontoPagado() != null ? turno.getMontoPagado() : BigDecimal.ZERO;
                BigDecimal costo = turno.getCostoAcordado() != null ? turno.getCostoAcordado() : BigDecimal.ZERO;
                turno.setSaldoPendiente(costo.subtract(pagadoPrev).max(BigDecimal.ZERO));
            }
            Turno guardado = turnoRepository.save(turno);

            if (guardado.getPackPaciente() != null) {
                PackPaciente pack = guardado.getPackPaciente();
                pack.setSesionesEjecutadas((pack.getSesionesEjecutadas() != null ? pack.getSesionesEjecutadas() : 0) + 1);
                packPacienteService.actualizarEstadoPackSegunUsoYSaldo(pack);
                packPacienteRepository.save(pack);

                if (debeProcesarCobroCierre(request)) {
                    String obs = (request.getObservacionesPago() != null && !request.getObservacionesPago().isBlank())
                            ? request.getObservacionesPago().trim()
                            : "Cobro al cierre del turno #" + guardado.getId() + " (Sesión " + guardado.getNumeroSesionPack() + ")";
                    packPacienteService.registrarPagoPackInterno(pack, PagoPackRequestDTO.builder()
                            .monto(request.getMontoPago())
                            .medioPago(request.getMedioPago())
                            .comprobanteReferencia(request.getComprobanteReferencia())
                            .cuotaNumero(request.getCuotaNumeroPack())
                            .turnoId(guardado.getId())
                            .observaciones(obs)
                            .build());
                }
            } else if (debeProcesarCobroCierre(request)) {
                String obs = (request.getObservacionesPago() != null && !request.getObservacionesPago().isBlank())
                        ? request.getObservacionesPago().trim()
                        : "Cobro al cierre de consulta del turno #" + guardado.getId();
                registrarPagoInterno(guardado, PagoRequestDTO.builder()
                        .monto(request.getMontoPago())
                        .medioPago(request.getMedioPago())
                        .comprobanteReferencia(request.getComprobanteReferencia())
                        .observaciones(obs)
                        .build(), false);
            }

            return mapToDTO(guardado);
        } else {
            turno.setEstado(EstadoTurno.AUSENTE);
            if (turno.getPackPaciente() != null) {
                PackPaciente pack = turno.getPackPaciente();
                if (Boolean.TRUE.equals(request.getDevolverSesionPack())) {
                    packPacienteService.reintegrarSesionPorAusenciaJustificada(pack, turno, false);
                } else {
                    pack.setSesionesEjecutadas((pack.getSesionesEjecutadas() != null ? pack.getSesionesEjecutadas() : 0) + 1);
                    packPacienteService.actualizarEstadoPackSegunUsoYSaldo(pack);
                }
                packPacienteRepository.save(pack);
            }
            Turno guardado = turnoRepository.save(turno);
            return mapToDTO(guardado);
        }
    }

    /**
     * Consulta individual de turno con validación de roles y propiedad.
     */
    @Transactional(readOnly = true)
    public TurnoResponseDTO obtenerPorId(Long id) {
        Turno turno = obtenerTurnoVerificandoAcceso(id);
        return mapToDTO(turno);
    }

    /**
     * Listar turnos con filtros dinámicos (pacienteId, profesionalId, sedeId, modalidad, fecha, estado).
     */
    @Transactional(readOnly = true)
    public List<TurnoResponseDTO> listarTurnos(Long pacienteId, Long profesionalId, Long sedeId,
                                              ModalidadAtencion modalidad, LocalDate fecha, EstadoTurno estado) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esPaciente = auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_PACIENTE"));
        boolean esAdmin = auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));

        if (esPaciente && !esAdmin) {
            Paciente miPerfil = pacienteService.obtenerEntidadAutenticada();
            pacienteId = miPerfil.getId();
        }

        Specification<Turno> spec = TurnoSpecifications.conFiltros(pacienteId, profesionalId, sedeId, modalidad, fecha, estado);
        List<Turno> turnos = turnoRepository.findAll(spec);
        return turnos.stream().map(this::mapToDTO).toList();
    }

    private PagoResponseDTO registrarPagoInterno(Turno turno, PagoRequestDTO request, boolean notificarConfirmacion) {
        if (turno.getEstado() != EstadoTurno.RESERVADO
                && turno.getEstado() != EstadoTurno.CONFIRMADO
                && turno.getEstado() != EstadoTurno.ATENDIDO) {
            throw new EstadoTurnoInvalidoException(
                    "Solo pueden registrarse pagos sobre turnos RESERVADOS, CONFIRMADOS o ATENDIDOS. Estado actual: " + turno.getEstado(),
                    "RN-04"
            );
        }

        if (turno.getPackPaciente() != null) {
            throw new EstadoTurnoInvalidoException(
                    "Este turno corresponde a un pack de sesiones. Registre el pago sobre las cuotas del pack #" + turno.getPackPaciente().getId(),
                    "RN-04"
            );
        }

        BigDecimal saldoPendienteActual = resolverSaldoPendienteActual(turno);
        if (Boolean.TRUE.equals(turno.getPagado()) || saldoPendienteActual.compareTo(BigDecimal.ZERO) <= 0) {
            throw new EstadoTurnoInvalidoException("El turno ya se encuentra pagado", "RN-04");
        }

        BigDecimal montoIngresado = request.getMonto() != null
                ? request.getMonto().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        if (montoIngresado.compareTo(BigDecimal.ZERO) <= 0) {
            throw new EstadoTurnoInvalidoException("El monto a abonar debe ser mayor a cero", HttpStatus.BAD_REQUEST, "RN-04");
        }

        String medioPago = packPacienteService.normalizarMedioPago(request.getMedioPago());
        String comprobanteNorm = packPacienteService.resolverComprobante(request.getComprobanteReferencia(), medioPago);

        if (PackPacienteService.MEDIO_SALDO_FAVOR.equalsIgnoreCase(medioPago)) {
            if (montoIngresado.compareTo(saldoPendienteActual) > 0) {
                throw new ReglaNegocioException(
                        String.format("Con saldo a favor no puede aplicar un monto ($%s) superior al saldo pendiente del turno ($%s)",
                                montoIngresado, saldoPendienteActual),
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "SALDO_FAVOR_EXCEDE_DEUDA"
                );
            }
            saldoFavorService.consumir(turno.getPaciente().getId(), turno.getProfesionalId(), montoIngresado);
        }

        BigDecimal montoAplicado = montoIngresado.min(saldoPendienteActual).setScale(2, RoundingMode.HALF_UP);
        BigDecimal excedente = montoIngresado.subtract(montoAplicado).setScale(2, RoundingMode.HALF_UP);
        BigDecimal montoPagadoPrevio = turno.getMontoPagado() != null ? turno.getMontoPagado() : BigDecimal.ZERO;
        BigDecimal nuevoMontoPagado = montoPagadoPrevio.add(montoAplicado).setScale(2, RoundingMode.HALF_UP);
        BigDecimal nuevoSaldoPendiente = saldoPendienteActual.subtract(montoAplicado).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        boolean saldadoTotal = nuevoSaldoPendiente.compareTo(BigDecimal.ZERO) == 0;

        Pago pago = Pago.builder()
                .turno(turno)
                .paciente(turno.getPaciente())
                .profesionalId(turno.getProfesionalId())
                .tipoPago(TipoPago.TURNO)
                .comprobanteReferencia(comprobanteNorm)
                .medioPago(medioPago)
                .monto(montoIngresado)
                .excedenteSaldoFavor(excedente)
                .observaciones(request.getObservaciones() != null && !request.getObservaciones().isBlank()
                        ? request.getObservaciones().trim()
                        : null)
                .estadoPago(EstadoPago.APROBADO)
                .build();

        Pago guardado = pagoRepository.save(pago);

        boolean pasaAConfirmado = turno.getEstado() == EstadoTurno.RESERVADO;
        turno.setMontoPagado(nuevoMontoPagado);
        turno.setSaldoPendiente(nuevoSaldoPendiente);
        turno.setPagado(saldadoTotal);
        if (pasaAConfirmado) {
            turno.setEstado(EstadoTurno.CONFIRMADO);
        }
        turnoRepository.save(turno);

        BigDecimal saldoFavorActual = excedente.compareTo(BigDecimal.ZERO) > 0
                ? saldoFavorService.acreditar(turno.getPaciente(), turno.getProfesionalId(), excedente)
                : saldoFavorService.obtenerSaldo(turno.getPaciente().getId(), turno.getProfesionalId());

        if (notificarConfirmacion && pasaAConfirmado) {
            String detalleSaldo = saldadoTotal
                    ? "Su turno ha sido CONFIRMADO y saldado."
                    : String.format("Seña registrada (%s). Saldo pendiente: $%s. Turno CONFIRMADO.", medioPago, nuevoSaldoPendiente);
            String mensaje = String.format("Pago de $%s recibido con éxito. Turno #%d para el %s — %s",
                    guardado.getMonto(), turno.getId(), turno.getFecha(), detalleSaldo);
            ContactoProfesionalDTO contacto = obtenerContactoProfesionalResiliente(turno.getProfesionalId());
            notificarConContactoProfesional(
                    turno, turno.getPaciente(), TipoAlertaNotificacion.CONFIRMACION, mensaje,
                    contacto != null ? contacto.getEmail() : null,
                    contacto != null ? contacto.getNombreCompleto() : null,
                    contacto != null ? contacto.getTelefonoWhatsapp() : null
            );
        }

        return packPacienteService.mapPagoToDTO(
                guardado,
                montoAplicado,
                turno.getEstado(),
                turno.getSaldoPendiente(),
                null,
                saldoFavorActual,
                null,
                null
        );
    }

    private BigDecimal resolverSaldoPendienteActual(Turno turno) {
        if (Boolean.TRUE.equals(turno.getPagado()) || turno.getPackPaciente() != null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (turno.getSaldoPendiente() != null && turno.getSaldoPendiente().compareTo(BigDecimal.ZERO) > 0) {
            return turno.getSaldoPendiente().setScale(2, RoundingMode.HALF_UP);
        }
        BigDecimal costo = turno.getCostoAcordado() != null ? turno.getCostoAcordado() : BigDecimal.ZERO;
        BigDecimal pagado = turno.getMontoPagado() != null ? turno.getMontoPagado() : BigDecimal.ZERO;
        return costo.subtract(pagado).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private boolean debeProcesarCobroCierre(CierreAtencionRequestDTO request) {
        return request.getMontoPago() != null && request.getMontoPago().compareTo(BigDecimal.ZERO) > 0;
    }

    private String resolverDireccionDomicilio(String solicitada, String previa, String delPerfil) {
        if (solicitada != null && !solicitada.isBlank()) {
            return solicitada.trim();
        }
        if (previa != null && !previa.isBlank()) {
            return previa.trim();
        }
        if (delPerfil != null && !delPerfil.isBlank()) {
            return delPerfil.trim();
        }
        return null;
    }

    private Turno obtenerTurnoVerificandoAcceso(Long turnoId) {
        Turno turno = turnoRepository.findById(turnoId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Turno no encontrado con id: " + turnoId));

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            boolean esAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));
            boolean esProfesional = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_PROFESIONAL"));
            boolean esPaciente = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_PACIENTE"));

            if (esPaciente && !esAdmin && !esProfesional) {
                if (auth.getPrincipal() instanceof Jwt jwt) {
                    if (!turno.getPaciente().getKeycloakSub().equals(jwt.getSubject())) {
                        throw new AccessDeniedException("No tiene permisos para acceder o modificar un turno que pertenece a otro paciente");
                    }
                }
            } else if (esProfesional && !esAdmin) {
                ContactoProfesionalDTO miPerfil = catalogoClient.obtenerMiPerfilProfesional();
                if (miPerfil != null && miPerfil.getId() != null && !miPerfil.getId().equals(turno.getProfesionalId())) {
                    throw new AccessDeniedException("No tiene permisos para acceder o cobrar un turno de otro profesional");
                }
            }
        }

        return turno;
    }

    private void verificarPropiedadProfesionalEnCierre(Turno turno) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            boolean esAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));
            boolean esProfesional = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_PROFESIONAL"));
            if (esProfesional && !esAdmin) {
                ContactoProfesionalDTO miPerfil = catalogoClient.obtenerMiPerfilProfesional();
                if (miPerfil != null && miPerfil.getId() != null && !miPerfil.getId().equals(turno.getProfesionalId())) {
                    throw new AccessDeniedException("Solo el profesional asignado o un administrador puede cerrar la atención del turno");
                }
            }
        }
    }

    private Paciente resolverPacienteParaOperacion(Long requestPacienteId, Long requestProfesionalId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = hasRole(auth, "ROL_ADMIN");
        boolean esProfesional = hasRole(auth, "ROL_PROFESIONAL");

        if (esAdmin) {
            if (requestPacienteId != null) {
                return pacienteService.obtenerEntidadPorId(requestPacienteId);
            }
            return pacienteService.obtenerEntidadAutenticada();
        }
        if (esProfesional) {
            ContactoProfesionalDTO miPerfil = catalogoClient.obtenerMiPerfilProfesional();
            if (miPerfil == null || miPerfil.getId() == null || !miPerfil.getId().equals(requestProfesionalId)) {
                throw new AccessDeniedException("Un profesional solo puede agendar turnos en su propia agenda");
            }
            if (requestPacienteId == null) {
                throw new ReglaNegocioException("Debe indicar el pacienteId para agendar el turno", HttpStatus.BAD_REQUEST, "PACIENTE_REQUERIDO");
            }
            return pacienteService.obtenerEntidadPorId(requestPacienteId);
        }

        return pacienteService.obtenerEntidadAutenticada();
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals(role));
    }

    private ContactoProfesionalDTO obtenerContactoProfesionalResiliente(Long profesionalId) {
        if (profesionalId == null) {
            return null;
        }
        try {
            return catalogoClient.obtenerContactoProfesional(profesionalId);
        } catch (Exception ex) {
            log.warn("[RN-08] No se pudo obtener el contacto del profesional id={} desde catálogo: {}",
                    profesionalId, ex.getMessage());
            return null;
        }
    }

    private void notificarConContactoProfesional(Turno turno, Paciente paciente, TipoAlertaNotificacion tipoAlerta, String mensaje,
                                                 String profesionalEmail, String profesionalNombre, String profesionalTelefono) {
        boolean sinContactoProfesional = (profesionalEmail == null || profesionalEmail.isBlank())
                && (profesionalNombre == null || profesionalNombre.isBlank())
                && (profesionalTelefono == null || profesionalTelefono.isBlank());

        if (sinContactoProfesional) {
            notificacionService.enviarNotificacionResiliente(turno, paciente, tipoAlerta, mensaje);
        } else {
            notificacionService.enviarNotificacionResiliente(
                    turno, paciente, tipoAlerta, mensaje,
                    profesionalEmail, profesionalNombre, profesionalTelefono
            );
        }
    }

    public TurnoResponseDTO mapToDTO(Turno t) {
        List<Long> equipamientosIds = t.getEquipamientos() != null
                ? t.getEquipamientos().stream().map(TurnoEquipamiento::getEquipamientoId).toList()
                : List.of();

        String nombreCompleto = t.getPaciente() != null
                ? t.getPaciente().getNombre() + " " + t.getPaciente().getApellido()
                : null;

        PackPaciente pack = t.getPackPaciente();
        Integer packCuotaActual = null;
        Integer packCantidadCuotas = null;
        utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack packEstadoFin = null;
        if (pack != null) {
            packCantidadCuotas = pack.getCantidadCuotas();
            if (pack.getCuotas() != null && !pack.getCuotas().isEmpty()) {
                PackPacienteService.ResumenEstadoFinanciero res = packPacienteService.calcularResumenFinanciero(pack);
                packCuotaActual = res.cuotaActualNumero();
                packEstadoFin = res.estadoFinanciero();
            }
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean ocultarCategoria = hasRole(auth, "ROL_PACIENTE")
                && !hasRole(auth, "ROL_ADMIN")
                && !hasRole(auth, "ROL_PROFESIONAL");

        BigDecimal precioListaSalida = ocultarCategoria
                ? t.getCostoAcordado()
                : (t.getPrecioLista() != null && t.getPrecioLista().compareTo(BigDecimal.ZERO) > 0
                        ? t.getPrecioLista()
                        : t.getCostoAcordado());

        return TurnoResponseDTO.builder()
                .id(t.getId())
                .pacienteId(t.getPaciente() != null ? t.getPaciente().getId() : null)
                .pacienteNombreCompleto(nombreCompleto)
                .profesionalId(t.getProfesionalId())
                .servicioId(t.getServicioId())
                .consultorioId(t.getConsultorioId())
                .sedeId(t.getSedeId())
                .modalidad(t.getModalidad() != null ? t.getModalidad() : ModalidadAtencion.PRESENCIAL)
                .direccionDomicilio(t.getDireccionDomicilio())
                .equipamientosIds(equipamientosIds)
                .fecha(t.getFecha())
                .horaInicio(t.getHoraInicio())
                .horaFin(t.getHoraFin())
                .precioLista(precioListaSalida)
                .porcentajeDescuento(ocultarCategoria
                        ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                        : (t.getPorcentajeDescuento() != null ? t.getPorcentajeDescuento() : BigDecimal.ZERO))
                .categoriaClienteNombre(ocultarCategoria ? null : t.getCategoriaClienteNombre())
                .costoAcordado(t.getCostoAcordado())
                .montoPagado(t.getMontoPagado() != null ? t.getMontoPagado() : BigDecimal.ZERO)
                .saldoPendiente(resolverSaldoPendienteActual(t))
                .packPacienteId(pack != null ? pack.getId() : null)
                .packNombre(pack != null ? pack.getNombrePack() : null)
                .numeroSesionPack(t.getNumeroSesionPack())
                .packCantidadSesionesTotal(pack != null ? pack.getCantidadSesionesTotal() : null)
                .packCuotaActualNumero(packCuotaActual)
                .packCantidadCuotas(packCantidadCuotas)
                .packEstadoFinanciero(packEstadoFin)
                .sesionPackDevuelta(Boolean.TRUE.equals(t.getSesionPackDevuelta()))
                .estado(t.getEstado())
                .pagado(t.getPagado())
                .medioPagoPreferido(t.getMedioPagoPreferido())
                .fechaCreacion(t.getFechaCreacion())
                .fechaActualizacion(t.getFechaActualizacion())
                .build();
    }
}
