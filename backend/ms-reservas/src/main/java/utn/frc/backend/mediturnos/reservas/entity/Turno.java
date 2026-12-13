package utn.frc.backend.mediturnos.reservas.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import utn.frc.backend.mediturnos.common.enums.EstadoTurno;
import utn.frc.backend.mediturnos.common.enums.ModalidadAtencion;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "turnos", schema = "schema_reservas")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Turno {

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

    @Column(name = "consultorio_id")
    private Long consultorioId;

    @Column(name = "sede_id")
    private Long sedeId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private ModalidadAtencion modalidad = ModalidadAtencion.PRESENCIAL;

    @Column(name = "direccion_domicilio", length = 255)
    private String direccionDomicilio;

    @Column(nullable = false)
    private LocalDate fecha;

    @Column(name = "hora_inicio", nullable = false)
    private LocalTime horaInicio;

    @Column(name = "hora_fin", nullable = false)
    private LocalTime horaFin;

    @Column(name = "precio_lista", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal precioLista = BigDecimal.ZERO;

    @Column(name = "porcentaje_descuento", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal porcentajeDescuento = BigDecimal.ZERO;

    @Column(name = "categoria_cliente_nombre", length = 80)
    private String categoriaClienteNombre;

    @Column(name = "costo_acordado", nullable = false, precision = 10, scale = 2)
    private BigDecimal costoAcordado;

    @Column(name = "monto_pagado", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal montoPagado = BigDecimal.ZERO;

    @Column(name = "saldo_pendiente", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal saldoPendiente = BigDecimal.ZERO;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pack_paciente_id")
    private PackPaciente packPaciente;

    @Column(name = "numero_sesion_pack")
    private Integer numeroSesionPack;

    @Column(name = "sesion_pack_devuelta", nullable = false)
    @Builder.Default
    private Boolean sesionPackDevuelta = false;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private EstadoTurno estado;

    @Column(nullable = false)
    @Builder.Default
    private Boolean pagado = false;

    @Column(name = "medio_pago_preferido", length = 40)
    private String medioPagoPreferido;

    @CreationTimestamp
    @Column(name = "fecha_creacion", nullable = false, updatable = false)
    private LocalDateTime fechaCreacion;

    @UpdateTimestamp
    @Column(name = "fecha_actualizacion")
    private LocalDateTime fechaActualizacion;

    @OneToMany(mappedBy = "turno", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<TurnoEquipamiento> equipamientos = new ArrayList<>();

    public void agregarEquipamiento(Long equipamientoId) {
        TurnoEquipamiento te = TurnoEquipamiento.builder()
                .turno(this)
                .equipamientoId(equipamientoId)
                .build();
        this.equipamientos.add(te);
    }
}
