package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;
import utn.frc.backend.mediturnos.common.enums.EstadoCuotaPack;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.common.enums.EstadoPago;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.TipoPago;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.*;
import utn.frc.backend.mediturnos.reservas.entity.*;
import utn.frc.backend.mediturnos.reservas.repository.PackPacienteRepository;
import utn.frc.backend.mediturnos.reservas.repository.PagoRepository;
import utn.frc.backend.mediturnos.reservas.repository.TurnoRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class PackPacienteService {

    public static final String MEDIO_EFECTIVO = "EFECTIVO";
    public static final String MEDIO_SALDO_FAVOR = "SALDO_FAVOR";

    private final PackPacienteRepository packPacienteRepository;
    private final PagoRepository pagoRepository;
    private final TurnoRepository turnoRepository;
    private final PacienteService pacienteService;
    private final SaldoFavorService saldoFavorService;
    private final CatalogoClient catalogoClient;
    private final Clock clock;

    @Transactional
    public PackPacienteResponseDTO otorgarOAdquirirPack(PackPacienteRequestDTO request) {
        PackOfertaDTO oferta = catalogoClient.obtenerPackOferta(request.getPackOfertaId());
        if (oferta == null || Boolean.FALSE.equals(oferta.getActivo())) {
            throw new RecursoNoDisponibleException("La oferta de pack solicitada no se encuentra disponible");
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = hasRole(auth, "ROL_ADMIN");
        boolean esProfesional = hasRole(auth, "ROL_PROFESIONAL");
        boolean esPaciente = hasRole(auth, "ROL_PACIENTE");

        if (esProfesional && !esAdmin) {
            Long profAutenticadoId = resolverProfesionalIdAutenticado();
            if (!profAutenticadoId.equals(oferta.getProfesionalId())) {
                throw new AccessDeniedException("Un profesional solo puede otorgar packs propios a sus pacientes");
            }
        }

        Paciente paciente;
        if ((esAdmin || esProfesional) && request.getPacienteId() != null) {
            paciente = pacienteService.obtenerEntidadPorId(request.getPacienteId());
        } else if (esPaciente) {
            paciente = pacienteService.obtenerEntidadAutenticada();
        } else {
            throw new ReglaNegocioException("Debe indicar el pacienteId destinatario del pack",
                    HttpStatus.BAD_REQUEST, "PACK_PACIENTE_REQUERIDO");
        }

        int totalSesiones = oferta.getCantidadSesiones();
        int cuotas = request.getCantidadCuotas() != null
                ? request.getCantidadCuotas()
                : (oferta.getCantidadCuotasDefault() != null ? oferta.getCantidadCuotasDefault() : totalSesiones);

        if (cuotas < 1 || cuotas > totalSesiones) {
            throw new ReglaNegocioException(
                    String.format("La cantidad de cuotas (%d) debe estar entre 1 y %d sesiones", cuotas, totalSesiones),
                    HttpStatus.BAD_REQUEST,
                    "PACK_CUOTAS_INVALIDAS"
            );
        }

        LocalDate hoy = LocalDate.now(clock);
        LocalDate vencimiento = oferta.getDiasVigencia() != null && oferta.getDiasVigencia() > 0
                ? hoy.plusDays(oferta.getDiasVigencia())
                : null;

        BigDecimal precioTotal = oferta.getPrecioTotal().setScale(2, RoundingMode.HALF_UP);
        BigDecimal precioListaUnit = oferta.getPrecioListaUnitario() != null
                ? oferta.getPrecioListaUnitario().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        String medioPreferido = (request.getMedioPagoPreferido() != null && !request.getMedioPagoPreferido().isBlank())
                ? request.getMedioPagoPreferido().trim().toUpperCase(Locale.ROOT)
                : null;

        PackPaciente pack = PackPaciente.builder()
                .paciente(paciente)
                .profesionalId(oferta.getProfesionalId())
                .servicioId(oferta.getServicioId())
                .packOfertaId(oferta.getId())
                .nombrePack(oferta.getNombre())
                .cantidadSesionesTotal(totalSesiones)
                .sesionesConsumidas(0)
                .sesionesEjecutadas(0)
                .precioListaUnitario(precioListaUnit)
                .precioTotal(precioTotal)
                .cantidadCuotas(cuotas)
                .montoPagado(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                .saldoPendiente(precioTotal)
                .estado(EstadoPackPaciente.ACTIVO)
                .medioPagoPreferido(medioPreferido)
                .fechaVencimiento(vencimiento)
                .cuotas(new ArrayList<>())
                .build();

        generarPlanCuotas(pack, totalSesiones, cuotas, precioTotal);
        PackPaciente guardado = packPacienteRepository.save(pack);
        log.info("Pack id={} otorgado/adquirido para pacienteId={} con profesionalId={} ({} sesiones, {} cuotas, ${})",
                guardado.getId(), paciente.getId(), guardado.getProfesionalId(), totalSesiones, cuotas, precioTotal);
        return mapToDTO(guardado);
    }

    @Transactional(readOnly = true)
    public List<PackPacienteResponseDTO> listarPacks(Long pacienteId, Long profesionalId, EstadoPackPaciente estado) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = hasRole(auth, "ROL_ADMIN");
        boolean esProfesional = hasRole(auth, "ROL_PROFESIONAL");
        boolean esPaciente = hasRole(auth, "ROL_PACIENTE");

        Long pacFiltro = pacienteId;
        Long profFiltro = profesionalId;

        if (esPaciente && !esAdmin && !esProfesional) {
            pacFiltro = pacienteService.obtenerEntidadAutenticada().getId();
        } else if (esProfesional && !esAdmin) {
            profFiltro = resolverProfesionalIdAutenticado();
        }

        List<PackPaciente> packs;
        if (pacFiltro != null) {
            packs = packPacienteRepository.findByPacienteIdOrderByFechaCompraDesc(pacFiltro);
        } else if (profFiltro != null) {
            packs = packPacienteRepository.findByProfesionalIdOrderByFechaCompraDesc(profFiltro);
        } else {
            packs = packPacienteRepository.findAllByOrderByFechaCompraDesc();
        }

        final Long finalPacFiltro = pacFiltro;
        final Long finalProfFiltro = profFiltro;
        return packs.stream()
                .filter(p -> finalPacFiltro == null || p.getPaciente().getId().equals(finalPacFiltro))
                .filter(p -> finalProfFiltro == null || p.getProfesionalId().equals(finalProfFiltro))
                .filter(p -> estado == null || p.getEstado() == estado)
                .map(this::mapToDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public PackPacienteResponseDTO obtenerPorId(Long packId) {
        PackPaciente pack = obtenerEntidadVerificandoAcceso(packId);
        return mapToDTO(pack);
    }

    @Transactional(readOnly = true)
    public List<PackPacienteResponseDTO> listarPacksDisponiblesParaReserva(Long pacienteId, Long profesionalId, Long servicioId) {
        LocalDate hoy = LocalDate.now(clock);
        return packPacienteRepository
                .findByPacienteIdAndProfesionalIdAndServicioIdAndEstadoOrderByFechaCompraAsc(
                        pacienteId, profesionalId, servicioId, EstadoPackPaciente.ACTIVO)
                .stream()
                .filter(p -> p.getSesionesConsumidas() < p.getCantidadSesionesTotal())
                .filter(p -> p.getFechaVencimiento() == null || !p.getFechaVencimiento().isBefore(hoy))
                .map(this::mapToDTO)
                .toList();
    }

    @Transactional
    public PagoResponseDTO registrarPagoPack(Long packId, PagoPackRequestDTO request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && hasRole(auth, "ROL_PACIENTE") && !hasRole(auth, "ROL_PROFESIONAL") && !hasRole(auth, "ROL_ADMIN")) {
            throw new AccessDeniedException("Solo un profesional o administrador puede registrar y confirmar pagos de packs");
        }
        PackPaciente pack = obtenerEntidadVerificandoAcceso(packId);
        return registrarPagoPackInterno(pack, request);
    }

    @Transactional
    public PagoResponseDTO registrarPagoPackInterno(PackPaciente pack, PagoPackRequestDTO request) {
        if (pack.getEstado() == EstadoPackPaciente.CANCELADO) {
            throw new ReglaNegocioException("No es posible registrar pagos sobre un pack cancelado",
                    HttpStatus.CONFLICT, "PACK_CANCELADO");
        }

        BigDecimal saldoPack = pack.getSaldoPendiente() != null ? pack.getSaldoPendiente() : BigDecimal.ZERO;
        if (saldoPack.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ReglaNegocioException("El pack ya se encuentra completamente saldado",
                    HttpStatus.CONFLICT, "PACK_YA_SALDADO");
        }

        BigDecimal montoIngresado = request.getMonto().setScale(2, RoundingMode.HALF_UP);
        if (montoIngresado.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ReglaNegocioException("El monto a abonar debe ser mayor a cero",
                    HttpStatus.BAD_REQUEST, "MONTO_INVALIDO");
        }

        String medioPago = normalizarMedioPago(request.getMedioPago());
        String comprobante = resolverComprobante(request.getComprobanteReferencia(), medioPago);

        if (MEDIO_SALDO_FAVOR.equalsIgnoreCase(medioPago)) {
            if (montoIngresado.compareTo(saldoPack) > 0) {
                throw new ReglaNegocioException(
                        String.format("Con saldo a favor no puede aplicar un monto ($%s) superior al saldo pendiente del pack ($%s)",
                                montoIngresado, saldoPack),
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "SALDO_FAVOR_EXCEDE_DEUDA"
                );
            }
            saldoFavorService.consumir(pack.getPaciente().getId(), pack.getProfesionalId(), montoIngresado);
        }

        BigDecimal montoAplicado = montoIngresado.min(saldoPack).setScale(2, RoundingMode.HALF_UP);
        BigDecimal excedente = montoIngresado.subtract(montoAplicado).setScale(2, RoundingMode.HALF_UP);

        Turno turnoRef = null;
        if (request.getTurnoId() != null) {
            turnoRef = turnoRepository.findById(request.getTurnoId()).orElse(null);
        }

        Pago pago = Pago.builder()
                .turno(turnoRef)
                .packPaciente(pack)
                .paciente(pack.getPaciente())
                .profesionalId(pack.getProfesionalId())
                .tipoPago(TipoPago.PACK_CUOTA)
                .comprobanteReferencia(comprobante)
                .medioPago(medioPago)
                .monto(montoIngresado)
                .excedenteSaldoFavor(excedente)
                .observaciones(normalizarObservaciones(request.getObservaciones()))
                .estadoPago(EstadoPago.APROBADO)
                .imputaciones(new ArrayList<>())
                .build();

        LocalDateTime ahora = LocalDateTime.now(clock);
        imputarMontoEnCuotas(pack, pago, montoAplicado, request.getCuotaNumero(), turnoRef, ahora);

        pack.setMontoPagado(pack.getMontoPagado().add(montoAplicado).setScale(2, RoundingMode.HALF_UP));
        pack.setSaldoPendiente(pack.getSaldoPendiente().subtract(montoAplicado).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        actualizarEstadoPackSegunUsoYSaldo(pack);

        Pago pagoGuardado = pagoRepository.save(pago);
        packPacienteRepository.save(pack);

        BigDecimal saldoFavorActual = excedente.compareTo(BigDecimal.ZERO) > 0
                ? saldoFavorService.acreditar(pack.getPaciente(), pack.getProfesionalId(), excedente)
                : saldoFavorService.obtenerSaldo(pack.getPaciente().getId(), pack.getProfesionalId());

        ResumenEstadoFinanciero resumen = calcularResumenFinanciero(pack);

        log.info("Pago de pack registrado: packId={}, pagoId={}, medio={}, ingresado=${}, aplicado=${}, excedenteFavor=${}, estadoFin={}",
                pack.getId(), pagoGuardado.getId(), medioPago, montoIngresado, montoAplicado, excedente, resumen.estadoFinanciero);

        return mapPagoToDTO(
                pagoGuardado,
                montoAplicado,
                turnoRef != null ? turnoRef.getEstado() : null,
                turnoRef != null ? turnoRef.getSaldoPendiente() : null,
                pack.getSaldoPendiente(),
                saldoFavorActual,
                resumen.estadoFinanciero,
                resumen.resumenCuotaActual
        );
    }

    @Transactional
    public PackPacienteResponseDTO devolverSesionPack(Long packId, DevolucionSesionPackRequestDTO request) {
        PackPaciente pack = obtenerEntidadVerificandoAcceso(packId);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (hasRole(auth, "ROL_PACIENTE") && !hasRole(auth, "ROL_PROFESIONAL") && !hasRole(auth, "ROL_ADMIN")) {
            throw new AccessDeniedException("Solo un profesional o administrador puede devolver sesiones consumidas de un pack");
        }

        Turno turno = turnoRepository.findById(request.getTurnoId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Turno no encontrado con id: " + request.getTurnoId()));

        if (turno.getPackPaciente() == null || !turno.getPackPaciente().getId().equals(pack.getId())) {
            throw new ReglaNegocioException("El turno indicado no pertenece a este pack de sesiones",
                    HttpStatus.BAD_REQUEST, "PACK_TURNO_NO_CORRESPONDE");
        }

        if (turno.getEstado() != EstadoTurno.AUSENTE) {
            throw new ReglaNegocioException(
                    "Solo se puede reintegrar manualmente una sesión de un turno cerrado como AUSENTE. Estado actual: " + turno.getEstado(),
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PACK_DEVOLUCION_INVALIDA"
            );
        }

        if (Boolean.TRUE.equals(turno.getSesionPackDevuelta())) {
            throw new ReglaNegocioException("La sesión correspondiente a este turno ya fue devuelta anteriormente",
                    HttpStatus.CONFLICT, "PACK_SESION_YA_DEVUELTA");
        }

        reintegrarSesionPorAusenciaJustificada(pack, turno, true);
        turnoRepository.save(turno);
        PackPaciente guardado = packPacienteRepository.save(pack);
        return mapToDTO(guardado);
    }

    @Transactional
    public void reintegrarSesionPorAusenciaJustificada(PackPaciente pack, Turno turno, boolean yaContabilizadaComoEjecutada) {
        if (Boolean.TRUE.equals(turno.getSesionPackDevuelta())) {
            return;
        }
        turno.setSesionPackDevuelta(true);
        pack.setSesionesConsumidas(Math.max(0, pack.getSesionesConsumidas() - 1));
        if (yaContabilizadaComoEjecutada) {
            pack.setSesionesEjecutadas(Math.max(0, pack.getSesionesEjecutadas() - 1));
        }
        if (pack.getEstado() == EstadoPackPaciente.COMPLETADO
                && pack.getSesionesConsumidas() < pack.getCantidadSesionesTotal()) {
            pack.setEstado(EstadoPackPaciente.ACTIVO);
        }
        log.info("Sesión devuelta al pack id={} desde turno AUSENTE id={} (ejecutadaPrevia={})",
                pack.getId(), turno.getId(), yaContabilizadaComoEjecutada);
    }

    @Transactional(readOnly = true)
    public PackPaciente obtenerEntidadParaReserva(Long packId, Long pacienteId, Long profesionalId, Long servicioId) {
        PackPaciente pack = packPacienteRepository.findWithDetailsById(packId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pack de paciente no encontrado con id: " + packId));

        if (!pack.getPaciente().getId().equals(pacienteId)) {
            throw new AccessDeniedException("El pack seleccionado pertenece a otro paciente");
        }
        if (!pack.getProfesionalId().equals(profesionalId) || !pack.getServicioId().equals(servicioId)) {
            throw new ReglaNegocioException(
                    "El pack seleccionado corresponde a otro profesional o prestación médica",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PACK_NO_COMPATIBLE"
            );
        }
        if (pack.getEstado() != EstadoPackPaciente.ACTIVO) {
            throw new RecursoNoDisponibleException("El pack seleccionado no se encuentra activo (" + pack.getEstado() + ")");
        }
        LocalDate hoy = LocalDate.now(clock);
        if (pack.getFechaVencimiento() != null && pack.getFechaVencimiento().isBefore(hoy)) {
            throw new RecursoNoDisponibleException("El pack seleccionado venció el " + pack.getFechaVencimiento());
        }
        if (pack.getSesionesConsumidas() >= pack.getCantidadSesionesTotal()) {
            throw new RecursoNoDisponibleException("El pack ya agotó sus " + pack.getCantidadSesionesTotal() + " sesiones disponibles");
        }
        return pack;
    }

    @Transactional(readOnly = true)
    public PackPaciente obtenerEntidadVerificandoAcceso(Long packId) {
        PackPaciente pack = packPacienteRepository.findWithDetailsById(packId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pack de paciente no encontrado con id: " + packId));

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            boolean esAdmin = hasRole(auth, "ROL_ADMIN");
            boolean esProfesional = hasRole(auth, "ROL_PROFESIONAL");
            boolean esPaciente = hasRole(auth, "ROL_PACIENTE");

            if (esProfesional && !esAdmin) {
                Long profId = resolverProfesionalIdAutenticado();
                if (!profId.equals(pack.getProfesionalId())) {
                    throw new AccessDeniedException("No tiene permisos para acceder a un pack perteneciente a otro profesional");
                }
            } else if (esPaciente && !esAdmin && auth.getPrincipal() instanceof Jwt jwt) {
                if (!pack.getPaciente().getKeycloakSub().equals(jwt.getSubject())) {
                    throw new AccessDeniedException("No tiene permisos para acceder a un pack perteneciente a otro paciente");
                }
            }
        }
        return pack;
    }

    public Long resolverProfesionalIdAutenticado() {
        ContactoProfesionalDTO miPerfil = catalogoClient.obtenerMiPerfilProfesional();
        if (miPerfil == null || miPerfil.getId() == null) {
            throw new RecursoNoEncontradoException("No se pudo identificar el perfil del profesional autenticado en catálogo");
        }
        return miPerfil.getId();
    }

    public String normalizarMedioPago(String raw) {
        return (raw != null && !raw.isBlank()) ? raw.trim().toUpperCase(Locale.ROOT) : MEDIO_EFECTIVO;
    }

    public String resolverComprobante(String rawComprobante, String medioPago) {
        if (rawComprobante != null && !rawComprobante.isBlank()) {
            String norm = rawComprobante.trim();
            if (pagoRepository.existsByComprobanteReferencia(norm)) {
                throw new ReglaNegocioException("El comprobante de referencia ya fue registrado previamente",
                        HttpStatus.CONFLICT, "COMPROBANTE_DUPLICADO");
            }
            return norm;
        }
        String prefijo = MEDIO_EFECTIVO.equalsIgnoreCase(medioPago)
                ? "EF"
                : (MEDIO_SALDO_FAVOR.equalsIgnoreCase(medioPago) ? "SF" : "PAY");
        return prefijo + "-" + LocalDate.now(clock).toString().replace("-", "") + "-"
                + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
    }

    public PackPacienteResponseDTO mapToDTO(PackPaciente pack) {
        ResumenEstadoFinanciero resumen = calcularResumenFinanciero(pack);
        List<CuotaPackResponseDTO> cuotasDto = pack.getCuotas().stream()
                .sorted(Comparator.comparingInt(CuotaPack::getNumeroCuota))
                .map(c -> CuotaPackResponseDTO.builder()
                        .id(c.getId())
                        .numeroCuota(c.getNumeroCuota())
                        .sesionReferencia(c.getSesionReferencia())
                        .montoEsperado(c.getMontoEsperado())
                        .montoPagado(c.getMontoPagado())
                        .saldoPendiente(c.getSaldoPendiente())
                        .estado(c.getEstado())
                        .fechaUltimoPago(c.getFechaUltimoPago())
                        .ultimoTurnoId(c.getUltimoTurnoId())
                        .build())
                .toList();

        BigDecimal precioListaTotal = pack.getPrecioListaUnitario()
                .multiply(BigDecimal.valueOf(pack.getCantidadSesionesTotal()))
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal ahorro = precioListaTotal.subtract(pack.getPrecioTotal()).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        String pacNombre = pack.getPaciente() != null
                ? (pack.getPaciente().getNombre() + " " + pack.getPaciente().getApellido()).trim()
                : null;

        return PackPacienteResponseDTO.builder()
                .id(pack.getId())
                .pacienteId(pack.getPaciente() != null ? pack.getPaciente().getId() : null)
                .pacienteNombreCompleto(pacNombre)
                .profesionalId(pack.getProfesionalId())
                .servicioId(pack.getServicioId())
                .packOfertaId(pack.getPackOfertaId())
                .nombrePack(pack.getNombrePack())
                .cantidadSesionesTotal(pack.getCantidadSesionesTotal())
                .sesionesConsumidas(pack.getSesionesConsumidas())
                .sesionesRestantes(Math.max(0, pack.getCantidadSesionesTotal() - pack.getSesionesConsumidas()))
                .sesionesEjecutadas(pack.getSesionesEjecutadas())
                .precioListaUnitario(pack.getPrecioListaUnitario())
                .precioTotal(pack.getPrecioTotal())
                .ahorroEstimado(ahorro)
                .cantidadCuotas(pack.getCantidadCuotas())
                .montoPagado(pack.getMontoPagado())
                .saldoPendiente(pack.getSaldoPendiente())
                .estado(pack.getEstado())
                .medioPagoPreferido(pack.getMedioPagoPreferido())
                .estadoFinanciero(resumen.estadoFinanciero)
                .saldoAtrasado(resumen.saldoAtrasado)
                .montoAdelantado(resumen.montoAdelantado)
                .cuotasPagadasCount(resumen.cuotasPagadasCount)
                .cuotaActualNumero(resumen.cuotaActualNumero)
                .ultimaCuotaPagadaNumero(resumen.ultimaCuotaPagadaNumero)
                .resumenCuotaActual(resumen.resumenCuotaActual)
                .fechaCompra(pack.getFechaCompra())
                .fechaVencimiento(pack.getFechaVencimiento())
                .cuotas(cuotasDto)
                .build();
    }

    public ResumenEstadoFinanciero calcularResumenFinanciero(PackPaciente pack) {
        List<CuotaPack> cuotasOrdenadas = pack.getCuotas().stream()
                .sorted(Comparator.comparingInt(CuotaPack::getNumeroCuota))
                .toList();

        int sesionesEjecutadas = pack.getSesionesEjecutadas() != null ? pack.getSesionesEjecutadas() : 0;
        BigDecimal montoPagado = pack.getMontoPagado() != null ? pack.getMontoPagado() : BigDecimal.ZERO;

        BigDecimal montoEsperadoHastaHoy = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        for (CuotaPack c : cuotasOrdenadas) {
            if (sesionesEjecutadas > 0 && c.getSesionReferencia() <= sesionesEjecutadas) {
                montoEsperadoHastaHoy = montoEsperadoHastaHoy.add(c.getMontoEsperado());
            }
        }

        EstadoFinancieroPack estadoFinanciero;
        BigDecimal saldoAtrasado = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal montoAdelantado = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        int cmp = montoPagado.compareTo(montoEsperadoHastaHoy);
        if (cmp < 0) {
            estadoFinanciero = EstadoFinancieroPack.ATRASADO;
            saldoAtrasado = montoEsperadoHastaHoy.subtract(montoPagado).setScale(2, RoundingMode.HALF_UP);
        } else if (cmp > 0) {
            estadoFinanciero = EstadoFinancieroPack.ADELANTADO;
            montoAdelantado = montoPagado.subtract(montoEsperadoHastaHoy).setScale(2, RoundingMode.HALF_UP);
        } else {
            estadoFinanciero = EstadoFinancieroPack.AL_DIA;
        }

        int totalCuotas = pack.getCantidadCuotas();
        int cuotasPagadasCount = (int) cuotasOrdenadas.stream()
                .filter(c -> c.getEstado() == EstadoCuotaPack.PAGADA)
                .count();

        int ultimaCuotaPagada = cuotasOrdenadas.stream()
                .filter(c -> c.getMontoPagado() != null && c.getMontoPagado().compareTo(BigDecimal.ZERO) > 0)
                .mapToInt(CuotaPack::getNumeroCuota)
                .max()
                .orElse(0);

        CuotaPack cuotaActual = cuotasOrdenadas.stream()
                .filter(c -> c.getEstado() != EstadoCuotaPack.PAGADA)
                .findFirst()
                .orElse(null);

        int cuotaActualNumero = cuotaActual != null ? cuotaActual.getNumeroCuota() : totalCuotas;
        String resumenTexto;
        if (cuotaActual == null) {
            resumenTexto = String.format("%d de %d cuotas pagadas", totalCuotas, totalCuotas);
        } else if (cuotaActual.getEstado() == EstadoCuotaPack.PARCIAL) {
            resumenTexto = String.format("Cuota %d de %d (Parcial · faltan $%s)",
                    cuotaActual.getNumeroCuota(), totalCuotas, cuotaActual.getSaldoPendiente());
        } else if (estadoFinanciero == EstadoFinancieroPack.ADELANTADO) {
            resumenTexto = String.format("Cuota %d de %d (Al día · Adelantado)",
                    cuotaActual.getNumeroCuota(), totalCuotas);
        } else if (estadoFinanciero == EstadoFinancieroPack.ATRASADO) {
            resumenTexto = String.format("Cuota %d de %d (Atrasado · $%s)",
                    cuotaActual.getNumeroCuota(), totalCuotas, saldoAtrasado);
        } else {
            resumenTexto = String.format("Cuota %d de %d (Pendiente)", cuotaActual.getNumeroCuota(), totalCuotas);
        }

        return new ResumenEstadoFinanciero(
                estadoFinanciero, saldoAtrasado, montoAdelantado,
                cuotasPagadasCount, cuotaActualNumero, ultimaCuotaPagada, resumenTexto
        );
    }

    public PagoResponseDTO mapPagoToDTO(Pago pago,
                                        BigDecimal montoAplicado,
                                        EstadoTurno estadoTurnoActual,
                                        BigDecimal saldoPendienteTurno,
                                        BigDecimal saldoPendientePack,
                                        BigDecimal saldoFavorActual,
                                        EstadoFinancieroPack estadoFinancieroPack,
                                        String resumenCuotaActual) {
        List<ImputacionCuotaDTO> imputacionesDto = pago.getImputaciones() != null
                ? pago.getImputaciones().stream()
                .map(imp -> ImputacionCuotaDTO.builder()
                        .cuotaPackId(imp.getCuotaPack().getId())
                        .numeroCuota(imp.getCuotaPack().getNumeroCuota())
                        .montoImputado(imp.getMontoImputado())
                        .turnoId(imp.getTurno() != null ? imp.getTurno().getId() : null)
                        .estadoCuotaResultante(imp.getCuotaPack().getEstado())
                        .build())
                .toList()
                : List.of();

        BigDecimal excedente = pago.getExcedenteSaldoFavor() != null ? pago.getExcedenteSaldoFavor() : BigDecimal.ZERO;
        BigDecimal aplicado = montoAplicado != null
                ? montoAplicado
                : pago.getMonto().subtract(excedente).max(BigDecimal.ZERO);

        return PagoResponseDTO.builder()
                .id(pago.getId())
                .turnoId(pago.getTurno() != null ? pago.getTurno().getId() : null)
                .packPacienteId(pago.getPackPaciente() != null ? pago.getPackPaciente().getId() : null)
                .pacienteId(pago.getPaciente() != null ? pago.getPaciente().getId() : null)
                .profesionalId(pago.getProfesionalId())
                .tipoPago(pago.getTipoPago() != null ? pago.getTipoPago() : TipoPago.TURNO)
                .comprobanteReferencia(pago.getComprobanteReferencia())
                .medioPago(pago.getMedioPago())
                .monto(pago.getMonto())
                .montoAplicado(aplicado)
                .excedenteSaldoFavor(excedente)
                .estadoPago(pago.getEstadoPago())
                .fechaPago(pago.getFechaPago())
                .estadoTurnoActual(estadoTurnoActual)
                .saldoPendienteTurno(saldoPendienteTurno)
                .saldoPendientePack(saldoPendientePack)
                .saldoFavorActual(saldoFavorActual)
                .estadoFinancieroPack(estadoFinancieroPack)
                .resumenCuotaActual(resumenCuotaActual)
                .observaciones(pago.getObservaciones())
                .imputaciones(imputacionesDto)
                .build();
    }

    private void generarPlanCuotas(PackPaciente pack, int totalSesiones, int cuotas, BigDecimal precioTotal) {
        BigDecimal montoBase = precioTotal.divide(BigDecimal.valueOf(cuotas), 2, RoundingMode.DOWN);
        BigDecimal acumulado = BigDecimal.ZERO;

        for (int k = 1; k <= cuotas; k++) {
            BigDecimal montoCuota = (k == cuotas)
                    ? precioTotal.subtract(acumulado).setScale(2, RoundingMode.HALF_UP)
                    : montoBase;
            acumulado = acumulado.add(montoCuota);

            int sesionRef = ((k - 1) * totalSesiones) / cuotas + 1;
            CuotaPack cuota = CuotaPack.builder()
                    .packPaciente(pack)
                    .numeroCuota(k)
                    .sesionReferencia(sesionRef)
                    .montoEsperado(montoCuota)
                    .montoPagado(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                    .saldoPendiente(montoCuota)
                    .estado(EstadoCuotaPack.PENDIENTE)
                    .build();
            pack.getCuotas().add(cuota);
        }
    }

    private void imputarMontoEnCuotas(PackPaciente pack,
                                      Pago pago,
                                      BigDecimal montoAplicado,
                                      Integer cuotaNumeroPrioritaria,
                                      Turno turnoRef,
                                      LocalDateTime ahora) {
        List<CuotaPack> ordenadas = new ArrayList<>(pack.getCuotas());
        ordenadas.sort(Comparator.comparingInt(CuotaPack::getNumeroCuota));

        if (cuotaNumeroPrioritaria != null) {
            ordenadas.sort((a, b) -> {
                boolean aMatch = cuotaNumeroPrioritaria.equals(a.getNumeroCuota());
                boolean bMatch = cuotaNumeroPrioritaria.equals(b.getNumeroCuota());
                if (aMatch != bMatch) return aMatch ? -1 : 1;
                return Integer.compare(a.getNumeroCuota(), b.getNumeroCuota());
            });
        }

        BigDecimal restante = montoAplicado;
        for (CuotaPack cuota : ordenadas) {
            if (restante.compareTo(BigDecimal.ZERO) <= 0) {
                break;
            }
            if (cuota.getSaldoPendiente() == null || cuota.getSaldoPendiente().compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            BigDecimal abono = restante.min(cuota.getSaldoPendiente()).setScale(2, RoundingMode.HALF_UP);
            cuota.setMontoPagado(cuota.getMontoPagado().add(abono).setScale(2, RoundingMode.HALF_UP));
            cuota.setSaldoPendiente(cuota.getSaldoPendiente().subtract(abono).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
            cuota.setEstado(cuota.getSaldoPendiente().compareTo(BigDecimal.ZERO) == 0
                    ? EstadoCuotaPack.PAGADA
                    : EstadoCuotaPack.PARCIAL);
            cuota.setFechaUltimoPago(ahora);
            if (turnoRef != null) {
                cuota.setUltimoTurnoId(turnoRef.getId());
            }

            ImputacionPagoCuota imputacion = ImputacionPagoCuota.builder()
                    .pago(pago)
                    .cuotaPack(cuota)
                    .montoImputado(abono)
                    .turno(turnoRef)
                    .build();
            pago.getImputaciones().add(imputacion);
            restante = restante.subtract(abono);
        }
    }

    public void actualizarEstadoPackSegunUsoYSaldo(PackPaciente pack) {
        if (pack.getEstado() == EstadoPackPaciente.CANCELADO) {
            return;
        }
        boolean todasEjecutadas = pack.getSesionesEjecutadas() >= pack.getCantidadSesionesTotal();
        boolean saldado = pack.getSaldoPendiente().compareTo(BigDecimal.ZERO) == 0;
        if (todasEjecutadas && saldado) {
            pack.setEstado(EstadoPackPaciente.COMPLETADO);
        } else if (pack.getEstado() == EstadoPackPaciente.COMPLETADO && (!todasEjecutadas || !saldado)) {
            pack.setEstado(EstadoPackPaciente.ACTIVO);
        }
    }

    private String normalizarObservaciones(String raw) {
        return (raw != null && !raw.isBlank()) ? raw.trim() : null;
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals(role));
    }

    public record ResumenEstadoFinanciero(
            EstadoFinancieroPack estadoFinanciero,
            BigDecimal saldoAtrasado,
            BigDecimal montoAdelantado,
            int cuotasPagadasCount,
            int cuotaActualNumero,
            int ultimaCuotaPagadaNumero,
            String resumenCuotaActual
    ) {}
}
