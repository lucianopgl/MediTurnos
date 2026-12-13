package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.Min;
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
public class PackPacienteRequestDTO {

    @NotNull(message = "La oferta de pack es obligatoria")
    private Long packOfertaId;

    private Long pacienteId;

    @Min(value = 1, message = "La cantidad de cuotas debe ser al menos 1")
    private Integer cantidadCuotas;

    @Size(max = 40, message = "El medio de pago preferido no puede exceder 40 caracteres")
    private String medioPagoPreferido;
}
