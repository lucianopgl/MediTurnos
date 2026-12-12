package utn.frc.backend.mediturnos.common.keycloak;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Datos requeridos para aprovisionar una cuenta de usuario y su rol en Keycloak.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KeycloakUserRegistrationDTO {

    private String username;
    private String email;
    private String firstName;
    private String lastName;
    private String password;
    private String roleName;
}
