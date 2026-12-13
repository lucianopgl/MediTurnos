package utn.frc.backend.mediturnos.reservas.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import utn.frc.backend.mediturnos.common.enums.EstadoPackPaciente;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "packs_paciente", schema = "schema_reservas")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackPaciente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "paciente_id", nullable = false)
    private Paciente paciente;

    @Column(name = "profesional_id", nullable = false)
    private Long profesionalId;

    @Column(name = "servicio_id", nullable = false)
    private Long servicioId;

    @Column(name = "pack_oferta_id")
    private Long packOfertaId;

    @Column(name = "nombre_pack", nullable = false, length = 150)
    private String nombrePack;

    @Column(name = "cantidad_sesiones_total", nullable = false)
    private Integer cantidadSesionesTotal;

    @Column(name = "sesiones_consumidas", nullable = false)
    @Builder.Default
    private Integer sesionesConsumidas = 0;

    @Column(name = "sesiones_ejecutadas", nullable = false)
    @Builder.Default
    private Integer sesionesEjecutadas = 0;

    @Column(name = "precio_lista_unitario", nullable = false, precision = 10, scale = 2)
    private BigDecimal precioListaUnitario;

    @Column(name = "precio_total", nullable = false, precision = 10, scale = 2)
    private BigDecimal precioTotal;

    @Column(name = "cantidad_cuotas", nullable = false)
    private Integer cantidadCuotas;

    @Column(name = "monto_pagado", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal montoPagado = BigDecimal.ZERO;

    @Column(name = "saldo_pendiente", nullable = false, precision = 10, scale = 2)
    private BigDecimal saldoPendiente;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private EstadoPackPaciente estado = EstadoPackPaciente.ACTIVO;

    @Column(name = "medio_pago_preferido", length = 40)
    private String medioPagoPreferido;

    @CreationTimestamp
    @Column(name = "fecha_compra", nullable = false, updatable = false)
    private LocalDateTime fechaCompra;

    @Column(name = "fecha_vencimiento")
    private LocalDate fechaVencimiento;

    @OneToMany(mappedBy = "packPaciente", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("numeroCuota ASC")
    @Builder.Default
    private List<CuotaPack> cuotas = new ArrayList<>();
}
