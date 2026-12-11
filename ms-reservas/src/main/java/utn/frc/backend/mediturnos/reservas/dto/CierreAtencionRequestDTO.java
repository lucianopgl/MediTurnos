package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CierreAtencionRequestDTO {

    @NotNull(message = "Debe indicar si el paciente asistió a la consulta (asistio: true/false)")
    private Boolean asistio; // true -> ATENDIDO, false -> AUSENTE
}
