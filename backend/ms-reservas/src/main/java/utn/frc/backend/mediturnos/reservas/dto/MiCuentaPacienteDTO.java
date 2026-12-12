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
public class MiCuentaPacienteDTO {

    private Long pacienteId;
    private String pacienteNombreCompleto;
    private BigDecimal saldoPendienteTotalGeneral;
    private BigDecimal saldoAtrasadoTotalGeneral;
    private BigDecimal saldoFavorTotalGeneral;
    private List<CuentaCorrienteClienteDTO> cuentasPorProfesional;
    private List<PagoResponseDTO> pagosRecientes;
}
