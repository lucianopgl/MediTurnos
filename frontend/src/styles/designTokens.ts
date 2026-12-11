export type EstadoTurno =
  | 'RESERVADO'
  | 'CONFIRMADO'
  | 'PENDIENTE_REPROGRAMACION'
  | 'CANCELADO_PACIENTE'
  | 'CANCELADO_PENALIZADO'
  | 'ATENDIDO'
  | 'AUSENTE';

export interface ColorSwatchMeta {
  token: string;
  label: string;
  cssVar: string;
  bgClass: string;
  usage: string;
}

export interface EstadoTurnoMeta {
  estado: EstadoTurno;
  label: string;
  badgeClass: string;
  dotClass: string;
  description: string;
}

export const BRAND_SWATCHES: ColorSwatchMeta[] = [
  {
    token: 'primary',
    label: 'Primary CTA',
    cssVar: 'var(--color-primary)',
    bgClass: 'bg-primary',
    usage: 'CTAs principales y énfasis de acción',
  },
  {
    token: 'primary-active',
    label: 'Primary Active',
    cssVar: 'var(--color-primary-active)',
    bgClass: 'bg-primary-active',
    usage: 'Estado presionado del CTA primario',
  },
  {
    token: 'brand-accent',
    label: 'Teal Clínico',
    cssVar: 'var(--color-brand-accent)',
    bgClass: 'bg-brand-accent',
    usage: 'Día seleccionado, foco, marca MediTurnos',
  },
  {
    token: 'brand-accent-active',
    label: 'Teal Active',
    cssVar: 'var(--color-brand-accent-active)',
    bgClass: 'bg-brand-accent-active',
    usage: 'Interacción sobre elementos Teal',
  },
  {
    token: 'brand-accent-soft',
    label: 'Teal Soft',
    cssVar: 'var(--color-brand-accent-soft)',
    bgClass: 'bg-brand-accent-soft',
    usage: 'Slot seleccionado, hoy y sidebar activo',
  },
  {
    token: 'brand-accent-border',
    label: 'Teal Border',
    cssVar: 'var(--color-brand-accent-border)',
    bgClass: 'bg-brand-accent-border',
    usage: 'Borde de celda Hoy en calendario',
  },
];

export const SURFACE_SWATCHES: ColorSwatchMeta[] = [
  {
    token: 'canvas',
    label: 'Canvas',
    cssVar: 'var(--color-canvas)',
    bgClass: 'bg-canvas',
    usage: 'Lienzo principal y tarjetas de reserva',
  },
  {
    token: 'surface-soft',
    label: 'Surface Soft',
    cssVar: 'var(--color-surface-soft)',
    bgClass: 'bg-surface-soft',
    usage: 'Sidebar, cabecera de tablas, nav-pill-group',
  },
  {
    token: 'surface-card',
    label: 'Surface Card',
    cssVar: 'var(--color-surface-card)',
    bgClass: 'bg-surface-card',
    usage: 'Cards informativas y slots ocupados',
  },
  {
    token: 'hairline',
    label: 'Hairline',
    cssVar: 'var(--color-hairline)',
    bgClass: 'bg-hairline',
    usage: 'Bordes 1px de inputs, tablas y cards',
  },
  {
    token: 'ink',
    label: 'Ink',
    cssVar: 'var(--color-ink)',
    bgClass: 'bg-ink',
    usage: 'Encabezados y valores principales',
  },
  {
    token: 'surface-dark',
    label: 'Surface Dark',
    cssVar: 'var(--color-surface-dark)',
    bgClass: 'bg-surface-dark',
    usage: 'Exclusivo para footer de vistas públicas',
  },
];

export const SEMANTIC_SWATCHES: ColorSwatchMeta[] = [
  {
    token: 'success',
    label: 'Success',
    cssVar: 'var(--color-success)',
    bgClass: 'bg-success',
    usage: 'Confirmación y estado operativo activo',
  },
  {
    token: 'warning',
    label: 'Warning',
    cssVar: 'var(--color-warning)',
    bgClass: 'bg-warning',
    usage: 'Pendiente de pago y alerta < 24 hs',
  },
  {
    token: 'error',
    label: 'Error',
    cssVar: 'var(--color-error)',
    bgClass: 'bg-error',
    usage: 'Colisión RN-03, bloqueos y penalidad',
  },
  {
    token: 'info',
    label: 'Info',
    cssVar: 'var(--color-info)',
    bgClass: 'bg-info',
    usage: 'Reprogramación prioritaria RN-07',
  },
];

export const PASTEL_SWATCHES: ColorSwatchMeta[] = [
  {
    token: 'badge-orange',
    label: 'Pastel Orange',
    cssVar: 'var(--color-badge-orange)',
    bgClass: 'bg-badge-orange',
    usage: 'Avatares e indicadores secundarios',
  },
  {
    token: 'badge-pink',
    label: 'Pastel Pink',
    cssVar: 'var(--color-badge-pink)',
    bgClass: 'bg-badge-pink',
    usage: 'Avatares e indicadores secundarios',
  },
  {
    token: 'badge-violet',
    label: 'Pastel Violet',
    cssVar: 'var(--color-badge-violet)',
    bgClass: 'bg-badge-violet',
    usage: 'Avatares e indicadores secundarios',
  },
  {
    token: 'badge-emerald',
    label: 'Pastel Emerald',
    cssVar: 'var(--color-badge-emerald)',
    bgClass: 'bg-badge-emerald',
    usage: 'Avatares e indicadores secundarios',
  },
];

export const ESTADO_TURNO_META: EstadoTurnoMeta[] = [
  {
    estado: 'CONFIRMADO',
    label: 'Confirmado',
    badgeClass: 'bg-success-soft text-success-ink',
    dotClass: 'bg-success',
    description: 'Turno abonado y confirmado.',
  },
  {
    estado: 'ATENDIDO',
    label: 'Atendido',
    badgeClass: 'bg-success-soft text-success-ink',
    dotClass: 'bg-success',
    description: 'Consulta médica finalizada.',
  },
  {
    estado: 'RESERVADO',
    label: 'Pendiente de pago',
    badgeClass: 'bg-warning-soft text-warning-ink',
    dotClass: 'bg-warning',
    description: 'Turno reservado, pendiente de confirmación de pago.',
  },
  {
    estado: 'PENDIENTE_REPROGRAMACION',
    label: 'Requiere reprogramación',
    badgeClass: 'bg-info-soft text-info-ink',
    dotClass: 'bg-info',
    description: 'El profesional modificó su agenda. Elegí un nuevo horario.',
  },
  {
    estado: 'CANCELADO_PENALIZADO',
    label: 'Cancelado (tardío)',
    badgeClass: 'bg-error-soft text-error-ink',
    dotClass: 'bg-error',
    description: 'Cancelado con menos de 24 horas de anticipación.',
  },
  {
    estado: 'AUSENTE',
    label: 'Ausente',
    badgeClass: 'bg-error-soft text-error-ink',
    dotClass: 'bg-error',
    description: 'Inasistencia registrada en el turno.',
  },
  {
    estado: 'CANCELADO_PACIENTE',
    label: 'Cancelado',
    badgeClass: 'bg-surface-card text-muted',
    dotClass: 'bg-muted',
    description: 'Cancelado dentro del plazo permitido.',
  },
];
