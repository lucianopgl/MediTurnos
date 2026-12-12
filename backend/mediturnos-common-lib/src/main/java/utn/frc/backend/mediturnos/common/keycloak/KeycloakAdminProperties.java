package utn.frc.backend.mediturnos.common.keycloak;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Propiedades de configuración para el cliente administrativo de Keycloak (OIDC / Admin REST API).
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "keycloak.admin")
public class KeycloakAdminProperties {

    private boolean enabled = true;
    private String baseUrl = "http://localhost:8083";
    private String realm = "MediTurnos";
    private String clientId = "mediturnos-admin-client";
    private String clientSecret = "mediturnos-admin-secret-2026";
    private int connectTimeoutMs = 3000;
    private int readTimeoutMs = 5000;
}
