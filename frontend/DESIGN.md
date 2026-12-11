---
version: alpha
name: MediTurnos-design-system
description: "Clean clinical appointment-scheduling design system anchored on Cal.com's white canvas (#ffffff), soft gray cards (#f5f5f5), and near-black primary CTAs (#111111), warmed with a Clinical Teal health accent (#0f766e) for active selection states, focus, calendar slots, and brand markers, paired with Plus Jakarta Sans (600), Inter, and JetBrains Mono."

colors:
  primary: "#111111"
  primary-active: "#242424"
  primary-disabled: "#e5e7eb"
  on-primary: "#ffffff"
  ink: "#111111"
  body: "#374151"
  muted: "#6b7280"
  muted-soft: "#898989"
  hairline: "#e5e7eb"
  hairline-soft: "#f3f4f6"
  canvas: "#ffffff"
  surface-soft: "#f8f9fa"
  surface-card: "#f5f5f5"
  surface-strong: "#e5e7eb"
  surface-dark: "#101010"
  surface-dark-elevated: "#1a1a1a"
  on-dark: "#ffffff"
  on-dark-soft: "#a1a1aa"
  brand-accent: "#0f766e"
  brand-accent-active: "#115e59"
  brand-accent-soft: "#f0fdfa"
  brand-accent-border: "#99f6e4"
  success: "#10b981"
  success-soft: "#ecfdf5"
  success-ink: "#065f46"
  warning: "#f59e0b"
  warning-soft: "#fffbeb"
  warning-ink: "#92400e"
  error: "#ef4444"
  error-soft: "#fef2f2"
  error-ink: "#991b1b"
  info: "#0284c7"
  info-soft: "#f0f9ff"
  info-ink: "#075985"
  badge-orange: "#fb923c"
  badge-pink: "#ec4899"
  badge-violet: "#8b5cf6"
  badge-emerald: "#34d399"

typography:
  display-xl:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -1.5px
  display-lg:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: 44px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -1.2px
  display-md:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.8px
  display-sm:
    fontFamily: "Plus Jakarta Sans, Inter, sans-serif"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.4px
  title-lg:
    fontFamily: "Inter, sans-serif"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.3px
  title-md:
    fontFamily: "Inter, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  title-sm:
    fontFamily: "Inter, sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  body-md:
    fontFamily: "Inter, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-sm:
    fontFamily: "Inter, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  caption:
    fontFamily: "Inter, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  code:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  mono-tabular:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  button:
    fontFamily: "Inter, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1
    letterSpacing: 0
  nav-link:
    fontFamily: "Inter, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0

rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px
  full: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 96px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: 12px 20px
    height: 40px
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
  button-primary-disabled:
    backgroundColor: "{colors.primary-disabled}"
    textColor: "{colors.muted}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: 12px 20px
    height: 40px
  button-danger:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: 12px 20px
    height: 40px
  button-icon-circular:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.full}"
    size: 36px
  button-text-link:
    backgroundColor: transparent
    textColor: "{colors.ink}"
    typography: "{typography.button}"
  text-link:
    backgroundColor: transparent
    textColor: "{colors.brand-accent}"
    typography: "{typography.body-md}"
  top-nav:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.nav-link}"
    height: 64px
  nav-pill-group:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.nav-link}"
    rounded: "{rounded.pill}"
    padding: 6px
  category-tab:
    backgroundColor: transparent
    textColor: "{colors.muted}"
    typography: "{typography.nav-link}"
    padding: 8px 14px
    rounded: "{rounded.md}"
  category-tab-active:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.nav-link}"
    padding: 8px 14px
    rounded: "{rounded.md}"
  feature-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.title-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  text-input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    height: 40px
  text-input-focused:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.brand-accent}"
    rounded: "{rounded.md}"
  text-input-error:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.error}"
    helperColor: "{colors.error-ink}"
    rounded: "{rounded.md}"
    height: 40px
  text-input-success:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.success}"
    helperColor: "{colors.success-ink}"
    rounded: "{rounded.md}"
    height: 40px
  select-input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    height: 40px
  avatar-circle:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 36px
  badge-pill:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 4px 12px
  footer:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark-soft}"
    typography: "{typography.body-sm}"
    padding: 64px
  app-shell-sidebar:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.body}"
    activeBackgroundColor: "{colors.brand-accent-soft}"
    activeTextColor: "{colors.brand-accent}"
    borderColor: "{colors.hairline}"
    width: 248px
    padding: 16px
  app-shell-topbar:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.nav-link}"
    height: 64px
    padding: 16px 24px
  data-table:
    backgroundColor: "{colors.canvas}"
    headerBackgroundColor: "{colors.surface-soft}"
    borderColor: "{colors.hairline}"
    textColor: "{colors.body}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
  modal-dialog:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.xl}"
    padding: 24px
  calendar-day-cell:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    size: 40px
  calendar-day-cell-selected:
    backgroundColor: "{colors.brand-accent}"
    textColor: "{colors.on-primary}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    size: 40px
  calendar-day-cell-today:
    backgroundColor: "{colors.brand-accent-soft}"
    textColor: "{colors.brand-accent}"
    borderColor: "{colors.brand-accent-border}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    size: 40px
  calendar-day-cell-disabled:
    backgroundColor: transparent
    textColor: "{colors.muted-soft}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    size: 40px
  time-slot-button:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    height: 40px
  time-slot-button-selected:
    backgroundColor: "{colors.brand-accent-soft}"
    textColor: "{colors.brand-accent}"
    borderColor: "{colors.brand-accent}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    height: 40px
  time-slot-button-disabled:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.muted-soft}"
    borderColor: "{colors.hairline-soft}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    height: 40px
  time-slot-button-blocked:
    backgroundColor: "{colors.error-soft}"
    textColor: "{colors.error-ink}"
    borderColor: "{colors.hairline}"
    typography: "{typography.mono-tabular}"
    rounded: "{rounded.md}"
    padding: 10px 14px
    height: 40px
  status-badge-confirmado:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 4px 12px
  status-badge-reservado:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 4px 12px
  status-badge-reprogramacion:
    backgroundColor: "{colors.info-soft}"
    textColor: "{colors.info-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 4px 12px
  status-badge-penalizado:
    backgroundColor: "{colors.error-soft}"
    textColor: "{colors.error-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 4px 12px
  status-badge-cancelado:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 4px 12px
  alert-banner-info:
    backgroundColor: "{colors.info-soft}"
    textColor: "{colors.info-ink}"
    borderColor: "{colors.info}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: 16px
  alert-banner-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning-ink}"
    borderColor: "{colors.warning}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: 16px
  alert-banner-error:
    backgroundColor: "{colors.error-soft}"
    textColor: "{colors.error-ink}"
    borderColor: "{colors.error}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: 16px
  alert-banner-success:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success-ink}"
    borderColor: "{colors.success}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: 16px
---

# MediTurnos Design System

## Overview

**MediTurnos** adapta la claridad arquitectónica de Cal.com al dominio clínico ambulatorio multi-sede. Mantiene un lienzo blanco limpio (`{colors.canvas}` — `#ffffff`), tarjetas de soporte en gris neutro (`{colors.surface-card}` — `#f5f5f5`) y botones de acción primaria sobrios en negro (`{colors.primary}` — `#111111`), incorporando **Teal Clínico (`{colors.brand-accent}` — `#0f766e`)** como acento de salud para selección de turnos, foco de formularios, navegación activa y marcadores de disponibilidad.

La voz tipográfica se apoya íntegramente en Google Fonts con soporte completo para español (`á, é, í, ó, ú, ñ, ¿, ¡`):
- **Plus Jakarta Sans** (peso `600`) para títulos de pantalla y encabezados de sección.
- **Inter** (`400`, `500`, `600`) para cuerpo, controles, tablas y navegación.
- **JetBrains Mono** (`400`, `500`, `tabular-nums`) para horarios (`09:30`), aranceles (`$15.000`), matrículas, DNI y `X-Correlation-Id`.

