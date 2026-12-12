package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImpactoRecursoTurnosDTO {
    private TipoRecursoCatalogo tipoRecurso;
    private Long recursoId;
    private long totalTurnosHistoricos;
    private int turnosFuturosActivos;
    private boolean eliminacionFisicaPermitida;
}
