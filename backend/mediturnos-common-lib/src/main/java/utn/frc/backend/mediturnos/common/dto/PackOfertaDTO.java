package utn.frc.backend.mediturnos.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * Contrato de oferta de pack de sesiones compartido entre ms-catalogo-recursos y ms-reservas (ADR 002).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PackOfertaDTO {

    private Long id;
    private Long profesionalId;
    private String profesionalNombreCompleto;
    private Long servicioId;
    private String servicioNombre;
    private BigDecimal precioListaUnitario;
    private String nombre;
    private String descripcion;
    private Integer cantidadSesiones;
    private BigDecimal precioTotal;
    private Integer cantidadCuotasDefault;
    private Integer diasVigencia;
    private Boolean activo;
}
