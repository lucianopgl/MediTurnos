package utn.frc.backend.mediturnos.common.keycloak;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import utn.frc.backend.mediturnos.common.exception.MediTurnosBaseException;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Cliente HTTP síncrono (RestClient) hacia Keycloak Admin REST API.
 * Centraliza la creación de cuentas de usuarios, asignación de roles de realm
 * y compensación (rollback) ante fallos de persistencia local en los microservicios.
 */
@Slf4j
public class KeycloakAdminClient {

    private final RestClient restClient;
    private final KeycloakAdminProperties properties;
    private final Clock clock;

    private String cachedAccessToken;
    private Instant accessTokenExpiresAt = Instant.EPOCH;

    public KeycloakAdminClient(KeycloakAdminProperties properties) {
        this(buildDefaultRestClient(properties), properties, Clock.systemUTC());
    }

    public KeycloakAdminClient(RestClient restClient, KeycloakAdminProperties properties, Clock clock) {
        this.restClient = restClient;
        this.properties = properties;
        this.clock = clock;
    }

    private static RestClient buildDefaultRestClient(KeycloakAdminProperties properties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(properties.getConnectTimeoutMs()));
        requestFactory.setReadTimeout(Duration.ofMillis(properties.getReadTimeoutMs()));
        return RestClient.builder()
                .baseUrl(normalizeBaseUrl(properties.getBaseUrl()))
                .requestFactory(requestFactory)
                .build();
    }

    private static String normalizeBaseUrl(String baseUrl) {
        if (baseUrl == null) {
            return "";
        }
        String trimmed = baseUrl.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    /**
     * Crea un usuario habilitado en el realm configurado y le asigna el rol indicado.
     * Si la asignación del rol falla, elimina el usuario creado en Keycloak (compensación).
     *
     * @return UUID {@code sub} asignado por Keycloak al usuario creado.
     */
    public String crearUsuarioConRol(KeycloakUserRegistrationDTO req) {
        if (!properties.isEnabled()) {
            throw new ReglaNegocioException(
                    "La creación automática de cuentas en Keycloak está deshabilitada",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "KEYCLOAK_DISABLED"
            );
        }

        String bearer = "Bearer " + obtenerAccessToken();
        String userId = crearUsuarioEnKeycloak(req, bearer);

        try {
            asignarRolRealm(userId, req.getRoleName(), bearer);
            log.info("Usuario '{}' creado en Keycloak realm '{}' con sub={} y rol={}",
                    req.getUsername(), properties.getRealm(), userId, req.getRoleName());
            return userId;
        } catch (MediTurnosBaseException ex) {
            eliminarUsuario(userId);
            throw ex;
        } catch (Exception ex) {
            log.error("Error al asignar rol '{}' en Keycloak al usuario sub={}: {}",
                    req.getRoleName(), userId, ex.getMessage());
            eliminarUsuario(userId);
            throw new ReglaNegocioException(
                    "No se pudo completar la asignación de permisos en el servicio de identidad",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "KEYCLOAK_ROLE_ERROR"
            );
        }
    }

    /**
     * Habilita o deshabilita un usuario existente en Keycloak (baja lógica / reactivación).
     * Es tolerante a fallos si el usuario no existe en Keycloak o el servicio no está disponible.
     */
    public void actualizarEstadoUsuario(String userId, boolean enabled) {
        if (userId == null || userId.isBlank() || !properties.isEnabled()) {
            return;
        }
        try {
            String bearer = "Bearer " + obtenerAccessToken();
            restClient.put()
                    .uri("/admin/realms/{realm}/users/{userId}", properties.getRealm(), userId)
                    .header("Authorization", bearer)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("enabled", enabled))
                    .retrieve()
                    .toBodilessEntity();
            log.info("Estado de usuario sub={} actualizado en Keycloak a enabled={}", userId, enabled);
        } catch (Exception ex) {
            log.warn("No se pudo actualizar estado enabled={} para usuario sub={} en Keycloak: {}",
                    enabled, userId, ex.getMessage());
        }
    }

    /**
     * Elimina un usuario de Keycloak por su UUID ({@code sub}). Utilizado para rollback compensatorio
     * cuando falla la persistencia transaccional en PostgreSQL y en baja física de profesionales.
     */
    public void eliminarUsuario(String userId) {
        if (userId == null || userId.isBlank() || !properties.isEnabled()) {
            return;
        }
        try {
            String bearer = "Bearer " + obtenerAccessToken();
            restClient.delete()
                    .uri("/admin/realms/{realm}/users/{userId}", properties.getRealm(), userId)
                    .header("Authorization", bearer)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Rollback compensatorio / baja física: usuario sub={} eliminado de Keycloak", userId);
        } catch (Exception ex) {
            log.warn("No se pudo ejecutar eliminación para usuario sub={} en Keycloak: {}",
                    userId, ex.getMessage());
        }
    }

    private String crearUsuarioEnKeycloak(KeycloakUserRegistrationDTO req, String bearer) {
        Map<String, Object> userPayload = new LinkedHashMap<>();
        userPayload.put("username", req.getUsername().trim());
        userPayload.put("email", req.getEmail().trim().toLowerCase());
        userPayload.put("firstName", req.getFirstName().trim());
        userPayload.put("lastName", req.getLastName().trim());
        userPayload.put("enabled", true);
        userPayload.put("emailVerified", true);
        userPayload.put("credentials", List.of(Map.of(
                "type", "password",
                "value", req.getPassword(),
                "temporary", false
        )));

        try {
            ResponseEntity<Void> response = restClient.post()
                    .uri("/admin/realms/{realm}/users", properties.getRealm())
                    .header("Authorization", bearer)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(userPayload)
                    .retrieve()
                    .toBodilessEntity();

            return extraerUserIdDeLocation(response.getHeaders().getLocation());
        } catch (HttpClientErrorException.Conflict ex) {
            throw new RecursoNoDisponibleException(
                    "El nombre de usuario o email ya se encuentra registrado en el sistema de acceso",
                    HttpStatus.CONFLICT,
                    "USUARIO_DUPLICADO"
            );
        } catch (HttpClientErrorException.BadRequest ex) {
            log.warn("Keycloak rechazó el registro por validación: {}", ex.getResponseBodyAsString());
            throw new ReglaNegocioException(
                    "Los datos de acceso ingresados no cumplen con los requisitos del servicio de identidad",
                    HttpStatus.BAD_REQUEST,
                    "KEYCLOAK_VALIDATION"
            );
        } catch (HttpClientErrorException.Unauthorized ex) {
            invalidarTokenCache();
            throw new ReglaNegocioException(
                    "No se pudo autenticar la operación administrativa contra el servicio de identidad",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "KEYCLOAK_UNAVAILABLE"
            );
        } catch (RestClientException ex) {
            log.error("Error de comunicación creando usuario en Keycloak: {}", ex.getMessage());
            throw new ReglaNegocioException(
                    "El servicio de identidad Keycloak no se encuentra disponible en este momento",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "KEYCLOAK_UNAVAILABLE"
            );
        }
    }

    private void asignarRolRealm(String userId, String roleName, String bearer) {
        JsonNode roleNode = restClient.get()
                .uri("/admin/realms/{realm}/roles/{roleName}", properties.getRealm(), roleName)
                .header("Authorization", bearer)
                .retrieve()
                .body(JsonNode.class);

        if (roleNode == null || !roleNode.hasNonNull("id") || !roleNode.hasNonNull("name")) {
            throw new ReglaNegocioException(
                    "No se encontró el rol '" + roleName + "' en Keycloak",
                    HttpStatus.BAD_GATEWAY,
                    "KEYCLOAK_ROLE_NOT_FOUND"
            );
        }

        Map<String, Object> roleMapping = Map.of(
                "id", roleNode.get("id").asText(),
                "name", roleNode.get("name").asText()
        );

        restClient.post()
                .uri("/admin/realms/{realm}/users/{userId}/role-mappings/realm", properties.getRealm(), userId)
                .header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .body(List.of(roleMapping))
                .retrieve()
                .toBodilessEntity();
    }

    private String extraerUserIdDeLocation(URI location) {
        if (location == null || location.getPath() == null) {
            throw new ReglaNegocioException(
                    "Keycloak no devolvió el identificador del usuario creado",
                    HttpStatus.BAD_GATEWAY,
                    "KEYCLOAK_ERROR"
            );
        }
        String path = location.getPath();
        while (path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        int lastSlash = path.lastIndexOf('/');
        String userId = lastSlash >= 0 ? path.substring(lastSlash + 1) : path;
        if (userId.isBlank()) {
            throw new ReglaNegocioException(
                    "Keycloak devolvió un identificador de usuario vacío",
                    HttpStatus.BAD_GATEWAY,
                    "KEYCLOAK_ERROR"
            );
        }
        return userId;
    }

    private synchronized String obtenerAccessToken() {
        Instant ahora = clock.instant();
        if (cachedAccessToken != null && ahora.isBefore(accessTokenExpiresAt)) {
            return cachedAccessToken;
        }

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", properties.getClientId());
        form.add("client_secret", properties.getClientSecret());

        try {
            JsonNode respuesta = restClient.post()
                    .uri("/realms/{realm}/protocol/openid-connect/token", properties.getRealm())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(JsonNode.class);

            if (respuesta == null || !respuesta.hasNonNull("access_token")) {
                throw new ReglaNegocioException(
                        "Respuesta inválida al autenticar contra el servicio de identidad",
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "KEYCLOAK_UNAVAILABLE"
                );
            }

            cachedAccessToken = respuesta.get("access_token").asText();
            long expiresIn = respuesta.path("expires_in").asLong(300);
            accessTokenExpiresAt = ahora.plusSeconds(Math.max(0, expiresIn - 60));
            return cachedAccessToken;
        } catch (MediTurnosBaseException ex) {
            throw ex;
        } catch (RestClientException ex) {
            log.error("Error obteniendo token administrativo de Keycloak: {}", ex.getMessage());
            throw new ReglaNegocioException(
                    "No se pudo autenticar con el servicio de identidad Keycloak",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "KEYCLOAK_UNAVAILABLE"
            );
        }
    }

    private synchronized void invalidarTokenCache() {
        this.cachedAccessToken = null;
        this.accessTokenExpiresAt = Instant.EPOCH;
    }
}
