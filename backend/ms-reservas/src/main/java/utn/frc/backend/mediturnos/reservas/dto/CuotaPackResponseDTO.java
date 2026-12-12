package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.EstadoCuotaPack;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CuotaPackResponseDTO {

    private Long id;
    private Integer numeroCuota;
    private Integer sesionReferencia;
    private BigDecimal montoEsperado;
    private BigDecimal montoPagado;
    private BigDecimal saldoPendiente;
    private EstadoCuotaPack estado;
    private LocalDateTime fechaUltimoPago;
    private Long ultimoTurnoId;
}