**Principios de diseño del producto:**
- **Claridad clínica sobre decoración:** cada pantalla prioriza lectura rápida de disponibilidad, sede, consultorio, equipamiento y estado del turno.
- **Acento Teal con propósito:** el Teal (`{colors.brand-accent}`) indica foco, selección activa de fecha/horario e identidad clínica; los CTAs principales permanecen en `{colors.primary}` (`#111111`).
- **Dos contextos de layout diferenciados:**
  - **Superficies públicas / Landing y Reserva inicial:** usan `top-nav`, ritmo de secciones amplio y pueden cerrar con el `footer` oscuro (`{colors.surface-dark}`).
  - **App Shell autenticado (`ROL_PACIENTE`, `ROL_PROFESIONAL`, `ROL_ADMIN`):** usa `app-shell-sidebar` + `app-shell-topbar` sobre fondo blanco limpio, sin footer oscuro gigante.

---

## Colors

### Brand & Health Accent
- **Primary (`{colors.primary}` — `#111111`):** CTAs principales (*Confirmar reserva*, *Registrar pago*, *Guardar horario*, *Crear sede*). Presionado: `{colors.primary-active}` (`#242424`). Deshabilitado: `{colors.primary-disabled}` (`#e5e7eb`) con texto `{colors.muted}`.
- **Brand Accent — Teal Clínico (`{colors.brand-accent}` — `#0f766e`):** Marca MediTurnos, día seleccionado en calendario, foco de inputs (`focus-visible`), ítem activo del sidebar, links inline clínicos y badges de disponibilidad.
  - Presionado: `{colors.brand-accent-active}` (`#115e59`).
  - Fondo suave de selección: `{colors.brand-accent-soft}` (`#f0fdfa`).
  - Borde de selección: `{colors.brand-accent-border}` (`#99f6e4`).
- **Badge Pastels:** `{colors.badge-orange}` (`#fb923c`), `{colors.badge-pink}` (`#ec4899`), `{colors.badge-violet}` (`#8b5cf6`), `{colors.badge-emerald}` (`#34d399`). Uso exclusivo en avatares de iniciales de profesionales/pacientes o etiquetas secundarias de especialidad, nunca en CTAs.

### Surfaces & Borders
- **Canvas (`{colors.canvas}` — `#ffffff`):** Fondo principal de pantallas, tablas, inputs y tarjetas interactivas de reserva.
- **Surface Soft (`{colors.surface-soft}` — `#f8f9fa`):** Fondo de `app-shell-sidebar`, `nav-pill-group` y cabeceras de `data-table`.
- **Surface Card (`{colors.surface-card}` — `#f5f5f5`):** Tarjetas resumen informativas, KPIs secundarios y slots ocupados/deshabilitados.
- **Surface Strong (`{colors.surface-strong}` — `#e5e7eb`):** Fondos de botones deshabilitados.
- **Surface Dark (`{colors.surface-dark}` — `#101010`) & Elevated (`{colors.surface-dark-elevated}` — `#1a1a1a`):** Reservado exclusivamente para el `footer` de vistas públicas. No usar tarjetas oscuras dentro del App Shell autenticado.
- **Hairline (`{colors.hairline}` — `#e5e7eb`):** Bordes de `1px` en inputs, tarjetas de reserva, tablas y divisores del App Shell.
- **Hairline Soft (`{colors.hairline-soft}` — `#f3f4f6`):** Separadores de filas en tablas y listas de horarios.

