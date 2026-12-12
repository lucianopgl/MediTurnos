package utn.frc.backend.mediturnos.catalogo.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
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
public class PackOfertaRequestDTO {

    private Long profesionalId;

    @NotNull(message = "El servicio médico del pack es obligatorio")
    private Long servicioId;

    @NotBlank(message = "El nombre del pack es obligatorio")
    @Size(max = 150, message = "El nombre del pack no puede superar los 150 caracteres")
    private String nombre;

    @Size(max = 300, message = "La descripción no puede superar los 300 caracteres")
    private String descripcion;

    @NotNull(message = "La cantidad de sesiones es obligatoria")
    @Min(value = 2, message = "Un pack debe incluir al menos 2 sesiones")
    private Integer cantidadSesiones;

    @NotNull(message = "El precio especial total es obligatorio")
    @DecimalMin(value = "0.00", message = "El precio total no puede ser negativo")
    private BigDecimal precioTotal;

    @NotNull(message = "La cantidad de cuotas sugeridas es obligatoria")
    @Min(value = 1, message = "Debe permitir al menos 1 cuota")
    private Integer cantidadCuotasDefault;

    @Min(value = 1, message = "Los días de vigencia deben ser al menos 1")
    private Integer diasVigencia;

    private Boolean activo;
}
