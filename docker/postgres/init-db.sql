-- =============================================================================
-- MEDITURNOS API — INICIALIZACIÓN DE ESQUEMAS Y DATOS DE PRUEBA (TPI 2026)
-- Universidad Tecnológica Nacional — Facultad Regional Córdoba (UTN FRC)
-- Cátedra: Backend de Aplicaciones — Grupo 06 (Comisión 3K4)
--
-- Cumple estrictamente:
--   * ADR 001: Única instancia PostgreSQL 16 con aislamiento lógico estricto
--     en dos esquemas (`schema_catalogo` y `schema_reservas`) SIN claves
--     foráneas ni consultas cruzadas entre esquemas.
--   * DER Sección 7 del README.md (10 tablas en catálogo + 5 tablas en reservas).
--   * Seed Data preconfigurados y sincronizados con Keycloak (`realm-export.json`)
--     para verificar CV-01 a CV-08 de extremo a extremo.
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS schema_catalogo;
CREATE SCHEMA IF NOT EXISTS schema_reservas;

-- =============================================================================
-- ESQUEMA 1: schema_catalogo (Administrado exclusivamente por ms-catalogo-recursos)
-- =============================================================================

CREATE TABLE IF NOT EXISTS schema_catalogo.sedes (
    id BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL UNIQUE,
    direccion VARCHAR(255) NOT NULL,
    telefono VARCHAR(50),
    activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schema_catalogo.consultorios (
    id BIGSERIAL PRIMARY KEY,
    sede_id BIGINT NOT NULL REFERENCES schema_catalogo.sedes(id),
    codigo_nombre VARCHAR(80) NOT NULL,
    operativo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uk_consultorio_sede_codigo UNIQUE (sede_id, codigo_nombre)
);

CREATE TABLE IF NOT EXISTS schema_catalogo.especialidades (
    id BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schema_catalogo.profesionales (
    id BIGSERIAL PRIMARY KEY,
    keycloak_sub VARCHAR(64) NOT NULL UNIQUE,
    especialidad_id BIGINT NOT NULL REFERENCES schema_catalogo.especialidades(id),
    matricula VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono_whatsapp VARCHAR(40),
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schema_catalogo.profesional_consultorios (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL REFERENCES schema_catalogo.profesionales(id) ON DELETE CASCADE,
    consultorio_id BIGINT NOT NULL REFERENCES schema_catalogo.consultorios(id),
    CONSTRAINT uk_profesional_consultorio UNIQUE (profesional_id, consultorio_id)
);

CREATE TABLE IF NOT EXISTS schema_catalogo.horarios_profesional (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL REFERENCES schema_catalogo.profesionales(id),
    dia_semana VARCHAR(20) NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    modalidad VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL',
    consultorio_id BIGINT REFERENCES schema_catalogo.consultorios(id),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_horario_rango CHECK (hora_fin > hora_inicio),
    CONSTRAINT chk_horario_modalidad CHECK (modalidad IN ('PRESENCIAL', 'DOMICILIO')),
    CONSTRAINT chk_horario_modalidad_consultorio CHECK (
        (modalidad = 'PRESENCIAL' AND consultorio_id IS NOT NULL)
        OR (modalidad = 'DOMICILIO' AND consultorio_id IS NULL)
    )
);

CREATE TABLE IF NOT EXISTS schema_catalogo.bloqueos_profesional (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL REFERENCES schema_catalogo.profesionales(id),
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    motivo VARCHAR(255),
    CONSTRAINT chk_bloqueo_rango CHECK (hora_fin > hora_inicio)
);

CREATE TABLE IF NOT EXISTS schema_catalogo.servicios (
    id BIGSERIAL PRIMARY KEY,
    especialidad_id BIGINT NOT NULL REFERENCES schema_catalogo.especialidades(id),
    nombre VARCHAR(150) NOT NULL,
    descripcion VARCHAR(255),
    duracion_minutos INT NOT NULL CHECK (duracion_minutos > 0),
    costo NUMERIC(10, 2) NOT NULL CHECK (costo >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schema_catalogo.profesional_servicios (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL REFERENCES schema_catalogo.profesionales(id),
    servicio_id BIGINT NOT NULL REFERENCES schema_catalogo.servicios(id),
    CONSTRAINT uk_profesional_servicio UNIQUE (profesional_id, servicio_id)
);

CREATE TABLE IF NOT EXISTS schema_catalogo.equipamientos (
    id BIGSERIAL PRIMARY KEY,
    sede_id BIGINT NOT NULL REFERENCES schema_catalogo.sedes(id),
    nombre VARCHAR(150) NOT NULL,
    codigo_inventario VARCHAR(80) NOT NULL UNIQUE,
    operativo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schema_catalogo.servicio_equipamientos (
    id BIGSERIAL PRIMARY KEY,
    servicio_id BIGINT NOT NULL REFERENCES schema_catalogo.servicios(id),
    equipamiento_id BIGINT NOT NULL REFERENCES schema_catalogo.equipamientos(id),
    CONSTRAINT uk_servicio_equipamiento UNIQUE (servicio_id, equipamiento_id)
);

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

CREATE INDEX IF NOT EXISTS idx_prof_consultorios_prof
    ON schema_catalogo.profesional_consultorios(profesional_id);

CREATE INDEX IF NOT EXISTS idx_prof_consultorios_cons
    ON schema_catalogo.profesional_consultorios(consultorio_id);

CREATE INDEX IF NOT EXISTS idx_horarios_prof_dia
    ON schema_catalogo.horarios_profesional(profesional_id, dia_semana, activo);

CREATE INDEX IF NOT EXISTS idx_horarios_consultorio
    ON schema_catalogo.horarios_profesional(consultorio_id);

CREATE INDEX IF NOT EXISTS idx_bloqueos_prof_fecha
    ON schema_catalogo.bloqueos_profesional(profesional_id, fecha);

-- =============================================================================
-- ESQUEMA 2: schema_reservas (Administrado exclusivamente por ms-reservas)
-- SIN FOREIGN KEYS HACIA schema_catalogo (Bajo Acoplamiento — ADR 001)
-- =============================================================================

CREATE TABLE IF NOT EXISTS schema_reservas.pacientes (
    id BIGSERIAL PRIMARY KEY,
    keycloak_sub VARCHAR(64) NOT NULL UNIQUE,
    dni VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono_whatsapp VARCHAR(40) NOT NULL,
    direccion VARCHAR(255),
    cantidad_penalizaciones INT NOT NULL DEFAULT 0 CHECK (cantidad_penalizaciones >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_alta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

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
    medio_pago_preferido VARCHAR(40),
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

CREATE TABLE IF NOT EXISTS schema_reservas.turnos (
    id BIGSERIAL PRIMARY KEY,
    paciente_id BIGINT NOT NULL REFERENCES schema_reservas.pacientes(id),
    profesional_id BIGINT NOT NULL,
    servicio_id BIGINT NOT NULL,
    consultorio_id BIGINT,
    sede_id BIGINT,
    modalidad VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL',
    direccion_domicilio VARCHAR(255),
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    precio_lista NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (precio_lista >= 0),
    porcentaje_descuento NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (porcentaje_descuento >= 0 AND porcentaje_descuento <= 100),
    categoria_cliente_nombre VARCHAR(80),
    costo_acordado NUMERIC(10, 2) NOT NULL CHECK (costo_acordado >= 0),
    monto_pagado NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (monto_pagado >= 0),
    saldo_pendiente NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (saldo_pendiente >= 0),
    pack_paciente_id BIGINT REFERENCES schema_reservas.packs_paciente(id),
    numero_sesion_pack INT,
    sesion_pack_devuelta BOOLEAN NOT NULL DEFAULT FALSE,
    estado VARCHAR(40) NOT NULL,
    pagado BOOLEAN NOT NULL DEFAULT FALSE,
    medio_pago_preferido VARCHAR(40),
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP,
    CONSTRAINT chk_turno_rango CHECK (hora_fin > hora_inicio),
    CONSTRAINT chk_turno_modalidad CHECK (modalidad IN ('PRESENCIAL', 'DOMICILIO')),
    CONSTRAINT chk_turno_modalidad_ubicacion CHECK (
        (modalidad = 'PRESENCIAL' AND sede_id IS NOT NULL AND consultorio_id IS NOT NULL)
        OR (modalidad = 'DOMICILIO' AND sede_id IS NULL AND consultorio_id IS NULL)
    ),
    CONSTRAINT chk_turno_estado CHECK (estado IN (
        'RESERVADO',
        'CONFIRMADO',
        'CANCELADO_PACIENTE',
        'CANCELADO_PENALIZADO',
        'PENDIENTE_REPROGRAMACION',
        'ATENDIDO',
        'AUSENTE'
    ))
);

CREATE TABLE IF NOT EXISTS schema_reservas.turno_equipamientos (
    id BIGSERIAL PRIMARY KEY,
    turno_id BIGINT NOT NULL REFERENCES schema_reservas.turnos(id) ON DELETE CASCADE,
    equipamiento_id BIGINT NOT NULL,
    CONSTRAINT uk_turno_equipamiento UNIQUE (turno_id, equipamiento_id)
);

CREATE TABLE IF NOT EXISTS schema_reservas.pagos (
    id BIGSERIAL PRIMARY KEY,
    turno_id BIGINT REFERENCES schema_reservas.turnos(id),
    pack_paciente_id BIGINT REFERENCES schema_reservas.packs_paciente(id),
    paciente_id BIGINT NOT NULL REFERENCES schema_reservas.pacientes(id),
    profesional_id BIGINT NOT NULL,
    tipo_pago VARCHAR(20) NOT NULL DEFAULT 'TURNO',
    comprobante_referencia VARCHAR(100) NOT NULL UNIQUE,
    medio_pago VARCHAR(50) NOT NULL,
    monto NUMERIC(10, 2) NOT NULL CHECK (monto > 0),
    excedente_saldo_favor NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (excedente_saldo_favor >= 0),
    observaciones VARCHAR(255),
    estado_pago VARCHAR(30) NOT NULL,
    fecha_pago TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_pago_tipo CHECK (tipo_pago IN ('TURNO', 'PACK_CUOTA'))
);

CREATE TABLE IF NOT EXISTS schema_reservas.imputaciones_pago_cuota (
    id BIGSERIAL PRIMARY KEY,
    pago_id BIGINT NOT NULL REFERENCES schema_reservas.pagos(id) ON DELETE CASCADE,
    cuota_pack_id BIGINT NOT NULL REFERENCES schema_reservas.cuotas_pack(id) ON DELETE CASCADE,
    monto_imputado NUMERIC(10, 2) NOT NULL CHECK (monto_imputado > 0),
    turno_id BIGINT REFERENCES schema_reservas.turnos(id)
);

CREATE TABLE IF NOT EXISTS schema_reservas.notificaciones (
    id BIGSERIAL PRIMARY KEY,
    turno_id BIGINT REFERENCES schema_reservas.turnos(id),
    paciente_id BIGINT NOT NULL REFERENCES schema_reservas.pacientes(id),
    canal VARCHAR(30) NOT NULL,
    destinatario VARCHAR(150) NOT NULL,
    tipo_alerta VARCHAR(50) NOT NULL,
    estado_envio VARCHAR(30) NOT NULL,
    detalle_mensaje TEXT,
    fecha_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_turnos_colision_fecha_estado
    ON schema_reservas.turnos(fecha, estado, hora_inicio, hora_fin);

CREATE INDEX IF NOT EXISTS idx_turnos_profesional_fecha
    ON schema_reservas.turnos(profesional_id, fecha);

CREATE INDEX IF NOT EXISTS idx_turnos_consultorio_fecha
    ON schema_reservas.turnos(consultorio_id, fecha);

-- =============================================================================
-- SEED DATA — CATÁLOGO DE RECURSOS (schema_catalogo)
-- =============================================================================

-- 1. Sedes Físicas
INSERT INTO schema_catalogo.sedes (id, nombre, direccion, telefono, activa) VALUES
    (1, 'Sede Centro Córdoba', 'Av. Vélez Sarsfield 250, Córdoba', '+54 351 420-1000', TRUE),
    (2, 'Sede Cerro de las Rosas', 'Av. Rafael Núñez 4150, Córdoba', '+54 351 481-2000', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 2. Consultorios Físicos (Relación N:1 con Profesionales)
-- Box 101 es compartido entre Dr. González (id=1) y Dra. Martínez (id=2) para demostrar CV-02 (Colisión N:1)
-- Box 103 está en mantenimiento (operativo = FALSE) para demostrar RN-02 / CV-03
INSERT INTO schema_catalogo.consultorios (id, sede_id, codigo_nombre, operativo) VALUES
    (1, 1, 'Box 101 - Cardiología', TRUE),
    (2, 1, 'Box 102 - Diagnóstico e Imágenes', TRUE),
    (3, 1, 'Box 103 - En Mantenimiento', FALSE),
    (4, 2, 'Box 201 - Consultorio Cerro', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 3. Especialidades Médicas
INSERT INTO schema_catalogo.especialidades (id, nombre, descripcion, activa) VALUES
    (1, 'Cardiología', 'Estudios cardiovasculares, clínicos y funcionales', TRUE),
    (2, 'Diagnóstico por Imágenes', 'Ecografías generales y Doppler vascular/cardíaco', TRUE),
    (3, 'Clínica Médica', 'Atención clínica ambulatoria integral', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 4. Equipamientos Médicos de Diagnóstico (Relación N:N con Servicios)
-- Equipo id=3 está en mantenimiento (operativo = FALSE) para demostrar CV-03
INSERT INTO schema_catalogo.equipamientos (id, sede_id, nombre, codigo_inventario, operativo) VALUES
    (1, 1, 'Ecógrafo Doppler Color Mindray #1', 'EQ-CEN-ECO-001', TRUE),
    (2, 1, 'Electrocardiógrafo Digital 12 Derivaciones #1', 'EQ-CEN-ECG-001', TRUE),
    (3, 1, 'Grabador Holter 24hs #1 (En Mantenimiento)', 'EQ-CEN-HOL-001', FALSE),
    (4, 2, 'Ecógrafo Doppler Sede Cerro #1', 'EQ-CER-ECO-001', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 5. Servicios Médicos (Duración en minutos y Costo parametrizados)
INSERT INTO schema_catalogo.servicios (id, especialidad_id, nombre, descripcion, duracion_minutos, costo, activo) VALUES
    (1, 1, 'Consulta Cardiológica con Electrocardiograma', 'Evaluación clínica cardiológica con ECG de 12 derivaciones', 30, 15000.00, TRUE),
    (2, 1, 'Ecocardiograma Doppler Color Completo', 'Estudio ecocardiográfico transtorácico con Doppler y sincronización ECG', 45, 32000.00, TRUE),
    (3, 1, 'Colocación de Holter 24 Horas', 'Monitoreo ambulatorio continuo de ritmo cardíaco (requiere equipo en mantenimiento para CV-03)', 20, 25000.00, TRUE),
    (4, 3, 'Consulta de Clínica Médica General', 'Consulta médica ambulatoria sin requerimiento de equipamiento adicional', 30, 12000.00, TRUE),
    (5, 1, 'Consulta Cardiológica Clínica', 'Control cardiológico ambulatorio o domiciliario sin equipamiento fijo', 30, 14000.00, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 6. Relación N:N Servicio <-> Equipamientos Requeridos
-- Servicio 1 requiere ECG (#2)
-- Servicio 2 requiere Ecógrafo Doppler (#1) + ECG (#2) -> demuestra validación N:N
-- Servicio 3 requiere Holter (#3, en mantenimiento -> falla con 409/422 en CV-03)
INSERT INTO schema_catalogo.servicio_equipamientos (id, servicio_id, equipamiento_id) VALUES
    (1, 1, 2),
    (2, 2, 1),
    (3, 2, 2),
    (4, 3, 3)
ON CONFLICT (id) DO NOTHING;

-- 7. Profesionales de la Salud (Sincronizados con UUIDs de Keycloak en realm-export.json)
INSERT INTO schema_catalogo.profesionales (id, keycloak_sub, especialidad_id, matricula, nombre, apellido, email, telefono_whatsapp, activo) VALUES
    (1, '00000000-0000-0000-0000-000000000002', 1, 'MP-34501', 'Carlos', 'González', 'dr.gonzalez@mediturnos.com.ar', '+5493515550301', TRUE),
    (2, '00000000-0000-0000-0000-000000000003', 1, 'MP-38920', 'Laura', 'Martínez', 'dra.martinez@mediturnos.com.ar', '+5493515550302', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 7b. Consultorios Asignados por Profesional (Relación N:N)
-- Ambos profesionales comparten Box 101 en Sede Centro (CV-02) y también atienden en Box 201 de Sede Cerro
INSERT INTO schema_catalogo.profesional_consultorios (id, profesional_id, consultorio_id) VALUES
    (1, 1, 1),
    (2, 1, 4),
    (3, 2, 1),
    (4, 2, 4)
ON CONFLICT (id) DO NOTHING;

-- 8. Servicios Habilitados por Profesional (N:N)
INSERT INTO schema_catalogo.profesional_servicios (id, profesional_id, servicio_id) VALUES
    (1, 1, 1),
    (2, 1, 2),
    (3, 1, 3),
    (4, 2, 1),
    (5, 2, 2),
    (6, 1, 5),
    (7, 2, 5)
ON CONFLICT (id) DO NOTHING;

-- 9. Plantillas Horarias Semanales de los Profesionales por Sede/Consultorio o Domicilio (RN-01)
INSERT INTO schema_catalogo.horarios_profesional (id, profesional_id, dia_semana, hora_inicio, hora_fin, modalidad, consultorio_id, activo) VALUES
    (1,  1, 'LUNES',     '08:00:00', '14:00:00', 'PRESENCIAL', 1,    TRUE),
    (2,  1, 'MARTES',    '08:00:00', '14:00:00', 'PRESENCIAL', 1,    TRUE),
    (3,  1, 'MIERCOLES', '08:00:00', '14:00:00', 'PRESENCIAL', 1,    TRUE),
    (4,  1, 'JUEVES',    '09:00:00', '13:00:00', 'PRESENCIAL', 4,    TRUE),
    (5,  1, 'VIERNES',   '09:00:00', '13:00:00', 'DOMICILIO',  NULL, TRUE),
    (6,  2, 'LUNES',     '09:00:00', '15:00:00', 'PRESENCIAL', 1,    TRUE),
    (7,  2, 'MARTES',    '09:00:00', '14:00:00', 'DOMICILIO',  NULL, TRUE),
    (8,  2, 'MIERCOLES', '09:00:00', '15:00:00', 'PRESENCIAL', 1,    TRUE),
    (9,  2, 'JUEVES',    '09:00:00', '14:00:00', 'DOMICILIO',  NULL, TRUE),
    (10, 2, 'VIERNES',   '09:00:00', '14:00:00', 'PRESENCIAL', 4,    TRUE)
ON CONFLICT (id) DO NOTHING;

-- 10. Ofertas de Packs de Sesiones por Profesional (schema_catalogo.packs_oferta)
INSERT INTO schema_catalogo.packs_oferta (
    id, profesional_id, servicio_id, nombre, descripcion, cantidad_sesiones, precio_total, cantidad_cuotas_default, dias_vigencia, activo
) VALUES
    (1, 1, 5, 'Pack 4 Controles Cardiológicos', '4 consultas cardiológicas clínicas con precio promocional y cuotas flexibles', 4, 48000.00, 4, 90, TRUE),
    (2, 1, 1, 'Pack 3 Evaluaciones con ECG', '3 consultas cardiológicas con electrocardiograma incluido', 3, 39000.00, 3, 60, TRUE),
    (3, 2, 5, 'Pack 4 Controles Cardiológicos Dra. Martínez', '4 consultas clínicas con precio especial presencial o domiciliario', 4, 48000.00, 4, 90, TRUE)
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- SEED DATA — RESERVAS, PACIENTES Y TURNOS DE PRUEBA (schema_reservas)
-- =============================================================================

-- 1. Pacientes (Sincronizados con UUIDs de Keycloak en realm-export.json)
INSERT INTO schema_reservas.pacientes (id, keycloak_sub, dni, nombre, apellido, email, telefono_whatsapp, direccion, cantidad_penalizaciones, activo) VALUES
    (1, '00000000-0000-0000-0000-000000000004', '40111222', 'Juan', 'Pérez', 'paciente.perez@mediturnos.com.ar', '+5493515550101', 'Bv. San Juan 450, Piso 3, Córdoba', 0, TRUE),
    (2, '00000000-0000-0000-0000-000000000005', '42333444', 'María', 'Gómez', 'paciente.gomez@mediturnos.com.ar', '+5493515550202', 'Av. Colón 1280, Córdoba', 0, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 1b. Categorías de Clientes por Profesional y Asignaciones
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

-- 1c. Packs de Pacientes y Plan de Cuotas (demuestra aislamiento por profesional: ATRASADO con Dr. González, ADELANTADO con Dra. Martínez)
INSERT INTO schema_reservas.packs_paciente (
    id, paciente_id, profesional_id, servicio_id, pack_oferta_id, nombre_pack,
    cantidad_sesiones_total, sesiones_consumidas, sesiones_ejecutadas,
    precio_lista_unitario, precio_total, cantidad_cuotas, monto_pagado, saldo_pendiente, estado, fecha_vencimiento
) VALUES
    (1, 1, 1, 5, 1, 'Pack 4 Controles Cardiológicos',               4, 2, 2, 14000.00, 48000.00, 4, 18000.00, 30000.00, 'ACTIVO', CURRENT_DATE + 90),
    (2, 1, 2, 5, 3, 'Pack 4 Controles Cardiológicos Dra. Martínez', 4, 1, 1, 14000.00, 48000.00, 4, 24000.00, 24000.00, 'ACTIVO', CURRENT_DATE + 90)
ON CONFLICT (id) DO NOTHING;

-- 2. Turnos Semilla para Pruebas Reproducibles (CV-02, CV-04, CV-06, CV-07 + historial de packs)
INSERT INTO schema_reservas.turnos (
    id, paciente_id, profesional_id, servicio_id, consultorio_id, sede_id,
    modalidad, direccion_domicilio, fecha, hora_inicio, hora_fin,
    precio_lista, porcentaje_descuento, categoria_cliente_nombre, costo_acordado, monto_pagado, saldo_pendiente,
    pack_paciente_id, numero_sesion_pack, sesion_pack_devuelta, estado, pagado
) VALUES
    (1, 1, 1, 1, 1, 1,    'PRESENCIAL', NULL, '2026-11-16', '09:00:00', '09:30:00', 15000.00, 0.00, 'Esporádico', 15000.00,     0.00, 15000.00, NULL, NULL, FALSE, 'RESERVADO', FALSE),
    (2, 1, 1, 2, 1, 1,    'PRESENCIAL', NULL, '2026-11-17', '10:00:00', '10:45:00', 32000.00, 0.00, 'Esporádico', 32000.00, 32000.00,     0.00, NULL, NULL, FALSE, 'CONFIRMADO', TRUE),
    (3, 2, 1, 1, 1, 1,    'PRESENCIAL', NULL, '2026-11-18', '11:00:00', '11:30:00', 15000.00, 0.00, 'Esporádico', 15000.00, 15000.00,     0.00, NULL, NULL, FALSE, 'PENDIENTE_REPROGRAMACION', TRUE),
    (4, 1, 1, 5, 1, 1,    'PRESENCIAL', NULL, '2026-11-02', '09:00:00', '09:30:00', 14000.00, 0.00, 'Pack de sesiones', 0.00, 0.00, 0.00, 1, 1, FALSE, 'ATENDIDO', TRUE),
    (5, 1, 1, 5, 1, 1,    'PRESENCIAL', NULL, '2026-11-09', '09:00:00', '09:30:00', 14000.00, 0.00, 'Pack de sesiones', 0.00, 0.00, 0.00, 1, 2, FALSE, 'ATENDIDO', TRUE),
    (6, 1, 2, 5, NULL, NULL, 'DOMICILIO', 'Bv. San Juan 450, Piso 3, Córdoba', '2026-11-05', '10:00:00', '10:30:00', 14000.00, 0.00, 'Pack de sesiones', 0.00, 0.00, 0.00, 2, 1, FALSE, 'ATENDIDO', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Cuotas del Pack #1 (ATRASADO: asistió 2 sesiones, pagó 1 completa y $6.000 parcial de la Cuota 2)
-- Cuotas del Pack #2 (ADELANTADO: asistió 1 sesión, adelantó y pagó Cuotas 1 y 2 completas -> va por Cuota 3)
INSERT INTO schema_reservas.cuotas_pack (
    id, pack_paciente_id, numero_cuota, sesion_referencia, monto_esperado, monto_pagado, saldo_pendiente, estado, fecha_ultimo_pago, ultimo_turno_id
) VALUES
    (1, 1, 1, 1, 12000.00, 12000.00,     0.00, 'PAGADA',    CURRENT_TIMESTAMP, 4),
    (2, 1, 2, 2, 12000.00,  6000.00,  6000.00, 'PARCIAL',   CURRENT_TIMESTAMP, 5),
    (3, 1, 3, 3, 12000.00,     0.00, 12000.00, 'PENDIENTE', NULL, NULL),
    (4, 1, 4, 4, 12000.00,     0.00, 12000.00, 'PENDIENTE', NULL, NULL),
    (5, 2, 1, 1, 12000.00, 12000.00,     0.00, 'PAGADA',    CURRENT_TIMESTAMP, 6),
    (6, 2, 2, 2, 12000.00, 12000.00,     0.00, 'PAGADA',    CURRENT_TIMESTAMP, 6),
    (7, 2, 3, 3, 12000.00,     0.00, 12000.00, 'PENDIENTE', NULL, NULL),
    (8, 2, 4, 4, 12000.00,     0.00, 12000.00, 'PENDIENTE', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- 3. Equipamientos asignados a los Turnos Semilla
INSERT INTO schema_reservas.turno_equipamientos (id, turno_id, equipamiento_id) VALUES
    (1, 1, 2),
    (2, 2, 1),
    (3, 2, 2),
    (4, 3, 2)
ON CONFLICT (id) DO NOTHING;

-- 4. Pagos registrados para los turnos ya abonados (#2 y #3) y cuotas de packs
INSERT INTO schema_reservas.pagos (
    id, turno_id, pack_paciente_id, paciente_id, profesional_id, tipo_pago, comprobante_referencia, medio_pago, monto, excedente_saldo_favor, observaciones, estado_pago
) VALUES
    (1, 2,    NULL, 1, 1, 'TURNO',      'PAY-SEED-2026-0001', 'TARJETA_DEBITO', 32000.00, 0.00, 'Pago completo turno #2', 'APROBADO'),
    (2, 3,    NULL, 2, 1, 'TURNO',      'PAY-SEED-2026-0002', 'TRANSFERENCIA',  15000.00, 0.00, 'Pago completo turno #3', 'APROBADO'),
    (3, 4,    1,    1, 1, 'PACK_CUOTA', 'EF-SEED-2026-0003',  'EFECTIVO',       12000.00, 0.00, 'Pago Cuota 1/4 al cierre del turno #4', 'APROBADO'),
    (4, 5,    1,    1, 1, 'PACK_CUOTA', 'EF-SEED-2026-0004',  'EFECTIVO',        6000.00, 0.00, 'Pago parcial Cuota 2/4 en turno #5 (saldo $6.000)', 'APROBADO'),
    (5, 6,    2,    1, 2, 'PACK_CUOTA', 'EF-SEED-2026-0005',  'EFECTIVO',       24000.00, 0.00, 'Pago Cuota 1 y adelanto Cuota 2/4 en turno #6', 'APROBADO')
ON CONFLICT (id) DO NOTHING;

INSERT INTO schema_reservas.imputaciones_pago_cuota (id, pago_id, cuota_pack_id, monto_imputado, turno_id) VALUES
    (1, 3, 1, 12000.00, 4),
    (2, 4, 2,  6000.00, 5),
    (3, 5, 5, 12000.00, 6),
    (4, 5, 6, 12000.00, 6)
ON CONFLICT (id) DO NOTHING;

-- 5. Notificaciones de auditoría inicial
INSERT INTO schema_reservas.notificaciones (id, turno_id, paciente_id, canal, destinatario, tipo_alerta, estado_envio, detalle_mensaje) VALUES
    (1, 1, 1, 'TELEGRAM', '+5493515550101', 'RESERVA', 'ENVIADO', 'Reserva inicial registrada en estado RESERVADO para el 2026-11-16 09:00 hs.'),
    (2, 2, 1, 'TELEGRAM', '+5493515550101', 'CONFIRMACION', 'ENVIADO', 'Pago aprobado y turno CONFIRMADO para el 2026-11-17 10:00 hs.'),
    (3, 3, 2, 'TELEGRAM', '+5493515550202', 'REPROGRAMACION', 'ENVIADO', 'Su turno del 2026-11-18 pasó a PENDIENTE_REPROGRAMACION por bloqueo de agenda médica.')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- ACTUALIZACIÓN DE SECUENCIAS BIGSERIAL TRAS INSERCIÓN DE SEED DATA
-- =============================================================================

SELECT setval(pg_get_serial_sequence('schema_catalogo.sedes', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.sedes), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.consultorios', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.consultorios), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.especialidades', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.especialidades), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.equipamientos', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.equipamientos), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.servicios', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.servicios), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.servicio_equipamientos', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.servicio_equipamientos), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.profesionales', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.profesionales), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.profesional_consultorios', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.profesional_consultorios), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.profesional_servicios', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.profesional_servicios), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.horarios_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.horarios_profesional), 1));
SELECT setval(pg_get_serial_sequence('schema_catalogo.bloqueos_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.bloqueos_profesional), 1), false);
SELECT setval(pg_get_serial_sequence('schema_catalogo.packs_oferta', 'id'), COALESCE((SELECT MAX(id) FROM schema_catalogo.packs_oferta), 1));

SELECT setval(pg_get_serial_sequence('schema_reservas.pacientes', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.pacientes), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.categorias_cliente_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.categorias_cliente_profesional), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.paciente_categorias_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.paciente_categorias_profesional), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.saldos_favor_paciente_profesional', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.saldos_favor_paciente_profesional), 1), false);
SELECT setval(pg_get_serial_sequence('schema_reservas.packs_paciente', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.packs_paciente), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.cuotas_pack', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.cuotas_pack), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.turnos', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.turnos), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.turno_equipamientos', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.turno_equipamientos), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.pagos', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.pagos), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.imputaciones_pago_cuota', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.imputaciones_pago_cuota), 1));
SELECT setval(pg_get_serial_sequence('schema_reservas.notificaciones', 'id'), COALESCE((SELECT MAX(id) FROM schema_reservas.notificaciones), 1));