### Text
- **Ink (`{colors.ink}` — `#111111`):** Títulos, encabezados de tabla, importes destacados y etiquetas primarias.
- **Body (`{colors.body}` — `#374151`):** Texto corriente, descripciones de servicios y celdas de tabla.
- **Muted (`{colors.muted}` — `#6b7280`):** Subtítulos, metadata de sede/consultorio, etiquetas inactivas.
- **Muted Soft (`{colors.muted-soft}` — `#898989`):** Fechas deshabilitadas, placeholders y captions terciarios.
- **On Primary / On Dark (`#ffffff`) & On Dark Soft (`#a1a1aa`):** Contraste sobre negro y footer público.

### Semantic Trios (Estado Clínico, Reglas de Negocio y Formularios)
- **Success:** base `{colors.success}` (`#10b981`), fondo `{colors.success-soft}` (`#ecfdf5`), texto `{colors.success-ink}` (`#065f46`).
- **Warning:** base `{colors.warning}` (`#f59e0b`), fondo `{colors.warning-soft}` (`#fffbeb`), texto `{colors.warning-ink}` (`#92400e`).
- **Error:** base `{colors.error}` (`#ef4444`), fondo `{colors.error-soft}` (`#fef2f2`), texto `{colors.error-ink}` (`#991b1b`).
- **Info:** base `{colors.info}` (`#0284c7`), fondo `{colors.info-soft}` (`#f0f9ff`), texto `{colors.info-ink}` (`#075985`).

---

## Typography

### Google Fonts Setup (`index.html`)

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@600&display=swap"
  rel="stylesheet"
