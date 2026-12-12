package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DevolucionSesionPackRequestDTO {

    @NotNull(message = "El turnoId es obligatorio para devolver la sesión al pack")
    private Long turnoId;

    @Size(max = 255, message = "El motivo no puede superar los 255 caracteres")
    private String motivo;
}
