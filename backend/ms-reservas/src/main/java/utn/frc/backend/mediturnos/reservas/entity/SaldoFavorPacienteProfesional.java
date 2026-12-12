package utn.frc.backend.mediturnos.reservas.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "saldos_favor_paciente_profesional",
        schema = "schema_reservas",
        uniqueConstraints = @UniqueConstraint(name = "uk_saldo_favor_pac_prof", columnNames = {"paciente_id", "profesional_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SaldoFavorPacienteProfesional {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "paciente_id", nullable = false)
    private Paciente paciente;

    @Column(name = "profesional_id", nullable = false)
    private Long profesionalId;

    @Column(name = "saldo_favor", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal saldoFavor = BigDecimal.ZERO;

    @UpdateTimestamp
    @Column(name = "fecha_actualizacion", nullable = false)
    private LocalDateTime fechaActualizacion;
}
