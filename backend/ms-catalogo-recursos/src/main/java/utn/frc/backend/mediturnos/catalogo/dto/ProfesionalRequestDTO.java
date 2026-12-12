package utn.frc.backend.mediturnos.catalogo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProfesionalRequestDTO {

    private String keycloakSub;

    @Size(max = 60, message = "El nombre de usuario no puede superar 60 caracteres")
    private String username;

    @Size(min = 8, max = 100, message = "La contraseña debe tener al menos 8 caracteres")
    private String password;

    @NotNull(message = "El identificador de especialidad es obligatorio")
    private Long especialidadId;

    @NotNull(message = "El identificador de consultorio fijo es obligatorio")
    private Long consultorioFijoId;

    @NotBlank(message = "La matrícula profesional es obligatoria")
    private String matricula;

    @NotBlank(message = "El nombre es obligatorio")
    private String nombre;

    @NotBlank(message = "El apellido es obligatorio")
    private String apellido;

    @NotBlank(message = "El email es obligatorio")
    @Email(message = "El email debe ser una dirección válida")
    private String email;

    @Size(max = 40, message = "El teléfono no puede superar 40 caracteres")
    private String telefonoWhatsapp;

    @Builder.Default
    private Boolean activo = true;

    private List<Long> serviciosIds;
}
