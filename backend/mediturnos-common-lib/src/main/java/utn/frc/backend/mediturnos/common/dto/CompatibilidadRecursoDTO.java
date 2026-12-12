package utn.frc.backend.mediturnos.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;

import java.math.BigDecimal;
import java.util.List;

/**
 * Contrato de recurso compartido entre ms-catalogo-recursos y ms-reservas (FUNC-05).
 * Representa la respuesta sustantiva de compatibilidad de catálogo en GET /api/catalogo/compatibilidad
 * una vez evaluadas RN-01 y RN-02, proveyendo a ms-reservas la modalidad, los IDs lógicos, duración
 * y costo para ejecutar la validación de no colisión horaria tripartita (RN-03).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompatibilidadRecursoDTO {

    private Long profesionalId;
    private Long servicioId;
    private Integer duracionMinutos;
    private BigDecimal costo;
    private ModalidadAtencion modalidad;
    private Long sedeId;
    private String sedeNombre;
    private Long consultorioFijoId;
    private String consultorioCodigo;
    private List<Long> equipamientosIds;
    private String profesionalNombreCompleto;
    private String profesionalEmail;
    private String profesionalTelefonoWhatsapp;
}
