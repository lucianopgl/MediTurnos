package utn.frc.backend.mediturnos.catalogo.dto;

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
public class ProfesionalPerfilUpdateRequestDTO {

    @NotBlank(message = "El teléfono o WhatsApp es obligatorio")
    @Size(max = 40, message = "El teléfono no puede superar 40 caracteres")
    private String telefonoWhatsapp;
}
