package utn.frc.backend.mediturnos.reservas.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(
        name = "categorias_cliente_profesional",
        schema = "schema_reservas",
        uniqueConstraints = @UniqueConstraint(name = "uk_cat_prof_nombre", columnNames = {"profesional_id", "nombre"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategoriaClienteProfesional {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "profesional_id", nullable = false)
    private Long profesionalId;

    @Column(nullable = false, length = 80)
    private String nombre;

    @Column(name = "porcentaje_descuento", nullable = false, precision = 5, scale = 2)
    private BigDecimal porcentajeDescuento;

    @Column(name = "es_por_defecto", nullable = false)
    @Builder.Default
    private Boolean esPorDefecto = false;

    @Column(nullable = false)
    @Builder.Default
    private Boolean activo = true;
}