/>
```

### Hierarchy

| Token | Font Family | Size | Weight | Line Height | Letter Spacing | Uso en MediTurnos |
|---|---|---:|---:|---:|---:|---|
| `{typography.display-xl}` | Plus Jakarta Sans | 56px | 600 | 1.05 | -1.5px | Hero público / bienvenida principal |
| `{typography.display-lg}` | Plus Jakarta Sans | 44px | 600 | 1.1 | -1.2px | Títulos de vista pública |
| `{typography.display-md}` | Plus Jakarta Sans | 32px | 600 | 1.15 | -0.8px | Título principal de sección en App Shell |
| `{typography.display-sm}` | Plus Jakarta Sans | 24px | 600 | 1.2 | -0.4px | Encabezado de panel o modal de reserva |
| `{typography.title-lg}` | Inter | 22px | 600 | 1.3 | -0.3px | Títulos de cards y sub-secciones |
| `{typography.title-md}` | Inter | 18px | 600 | 1.4 | 0 | Nombre de profesional / servicio |
| `{typography.title-sm}` | Inter | 16px | 600 | 1.4 | 0 | Subtítulos de formularios y grupos |
| `{typography.body-md}` | Inter | 16px | 400 | 1.5 | 0 | Texto general e inputs |
| `{typography.body-sm}` | Inter | 14px | 400 | 1.5 | 0 | Celdas de tabla, ayudas y alertas |
| `{typography.caption}` | Inter | 13px | 500 | 1.4 | 0 | Badges de estado, etiquetas de metadata |
| `{typography.mono-tabular}` | JetBrains Mono | 14px | 500 | 1.4 | 0 | Slots (`09:30`), aranceles (`$15.000`), DNI, matrículas |
| `{typography.code}` | JetBrains Mono | 14px | 400 | 1.5 | 0 | `X-Correlation-Id`, códigos técnicos de diagnóstico |
| `{typography.button}` | Inter | 14px | 600 | 1.0 | 0 | Etiquetas de botones |
| `{typography.nav-link}` | Inter | 14px | 500 | 1.4 | 0 | Links de sidebar, topbar y tabs |

### Principles
- Mantener **Plus Jakarta Sans en peso 600** exclusivamente para encabezados display (`h1`, `h2` de sección). No usar peso `700` en display.
- Aplicar `font-variant-numeric: tabular-nums` en todo uso de `{typography.mono-tabular}` para que grillas de horarios, duraciones y precios alineen verticalmente sin saltos.

---

## Layout

### Spacing System
- **Unidad base:** `4px`.
- **Escala:** `{spacing.xxs}` `4px` · `{spacing.xs}` `8px` · `{spacing.sm}` `12px` · `{spacing.md}` `16px` · `{spacing.lg}` `24px` · `{spacing.xl}` `32px` · `{spacing.xxl}` `48px` · `{spacing.section}` `96px`.

### App Shell (Pantallas Autenticadas)
- **Sidebar izquierdo (`{component.app-shell-sidebar}`):** `248px` fijos en desktop, colapsable a drawer en `< 1024px`. Fondo `{colors.surface-soft}` con borde derecho `1px` `{colors.hairline}`.
- **Topbar (`{component.app-shell-topbar}`):** `64px` de alto, breadcrumb de contexto + indicador de rol (`ROL_PACIENTE` / `ROL_PROFESIONAL` / `ROL_ADMIN`) + avatar y cierre de sesión Keycloak.
- **Área de trabajo:** max-width `1280px`, padding `{spacing.lg}` (`24px`) en mobile/tablet y `{spacing.xl}` (`32px`) en desktop. Gap estándar entre bloques: `{spacing.lg}` (`24px`).
- **Flujo de reserva (Widget Cal.com):** contenedor dividido en 3 columnas en desktop (`Resumen de prestación/sede` | `Calendario mensual` | `Grilla de horarios disponibles`) o 2 paneles (`Calendario` + `Slots`) dentro de tarjeta `{colors.canvas}` con borde `{colors.hairline}` y radio `{rounded.xl}`.

### Superficies Públicas (Login / Landing informativa)
- Max-width `1200px` centrado, padding vertical de bandas `{spacing.section}` (`96px`), alternando `{colors.canvas}` y `{colors.surface-card}`, cerrando con `{component.footer}` en `{colors.surface-dark}`.

---

## Elevation & Depth

| Nivel | Tratamiento | Uso |
|---|---|---|
| Plano | Sin sombra ni borde | Fondo de página y secciones base |
| Hairline | Borde `1px` `{colors.hairline}` | Inputs, tarjetas de reserva, tablas, sidebar, topbar |
| Superficie tonal | `{colors.surface-card}` o `{colors.surface-soft}` sin sombra | Tarjetas resumen, cabeceras de tabla, slots deshabilitados |
| Sombra sutil | `0 1px 2px rgba(17, 17, 17, 0.05)` | Tab activo dentro de `nav-pill-group`, dropdowns |
| Elevado / Modal | `0 12px 32px rgba(17, 17, 17, 0.12)` + borde `{colors.hairline}` | `modal-dialog` (confirmación de pago, cancelación `< 24 hs`, bloqueo de agenda) |

No usar glassmorphism, blur pesado ni neumorfismo.

---

## Shapes

| Token | Valor | Uso |
|---|---:|---|
| `{rounded.xs}` | `4px` | Detalles internos mínimos |
| `{rounded.sm}` | `6px` | Ítems de menú desplegable, botones compactos en tabla |
| `{rounded.md}` | `8px` | Botones, inputs, selects, celdas de calendario, slots horarios |
| `{rounded.lg}` | `12px` | Tarjetas de contenido, `data-table`, `alert-banner` |
| `{rounded.xl}` | `16px` | Contenedor del widget de reserva, `modal-dialog` |
| `{rounded.pill}` | `9999px` | `nav-pill-group`, `badge-pill`, `status-badge-*` |
| `{rounded.full}` | `9999px` | `avatar-circle`, `button-icon-circular` |

---

## Components

### Core Primitives & Navigation
- **`button-primary`** / **`button-primary-active`** / **`button-primary-disabled`**: Alto `40px`, padding `12px 20px`, radio `{rounded.md}`, fondo `{colors.primary}` (`#111111`), texto blanco `{typography.button}`.
- **`button-secondary`**: Fondo `{colors.canvas}`, texto `{colors.ink}`, borde `1px` `{colors.hairline}`, mismas dimensiones.
- **`button-danger`**: Fondo `{colors.error}`, texto `{colors.on-primary}`, reservado para acciones destructivas confirmadas en modal (ej. *Confirmar cancelación con penalidad* o *Bloquear agenda médica*).
- **`button-icon-circular`**: `36px × 36px` circular para flechas de mes en calendario, acciones rápidas y cerrar modal.
- **`nav-pill-group`** + **`category-tab`** / **`category-tab-active`**: Selector tipo cápsula para cambiar filtros (*Próximos* / *Pendientes de reprogramación* / *Historial*, o vistas *Sedes* / *Consultorios* / *Equipamientos*).

