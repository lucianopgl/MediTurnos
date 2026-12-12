package utn.frc.backend.mediturnos.reservas.entity;

import jakarta.persistence.*;
import lombok.*;
import utn.frc.backend.mediturnos.common.enums.EstadoCuotaPack;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "cuotas_pack",
        schema = "schema_reservas",
        uniqueConstraints = @UniqueConstraint(name = "uk_cuota_pack_num", columnNames = {"pack_paciente_id", "numero_cuota"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CuotaPack {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pack_paciente_id", nullable = false)
    private PackPaciente packPaciente;

    @Column(name = "numero_cuota", nullable = false)
    private Integer numeroCuota;

    @Column(name = "sesion_referencia", nullable = false)
    private Integer sesionReferencia;

    @Column(name = "monto_esperado", nullable = false, precision = 10, scale = 2)
    private BigDecimal montoEsperado;

    @Column(name = "monto_pagado", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal montoPagado = BigDecimal.ZERO;

    @Column(name = "saldo_pendiente", nullable = false, precision = 10, scale = 2)
    private BigDecimal saldoPendiente;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private EstadoCuotaPack estado = EstadoCuotaPack.PENDIENTE;

    @Column(name = "fecha_ultimo_pago")
    private LocalDateTime fechaUltimoPago;

    @Column(name = "ultimo_turno_id")
    private Long ultimoTurnoId;
}
