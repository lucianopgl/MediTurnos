package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategoriaClienteResponseDTO {

    private Long id;
    private Long profesionalId;
    private String nombre;
    private BigDecimal porcentajeDescuento;
    private Boolean esPorDefecto;
    private Boolean activo;
}
