package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EstadoRecursoCatalogoResponseDTO {
    private TipoRecursoCatalogo tipoRecurso;
    private Long recursoId;
    private Boolean activo;
    private boolean reprogramacionAplicada;
    private int cantidadTurnosAfectados;
    private List<Long> turnosAfectadosIds;
}
