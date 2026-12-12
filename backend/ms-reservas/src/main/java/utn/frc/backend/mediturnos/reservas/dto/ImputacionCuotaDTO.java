package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.EstadoCuotaPack;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImputacionCuotaDTO {

    private Long cuotaPackId;
    private Integer numeroCuota;
    private BigDecimal montoImputado;
    private Long turnoId;
    private EstadoCuotaPack estadoCuotaResultante;
}
