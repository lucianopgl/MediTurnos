package utn.frc.backend.mediturnos.reservas.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.EstadoFinancieroPack;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TurnoResponseDTO {

    private Long id;
    private Long pacienteId;
    private String pacienteNombreCompleto;
    private Long profesionalId;
    private Long servicioId;
    private Long consultorioId;
    private Long sedeId;
    private ModalidadAtencion modalidad;
    private String direccionDomicilio;
    private List<Long> equipamientosIds;
    private LocalDate fecha;
    private LocalTime horaInicio;
    private LocalTime horaFin;
    private BigDecimal precioLista;
    private BigDecimal porcentajeDescuento;
    private String categoriaClienteNombre;
    private BigDecimal costoAcordado;
    private BigDecimal montoPagado;
    private BigDecimal saldoPendiente;
    private Long packPacienteId;
    private String packNombre;
    private Integer numeroSesionPack;
    private Integer packCantidadSesionesTotal;
    private Integer packCuotaActualNumero;
    private Integer packCantidadCuotas;
    private EstadoFinancieroPack packEstadoFinanciero;
    private Boolean sesionPackDevuelta;
    private EstadoTurno estado;
    private Boolean pagado;
    private String medioPagoPreferido;
    private LocalDateTime fechaCreacion;
    private LocalDateTime fechaActualizacion;
}
