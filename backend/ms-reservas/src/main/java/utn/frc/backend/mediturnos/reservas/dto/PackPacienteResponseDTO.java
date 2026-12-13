package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PackPacienteResponseDTO {

    private Long id;
    private Long pacienteId;
    private String pacienteNombreCompleto;
    private Long profesionalId;
    private String profesionalNombreCompleto;
    private Long servicioId;
    private Long packOfertaId;
    private String nombrePack;
    private Integer cantidadSesionesTotal;
    private Integer sesionesConsumidas;
    private Integer sesionesRestantes;
    private Integer sesionesEjecutadas;
    private BigDecimal precioListaUnitario;
    private BigDecimal precioTotal;
    private BigDecimal ahorroEstimado;
    private Integer cantidadCuotas;
    private BigDecimal montoPagado;
    private BigDecimal saldoPendiente;
    private EstadoPackPaciente estado;
    private String medioPagoPreferido;
    private EstadoFinancieroPack estadoFinanciero;
    private BigDecimal saldoAtrasado;
    private BigDecimal montoAdelantado;
    private Integer cuotasPagadasCount;
    private Integer cuotaActualNumero;
    private Integer ultimaCuotaPagadaNumero;
    private String resumenCuotaActual;
    private LocalDateTime fechaCompra;
    private LocalDate fechaVencimiento;
    private List<CuotaPackResponseDTO> cuotas;
}
