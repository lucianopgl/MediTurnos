package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ResumenFinancieroProfesionalDTO {

    private Long profesionalId;
    private BigDecimal totalCobrado;
    private BigDecimal totalCobradoEfectivo;
    private BigDecimal totalCobradoOtrosMedios;
    private BigDecimal saldoPendienteTurnos;
    private BigDecimal saldoPendientePacks;
    private BigDecimal saldoPendienteTotal;
    private BigDecimal saldoAtrasadoTotal;
    private BigDecimal saldoFavorVigenteClientes;
    private BigDecimal totalBonificadoCategorias;
    private BigDecimal totalAhorroPacks;
    private Integer sesionesAtendidas;
    private Integer turnosSueltosAtendidos;
    private Integer sesionesPackAtendidas;
    private Integer packsActivos;
    private Integer pacientesAtrasados;
    private Integer pacientesAlDia;
    private Integer pacientesAdelantados;
    private List<PagoResponseDTO> movimientosRecientes;
}
