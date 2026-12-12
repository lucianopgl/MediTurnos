package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PacientePerfilUpdateRequestDTO {

    @NotBlank(message = "El teléfono / WhatsApp es obligatorio")
    @Size(max = 40, message = "El teléfono no puede exceder 40 caracteres")
    private String telefonoWhatsapp;

    @Size(max = 255, message = "La dirección no puede exceder 255 caracteres")
    private String direccion;
}
