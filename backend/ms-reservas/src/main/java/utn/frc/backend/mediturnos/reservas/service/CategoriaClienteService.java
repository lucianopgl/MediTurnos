package utn.frc.backend.mediturnos.reservas.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.client.CatalogoClient;
import utn.frc.backend.mediturnos.reservas.dto.*;
import utn.frc.backend.mediturnos.reservas.entity.CategoriaClienteProfesional;
import utn.frc.backend.mediturnos.reservas.entity.Paciente;
import utn.frc.backend.mediturnos.reservas.entity.PacienteCategoriaProfesional;
import utn.frc.backend.mediturnos.reservas.repository.CategoriaClienteRepository;
import utn.frc.backend.mediturnos.reservas.repository.PacienteCategoriaRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class CategoriaClienteService {

    private static final BigDecimal CIEN = new BigDecimal("100.00");

    private final CategoriaClienteRepository categoriaClienteRepository;
    private final PacienteCategoriaRepository pacienteCategoriaRepository;
    private final PacienteService pacienteService;
    private final SaldoFavorService saldoFavorService;
    private final PackPacienteService packPacienteService;
    private final CatalogoClient catalogoClient;

    @Transactional
    public List<CategoriaClienteResponseDTO> listarCategoriasProfesional(Long profesionalIdSolicitado) {
        Long profId = resolverProfesionalParaConsulta(profesionalIdSolicitado);
        asegurarPresetsIniciales(profId);
        return categoriaClienteRepository.findByProfesionalIdOrderByIdAsc(profId)
                .stream()
                .map(this::mapToDTO)
                .toList();
    }

    @Transactional
    public CategoriaClienteResponseDTO crearCategoria(CategoriaClienteRequestDTO request) {
        Long profId = resolverProfesionalParaEscritura(request.getProfesionalId());
        asegurarPresetsIniciales(profId);

        String nombreNorm = request.getNombre().trim();
        if (categoriaClienteRepository.existsByProfesionalIdAndNombreIgnoreCase(profId, nombreNorm)) {
            throw new RecursoNoDisponibleException("Ya existe una categoría con el nombre '" + nombreNorm + "' para este profesional");
        }

        boolean esDefault = Boolean.TRUE.equals(request.getEsPorDefecto());
        if (esDefault) {
            limpiarDefaultPrevio(profId);
        }

        CategoriaClienteProfesional cat = CategoriaClienteProfesional.builder()
                .profesionalId(profId)
                .nombre(nombreNorm)
                .porcentajeDescuento(request.getPorcentajeDescuento().setScale(2, RoundingMode.HALF_UP))
                .esPorDefecto(esDefault)
                .activo(request.getActivo() != null ? request.getActivo() : true)
                .build();

        CategoriaClienteProfesional guardada = categoriaClienteRepository.save(cat);
        log.info("Categoría cliente creada id={} para profesionalId={}: {} ({}%)",
                guardada.getId(), profId, guardada.getNombre(), guardada.getPorcentajeDescuento());
        return mapToDTO(guardada);
    }

    @Transactional
    public CategoriaClienteResponseDTO actualizarCategoria(Long id, CategoriaClienteRequestDTO request) {
        CategoriaClienteProfesional cat = buscarEntidadVerificandoPropiedad(id);
        String nombreNorm = request.getNombre().trim();

        if (categoriaClienteRepository.existsByProfesionalIdAndNombreIgnoreCaseAndIdNot(cat.getProfesionalId(), nombreNorm, id)) {
            throw new RecursoNoDisponibleException("Ya existe otra categoría con el nombre '" + nombreNorm + "'");
        }

        boolean esDefault = request.getEsPorDefecto() != null ? request.getEsPorDefecto() : Boolean.TRUE.equals(cat.getEsPorDefecto());
        if (Boolean.TRUE.equals(cat.getEsPorDefecto()) && !esDefault) {
            throw new ReglaNegocioException("Debe existir una categoría por defecto; marque otra como defecto en lugar de desmarcarla",
                    HttpStatus.UNPROCESSABLE_ENTITY, "CATEGORIA_DEFAULT_REQUERIDA");
        }
        if (esDefault && Boolean.FALSE.equals(cat.getEsPorDefecto())) {
            limpiarDefaultPrevio(cat.getProfesionalId());
        }

        cat.setNombre(nombreNorm);
        cat.setPorcentajeDescuento(request.getPorcentajeDescuento().setScale(2, RoundingMode.HALF_UP));
        cat.setEsPorDefecto(esDefault);
        if (request.getActivo() != null) {
            if (esDefault && Boolean.FALSE.equals(request.getActivo())) {
                throw new ReglaNegocioException("La categoría por defecto debe permanecer activa",
                        HttpStatus.UNPROCESSABLE_ENTITY, "CATEGORIA_DEFAULT_ACTIVA");
            }
            cat.setActivo(request.getActivo());
        }

        return mapToDTO(categoriaClienteRepository.save(cat));
    }

    @Transactional
    public void eliminarCategoria(Long id) {
        CategoriaClienteProfesional cat = buscarEntidadVerificandoPropiedad(id);
        if (Boolean.TRUE.equals(cat.getEsPorDefecto())) {
            throw new ReglaNegocioException("No se puede eliminar la categoría por defecto del profesional",
                    HttpStatus.UNPROCESSABLE_ENTITY, "CATEGORIA_DEFAULT_PROTEGIDA");
        }
        long asignados = pacienteCategoriaRepository.countByCategoriaId(id);
        if (asignados > 0) {
            throw new RecursoNoDisponibleException(
                    "Hay " + asignados + " cliente(s) asignados a esta categoría; reasignelos antes de eliminarla");
        }
        categoriaClienteRepository.delete(cat);
    }

    @Transactional
    public AsignacionCategoriaDTO asignarCategoriaAPaciente(Long pacienteId, AsignarCategoriaPacienteRequestDTO request) {
        Long profId = resolverProfesionalParaEscritura(request.getProfesionalId());
        Paciente paciente = pacienteService.obtenerEntidadPorId(pacienteId);

        CategoriaClienteProfesional categoria = categoriaClienteRepository.findById(request.getCategoriaId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoría de cliente no encontrada con id: " + request.getCategoriaId()));

        if (!categoria.getProfesionalId().equals(profId)) {
            throw new AccessDeniedException("La categoría seleccionada no pertenece a este profesional");
        }
        if (Boolean.FALSE.equals(categoria.getActivo())) {
            throw new RecursoNoDisponibleException("No se puede asignar una categoría inactiva");
        }

        PacienteCategoriaProfesional asignacion = pacienteCategoriaRepository
                .findByPacienteIdAndProfesionalId(pacienteId, profId)
                .orElseGet(() -> PacienteCategoriaProfesional.builder()
                        .paciente(paciente)
                        .profesionalId(profId)
                        .build());

        asignacion.setCategoria(categoria);
        asignacion.setObservaciones(request.getObservaciones() != null && !request.getObservaciones().isBlank()
                ? request.getObservaciones().trim()
                : null);

        PacienteCategoriaProfesional guardada = pacienteCategoriaRepository.save(asignacion);
        log.info("Categoría '{}' ({}%) asignada a pacienteId={} con profesionalId={}",
                categoria.getNombre(), categoria.getPorcentajeDescuento(), pacienteId, profId);
        return new AsignacionCategoriaDTO(pacienteId, profId, categoria.getId(), categoria.getNombre(), categoria.getPorcentajeDescuento(), guardada.getObservaciones());
    }

    @Transactional
    public TarifaCalculada resolverTarifaEfectiva(Long pacienteId, Long profesionalId, BigDecimal precioListaRaw) {
        asegurarPresetsIniciales(profesionalId);

        CategoriaClienteProfesional categoria = pacienteCategoriaRepository
                .findByPacienteIdAndProfesionalId(pacienteId, profesionalId)
                .map(PacienteCategoriaProfesional::getCategoria)
                .filter(c -> Boolean.TRUE.equals(c.getActivo()))
                .orElseGet(() -> obtenerCategoriaPorDefecto(profesionalId));

        BigDecimal precioLista = precioListaRaw != null
                ? precioListaRaw.setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal porcentaje = categoria != null && categoria.getPorcentajeDescuento() != null
                ? categoria.getPorcentajeDescuento()
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        BigDecimal descuento = precioLista.multiply(porcentaje)
                .divide(CIEN, 2, RoundingMode.HALF_UP);
        BigDecimal precioFinal = precioLista.subtract(descuento).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        return new TarifaCalculada(
                categoria != null ? categoria.getId() : null,
                categoria != null ? categoria.getNombre() : "Esporádico",
                porcentaje,
                precioLista,
                descuento,
                precioFinal
        );
    }

    @Transactional
    public TarifaPacienteDTO obtenerTarifaPreview(Long pacienteId, Long profesionalId, Long servicioId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Long pacienteTargetId = pacienteId;
        if (hasRole(auth, "ROL_PACIENTE") && !hasRole(auth, "ROL_ADMIN") && !hasRole(auth, "ROL_PROFESIONAL")) {
            Long miPacId = pacienteService.obtenerEntidadAutenticada().getId();
            if (pacienteId != null && !pacienteId.equals(miPacId)) {
                throw new AccessDeniedException("Un paciente solo puede consultar sus propias tarifas y packs");
            }
            pacienteTargetId = miPacId;
        } else {
            pacienteService.obtenerEntidadPorId(pacienteId);
        }

        ServicioResumenDTO servicio = catalogoClient.obtenerServicio(servicioId);
        BigDecimal precioLista = servicio != null && servicio.getCosto() != null
                ? servicio.getCosto()
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        TarifaCalculada tarifa = resolverTarifaEfectiva(pacienteTargetId, profesionalId, precioLista);
        BigDecimal saldoFavor = saldoFavorService.obtenerSaldo(pacienteTargetId, profesionalId);
        List<PackPacienteResponseDTO> packsDisponibles = packPacienteService
                .listarPacksDisponiblesParaReserva(pacienteTargetId, profesionalId, servicioId);

        boolean ocultarCategoria = hasRole(auth, "ROL_PACIENTE")
                && !hasRole(auth, "ROL_ADMIN")
                && !hasRole(auth, "ROL_PROFESIONAL");

        return TarifaPacienteDTO.builder()
                .pacienteId(pacienteTargetId)
                .profesionalId(profesionalId)
                .servicioId(servicioId)
                .servicioNombre(servicio != null ? servicio.getNombre() : null)
                .precioLista(ocultarCategoria ? tarifa.precioFinal : tarifa.precioLista)
                .categoriaClienteId(ocultarCategoria ? null : tarifa.categoriaId)
                .categoriaClienteNombre(ocultarCategoria ? null : tarifa.categoriaNombre)
                .porcentajeDescuento(ocultarCategoria ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : tarifa.porcentajeDescuento)
                .montoDescuento(ocultarCategoria ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : tarifa.montoDescuento)
                .precioFinal(tarifa.precioFinal)
                .saldoFavorDisponible(saldoFavor)
                .packsActivosDisponibles(packsDisponibles)
                .build();
    }

    @Transactional
    public void asegurarPresetsIniciales(Long profesionalId) {
        if (categoriaClienteRepository.existsByProfesionalId(profesionalId)) {
            return;
        }
        categoriaClienteRepository.saveAll(List.of(
                CategoriaClienteProfesional.builder()
                        .profesionalId(profesionalId)
                        .nombre("Esporádico")
                        .porcentajeDescuento(new BigDecimal("0.00"))
                        .esPorDefecto(true)
                        .activo(true)
                        .build(),
                CategoriaClienteProfesional.builder()
                        .profesionalId(profesionalId)
                        .nombre("Habitual")
                        .porcentajeDescuento(new BigDecimal("15.00"))
                        .esPorDefecto(false)
                        .activo(true)
                        .build(),
                CategoriaClienteProfesional.builder()
                        .profesionalId(profesionalId)
                        .nombre("VIP")
                        .porcentajeDescuento(new BigDecimal("25.00"))
                        .esPorDefecto(false)
                        .activo(true)
                        .build()
        ));
    }

    private CategoriaClienteProfesional obtenerCategoriaPorDefecto(Long profesionalId) {
        return categoriaClienteRepository.findByProfesionalIdAndEsPorDefectoTrue(profesionalId)
                .orElseGet(() -> categoriaClienteRepository
                        .findByProfesionalIdAndActivoTrueOrderByPorcentajeDescuentoAscIdAsc(profesionalId)
                        .stream().findFirst().orElse(null));
    }

    private void limpiarDefaultPrevio(Long profesionalId) {
        categoriaClienteRepository.findByProfesionalIdAndEsPorDefectoTrue(profesionalId)
                .ifPresent(prev -> {
                    prev.setEsPorDefecto(false);
                    categoriaClienteRepository.save(prev);
                });
    }

    private CategoriaClienteProfesional buscarEntidadVerificandoPropiedad(Long id) {
        CategoriaClienteProfesional cat = categoriaClienteRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoría de cliente no encontrada con id: " + id));

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (hasRole(auth, "ROL_PROFESIONAL") && !hasRole(auth, "ROL_ADMIN")) {
            Long profId = packPacienteService.resolverProfesionalIdAutenticado();
            if (!cat.getProfesionalId().equals(profId)) {
                throw new AccessDeniedException("Un profesional solo puede gestionar sus propias categorías de cliente");
            }
        }
        return cat;
    }

    private Long resolverProfesionalParaConsulta(Long profesionalIdSolicitado) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (hasRole(auth, "ROL_PROFESIONAL") && !hasRole(auth, "ROL_ADMIN")) {
            Long miProfId = packPacienteService.resolverProfesionalIdAutenticado();
            return profesionalIdSolicitado != null ? profesionalIdSolicitado : miProfId;
        }
        if (profesionalIdSolicitado == null) {
            throw new ReglaNegocioException("Debe indicar el profesionalId", HttpStatus.BAD_REQUEST, "PROFESIONAL_REQUERIDO");
        }
        return profesionalIdSolicitado;
    }

    private Long resolverProfesionalParaEscritura(Long profesionalIdSolicitado) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (hasRole(auth, "ROL_PROFESIONAL") && !hasRole(auth, "ROL_ADMIN")) {
            Long miProfId = packPacienteService.resolverProfesionalIdAutenticado();
            if (profesionalIdSolicitado != null && !profesionalIdSolicitado.equals(miProfId)) {
                throw new AccessDeniedException("Un profesional solo puede configurar categorías para sí mismo");
            }
            return miProfId;
        }
        if (profesionalIdSolicitado == null) {
            throw new ReglaNegocioException("Debe indicar el profesionalId", HttpStatus.BAD_REQUEST, "PROFESIONAL_REQUERIDO");
        }
        return profesionalIdSolicitado;
    }

    private CategoriaClienteResponseDTO mapToDTO(CategoriaClienteProfesional cat) {
        return CategoriaClienteResponseDTO.builder()
                .id(cat.getId())
                .profesionalId(cat.getProfesionalId())
                .nombre(cat.getNombre())
                .porcentajeDescuento(cat.getPorcentajeDescuento())
                .esPorDefecto(cat.getEsPorDefecto())
                .activo(cat.getActivo())
                .build();
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals(role));
    }

    public record TarifaCalculada(
            Long categoriaId,
            String categoriaNombre,
            BigDecimal porcentajeDescuento,
            BigDecimal precioLista,
            BigDecimal montoDescuento,
            BigDecimal precioFinal
    ) {}

    public record AsignacionCategoriaDTO(
            Long pacienteId,
            Long profesionalId,
            Long categoriaId,
            String categoriaNombre,
            BigDecimal porcentajeDescuento,
            String observaciones
    ) {}
}
