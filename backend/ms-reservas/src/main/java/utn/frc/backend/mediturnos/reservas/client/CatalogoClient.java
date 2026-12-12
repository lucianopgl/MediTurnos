package utn.frc.backend.mediturnos.reservas.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import utn.frc.backend.mediturnos.common.dto.BloqueoAgendaRequestDTO;
import utn.frc.backend.mediturnos.common.dto.CompatibilidadRecursoDTO;
import utn.frc.backend.mediturnos.common.dto.ErrorResponseDTO;
import utn.frc.backend.mediturnos.common.dto.PackOfertaDTO;
import utn.frc.backend.mediturnos.common.exception.CoherenciaSedeException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoEncontradoException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;
import utn.frc.backend.mediturnos.reservas.dto.ContactoProfesionalDTO;
import utn.frc.backend.mediturnos.reservas.dto.RecursoIdDTO;
import utn.frc.backend.mediturnos.reservas.dto.ServicioResumenDTO;
import utn.frc.backend.mediturnos.reservas.dto.TipoRecursoCatalogo;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

/**
 * Cliente HTTP síncrono RestClient hacia ms-catalogo-recursos.
 * Implementa la comunicación unidireccional y traduce respuestas de error estandarizadas (ADR 002).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CatalogoClient {

    private final RestClient catalogoRestClient;
    private final ObjectMapper objectMapper;

    /**
     * Valida reglas estáticas y parametrizadas (RN-01 y RN-02) en catálogo y obtiene IDs de recursos (FUNC-05).
     */
    public CompatibilidadRecursoDTO obtenerCompatibilidad(Long profesionalId, Long servicioId,
                                                          LocalDate fecha, LocalTime horaInicio) {
        return catalogoRestClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/compatibilidad")
                        .queryParam("profesionalId", profesionalId)
                        .queryParam("servicioId", servicioId)
                        .queryParam("fecha", fecha)
                        .queryParam("horaInicio", horaInicio)
                        .build())
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(CompatibilidadRecursoDTO.class);
    }

    /**
     * Registra un bloqueo médico puntual en BLOQUEOS_PROFESIONAL (FUNC-10 / RN-06).
     */
    public void registrarBloqueoAgenda(Long profesionalId, BloqueoAgendaRequestDTO bloqueoDTO) {
        catalogoRestClient.post()
                .uri("/profesionales/{id}/bloqueos", profesionalId)
                .contentType(MediaType.APPLICATION_JSON)
                .body(bloqueoDTO)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .toBodilessEntity();
    }

    /**
     * Obtiene los datos básicos de contacto (email y WhatsApp) de un profesional en catálogo.
     */
    public ContactoProfesionalDTO obtenerContactoProfesional(Long profesionalId) {
        return catalogoRestClient.get()
                .uri("/profesionales/{id}", profesionalId)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(ContactoProfesionalDTO.class);
    }

    /**
     * Obtiene el perfil del profesional autenticado actual (ROL_PROFESIONAL).
     */
    public ContactoProfesionalDTO obtenerMiPerfilProfesional() {
        return catalogoRestClient.get()
                .uri("/profesionales/mi-perfil")
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(ContactoProfesionalDTO.class);
    }

    /**
     * Obtiene una oferta de pack de sesiones desde catálogo (ADR 002).
     */
    public PackOfertaDTO obtenerPackOferta(Long packOfertaId) {
        return catalogoRestClient.get()
                .uri("/packs/{id}", packOfertaId)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(PackOfertaDTO.class);
    }

    /**
     * Obtiene el detalle básico de un servicio médico (precio de lista, duración y nombre).
     */
    public ServicioResumenDTO obtenerServicio(Long servicioId) {
        return catalogoRestClient.get()
                .uri("/servicios/{id}", servicioId)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(ServicioResumenDTO.class);
    }

    /**
     * Verifica existencia de un recurso del catálogo (lanza 404 si no existe).
     */
    public void verificarExistenciaRecurso(TipoRecursoCatalogo tipo, Long recursoId) {
        catalogoRestClient.get()
                .uri("/{segmento}/{id}", tipo.getSegmentoPath(), recursoId)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .toBodilessEntity();
    }

    /**
     * Actualiza el estado activo/operativo (baja lógica o reactivación) de un recurso en catálogo.
     */
    public void actualizarEstadoRecurso(TipoRecursoCatalogo tipo, Long recursoId, boolean activo) {
        String subPath = tipo.isUsaEstadoOperativo() ? "estado-operativo" : "estado";
        Map<String, Object> payload = tipo.isUsaEstadoOperativo()
                ? Map.of("operativo", activo)
                : Map.of("activo", activo);

        catalogoRestClient.patch()
                .uri("/{segmento}/{id}/{subPath}", tipo.getSegmentoPath(), recursoId, subPath)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .toBodilessEntity();
    }

    /**
     * Ejecuta la eliminación física de un recurso en catálogo (fase 2 tras validación en reservas).
     */
    public void eliminarRecurso(TipoRecursoCatalogo tipo, Long recursoId) {
        catalogoRestClient.delete()
                .uri("/{segmento}/{id}", tipo.getSegmentoPath(), recursoId)
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .toBodilessEntity();
    }

    /**
     * Obtiene todos los IDs de servicios médicos vinculados a una especialidad (activos e inactivos).
     */
    public List<Long> obtenerServiciosIdsPorEspecialidad(Long especialidadId) {
        List<RecursoIdDTO> items = catalogoRestClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/servicios")
                        .queryParam("especialidadId", especialidadId)
                        .build())
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(new ParameterizedTypeReference<>() {});
        return items != null ? items.stream().map(RecursoIdDTO::getId).toList() : List.of();
    }

    /**
     * Obtiene todos los IDs de profesionales vinculados a una especialidad (activos e inactivos).
     */
    public List<Long> obtenerProfesionalesIdsPorEspecialidad(Long especialidadId) {
        List<RecursoIdDTO> items = catalogoRestClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/profesionales")
                        .queryParam("especialidadId", especialidadId)
                        .build())
                .retrieve()
                .onStatus(HttpStatusCode::isError, (request, response) -> manejarErrorCatalogo(response))
                .body(new ParameterizedTypeReference<>() {});
        return items != null ? items.stream().map(RecursoIdDTO::getId).toList() : List.of();
    }

    private void manejarErrorCatalogo(ClientHttpResponse response) throws IOException {
        String responseBody = new String(response.getBody().readAllBytes(), StandardCharsets.UTF_8);
        String mensajeError = "Error en comunicación con catálogo";
        String ruleCode = null;

        try {
            ErrorResponseDTO errorDTO = objectMapper.readValue(responseBody, ErrorResponseDTO.class);
            if (errorDTO.getMessage() != null) {
                mensajeError = errorDTO.getMessage();
            }
            ruleCode = errorDTO.getRuleCode();
        } catch (Exception ignored) {
            if (!responseBody.isBlank()) {
                mensajeError = responseBody;
            }
        }

        HttpStatus status = HttpStatus.resolve(response.getStatusCode().value());
        log.warn("Error recibido de ms-catalogo-recursos [{} - {}]: {}", status, ruleCode, mensajeError);

        if (status == HttpStatus.NOT_FOUND) {
            throw new RecursoNoEncontradoException(mensajeError);
        } else if (status == HttpStatus.FORBIDDEN) {
            throw new AccessDeniedException(mensajeError);
        } else if (status == HttpStatus.BAD_REQUEST) {
            throw new ReglaNegocioException(mensajeError, HttpStatus.BAD_REQUEST, ruleCode != null ? ruleCode : "BAD_REQUEST");
        } else if (status == HttpStatus.CONFLICT) {
            if (ruleCode != null && !ruleCode.isBlank()) {
                throw new RecursoNoDisponibleException(mensajeError, HttpStatus.CONFLICT, ruleCode);
            }
            throw new RecursoNoDisponibleException(mensajeError);
        } else if (status == HttpStatus.UNPROCESSABLE_ENTITY) {
            if ("RN-02".equalsIgnoreCase(ruleCode) || mensajeError.toLowerCase().contains("sede")) {
                throw new CoherenciaSedeException(mensajeError);
            }
            throw new ReglaNegocioException(mensajeError);
        } else {
            throw new ReglaNegocioException("Error devuelto por catálogo (" + response.getStatusCode() + "): " + mensajeError);
        }
    }
}
