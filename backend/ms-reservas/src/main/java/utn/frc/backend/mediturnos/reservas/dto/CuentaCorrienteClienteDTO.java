package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CuentaCorrienteClienteDTO {

    private Long pacienteId;
    private String pacienteNombreCompleto;
    private String dni;
    private String email;
    private String telefonoWhatsapp;
    private Long profesionalId;
    private String profesionalNombreCompleto;
    private Long categoriaId;
    private String categoriaNombre;
    private BigDecimal porcentajeDescuento;
    private BigDecimal saldoFavor;
    private BigDecimal saldoPendienteTurnos;
    private BigDecimal saldoPendientePacks;
    private BigDecimal saldoPendienteTotal;
    private BigDecimal saldoAtrasado;
    private EstadoFinancieroPack estadoCuenta;
    private List<TurnoResponseDTO> turnosConSaldo;
    private List<PackPacienteResponseDTO> packs;
    private List<PagoResponseDTO> pagosRecientes;
}