### Forms & Data Display
- **`text-input`** / **`select-input`**: Alto `40px`, borde `1px` `{colors.hairline}`, radio `{rounded.md}`. En foco (`text-input-focused`), borde `{colors.brand-accent}` + ring `2px` `{colors.brand-accent-soft}`.
- **`text-input-error`** / **`text-input-success`**: Borde `{colors.error}` / `{colors.success}` con mensaje explicativo debajo en `{typography.caption}`.
- **`data-table`**: Contenedor `{colors.canvas}` con borde `{colors.hairline}` y radio `{rounded.lg}`, cabecera en `{colors.surface-soft}`, filas separadas por `{colors.hairline-soft}`, tipografía `{typography.body-sm}` con columnas numéricas/horarias en `{typography.mono-tabular}`.
- **`modal-dialog`**: Fondo `{colors.canvas}`, radio `{rounded.xl}`, padding `24px`, overlay `rgba(17, 17, 17, 0.4)`.

### Clinical Booking Chrome (Cierre de Known Gap de Cal.com)
- **`calendar-day-cell`**: Celda cuadrada `40px × 40px`, radio `{rounded.md}`, número en `{typography.mono-tabular}`.
  - `calendar-day-cell-today`: fondo `{colors.brand-accent-soft}`, texto `{colors.brand-accent}`, borde `{colors.brand-accent-border}`.
  - `calendar-day-cell-selected`: fondo `{colors.brand-accent}` (`#0f766e`), texto blanco.
  - `calendar-day-cell-disabled`: días pasados o sin atención según plantilla `HORARIOS_PROFESIONAL` en `{colors.muted-soft}`.
- **`time-slot-button`**: Botón de franja horaria de `40px` de alto, radio `{rounded.md}`, horario en `{typography.mono-tabular}`.
  - Default: borde `{colors.hairline}`, fondo `{colors.canvas}`.
  - `time-slot-button-selected`: fondo `{colors.brand-accent-soft}`, texto `{colors.brand-accent}`, borde `1.5px` `{colors.brand-accent}`.
  - `time-slot-button-disabled`: franja ocupada por colisión (`RN-03`), fondo `{colors.surface-card}`, texto `{colors.muted-soft}` tachado sutil o etiqueta *Ocupado*.
  - `time-slot-button-blocked`: franja afectada por `BLOQUEOS_PROFESIONAL` (`RN-06`), fondo `{colors.error-soft}`, texto `{colors.error-ink}`.

---

## Domain Patterns (MediTurnos)

### Mapeo Visual Oficial de los 7 Estados del Turno (`EstadoTurno`)

