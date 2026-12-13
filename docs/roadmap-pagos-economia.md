# Roadmap Futuro — Pagos Online y Economía del Profesional

Este documento registra mejoras evolutivas acordadas para próximas iteraciones de **MediTurnos**.

## 1. Integración real con Mercado Pago (Checkout Pro + Webhooks)
- **Situación actual (`feature/packs-pago`):**
  - El paciente puede informar su **`medioPagoPreferido`** (`EFECTIVO`, `MERCADOPAGO_QR`, `TRANSFERENCIA`, `TARJETA_DEBITO` o `SALDO_FAVOR`) al adquirir un pack o reservar un turno.
  - La confirmación efectiva del cobro (tanto de turnos individuales como de cuotas de packs) se encuentra centralizada exclusivamente en **`ROL_PROFESIONAL`** y **`ROL_ADMIN`**, evitando discrepancias entre lo declarado por el paciente y lo ingresado en caja.
- **Evolución planificada:**
  - Integrar **Mercado Pago Checkout Pro / QR dinámico** mediante un puerto de pasarela en `ms-reservas` para generar links de pago asociados a `turnoId` o `(packPacienteId, numeroCuota)`.
  - Exponer endpoint receptor de **Webhook firmado** de Mercado Pago que verifique el estado `approved` directamente contra la API de Mercado Pago (evitando suplantación desde el cliente) e impute automáticamente el pago confirmado de forma idempotente (respetando `comprobanteReferencia` único).
  - Mantener el flujo de **Efectivo** y cobro manual en consulta intacto como canal principal.

## 2. Administración de Economía y Liquidación por Profesional
- **Base ya preparada en `schema_reservas`:**
  - Snapshots contables inmutables en `turnos` (`precio_lista`, `porcentaje_descuento`, `categoria_cliente_nombre`, `costo_acordado`, `monto_pagado`, `saldo_pendiente`) y en `pagos` (`tipo_pago`, `medio_pago`, `monto`, `excedente_saldo_favor`).
  - Endpoint base `GET /api/reservas/resumen-financiero` con totales cobrados por medio, pendientes, atrasados, bonificados por categorías y sesiones atendidas.
- **Evolución planificada:**
  - Liquidaciones periódicas por profesional, comisiones/aranceles de centro médico vs. honorarios netos, reportes comparativos y exportación contable.
