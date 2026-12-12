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
public class CierreAtencionRequestDTO {

    @NotNull(message = "Debe indicar si el paciente asistió a la consulta (asistio: true/false)")
    private Boolean asistio; // true -> ATENDIDO, false -> AUSENTE

    private Boolean registrarPago;

    @DecimalMin(value = "0.00", message = "El monto del cobro no puede ser negativo")
    private BigDecimal montoPago;

    @Size(max = 50, message = "El medio de pago no puede superar los 50 caracteres")
    private String medioPago;

    @Size(max = 100, message = "El comprobante no puede superar los 100 caracteres")
    private String comprobanteReferencia;

    @Min(value = 1, message = "El número de cuota debe ser mayor o igual a 1")
    private Integer cuotaNumeroPack;

    @Size(max = 255, message = "Las observaciones del pago no pueden superar los 255 caracteres")
    private String observacionesPago;

    private Boolean devolverSesionPack;
}
