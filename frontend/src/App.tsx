import { Calendar, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import {
  BRAND_SWATCHES,
  ESTADO_TURNO_META,
  PASTEL_SWATCHES,
  SEMANTIC_SWATCHES,
  SURFACE_SWATCHES,
  type ColorSwatchMeta,
} from './styles/designTokens';

function SwatchGrid({ title, swatches }: { title: string; swatches: ColorSwatchMeta[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-title-sm text-ink">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {swatches.map((swatch) => (
          <div
            key={swatch.token}
            className="flex items-start gap-3 rounded-lg border border-hairline bg-canvas p-4"
          >
            <span
              className={`${swatch.bgClass} mt-0.5 h-10 w-10 shrink-0 rounded-md border border-hairline`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-title-sm text-ink">{swatch.label}</div>
              <div className="text-code text-muted">{swatch.token}</div>
              <p className="text-body-sm mt-1 text-body">{swatch.usage}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const TABULAR_SAMPLES = [
  { hora: '08:30', servicio: 'Consulta Cardiológica', duracion: '30 min', arancel: '$15.000,00' },
  { hora: '09:00', servicio: 'Ecocardiograma Doppler', duracion: '45 min', arancel: '$28.500,00' },
  { hora: '14:45', servicio: 'Ergometría 12 Derivaciones', duracion: '60 min', arancel: '$34.200,00' },
];

export function App() {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-accent text-on-primary">
              <Calendar className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div>
              <span className="text-title-sm text-ink">MediTurnos</span>
              <span className="text-caption ml-2 rounded-pill bg-brand-accent-soft px-2.5 py-0.5 text-brand-accent">
                Etapa 1 · Design System
              </span>
            </div>
          </div>
          <span className="font-mono-tabular text-muted">v0.1.0 · DESIGN.md</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-6 py-12">
        <section className="space-y-4 border-b border-hairline-soft pb-10">
          <div className="inline-flex items-center gap-2 rounded-pill border border-brand-accent-border bg-brand-accent-soft px-3 py-1 text-caption text-brand-accent">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>Base Cal.com + Teal Clínico · Tokens 1:1 en Tailwind v4</span>
          </div>
          <h1 className="text-display-lg text-ink">
            Gestión clínica clara y precisa — ñ, á, é, í, ó, ú
          </h1>
          <p className="text-body-md max-w-3xl text-body">
            Validación visual de tokens tipográficos, superficies, acento de salud y estados de
            turno para MediTurnos Web antes de construir componentes primitivos e integración con{' '}
            <code className="text-code rounded-xs bg-surface-card px-1.5 py-0.5 text-ink">
              api-gateway
            </code>
            .
          </p>
        </section>

        <section className="space-y-8">
          <div className="space-y-1">
            <h2 className="text-display-sm text-ink">Paleta de Tokens</h2>
            <p className="text-body-sm text-muted">
              CTAs principales en <code className="text-code text-ink">--color-primary</code>; foco,
              selección activa y marca en Teal Clínico.
            </p>
          </div>
          <SwatchGrid title="Acción Primaria & Teal Clínico" swatches={BRAND_SWATCHES} />
          <SwatchGrid title="Superficies, Bordes y Texto" swatches={SURFACE_SWATCHES} />
          <SwatchGrid title="Estados Semánticos" swatches={SEMANTIC_SWATCHES} />
          <SwatchGrid title="Pasteles de Avatar y Categoría" swatches={PASTEL_SWATCHES} />
        </section>

        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-display-sm text-ink">Escala Tipográfica y Tabular Nums</h2>
            <p className="text-body-sm text-muted">
              Plus Jakarta Sans (600) para display, Inter para UI y JetBrains Mono con tabular-nums.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-hairline bg-canvas p-6">
              <div className="text-display-xl text-ink">Display XL · 56px</div>
              <div className="text-display-md text-ink">Display MD · 32px</div>
              <div className="text-title-lg text-ink">Title LG · 22px Inter 600</div>
              <div className="text-title-sm text-ink">Title SM · 16px Inter 600</div>
              <p className="text-body-md text-body">
                Body MD · 16px Inter 400 — Lectura clínica limpia para turnos, sedes y reglas.
              </p>
              <p className="text-caption text-muted">Caption · 13px Inter 500</p>
            </div>

            <div className="space-y-4 rounded-lg border border-hairline bg-surface-soft p-6">
              <div className="flex items-center justify-between">
                <span className="text-title-sm text-ink">Alineación Horaria y Aranceles</span>
                <Clock className="h-4 w-4 text-brand-accent" strokeWidth={1.75} />
              </div>
              <div className="overflow-hidden rounded-md border border-hairline bg-canvas">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-hairline bg-surface-soft text-caption text-muted">
                      <th className="px-4 py-2.5">Hora</th>
                      <th className="px-4 py-2.5">Prestación</th>
                      <th className="px-4 py-2.5">Duración</th>
                      <th className="px-4 py-2.5 text-right">Arancel</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TABULAR_SAMPLES.map((row) => (
                      <tr key={row.hora} className="border-b border-hairline-soft last:border-b-0">
                        <td className="font-mono-tabular px-4 py-2.5 text-brand-accent">
                          {row.hora}
                        </td>
                        <td className="text-body-sm px-4 py-2.5 text-ink">{row.servicio}</td>
                        <td className="font-mono-tabular px-4 py-2.5 text-muted">{row.duracion}</td>
                        <td className="font-mono-tabular px-4 py-2.5 text-right text-ink">
                          {row.arancel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-md border border-hairline bg-canvas px-4 py-2.5">
                <span className="text-caption text-muted">Trazabilidad gateway: </span>
                <code className="text-code text-ink">
                  X-Correlation-Id: 9a7f3c1e-2b4d-4f91-a88c-001122334455
                </code>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-display-sm text-ink">Mapeo de los 7 Estados del Turno</h2>
            <p className="text-body-sm text-muted">
              Correspondencia oficial entre el enum EstadoTurno del backend y sus tokens visuales.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ESTADO_TURNO_META.map((item) => (
              <div
                key={item.estado}
                className="flex items-center justify-between gap-4 rounded-lg border border-hairline bg-canvas p-4"
              >
                <div className="min-w-0">
                  <div className="text-code text-ink">{item.estado}</div>
                  <div className="text-body-sm text-muted">{item.description}</div>
                </div>
                <span
                  className={`${item.badgeClass} text-caption inline-flex shrink-0 items-center gap-1.5 rounded-pill px-3 py-1`}
                >
                  <span className={`${item.dotClass} h-1.5 w-1.5 rounded-full`} />
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-display-sm text-ink">Radios y Elevación</h2>
            <p className="text-body-sm text-muted">
              Escala jerárquica hasta 16px (xl) con sombras sutiles y contraste por borde hairline.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-hairline bg-canvas p-5 shadow-subtle">
              <div className="flex items-center gap-2 text-title-sm text-ink">
                <CheckCircle2 className="h-4 w-4 text-brand-accent" strokeWidth={1.75} />
                <span>rounded-md (8px) · shadow-subtle</span>
              </div>
              <p className="text-body-sm mt-2 text-muted">Botones, inputs, slots y celdas.</p>
            </div>
            <div className="rounded-lg border border-hairline bg-surface-card p-5 shadow-card-hover">
              <div className="text-title-sm text-ink">rounded-lg (12px) · shadow-card-hover</div>
              <p className="text-body-sm mt-2 text-muted">Cards, tablas y banners de alerta.</p>
            </div>
            <div className="rounded-xl border border-hairline bg-canvas p-5 shadow-modal">
              <div className="text-title-sm text-ink">rounded-xl (16px) · shadow-modal</div>
              <p className="text-body-sm mt-2 text-muted">Contenedor de reserva y modales.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