| Estado del Backend | Componente Token | Fondo | Texto | Significado UX |
|---|---|---|---|---|
| `CONFIRMADO` | `status-badge-confirmado` | `{colors.success-soft}` (`#ecfdf5`) | `{colors.success-ink}` (`#065f46`) | Turno abonado (`pagado = true`) y listo para atención (`RN-04`) |
| `ATENDIDO` | `status-badge-confirmado` | `{colors.success-soft}` (`#ecfdf5`) | `{colors.success-ink}` (`#065f46`) | Consulta cerrada como asistida (`FUNC-12`) |
| `RESERVADO` | `status-badge-reservado` | `{colors.warning-soft}` (`#fffbeb`) | `{colors.warning-ink}` (`#92400e`) | Turno reservado pendiente de pago (`pagado = false`, `RN-04`) |
| `PENDIENTE_REPROGRAMACION` | `status-badge-reprogramacion` | `{colors.info-soft}` (`#f0f9ff`) | `{colors.info-ink}` (`#075985`) | Afectado por bloqueo médico (`RN-06`); habilita reprogramación prioritaria (`RN-07`) |
| `CANCELADO_PENALIZADO` | `status-badge-penalizado` | `{colors.error-soft}` (`#fef2f2`) | `{colors.error-ink}` (`#991b1b`) | Cancelado con `< 24 hs`; suma `+1` a `cantidadPenalizaciones` (`RN-05`) |
| `AUSENTE` | `status-badge-penalizado` | `{colors.error-soft}` (`#fef2f2`) | `{colors.error-ink}` (`#991b1b`) | Paciente no se presentó al turno (`FUNC-12`) |
| `CANCELADO_PACIENTE` | `status-badge-cancelado` | `{colors.surface-card}` (`#f5f5f5`) | `{colors.muted}` (`#6b7280`) | Cancelado con `>= 24 hs` sin penalidad (`RN-05`) |

### Patrones de Reglas de Negocio (`RN-01` a `RN-08`)
- **Validación Tripartita y Colisiones (`RN-01`, `RN-02`, `RN-03`):**
  - El widget de reserva muestra explícitamente **Sede**, **Consultorio Fijo (`N:1`)**, **Equipamientos requeridos (`N:N`)**, **Duración (`duracionMinutos`)** y **Arancel (`costo`)**.
  - Ante error HTTP `409` (`ColisionHorariaException`) o `422` (`ReglaNegocioException` / `RecursoNoDisponibleException`), renderizar `alert-banner-error` indicando exactamente el recurso en conflicto (profesional, consultorio compartido, equipamiento en mantenimiento o superposición del paciente) y el `X-Correlation-Id` en `typography.code` colapsable o al pie del aviso.
- **Pago de Turno (`RN-04` / `FUNC-08`):**
  - En turnos `RESERVADO`, mostrar CTA *Registrar pago* con monto bloqueado al `costoAcordado` (en `mono-tabular`).
- **Ventana de Cancelación 24 hs (`RN-05` / `FUNC-09`):**
  - Antes de confirmar cancelación en `modal-dialog`, calcular anticipación respecto de `fecha + horaInicio`:
    - `>= 24 hs`: `alert-banner-info` (*Cancelación sin penalidad*).
    - `< 24 hs`: `alert-banner-warning` explícito (*Faltan menos de 24 hs: se aplicará una penalización a tu perfil*) y botón de confirmación `button-danger`.
- **Bloqueo de Agenda Médica (`RN-06` / `FUNC-10`):**
  - Formulario para `ROL_PROFESIONAL` / `ROL_ADMIN` con fecha, rango `[horaInicio, horaFin)`, motivo y aviso previo de cuántos turnos pasarán a `PENDIENTE_REPROGRAMACION` disparando alertas.
- **Reprogramación Prioritaria Sin Doble Cobro (`RN-07` / `FUNC-11`):**
  - Turnos en `PENDIENTE_REPROGRAMACION` muestran `alert-banner-info` arriba y CTA *Reprogramar turno*. Si `pagado == true`, mostrar badge informativo *"Pago ya acreditado — Sin doble cobro"* antes de confirmar el nuevo horario.
- **Trazabilidad de Notificaciones (`RN-08`):**
  - Para `ROL_ADMIN`, tabla de auditoría mostrando canal (`TELEGRAM`, `EMAIL`, `GOOGLE_CALENDAR`), `tipoAlerta` y badge de `estadoEnvio` (`ENVIADO` en `success-soft`, `ERROR` en `error-soft`) sin ocultar el estado principal del turno.

---

## Do's and Don'ts

