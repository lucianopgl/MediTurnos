package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategoriaClienteRequestDTO {

    private Long profesionalId;

    @NotBlank(message = "El nombre de la categoría es obligatorio")
    @Size(max = 80, message = "El nombre de la categoría no puede superar los 80 caracteres")
    private String nombre;

    @NotNull(message = "El porcentaje de descuento es obligatorio")
    @DecimalMin(value = "0.00", message = "El porcentaje de descuento no puede ser negativo")
    @DecimalMax(value = "100.00", message = "El porcentaje de descuento no puede superar el 100%")
    private BigDecimal porcentajeDescuento;

    private Boolean esPorDefecto;

    private Boolean activo;
}
