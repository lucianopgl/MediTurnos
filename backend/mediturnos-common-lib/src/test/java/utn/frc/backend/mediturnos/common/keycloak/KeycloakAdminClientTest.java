package utn.frc.backend.mediturnos.common.keycloak;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import utn.frc.backend.mediturnos.common.exception.RecursoNoDisponibleException;
import utn.frc.backend.mediturnos.common.exception.ReglaNegocioException;

import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class KeycloakAdminClientTest {

    private static final String BASE_URL = "http://localhost:8083";
    private static final String TOKEN_URL = BASE_URL + "/realms/MediTurnos/protocol/openid-connect/token";
    private static final String USERS_URL = BASE_URL + "/admin/realms/MediTurnos/users";
    private static final String ROLE_URL = BASE_URL + "/admin/realms/MediTurnos/roles/ROL_PACIENTE";
    private static final String TOKEN_JSON = "{\"access_token\":\"kc.admin.token\",\"expires_in\":300}";

    private MockRestServiceServer server;
    private KeycloakAdminClient client;

    @BeforeEach
    void setUp() {
        KeycloakAdminProperties properties = new KeycloakAdminProperties();
        properties.setEnabled(true);
        properties.setBaseUrl(BASE_URL);
        properties.setRealm("MediTurnos");
        properties.setClientId("mediturnos-admin-client");
        properties.setClientSecret("mediturnos-admin-secret-2026");

        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        server = MockRestServiceServer.bindTo(builder).build();
        Clock clock = Clock.fixed(Instant.parse("2026-12-11T12:00:00Z"), ZoneId.of("UTC"));
        client = new KeycloakAdminClient(builder.build(), properties, clock);
    }

    @Test
    @DisplayName("crearUsuarioConRol obtiene token, crea usuario, asigna rol y retorna UUID sub")
    void debeCrearUsuarioYAsignarRol() {
        String sub = "a1b2c3d4-0000-0000-0000-000000000099";

        server.expect(once(), requestTo(TOKEN_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().formDataContains(Map.of(
                        "grant_type", "client_credentials",
                        "client_id", "mediturnos-admin-client"
                )))
                .andRespond(withSuccess(TOKEN_JSON, MediaType.APPLICATION_JSON));

        HttpHeaders locationHeaders = new HttpHeaders();
        locationHeaders.setLocation(URI.create(USERS_URL + "/" + sub));

        server.expect(once(), requestTo(USERS_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer kc.admin.token"))
                .andExpect(jsonPath("$.username").value("juan.nuevo"))
                .andExpect(jsonPath("$.email").value("juan@mediturnos.com.ar"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.credentials[0].value").value("ClaveSegura123"))
                .andRespond(withStatus(HttpStatus.CREATED).headers(locationHeaders));

        server.expect(once(), requestTo(ROLE_URL))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer kc.admin.token"))
                .andRespond(withSuccess("{\"id\":\"role-uuid-1\",\"name\":\"ROL_PACIENTE\"}", MediaType.APPLICATION_JSON));

        server.expect(once(), requestTo(USERS_URL + "/" + sub + "/role-mappings/realm"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(jsonPath("$[0].id").value("role-uuid-1"))
                .andExpect(jsonPath("$[0].name").value("ROL_PACIENTE"))
                .andRespond(withNoContent());

        String resultSub = client.crearUsuarioConRol(KeycloakUserRegistrationDTO.builder()
                .username("juan.nuevo")
                .email("juan@mediturnos.com.ar")
                .firstName("Juan")
                .lastName("Nuevo")
                .password("ClaveSegura123")
                .roleName("ROL_PACIENTE")
                .build());

        assertEquals(sub, resultSub);
        server.verify();
    }

    @Test
    @DisplayName("crearUsuarioConRol traduce 409 Conflict de Keycloak a RecursoNoDisponibleException")
    void debeLanzar409SiUsuarioYaExisteEnKeycloak() {
        server.expect(once(), requestTo(TOKEN_URL)).andRespond(withSuccess(TOKEN_JSON, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(USERS_URL)).andRespond(withStatus(HttpStatus.CONFLICT));

        RecursoNoDisponibleException ex = assertThrows(RecursoNoDisponibleException.class, () ->
                client.crearUsuarioConRol(KeycloakUserRegistrationDTO.builder()
                        .username("existente")
                        .email("existente@test.com")
                        .firstName("Test")
                        .lastName("User")
                        .password("Clave12345")
                        .roleName("ROL_PACIENTE")
                        .build()));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("USUARIO_DUPLICADO", ex.getRuleCode());
        server.verify();
    }

    @Test
    @DisplayName("crearUsuarioConRol ejecuta rollback (DELETE) en Keycloak si falla la asignación de rol")
    void debeEliminarUsuarioSiFallaAsignacionDeRol() {
        String sub = "b1b2c3d4-0000-0000-0000-000000000088";
        HttpHeaders locationHeaders = new HttpHeaders();
        locationHeaders.setLocation(URI.create(USERS_URL + "/" + sub));

        server.expect(once(), requestTo(TOKEN_URL)).andRespond(withSuccess(TOKEN_JSON, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(USERS_URL))
                .andRespond(withStatus(HttpStatus.CREATED).headers(locationHeaders));
        server.expect(once(), requestTo(ROLE_URL))
                .andRespond(withServerError());
        server.expect(once(), requestTo(USERS_URL + "/" + sub))
                .andExpect(method(HttpMethod.DELETE))
                .andExpect(header("Authorization", "Bearer kc.admin.token"))
                .andRespond(withNoContent());

        ReglaNegocioException ex = assertThrows(ReglaNegocioException.class, () ->
                client.crearUsuarioConRol(KeycloakUserRegistrationDTO.builder()
                        .username("rollback.user")
                        .email("rollback@test.com")
                        .firstName("Roll")
                        .lastName("Back")
                        .password("Clave12345")
                        .roleName("ROL_PACIENTE")
                        .build()));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
        server.verify();
    }

    @Test
    @DisplayName("actualizarEstadoUsuario envía PUT a Keycloak con enabled=false y luego enabled=true")
    void debeActualizarEstadoUsuarioEnKeycloak() {
        String sub = "c1c2c3d4-0000-0000-0000-000000000077";

        server.expect(once(), requestTo(TOKEN_URL)).andRespond(withSuccess(TOKEN_JSON, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(USERS_URL + "/" + sub))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header("Authorization", "Bearer kc.admin.token"))
                .andExpect(jsonPath("$.enabled").value(false))
                .andRespond(withNoContent());

        server.expect(once(), requestTo(USERS_URL + "/" + sub))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(header("Authorization", "Bearer kc.admin.token"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andRespond(withNoContent());

        client.actualizarEstadoUsuario(sub, false);
        client.actualizarEstadoUsuario(sub, true);

        server.verify();
    }

    @Test
    @DisplayName("actualizarEstadoUsuario es tolerante a fallos si Keycloak responde 404 o error")
    void debeTolerarErrorEnActualizarEstadoUsuario() {
        String sub = "d1d2d3d4-0000-0000-0000-000000000066";

        server.expect(once(), requestTo(TOKEN_URL)).andRespond(withSuccess(TOKEN_JSON, MediaType.APPLICATION_JSON));
        server.expect(once(), requestTo(USERS_URL + "/" + sub))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));

        client.actualizarEstadoUsuario(sub, false);

        server.verify();
    }

    @Test
    @DisplayName("actualizarEstadoUsuario no invoca a Keycloak cuando está deshabilitado o el sub es nulo")
    void debeIgnorarActualizarEstadoSiDeshabilitadoOSubInvalido() {
        KeycloakAdminProperties disabledProps = new KeycloakAdminProperties();
        disabledProps.setEnabled(false);
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        MockRestServiceServer localServer = MockRestServiceServer.bindTo(builder).build();
        KeycloakAdminClient disabledClient = new KeycloakAdminClient(builder.build(), disabledProps, Clock.systemUTC());

        disabledClient.actualizarEstadoUsuario("algún-sub", false);
        client.actualizarEstadoUsuario(null, false);
        client.actualizarEstadoUsuario("   ", true);

        localServer.verify();
        server.verify();
    }
}