### Do
- Mantener `{colors.primary}` (`#111111`) para los CTAs primarios y `{colors.brand-accent}` (`#0f766e`) para selección activa, calendario y foco.
- Usar **Plus Jakarta Sans** (`600`) solo en encabezados display y **Inter** en el resto de la UI; usar **JetBrains Mono** (`tabular-nums`) para horas, montos e IDs técnicos.
- Reutilizar exclusivamente los tokens del frontmatter mediante variables CSS / `@theme` de Tailwind; nunca hardcodear hex arbitrarios en componentes.
- Respetar el diseño sin verbos en llamadas al backend (`api-gateway` en `:8080`) y propagar mensajes claros de `ErrorResponseDTO`.
- Mantener contraste accesible (WCAG AA) entre texto y fondo en todos los `status-badge-*` y `alert-banner-*`.

### Don't
- No usar el Teal (`#0f766e`) ni los `badge-*` pastel como relleno masivo de todos los botones; el sistema conserva la sobriedad monocromática de Cal.com en las acciones primarias.
- No usar peso `700` en títulos display ni fuentes no declaradas.
- No superar `{rounded.xl}` (`16px`) en tarjetas o modales.
- No colocar tarjetas oscuras (`{colors.surface-dark}`) dentro del App Shell autenticado.
- No aplicar glassmorphism, gradientes llamativos ni sombras pesadas.

---

## Responsive Behavior

| Breakpoint | Ancho | Adaptación Clave |
|---|---|---|
| Mobile | `< 768px` | `app-shell-sidebar` pasa a drawer; grilla de reserva apila `Resumen -> Calendario -> Slots (2 columnas)`; tablas con scroll horizontal o cards apiladas |
| Tablet | `768px – 1024px` | Sidebar colapsable; grilla de reserva en 2 columnas (`Calendario` arriba/izquierda, `Slots` derecha); `nav-pill-group` envuelve si hace falta |
| Desktop | `1024px – 1440px` | Sidebar fijo `248px`; grilla de reserva completa en 3 paneles; tablas completas |
| Wide | `> 1440px` | Contenido limitado a `1280px` centrado dentro del área principal |

### Touch Targets
- Todos los botones primarios, secundarios, inputs, selects, `calendar-day-cell` y `time-slot-button` miden al menos `40px` de alto (`>= 44px` recomendado en mobile para slots táctiles).
- `button-icon-circular` mide `36px × 36px` con área clicable suficiente alrededor.

---

## Iteration Guide

1. Construir la UI estrictamente en **3 etapas**:
   - **Etapa 1:** Tokens CSS/Tailwind `@theme` + Google Fonts desde este archivo.
   - **Etapa 2:** Componentes primitivos (`Button`, `Card`, `Input`, `Select`, `Badge`, `StatusBadge`, `CalendarGrid`, `TimeSlotPicker`, `DataTable`, `AlertBanner`, `Modal`, `AppShell`).
   - **Etapa 3:** Pantallas por rol (`ROL_PACIENTE`, `ROL_PROFESIONAL`, `ROL_ADMIN`) conectadas a `api-gateway` (`:8080`) y Keycloak (`:8083`).
2. Referenciar siempre los tokens del YAML (`{colors.*}`, `{typography.*}`, `{rounded.*}`, `{spacing.*}`).
3. Agregar cualquier nueva variante visual primero en el bloque `components:` de este archivo antes de implementarla en TSX.

---

## Known Gaps

- **Modo oscuro (`dark mode`):** fuera del alcance del MVP; el sistema opera en tema claro clínico (`canvas: #ffffff`) salvo el `footer` público (`surface-dark`).
- **Estados de carga (`skeleton`) y vacíos (`empty-state`):** usar `{colors.surface-card}` / `{colors.hairline-soft}` con texto `{colors.muted}` siguiendo el mismo radio del componente contenedor; pueden formalizarse como tokens dedicados si se amplía el sistema.
- **Animaciones / transiciones:** transiciones sutiles de `150ms ease` para cambios de estado en slots, modales y tabs sin animaciones ornamentales.
