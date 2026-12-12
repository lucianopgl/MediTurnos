package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoPago;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.TipoPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PagoResponseDTO {

    private Long id;
    private Long turnoId;
    private Long packPacienteId;
    private Long pacienteId;
    private Long profesionalId;
    private TipoPago tipoPago;
    private String comprobanteReferencia;
    private String medioPago;
    private BigDecimal monto;
    private BigDecimal montoAplicado;
    private BigDecimal excedenteSaldoFavor;
    private EstadoPago estadoPago;
    private LocalDateTime fechaPago;
    private EstadoTurno estadoTurnoActual;
    private BigDecimal saldoPendienteTurno;
    private BigDecimal saldoPendientePack;
    private BigDecimal saldoFavorActual;
    private EstadoFinancieroPack estadoFinancieroPack;
    private String resumenCuotaActual;
    private String observaciones;
    private List<ImputacionCuotaDTO> imputaciones;
}
