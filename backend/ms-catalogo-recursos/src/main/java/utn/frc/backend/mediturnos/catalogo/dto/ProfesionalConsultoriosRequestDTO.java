package utn.frc.backend.mediturnos.catalogo.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProfesionalConsultoriosRequestDTO {

    @NotNull(message = "La lista de consultorios es obligatoria")
    private List<Long> consultoriosIds;
}
