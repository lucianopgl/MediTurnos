-- =============================================================================
-- MIGRACIÓN 001: Agenda Multi-Sede/Consultorio (N:N) y Atención a Domicilio
-- Idempotente: segura de ejecutar sobre bases existentes con datos previos.
-- =============================================================================

BEGIN;

-- 1. Tabla N:N profesional_consultorios en schema_catalogo
CREATE TABLE IF NOT EXISTS schema_catalogo.profesional_consultorios (
    id BIGSERIAL PRIMARY KEY,
    profesional_id BIGINT NOT NULL REFERENCES schema_catalogo.profesionales(id) ON DELETE CASCADE,
    consultorio_id BIGINT NOT NULL REFERENCES schema_catalogo.consultorios(id),
    CONSTRAINT uk_profesional_consultorio UNIQUE (profesional_id, consultorio_id)
);

CREATE INDEX IF NOT EXISTS idx_prof_consultorios_prof
    ON schema_catalogo.profesional_consultorios(profesional_id);

CREATE INDEX IF NOT EXISTS idx_prof_consultorios_cons
    ON schema_catalogo.profesional_consultorios(consultorio_id);

-- 2. Columnas en horarios_profesional (modalidad + consultorio_id)
ALTER TABLE schema_catalogo.horarios_profesional
    ADD COLUMN IF NOT EXISTS modalidad VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL';

ALTER TABLE schema_catalogo.horarios_profesional
    ADD COLUMN IF NOT EXISTS consultorio_id BIGINT REFERENCES schema_catalogo.consultorios(id);

CREATE INDEX IF NOT EXISTS idx_horarios_consultorio
    ON schema_catalogo.horarios_profesional(consultorio_id);

-- 3. Migrar consultorio_fijo_id previo (si existe la columna) y limpiar profesionales
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'schema_catalogo'
          AND table_name = 'profesionales'
          AND column_name = 'consultorio_fijo_id'
    ) THEN
        INSERT INTO schema_catalogo.profesional_consultorios (profesional_id, consultorio_id)
        SELECT id, consultorio_fijo_id
        FROM schema_catalogo.profesionales
        WHERE consultorio_fijo_id IS NOT NULL
        ON CONFLICT (profesional_id, consultorio_id) DO NOTHING;

        UPDATE schema_catalogo.horarios_profesional h
        SET consultorio_id = p.consultorio_fijo_id
        FROM schema_catalogo.profesionales p
        WHERE h.profesional_id = p.id
          AND h.modalidad = 'PRESENCIAL'
          AND h.consultorio_id IS NULL;

        ALTER TABLE schema_catalogo.profesionales DROP COLUMN consultorio_fijo_id;
    END IF;
END $$;

-- Respaldo por si hubiera horarios PRESENCIAL sin consultorio_id luego de quitar la columna
UPDATE schema_catalogo.horarios_profesional h
SET consultorio_id = (
    SELECT pc.consultorio_id
    FROM schema_catalogo.profesional_consultorios pc
    WHERE pc.profesional_id = h.profesional_id
    ORDER BY pc.id
    LIMIT 1
)
WHERE h.modalidad = 'PRESENCIAL'
  AND h.consultorio_id IS NULL;

-- Constraints de horarios_profesional (idempotentes)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_horario_modalidad'
          AND conrelid = 'schema_catalogo.horarios_profesional'::regclass
    ) THEN
        ALTER TABLE schema_catalogo.horarios_profesional
            ADD CONSTRAINT chk_horario_modalidad CHECK (modalidad IN ('PRESENCIAL', 'DOMICILIO'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_horario_modalidad_consultorio'
          AND conrelid = 'schema_catalogo.horarios_profesional'::regclass
    ) THEN
        ALTER TABLE schema_catalogo.horarios_profesional
            ADD CONSTRAINT chk_horario_modalidad_consultorio CHECK (
                (modalidad = 'PRESENCIAL' AND consultorio_id IS NOT NULL)
                OR (modalidad = 'DOMICILIO' AND consultorio_id IS NULL)
            );
    END IF;
END $$;

SELECT setval(
    pg_get_serial_sequence('schema_catalogo.profesional_consultorios', 'id'),
    COALESCE((SELECT MAX(id) FROM schema_catalogo.profesional_consultorios), 1)
);

-- 4. Dirección habitual en pacientes (schema_reservas)
ALTER TABLE schema_reservas.pacientes
    ADD COLUMN IF NOT EXISTS direccion VARCHAR(255);

-- 5. Modalidad, dirección domiciliaria y ubicación nullable en turnos (schema_reservas)
ALTER TABLE schema_reservas.turnos
    ALTER COLUMN consultorio_id DROP NOT NULL;

ALTER TABLE schema_reservas.turnos
    ALTER COLUMN sede_id DROP NOT NULL;

ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS modalidad VARCHAR(20) NOT NULL DEFAULT 'PRESENCIAL';

ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS direccion_domicilio VARCHAR(255);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_turno_modalidad'
          AND conrelid = 'schema_reservas.turnos'::regclass
    ) THEN
        ALTER TABLE schema_reservas.turnos
            ADD CONSTRAINT chk_turno_modalidad CHECK (modalidad IN ('PRESENCIAL', 'DOMICILIO'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_turno_modalidad_ubicacion'
          AND conrelid = 'schema_reservas.turnos'::regclass
    ) THEN
        ALTER TABLE schema_reservas.turnos
            ADD CONSTRAINT chk_turno_modalidad_ubicacion CHECK (
                (modalidad = 'PRESENCIAL' AND sede_id IS NOT NULL AND consultorio_id IS NOT NULL)
                OR (modalidad = 'DOMICILIO' AND sede_id IS NULL AND consultorio_id IS NULL)
            );
    END IF;
END $$;

COMMIT;
