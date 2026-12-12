package utn.frc.backend.mediturnos.reservas.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class ServicioResumenDTO {

    private Long id;
    private String nombre;
    private Integer duracionMinutos;
    private BigDecimal costo;
    private Boolean activo;
}
