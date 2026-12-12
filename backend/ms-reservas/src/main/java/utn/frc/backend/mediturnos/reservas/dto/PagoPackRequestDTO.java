package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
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
public class PagoPackRequestDTO {

    @Size(max = 100, message = "El comprobante no puede superar los 100 caracteres")
    private String comprobanteReferencia;

    @Size(max = 50, message = "El medio de pago no puede superar los 50 caracteres")
    private String medioPago;

    @NotNull(message = "El monto es obligatorio")
    @DecimalMin(value = "0.01", message = "El monto debe ser positivo")
    private BigDecimal monto;

    @Min(value = 1, message = "El número de cuota debe ser mayor o igual a 1")
    private Integer cuotaNumero;

    private Long turnoId;

    @Size(max = 255, message = "Las observaciones no pueden superar los 255 caracteres")
    private String observaciones;
}
