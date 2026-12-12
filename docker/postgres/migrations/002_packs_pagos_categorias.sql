-- =============================================================================
-- MIGRACIÓN 002: Categorías/Descuentos por Cliente, Pagos Parciales, Saldo a Favor,
--                Packs de Sesiones, Plan de Cuotas y Cuenta Corriente por Profesional
-- Idempotente: segura de ejecutar sobre bases existentes con datos previos.
-- =============================================================================

BEGIN;

-- 1. schema_catalogo.packs_oferta
CREATE TABLE IF NOT EXISTS schema_catalogo.packs_oferta (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL REFERENCES schema_catalogo.profesionales(id),
    servicio_id BIGINT NOT NULL REFERENCES schema_catalogo.servicios(id),
    nombre VARCHAR(150) NOT NULL,
    descripcion VARCHAR(300),
    cantidad_sesiones INT NOT NULL CHECK (cantidad_sesiones >= 2),
    precio_total NUMERIC(10, 2) NOT NULL CHECK (precio_total >= 0),
    cantidad_cuotas_default INT NOT NULL CHECK (cantidad_cuotas_default >= 1 AND cantidad_cuotas_default <= cantidad_sesiones),
    dias_vigencia INT CHECK (dias_vigencia IS NULL OR dias_vigencia >= 1),
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_packs_oferta_prof_serv
    ON schema_catalogo.packs_oferta(profesional_id, servicio_id, activo);

-- 2. Categorías y saldos a favor por (paciente, profesional) en schema_reservas
CREATE TABLE IF NOT EXISTS schema_reservas.categorias_cliente_profesional (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL,
    nombre VARCHAR(80) NOT NULL,
    porcentaje_descuento NUMERIC(5, 2) NOT NULL CHECK (porcentaje_descuento >= 0 AND porcentaje_descuento <= 100),
    es_por_defecto BOOLEAN NOT NULL DEFAULT FALSE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_cat_prof_nombre UNIQUE (profesional_id, nombre)
);

CREATE TABLE IF NOT EXISTS schema_reservas.paciente_categorias_profesional (
    id BIGSERIAL PRIMARY KEY,
    paciente_id BIGINT NOT NULL REFERENCES schema_reservas.pacientes(id),
    profesional_id BIGINT NOT NULL,
    categoria_id BIGINT NOT NULL REFERENCES schema_reservas.categorias_cliente_profesional(id),
    observaciones VARCHAR(255),
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_pac_prof_categoria UNIQUE (paciente_id, profesional_id)
);

CREATE TABLE IF NOT EXISTS schema_reservas.saldos_favor_paciente_profesional (
    id BIGSERIAL PRIMARY KEY,
    paciente_id BIGINT NOT NULL REFERENCES schema_reservas.pacientes(id),
    profesional_id BIGINT NOT NULL,
    saldo_favor NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (saldo_favor >= 0),
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_saldo_favor_pac_prof UNIQUE (paciente_id, profesional_id)
);

-- 3. Packs adquiridos y cuotas en schema_reservas
CREATE TABLE IF NOT EXISTS schema_reservas.packs_paciente (
    id BIGSERIAL PRIMARY KEY,
    paciente_id BIGINT NOT NULL REFERENCES schema_reservas.pacientes(id),
    profesional_id BIGINT NOT NULL,
    servicio_id BIGINT NOT NULL,
    pack_oferta_id BIGINT,
    nombre_pack VARCHAR(150) NOT NULL,
    cantidad_sesiones_total INT NOT NULL CHECK (cantidad_sesiones_total >= 1),
    sesiones_consumidas INT NOT NULL DEFAULT 0 CHECK (sesiones_consumidas >= 0),
    sesiones_ejecutadas INT NOT NULL DEFAULT 0 CHECK (sesiones_ejecutadas >= 0),
    precio_lista_unitario NUMERIC(10, 2) NOT NULL CHECK (precio_lista_unitario >= 0),
    precio_total NUMERIC(10, 2) NOT NULL CHECK (precio_total >= 0),
    cantidad_cuotas INT NOT NULL CHECK (cantidad_cuotas >= 1),
    monto_pagado NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (monto_pagado >= 0),
    saldo_pendiente NUMERIC(10, 2) NOT NULL CHECK (saldo_pendiente >= 0),
    estado VARCHAR(30) NOT NULL,
    fecha_compra TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_vencimiento DATE,
    CONSTRAINT chk_pack_pac_estado CHECK (estado IN ('ACTIVO', 'COMPLETADO', 'VENCIDO', 'CANCELADO'))
);

CREATE INDEX IF NOT EXISTS idx_packs_pac_pac_prof
    ON schema_reservas.packs_paciente(paciente_id, profesional_id, estado);

CREATE TABLE IF NOT EXISTS schema_reservas.cuotas_pack (
    id BIGSERIAL PRIMARY KEY,
    pack_paciente_id BIGINT NOT NULL REFERENCES schema_reservas.packs_paciente(id) ON DELETE CASCADE,
    numero_cuota INT NOT NULL CHECK (numero_cuota >= 1),
    sesion_referencia INT NOT NULL CHECK (sesion_referencia >= 1),
    monto_esperado NUMERIC(10, 2) NOT NULL CHECK (monto_esperado >= 0),
    monto_pagado NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (monto_pagado >= 0),
    saldo_pendiente NUMERIC(10, 2) NOT NULL CHECK (saldo_pendiente >= 0),
    estado VARCHAR(20) NOT NULL,
    fecha_ultimo_pago TIMESTAMP,
    ultimo_turno_id BIGINT,
    CONSTRAINT uk_cuota_pack_num UNIQUE (pack_paciente_id, numero_cuota),
    CONSTRAINT chk_cuota_pack_estado CHECK (estado IN ('PENDIENTE', 'PARCIAL', 'PAGADA'))
);

-- 4. Extensión contable de schema_reservas.turnos
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS precio_lista NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS porcentaje_descuento NUMERIC(5, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS categoria_cliente_nombre VARCHAR(80);
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS monto_pagado NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS saldo_pendiente NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS pack_paciente_id BIGINT REFERENCES schema_reservas.packs_paciente(id);
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS numero_sesion_pack INT;
ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS sesion_pack_devuelta BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE schema_reservas.turnos
SET precio_lista = CASE WHEN precio_lista = 0 THEN costo_acordado ELSE precio_lista END,
    categoria_cliente_nombre = COALESCE(categoria_cliente_nombre, 'Esporádico'),
    monto_pagado = CASE WHEN pagado = TRUE AND monto_pagado = 0 THEN costo_acordado ELSE monto_pagado END,
    saldo_pendiente = CASE WHEN pagado = TRUE THEN 0.00 ELSE GREATEST(costo_acordado - monto_pagado, 0.00) END
WHERE pack_paciente_id IS NULL;

-- 5. Extensión de schema_reservas.pagos + tabla de imputaciones a cuotas
ALTER TABLE schema_reservas.pagos
    ALTER COLUMN turno_id DROP NOT NULL;
ALTER TABLE schema_reservas.pagos
    ADD COLUMN IF NOT EXISTS pack_paciente_id BIGINT REFERENCES schema_reservas.packs_paciente(id);
ALTER TABLE schema_reservas.pagos
    ADD COLUMN IF NOT EXISTS paciente_id BIGINT REFERENCES schema_reservas.pacientes(id);
ALTER TABLE schema_reservas.pagos
    ADD COLUMN IF NOT EXISTS profesional_id BIGINT;
ALTER TABLE schema_reservas.pagos
    ADD COLUMN IF NOT EXISTS tipo_pago VARCHAR(20) NOT NULL DEFAULT 'TURNO';
ALTER TABLE schema_reservas.pagos
    ADD COLUMN IF NOT EXISTS excedente_saldo_favor NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE schema_reservas.pagos
    ADD COLUMN IF NOT EXISTS observaciones VARCHAR(255);

UPDATE schema_reservas.pagos p
SET paciente_id = COALESCE(p.paciente_id, t.paciente_id),
    profesional_id = COALESCE(p.profesional_id, t.profesional_id)
FROM schema_reservas.turnos t
WHERE p.turno_id = t.id
  AND (p.paciente_id IS NULL OR p.profesional_id IS NULL);

ALTER TABLE schema_reservas.pagos
    ALTER COLUMN paciente_id SET NOT NULL;
ALTER TABLE schema_reservas.pagos
    ALTER COLUMN profesional_id SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_pago_tipo'
          AND conrelid = 'schema_reservas.pagos'::regclass
    ) THEN
        ALTER TABLE schema_reservas.pagos
            ADD CONSTRAINT chk_pago_tipo CHECK (tipo_pago IN ('TURNO', 'PACK_CUOTA'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS schema_reservas.imputaciones_pago_cuota (
    id BIGSERIAL PRIMARY KEY,
    pago_id BIGINT NOT NULL REFERENCES schema_reservas.pagos(id) ON DELETE CASCADE,
    cuota_pack_id BIGINT NOT NULL REFERENCES schema_reservas.cuotas_pack(id) ON DELETE CASCADE,
    monto_imputado NUMERIC(10, 2) NOT NULL CHECK (monto_imputado > 0),
    turno_id BIGINT REFERENCES schema_reservas.turnos(id)
);

-- 6. Seed idempotente (catálogo y reservas)
INSERT INTO schema_catalogo.packs_oferta (
    id, profesional_id, servicio_id, nombre, descripcion, cantidad_sesiones, precio_total, cantidad_cuotas_default, dias_vigencia, activo
) VALUES
    (1, 1, 5, 'Pack 4 Controles Cardiológicos', '4 consultas cardiológicas clínicas con precio promocional y cuotas flexibles', 4, 48000.00, 4, 90, TRUE),
    (2, 1, 1, 'Pack 3 Evaluaciones con ECG', '3 consultas cardiológicas con electrocardiograma incluido', 3, 39000.00, 3, 60, TRUE),
    (3, 2, 5, 'Pack 4 Controles Cardiológicos Dra. Martínez', '4 consultas clínicas con precio especial presencial o domiciliario', 4, 48000.00, 4, 90, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO schema_reservas.categorias_cliente_profesional (id, profesional_id, nombre, porcentaje_descuento, es_por_defecto, activo) VALUES
    (1, 1, 'Esporádico', 0.00,  TRUE,  TRUE),
    (2, 1, 'Habitual',   15.00, FALSE, TRUE),
    (3, 1, 'VIP',        25.00, FALSE, TRUE),
    (4, 2, 'Esporádico', 0.00,  TRUE,  TRUE),
    (5, 2, 'Habitual',   10.00, FALSE, TRUE),
    (6, 2, 'VIP',        20.00, FALSE, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO schema_reservas.paciente_categorias_profesional (id, paciente_id, profesional_id, categoria_id, observaciones) VALUES
    (1, 1, 1, 2, 'Paciente en seguimiento cardiológico habitual'),
    (2, 2, 1, 3, 'Paciente VIP con control integral')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('schema_catalogo.packs_oferta', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.packs_oferta), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.categorias_cliente_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.categorias_cliente_profesional), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.paciente_categorias_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.paciente_categorias_profesional), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.saldos_favor_paciente_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.saldos_favor_paciente_profesional), 1), false);
SELECT setval(pg_get_serial_sequence('schema_reservas.packs_paciente', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.packs_paciente), 1), false);
SELECT setval(pg_get_serial_sequence('schema_reservas.cuotas_pack', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.cuotas_pack), 1), false);
SELECT setval(pg_get_serial_sequence('schema_reservas.imputaciones_pago_cuota', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.imputaciones_pago_cuota), 1), false);

COMMIT;
