package utn.frc.backend.mediturnos.reservas.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TurnoRequestDTO {

    private Long pacienteId;

    @NotNull(message = "El profesionalId es obligatorio")
    private Long profesionalId;

    @NotNull(message = "El servicioId es obligatorio")
    private Long servicioId;

    private Long packPacienteId;

    @NotNull(message = "La fecha del turno es obligatoria")
    private LocalDate fecha;

    @NotNull(message = "La hora de inicio del turno es obligatoria")
    private LocalTime horaInicio;

    @Size(max = 255, message = "La dirección de visita no puede exceder 255 caracteres")
    private String direccionDomicilio;

    @Size(max = 40, message = "El medio de pago preferido no puede exceder 40 caracteres")
    private String medioPagoPreferido;
}
