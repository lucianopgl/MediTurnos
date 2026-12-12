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
public class EstadoRecursoCatalogoRequestDTO {

    @NotNull(message = "El estado activo/operativo es obligatorio")
    private Boolean activo;

    private Boolean reprogramarTurnosFuturos;

    @Size(max = 250, message = "El motivo no puede superar los 250 caracteres")
    private String motivo;
}
