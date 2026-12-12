package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;
import utn.frc.backend.mediturnos.common.enums.EstadoPago;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.*;
import utn.frc.backend.mediturnos.reservas.entity.*;
import utn.frc.backend.mediturnos.reservas.repository.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class CuentaCorrienteService {

    private final PacienteRepository pacienteRepository;
    private final TurnoRepository turnoRepository;
    private final PagoRepository pagoRepository;
    private final PackPacienteRepository packPacienteRepository;
    private final PacienteCategoriaRepository pacienteCategoriaRepository;
    private final SaldoFavorRepository saldoFavorRepository;
    private final CategoriaClienteService categoriaClienteService;
    private final PackPacienteService packPacienteService;
    private final SaldoFavorService saldoFavorService;
    private final PacienteService pacienteService;
    private final TurnoService turnoService;
    private final CatalogoClient catalogoClient;

    @Transactional
    public List<CuentaCorrienteClienteDTO> listarCuentasCorrientesProfesional(Long profesionalIdSolicitado) {
        Long profId = resolverProfesionalParaConsulta(profesionalIdSolicitado);
        categoriaClienteService.asegurarPresetsIniciales(profId);

        List<Turno> turnosProf = turnoRepository.findByProfesionalIdOrderByFechaDescHoraInicioDesc(profId);
        List<PackPaciente> packsProf = packPacienteRepository.findByProfesionalIdOrderByFechaCompraDesc(profId);
        List<Pago> pagosProf = pagoRepository.findByProfesionalIdOrderByFechaPagoDesc(profId);
        List<PacienteCategoriaProfesional> catsProf = pacienteCategoriaRepository.findByProfesionalId(profId);
        List<SaldoFavorPacienteProfesional> saldosProf = saldoFavorRepository.findByProfesionalId(profId);

        Map<Long, Paciente> pacientesMap = new LinkedHashMap<>();
        turnosProf.forEach(t -> pacientesMap.putIfAbsent(t.getPaciente().getId(), t.getPaciente()));
        packsProf.forEach(p -> pacientesMap.putIfAbsent(p.getPaciente().getId(), p.getPaciente()));
        catsProf.forEach(c -> pacientesMap.putIfAbsent(c.getPaciente().getId(), c.getPaciente()));
        saldosProf.forEach(s -> {
            if (s.getSaldoFavor().compareTo(BigDecimal.ZERO) > 0) {
                pacientesMap.putIfAbsent(s.getPaciente().getId(), s.getPaciente());
            }
        });
        // Incluir pacientes activos registrados para poder categorizarlos o asignarles packs fácilmente
        pacienteRepository.findAllByOrderByApellidoAscNombreAsc().stream()
                .filter(p -> Boolean.TRUE.equals(p.getActivo()))
                .forEach(p -> pacientesMap.putIfAbsent(p.getId(), p));

        String profNombre = obtenerNombreProfesionalResiliente(profId, new HashMap<>());

        return pacientesMap.values().stream()
                .map(pac -> construirCuentaCliente(
                        pac,
                        profId,
                        profNombre,
                        turnosProf.stream().filter(t -> t.getPaciente().getId().equals(pac.getId())).toList(),
                        packsProf.stream().filter(p -> p.getPaciente().getId().equals(pac.getId())).toList(),
                        pagosProf.stream().filter(p -> p.getPaciente().getId().equals(pac.getId())).toList()
                ))
                .sorted(Comparator
                        .comparingInt((CuentaCorrienteClienteDTO c) -> c.getEstadoCuenta() == EstadoFinancieroPack.ATRASADO ? 0 : 1)
                        .thenComparing(CuentaCorrienteClienteDTO::getSaldoPendienteTotal, Comparator.reverseOrder())
                        .thenComparing(CuentaCorrienteClienteDTO::getPacienteNombreCompleto, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional
    public MiCuentaPacienteDTO obtenerMiCuentaPaciente() {
        Paciente paciente = pacienteService.obtenerEntidadAutenticada();
        Long pacId = paciente.getId();

        List<Turno> misTurnos = turnoRepository.findByPacienteIdOrderByFechaDescHoraInicioDesc(pacId);
        List<PackPaciente> misPacks = packPacienteRepository.findByPacienteIdOrderByFechaCompraDesc(pacId);
        List<Pago> misPagos = pagoRepository.findByPacienteIdOrderByFechaPagoDesc(pacId);
        List<PacienteCategoriaProfesional> misCats = pacienteCategoriaRepository.findByPacienteId(pacId);
        List<SaldoFavorPacienteProfesional> misSaldos = saldoFavorRepository.findByPacienteId(pacId);

        Set<Long> profesionalIds = new LinkedHashSet<>();
        misPacks.forEach(p -> profesionalIds.add(p.getProfesionalId()));
        misTurnos.forEach(t -> profesionalIds.add(t.getProfesionalId()));
        misCats.forEach(c -> profesionalIds.add(c.getProfesionalId()));
        misSaldos.forEach(s -> {
            if (s.getSaldoFavor().compareTo(BigDecimal.ZERO) > 0) {
                profesionalIds.add(s.getProfesionalId());
            }
        });

        Map<Long, String> nombresProfCache = new HashMap<>();
        List<CuentaCorrienteClienteDTO> cuentasPorProf = new ArrayList<>();

        for (Long profId : profesionalIds) {
            categoriaClienteService.asegurarPresetsIniciales(profId);
            String profNombre = obtenerNombreProfesionalResiliente(profId, nombresProfCache);
            CuentaCorrienteClienteDTO dto = construirCuentaCliente(
                    paciente,
                    profId,
                    profNombre,
                    misTurnos.stream().filter(t -> t.getProfesionalId().equals(profId)).toList(),
                    misPacks.stream().filter(p -> p.getProfesionalId().equals(profId)).toList(),
                    misPagos.stream().filter(p -> p.getProfesionalId().equals(profId)).toList()
            );
            cuentasPorProf.add(dto);
        }

        cuentasPorProf.sort(Comparator
                .comparingInt((CuentaCorrienteClienteDTO c) -> c.getEstadoCuenta() == EstadoFinancieroPack.ATRASADO ? 0 : 1)
                .thenComparing(CuentaCorrienteClienteDTO::getProfesionalNombreCompleto, String.CASE_INSENSITIVE_ORDER));

        BigDecimal totalPendiente = cuentasPorProf.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoPendienteTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalAtrasado = cuentasPorProf.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoAtrasado)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalFavor = cuentasPorProf.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoFavor)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);

        List<PagoResponseDTO> pagosRecientes = misPagos.stream()
                .limit(20)
                .map(p -> mapPagoResumen(p, totalFavor))
                .toList();

        return MiCuentaPacienteDTO.builder()
                .pacienteId(pacId)
                .pacienteNombreCompleto((paciente.getNombre() + " " + paciente.getApellido()).trim())
                .saldoPendienteTotalGeneral(totalPendiente)
                .saldoAtrasadoTotalGeneral(totalAtrasado)
                .saldoFavorTotalGeneral(totalFavor)
                .cuentasPorProfesional(cuentasPorProf)
                .pagosRecientes(pagosRecientes)
                .build();
    }

    @Transactional
    public ResumenFinancieroProfesionalDTO obtenerResumenFinanciero(Long profesionalIdSolicitado,
                                                                    LocalDate desde,
                                                                    LocalDate hasta) {
        Long profId = resolverProfesionalParaConsulta(profesionalIdSolicitado);

        List<CuentaCorrienteClienteDTO> cuentas = listarCuentasCorrientesProfesional(profId);
        List<Pago> pagos = pagoRepository.findByProfesionalIdOrderByFechaPagoDesc(profId).stream()
                .filter(p -> p.getEstadoPago() == EstadoPago.APROBADO)
                .filter(p -> dentroDeRango(p.getFechaPago() != null ? p.getFechaPago().toLocalDate() : null, desde, hasta))
                .toList();

        List<Turno> turnos = turnoRepository.findByProfesionalIdOrderByFechaDescHoraInicioDesc(profId).stream()
                .filter(t -> dentroDeRango(t.getFecha(), desde, hasta))
                .toList();

        List<PackPaciente> packs = packPacienteRepository.findByProfesionalIdOrderByFechaCompraDesc(profId).stream()
                .filter(p -> dentroDeRango(p.getFechaCompra() != null ? p.getFechaCompra().toLocalDate() : null, desde, hasta))
                .toList();

        BigDecimal totalCobrado = pagos.stream()
                .filter(p -> !PackPacienteService.MEDIO_SALDO_FAVOR.equalsIgnoreCase(p.getMedioPago()))
                .map(Pago::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalEfectivo = pagos.stream()
                .filter(p -> PackPacienteService.MEDIO_EFECTIVO.equalsIgnoreCase(p.getMedioPago()))
                .map(Pago::getMonto)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalOtros = totalCobrado.subtract(totalEfectivo).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        BigDecimal saldoPendienteTurnos = cuentas.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoPendienteTurnos)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal saldoPendientePacks = cuentas.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoPendientePacks)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal saldoPendienteTotal = saldoPendienteTurnos.add(saldoPendientePacks).setScale(2, RoundingMode.HALF_UP);
        BigDecimal saldoAtrasadoTotal = cuentas.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoAtrasado)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal saldoFavorClientes = cuentas.stream()
                .map(CuentaCorrienteClienteDTO::getSaldoFavor)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalBonificadoCategorias = turnos.stream()
                .filter(t -> t.getPackPaciente() == null)
                .filter(t -> t.getEstado() == EstadoTurno.CONFIRMADO || t.getEstado() == EstadoTurno.ATENDIDO || t.getEstado() == EstadoTurno.RESERVADO)
                .map(t -> {
                    BigDecimal lista = t.getPrecioLista() != null ? t.getPrecioLista() : BigDecimal.ZERO;
                    BigDecimal acordado = t.getCostoAcordado() != null ? t.getCostoAcordado() : BigDecimal.ZERO;
                    return lista.subtract(acordado).max(BigDecimal.ZERO);
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalAhorroPacks = packs.stream()
                .filter(p -> p.getEstado() != EstadoPackPaciente.CANCELADO)
                .map(p -> {
                    BigDecimal listaTotal = p.getPrecioListaUnitario()
                            .multiply(BigDecimal.valueOf(p.getCantidadSesionesTotal()));
                    return listaTotal.subtract(p.getPrecioTotal()).max(BigDecimal.ZERO);
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        int sueltosAtendidos = (int) turnos.stream()
                .filter(t -> t.getEstado() == EstadoTurno.ATENDIDO && t.getPackPaciente() == null)
                .count();
        int packAtendidas = (int) turnos.stream()
                .filter(t -> t.getEstado() == EstadoTurno.ATENDIDO && t.getPackPaciente() != null)
                .count();
        int packsActivos = (int) packPacienteRepository.findByProfesionalIdOrderByFechaCompraDesc(profId).stream()
                .filter(p -> p.getEstado() == EstadoPackPaciente.ACTIVO)
                .count();

        int atrasados = (int) cuentas.stream().filter(c -> c.getEstadoCuenta() == EstadoFinancieroPack.ATRASADO).count();
        int adelantados = (int) cuentas.stream().filter(c -> c.getEstadoCuenta() == EstadoFinancieroPack.ADELANTADO).count();
        int alDia = (int) cuentas.stream().filter(c -> c.getEstadoCuenta() == EstadoFinancieroPack.AL_DIA).count();

        List<PagoResponseDTO> movimientosRecientes = pagos.stream()
                .limit(20)
                .map(p -> mapPagoResumen(p, saldoFavorService.obtenerSaldo(p.getPaciente().getId(), profId)))
                .toList();

        return ResumenFinancieroProfesionalDTO.builder()
                .profesionalId(profId)
                .totalCobrado(totalCobrado)
                .totalCobradoEfectivo(totalEfectivo)
                .totalCobradoOtrosMedios(totalOtros)
                .saldoPendienteTurnos(saldoPendienteTurnos)
                .saldoPendientePacks(saldoPendientePacks)
                .saldoPendienteTotal(saldoPendienteTotal)
                .saldoAtrasadoTotal(saldoAtrasadoTotal)
                .saldoFavorVigenteClientes(saldoFavorClientes)
                .totalBonificadoCategorias(totalBonificadoCategorias)
                .totalAhorroPacks(totalAhorroPacks)
                .sesionesAtendidas(sueltosAtendidos + packAtendidas)
                .turnosSueltosAtendidos(sueltosAtendidos)
                .sesionesPackAtendidas(packAtendidas)
                .packsActivos(packsActivos)
                .pacientesAtrasados(atrasados)
                .pacientesAlDia(alDia)
                .pacientesAdelantados(adelantados)
                .movimientosRecientes(movimientosRecientes)
                .build();
    }

    private CuentaCorrienteClienteDTO construirCuentaCliente(Paciente pac,
                                                             Long profId,
                                                             String profNombre,
                                                             List<Turno> turnos,
                                                             List<PackPaciente> packs,
                                                             List<Pago> pagos) {
        CategoriaClienteService.TarifaCalculada catInfo =
                categoriaClienteService.resolverTarifaEfectiva(pac.getId(), profId, BigDecimal.ZERO);

        BigDecimal saldoFavor = saldoFavorService.obtenerSaldo(pac.getId(), profId);

        List<TurnoResponseDTO> turnosConSaldo = turnos.stream()
                .filter(t -> t.getPackPaciente() == null)
                .filter(t -> t.getEstado() == EstadoTurno.RESERVADO
                        || t.getEstado() == EstadoTurno.CONFIRMADO
                        || t.getEstado() == EstadoTurno.ATENDIDO)
                .map(turnoService::mapToDTO)
                .filter(t -> t.getSaldoPendiente() != null && t.getSaldoPendiente().compareTo(BigDecimal.ZERO) > 0)
                .toList();

        BigDecimal saldoPendienteTurnos = turnosConSaldo.stream()
                .map(TurnoResponseDTO::getSaldoPendiente)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal saldoAtrasadoTurnos = turnosConSaldo.stream()
                .filter(t -> t.getEstado() == EstadoTurno.ATENDIDO)
                .map(TurnoResponseDTO::getSaldoPendiente)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        List<PackPacienteResponseDTO> packsDto = packs.stream()
                .map(packPacienteService::mapToDTO)
                .toList();

        BigDecimal saldoPendientePacks = packsDto.stream()
                .filter(p -> p.getEstado() != EstadoPackPaciente.CANCELADO)
                .map(PackPacienteResponseDTO::getSaldoPendiente)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal saldoAtrasadoPacks = packsDto.stream()
                .filter(p -> p.getEstado() != EstadoPackPaciente.CANCELADO)
                .map(PackPacienteResponseDTO::getSaldoAtrasado)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal saldoAtrasado = saldoAtrasadoTurnos.add(saldoAtrasadoPacks).setScale(2, RoundingMode.HALF_UP);
        BigDecimal saldoPendienteTotal = saldoPendienteTurnos.add(saldoPendientePacks).setScale(2, RoundingMode.HALF_UP);

        boolean algunPackAdelantado = packsDto.stream()
                .filter(p -> p.getEstado() != EstadoPackPaciente.CANCELADO)
                .anyMatch(p -> p.getEstadoFinanciero() == EstadoFinancieroPack.ADELANTADO);

        EstadoFinancieroPack estadoCuenta;
        if (saldoAtrasado.compareTo(BigDecimal.ZERO) > 0) {
            estadoCuenta = EstadoFinancieroPack.ATRASADO;
        } else if (algunPackAdelantado || saldoFavor.compareTo(BigDecimal.ZERO) > 0) {
            estadoCuenta = EstadoFinancieroPack.ADELANTADO;
        } else {
            estadoCuenta = EstadoFinancieroPack.AL_DIA;
        }

        List<PagoResponseDTO> pagosRecientes = pagos.stream()
                .limit(10)
                .map(p -> mapPagoResumen(p, saldoFavor))
                .toList();

        return CuentaCorrienteClienteDTO.builder()
                .pacienteId(pac.getId())
                .pacienteNombreCompleto((pac.getNombre() + " " + pac.getApellido()).trim())
                .dni(pac.getDni())
                .email(pac.getEmail())
                .telefonoWhatsapp(pac.getTelefonoWhatsapp())
                .profesionalId(profId)
                .profesionalNombreCompleto(profNombre)
                .categoriaId(catInfo.categoriaId())
                .categoriaNombre(catInfo.categoriaNombre())
                .porcentajeDescuento(catInfo.porcentajeDescuento())
                .saldoFavor(saldoFavor)
                .saldoPendienteTurnos(saldoPendienteTurnos)
                .saldoPendientePacks(saldoPendientePacks)
                .saldoPendienteTotal(saldoPendienteTotal)
                .saldoAtrasado(saldoAtrasado)
                .estadoCuenta(estadoCuenta)
                .turnosConSaldo(turnosConSaldo)
                .packs(packsDto)
                .pagosRecientes(pagosRecientes)
                .build();
    }

    private PagoResponseDTO mapPagoResumen(Pago p, BigDecimal saldoFavorActual) {
        return packPacienteService.mapPagoToDTO(
                p,
                null,
                p.getTurno() != null ? p.getTurno().getEstado() : null,
                p.getTurno() != null ? p.getTurno().getSaldoPendiente() : null,
                p.getPackPaciente() != null ? p.getPackPaciente().getSaldoPendiente() : null,
                saldoFavorActual,
                null,
                null
        );
    }

    private Long resolverProfesionalParaConsulta(Long profesionalIdSolicitado) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = hasRole(auth, "ROL_ADMIN");
        boolean esProfesional = hasRole(auth, "ROL_PROFESIONAL");

        if (esProfesional && !esAdmin) {
            Long miProfId = packPacienteService.resolverProfesionalIdAutenticado();
            if (profesionalIdSolicitado != null && !profesionalIdSolicitado.equals(miProfId)) {
                throw new AccessDeniedException("Un profesional solo puede consultar las cuentas corrientes de sus propios pacientes");
            }
            return miProfId;
        }

        if (profesionalIdSolicitado == null) {
            throw new ReglaNegocioException("Debe indicar el profesionalId", HttpStatus.BAD_REQUEST, "PROFESIONAL_REQUERIDO");
        }
        return profesionalIdSolicitado;
    }

    private String obtenerNombreProfesionalResiliente(Long profesionalId, Map<Long, String> cache) {
        if (cache.containsKey(profesionalId)) {
            return cache.get(profesionalId);
        }
        String nombre = "Profesional #" + profesionalId;
        try {
            ContactoProfesionalDTO contacto = catalogoClient.obtenerContactoProfesional(profesionalId);
            if (contacto != null && !contacto.getNombreCompleto().isBlank()) {
                nombre = contacto.getNombreCompleto();
            }
        } catch (Exception ex) {
            log.warn("No se pudo resolver el nombre del profesional id={}: {}", profesionalId, ex.getMessage());
        }
        cache.put(profesionalId, nombre);
        return nombre;
    }

    private boolean dentroDeRango(LocalDate fecha, LocalDate desde, LocalDate hasta) {
        if (fecha == null) {
            return true;
        }
        if (desde != null && fecha.isBefore(desde)) {
            return false;
        }
        if (hasta != null && fecha.isAfter(hasta)) {
            return false;
        }
        return true;
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals(role));
    }
}
