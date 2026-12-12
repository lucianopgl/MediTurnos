-- =============================================================================
-- Base de datos dedicada para Keycloak 24 (IdP) en el mismo contenedor PostgreSQL 16
-- Mantiene mediturnos_db 100% aislado con schema_catalogo y schema_reservas (ADR 001)
-- =============================================================================

CREATE DATABASE keycloak_db;
