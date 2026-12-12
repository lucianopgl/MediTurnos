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
public class TarifaPacienteDTO {

    private Long pacienteId;
    private Long profesionalId;
    private Long servicioId;
    private String servicioNombre;
    private BigDecimal precioLista;
    private Long categoriaClienteId;
    private String categoriaClienteNombre;
    private BigDecimal porcentajeDescuento;
    private BigDecimal montoDescuento;
    private BigDecimal precioFinal;
    private BigDecimal saldoFavorDisponible;
    private List<PackPacienteResponseDTO> packsActivosDisponibles;
}
