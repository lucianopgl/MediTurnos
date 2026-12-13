-- =============================================================================
-- Migración idempotente: Preferencia de medio de pago del paciente en turno y pack
-- =============================================================================

ALTER TABLE schema_reservas.turnos
    ADD COLUMN IF NOT EXISTS medio_pago_preferido VARCHAR(40);

ALTER TABLE schema_reservas.packs_paciente
    ADD COLUMN IF NOT EXISTS medio_pago_preferido VARCHAR(40);
