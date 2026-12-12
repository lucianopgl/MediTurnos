package utn.frc.backend.mediturnos.catalogo.service;

import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import utn.frc.backend.mediturnos.catalogo.dto.PackOfertaRequestDTO;
import utn.frc.backend.mediturnos.catalogo.entity.PackOferta;
import utn.frc.backend.mediturnos.catalogo.entity.Profesional;
import utn.frc.backend.mediturnos.catalogo.entity.Servicio;
import utn.frc.backend.mediturnos.catalogo.repository.PackOfertaRepository;
import utn.frc.backend.mediturnos.catalogo.repository.ProfesionalRepository;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class PackOfertaService {

    private final PackOfertaRepository packOfertaRepository;
    private final ProfesionalRepository profesionalRepository;
    private final ProfesionalService profesionalService;
    private final ServicioService servicioService;

    @Transactional(readOnly = true)
    public List<PackOfertaDTO> listar(Long profesionalId, Long servicioId, Boolean activo) {
        Specification<PackOferta> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (profesionalId != null) {
                predicates.add(cb.equal(root.get("profesional").get("id"), profesionalId));
            }
            if (servicioId != null) {
                predicates.add(cb.equal(root.get("servicio").get("id"), servicioId));
            }
            if (activo != null) {
                predicates.add(cb.equal(root.get("activo"), activo));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        return packOfertaRepository.findAll(spec, Sort.by(Sort.Direction.ASC, "id"))
                .stream()
                .map(this::mapToDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public PackOfertaDTO obtenerPorId(Long id) {
        return mapToDTO(buscarEntidadPorId(id));
    }

    @Transactional
    public PackOfertaDTO registrar(PackOfertaRequestDTO request) {
        Profesional profesional = resolverProfesionalParaEscritura(request.getProfesionalId());
        Servicio servicio = validarServicioDelProfesional(profesional, request.getServicioId(), true);
        validarReglasPack(request);

        PackOferta pack = PackOferta.builder()
                .profesional(profesional)
                .servicio(servicio)
                .nombre(request.getNombre().trim())
                .descripcion(request.getDescripcion() != null && !request.getDescripcion().isBlank()
                        ? request.getDescripcion().trim()
                        : null)
                .cantidadSesiones(request.getCantidadSesiones())
                .precioTotal(request.getPrecioTotal())
                .cantidadCuotasDefault(request.getCantidadCuotasDefault())
                .diasVigencia(request.getDiasVigencia())
                .activo(request.getActivo() != null ? request.getActivo() : true)
                .build();

        PackOferta guardado = packOfertaRepository.save(pack);
        log.info("Pack de sesiones creado id={} para profesional id={} y servicio id={} ({} sesiones, ${})",
                guardado.getId(), profesional.getId(), servicio.getId(), guardado.getCantidadSesiones(), guardado.getPrecioTotal());
        return mapToDTO(guardado);
    }

    @Transactional
    public PackOfertaDTO actualizar(Long id, PackOfertaRequestDTO request) {
        PackOferta pack = buscarEntidadPorId(id);
        verificarPropiedadProfesional(pack.getProfesional());

        Servicio servicio = pack.getServicio();
        if (!servicio.getId().equals(request.getServicioId())) {
            servicio = validarServicioDelProfesional(pack.getProfesional(), request.getServicioId(), true);
        } else if (!estaServicioHabilitado(pack.getProfesional(), servicio.getId())) {
            throw new ReglaNegocioException("El profesional ya no tiene habilitado el servicio '" + servicio.getNombre() + "'");
        }

        validarReglasPack(request);

        pack.setServicio(servicio);
        pack.setNombre(request.getNombre().trim());
        pack.setDescripcion(request.getDescripcion() != null && !request.getDescripcion().isBlank()
                ? request.getDescripcion().trim()
                : null);
        pack.setCantidadSesiones(request.getCantidadSesiones());
        pack.setPrecioTotal(request.getPrecioTotal());
        pack.setCantidadCuotasDefault(request.getCantidadCuotasDefault());
        pack.setDiasVigencia(request.getDiasVigencia());
        if (request.getActivo() != null) {
            pack.setActivo(request.getActivo());
        }

        PackOferta actualizado = packOfertaRepository.save(pack);
        log.info("Pack de sesiones actualizado id={}: {} ({} sesiones, ${})",
                actualizado.getId(), actualizado.getNombre(), actualizado.getCantidadSesiones(), actualizado.getPrecioTotal());
        return mapToDTO(actualizado);
    }

    @Transactional
    public PackOfertaDTO actualizarEstado(Long id, Boolean activo) {
        PackOferta pack = buscarEntidadPorId(id);
        verificarPropiedadProfesional(pack.getProfesional());
        pack.setActivo(Boolean.TRUE.equals(activo));
        PackOferta guardado = packOfertaRepository.save(pack);
        log.info("Estado de pack id={} actualizado a activo={}", guardado.getId(), guardado.getActivo());
        return mapToDTO(guardado);
    }

    @Transactional
    public void eliminar(Long id) {
        PackOferta pack = buscarEntidadPorId(id);
        verificarPropiedadProfesional(pack.getProfesional());
        packOfertaRepository.delete(pack);
        log.info("Pack de sesiones id={} eliminado", id);
    }

    private PackOferta buscarEntidadPorId(Long id) {
        return packOfertaRepository.findWithDetailsById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el pack con id: " + id));
    }

    private void validarReglasPack(PackOfertaRequestDTO request) {
        if (request.getCantidadCuotasDefault() > request.getCantidadSesiones()) {
            throw new ReglaNegocioException(
                    "La cantidad de cuotas sugeridas no puede superar la cantidad de sesiones del pack",
                    HttpStatus.BAD_REQUEST,
                    "PACK_CUOTAS_INVALIDAS"
            );
        }
    }

    private Servicio validarServicioDelProfesional(Profesional profesional, Long servicioId, boolean exigirActivo) {
        Servicio servicio = servicioService.buscarEntidadPorId(servicioId);
        if (exigirActivo && Boolean.FALSE.equals(servicio.getActivo())) {
            throw new RecursoNoDisponibleException("No se puede crear un pack para un servicio inactivo");
        }
        if (!estaServicioHabilitado(profesional, servicioId)) {
            throw new ReglaNegocioException(
                    "El profesional '" + profesional.getNombre() + " " + profesional.getApellido()
                            + "' no tiene habilitado el servicio '" + servicio.getNombre() + "'",
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PACK_SERVICIO_NO_HABILITADO"
            );
        }
        return servicio;
    }

    private boolean estaServicioHabilitado(Profesional profesional, Long servicioId) {
        return profesional.getServiciosHabilitados().stream()
                .anyMatch(s -> s.getId().equals(servicioId));
    }

    private Profesional resolverProfesionalParaEscritura(Long profesionalIdSolicitado) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean esAdmin = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));
        boolean esProfesional = auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROL_PROFESIONAL"));

        if (esProfesional && !esAdmin) {
            if (auth.getPrincipal() instanceof Jwt jwt) {
                Profesional autenticado = profesionalRepository.findWithDetailsByKeycloakSub(jwt.getSubject())
                        .orElseThrow(() -> new RecursoNoEncontradoException("No se encontró el perfil del profesional autenticado"));
                if (profesionalIdSolicitado != null && !profesionalIdSolicitado.equals(autenticado.getId())) {
                    throw new AccessDeniedException("Un profesional solo puede administrar sus propias ofertas de packs");
                }
                return autenticado;
            }
        }

        if (profesionalIdSolicitado == null) {
            throw new ReglaNegocioException(
                    "Debe indicar el profesional propietario de la oferta de pack",
                    HttpStatus.BAD_REQUEST,
                    "PACK_PROFESIONAL_REQUERIDO"
            );
        }
        return profesionalService.buscarEntidadPorId(profesionalIdSolicitado);
    }

    private void verificarPropiedadProfesional(Profesional profesional) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            boolean esAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_ADMIN"));
            boolean esProfesional = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROL_PROFESIONAL"));
            if (esProfesional && !esAdmin && auth.getPrincipal() instanceof Jwt jwt) {
                if (!profesional.getKeycloakSub().equals(jwt.getSubject())) {
                    throw new AccessDeniedException("Un profesional solo puede modificar o eliminar sus propias ofertas de packs");
                }
            }
        }
    }

    private PackOfertaDTO mapToDTO(PackOferta pack) {
        Profesional prof = pack.getProfesional();
        Servicio serv = pack.getServicio();
        return PackOfertaDTO.builder()
                .id(pack.getId())
                .profesionalId(prof.getId())
                .profesionalNombreCompleto((prof.getNombre() + " " + prof.getApellido()).trim())
                .servicioId(serv.getId())
                .servicioNombre(serv.getNombre())
                .precioListaUnitario(serv.getCosto())
                .nombre(pack.getNombre())
                .descripcion(pack.getDescripcion())
                .cantidadSesiones(pack.getCantidadSesiones())
                .precioTotal(pack.getPrecioTotal())
                .cantidadCuotasDefault(pack.getCantidadCuotasDefault())
                .diasVigencia(pack.getDiasVigencia())
                .activo(pack.getActivo())
                .build();
    }
}
