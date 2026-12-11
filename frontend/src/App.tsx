import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Palette,
  Search,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CalendarGrid, ResourceSummaryCard, TimeSlotPicker } from '@/components/booking';
import {
  AlertBanner,
  AppShell,
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  NavPillGroup,
  Select,
  TurnoStatusBadge,
  type AppShellNavItem,
  type DataTableColumn,
  type UserRole,
} from '@/components/ui';
import {
  BRAND_SWATCHES,
  ESTADO_TURNO_META,
  PASTEL_SWATCHES,
  SEMANTIC_SWATCHES,
  SURFACE_SWATCHES,
  type ColorSwatchMeta,
} from '@/styles/designTokens';
import {
  ROLE_USER_PREVIEW,
  SAMPLE_TURNOS,
  SHOWCASE_BLOCKED_DATES,
  SHOWCASE_SLOTS_BY_DATE,
  SHOWCASE_TODAY_ISO,
  type SampleTurnoRow,
  type ShowcaseTabId,
} from '@/styles/showcaseData';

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

const TURNO_COLUMNS: Array<DataTableColumn<SampleTurnoRow>> = [
  {
    key: 'fecha',
    header: 'Fecha / Hora',
    mono: true,
    render: (row) => (
      <div>
        <div>{row.fecha}</div>
        <div className="text-caption text-brand-accent">{row.hora} hs</div>
      </div>
    ),
  },
  {
    key: 'paciente',
    header: 'Paciente',
    render: (row) => (
      <div className="flex items-center gap-2.5">
        <Avatar name={row.paciente} size="sm" />
        <span className="font-medium text-ink">{row.paciente}</span>
      </div>
    ),
  },
  {
    key: 'servicio',
    header: 'Prestación & Profesional',
    render: (row) => (
      <div>
        <div className="font-medium text-ink">{row.servicio}</div>
        <div className="text-caption text-muted">{row.profesional}</div>
      </div>
    ),
  },
  {
    key: 'sede',
    header: 'Sede / Consultorio',
    render: (row) => <span>{row.sedeConsultorio}</span>,
  },
  {
    key: 'costo',
    header: 'Arancel',
    align: 'right',
    mono: true,
    render: (row) => row.costo,
  },
  {
    key: 'estado',
    header: 'Estado',
    render: (row) => <TurnoStatusBadge estado={row.estado} />,
  },
];

export function App() {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>('booking');
  const [role, setRole] = useState<UserRole>('ROL_PACIENTE');

  // Estado interactivo del Booking Widget clínico (Cal.com 3 paneles)
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date(2026, 11, 1));
  const [selectedDate, setSelectedDate] = useState<string | null>(SHOWCASE_TODAY_ISO);
  const [selectedHora, setSelectedHora] = useState<string | null>('09:15');
  const [reprogramMode, setReprogramMode] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [lateCancelModalOpen, setLateCancelModalOpen] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  // Estado de inputs de ejemplo en pestaña Primitivos
  const [dniValue, setDniValue] = useState('38456120');
  const [sedeSelect, setSedeSelect] = useState('sede-1');

  const slotsForSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    return SHOWCASE_SLOTS_BY_DATE[selectedDate] ?? SHOWCASE_SLOTS_BY_DATE.default;
  }, [selectedDate]);

  const navItems: AppShellNavItem[] = useMemo(
    () => [
      {
        id: 'booking',
        label: 'Widget de Reserva',
        icon: <Calendar className="h-4 w-4" aria-hidden="true" />,
      },
      {
        id: 'primitives',
        label: 'Primitivos & Reglas',
        icon: <Layers className="h-4 w-4" aria-hidden="true" />,
        badge: 7,
      },
      {
        id: 'tokens',
        label: 'Tokens DESIGN.md',
        icon: <Palette className="h-4 w-4" aria-hidden="true" />,
      },
    ],
    [],
  );

  const userPreview = ROLE_USER_PREVIEW[role];

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    setBookingFeedback(null);
    const nextSlots = SHOWCASE_SLOTS_BY_DATE[iso] ?? SHOWCASE_SLOTS_BY_DATE.default;
    const firstAvailable = nextSlots.find((s) => s.status === 'available')?.horaInicio ?? null;
    setSelectedHora(firstAvailable);
  };

  return (
    <AppShell
      role={role}
      userName={userPreview.name}
      userSubtitle={userPreview.subtitle}
      navItems={navItems}
      activeNavId={activeTab}
      onNavigate={(id) => setActiveTab(id as ShowcaseTabId)}
      pageTitle="MediTurnos · Etapa 2 Componentes"
      pageSubtitle="Librería clínica reusable fiel a DESIGN.md (sin llamadas reales al backend aún)"
      headerExtra={
        <Select
          aria-label="Cambiar rol de vista previa"
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          options={[
            { value: 'ROL_PACIENTE', label: 'Vista: ROL_PACIENTE' },
            { value: 'ROL_PROFESIONAL', label: 'Vista: ROL_PROFESIONAL' },
            { value: 'ROL_ADMIN', label: 'Vista: ROL_ADMIN' },
          ]}
          className="h-9 min-w-[190px]"
        />
      }
    >
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline-soft pb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-pill border border-brand-accent-border bg-brand-accent-soft px-3 py-1 text-caption text-brand-accent">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Etapa 2 · Primitivos + Booking Chrome Clínico</span>
            </div>
            <h2 className="text-display-md mt-3 text-ink">
              Catálogo interactivo de componentes MediTurnos
            </h2>
          </div>

          <NavPillGroup<ShowcaseTabId>
            ariaLabel="Secciones de demostración de componentes"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'booking', label: 'Booking Cal.com' },
              { id: 'primitives', label: 'Primitivos & RN', count: 7 },
              { id: 'tokens', label: 'Tokens' },
            ]}
          />
        </div>

        {activeTab === 'booking' && (
          <div className="space-y-6">
            {bookingFeedback && (
              <AlertBanner
                variant="success"
                title="Previsualización de reserva confirmada"
                onDismiss={() => setBookingFeedback(null)}
              >
                {bookingFeedback}
              </AlertBanner>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-title-lg text-ink">
                  Selector Tripartito de Turno (RN-01 · RN-02 · RN-03)
                </h3>
                <p className="text-body-sm text-muted">
                  Distribución clínica en 3 paneles: Recursos asignados, Calendario mensual y Grilla
                  de franjas horarias.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReprogramMode((prev) => !prev)}
              >
                {reprogramMode ? 'Desactivar modo RN-07' : 'Simular RN-07 (Sin doble cobro)'}
              </Button>
            </div>

            <Card variant="elevated" padding="none" className="overflow-hidden">
              <div className="grid grid-cols-1 divide-y divide-hairline lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                <div className="p-6 lg:col-span-4">
                  <ResourceSummaryCard
                    profesionalNombre="Dr. Carlos González"
                    especialidad="Cardiología"
                    servicioNombre="Ecocardiograma Doppler"
                    duracionMinutos={45}
                    costo={28500}
                    sedeNombre="Sede Centro"
                    sedeDireccion="Av. Colón 1250 · Córdoba"
                    consultorioNombre="Box 101 (Planta Baja)"
                    consultorioOperativo
                    equipamientos={[
                      { nombre: 'Ecógrafo Phillips Epiq 7', operativo: true },
                      { nombre: 'Transductor Doppler Vascular', operativo: true },
                    ]}
                    selectedDateLabel={selectedDate}
                    selectedHora={selectedHora}
                    sinDobleCobro={reprogramMode}
                  />
                </div>

                <div className="p-6 lg:col-span-4">
                  <CalendarGrid
                    month={calendarMonth}
                    onMonthChange={setCalendarMonth}
                    selectedDate={selectedDate}
                    onSelectDate={handleSelectDate}
                    todayIso={SHOWCASE_TODAY_ISO}
                    minDateIso={SHOWCASE_TODAY_ISO}
                    availableDaysOfWeek={[1, 2, 3, 4, 5]}
                    blockedDates={SHOWCASE_BLOCKED_DATES}
                  />
                </div>

                <div className="flex flex-col justify-between gap-6 p-6 lg:col-span-4">
                  <TimeSlotPicker
                    slots={slotsForSelectedDate}
                    selectedHora={selectedHora}
                    onSelectHora={setSelectedHora}
                    dateLabel={selectedDate ?? undefined}
                  />

                  <div className="space-y-2 border-t border-hairline-soft pt-4">
                    <Button
                      variant="primary"
                      fullWidth
                      disabled={!selectedDate || !selectedHora}
                      onClick={() => setConfirmModalOpen(true)}
                    >
                      {reprogramMode
                        ? 'Confirmar reprogramación prioritaria'
                        : 'Confirmar reserva de turno'}
                    </Button>
                    <p className="text-caption text-center text-muted">
                      CTA primario en tono sobrio; selección activa en Teal Clínico.
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'primitives' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card
                title="Botones y Jerarquía de Acción"
                subtitle="Botones principales sobrios, secundarios hairline y destructivos solo para confirmación."
              >
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" leftIcon={<Stethoscope className="h-4 w-4" />}>
                    Confirmar reserva
                  </Button>
                  <Button variant="secondary" leftIcon={<Building2 className="h-4 w-4" />}>
                    Cambiar sede
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => setLateCancelModalOpen(true)}
                  >
                    Cancelar (&lt; 24 hs)
                  </Button>
                  <Button variant="ghost">Ver detalle</Button>
                  <Button variant="primary" disabled>
                    No disponible
                  </Button>
                  <Button variant="primary" loading>
                    Validando
                  </Button>
                </div>
              </Card>

              <Card
                title="Badges, Avatares y Formularios"
                subtitle="Foco en Teal Clínico, errores semánticos y JetBrains Mono tabular en documentos."
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">Teal Clínico</Badge>
                    <Badge variant="orange">Cardiología</Badge>
                    <Badge variant="emerald">Diagnóstico</Badge>
                    <Badge variant="violet">Equipamiento N:N</Badge>
                    <Badge variant="neutral">Sede Centro</Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <Avatar name="Dr. Carlos González" tone="accent" />
                    <Avatar name="Dra. Laura Martínez" tone="pink" />
                    <Avatar name="Juan Pérez" tone="emerald" />
                    <Avatar name="Luciano Admin" tone="violet" />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="DNI del paciente"
                      mono
                      required
                      value={dniValue}
                      onChange={(e) => setDniValue(e.target.value)}
                      leftIcon={<Search className="h-4 w-4" />}
                      success={dniValue.length >= 7 ? 'Formato válido para padrón' : undefined}
                      error={dniValue.length < 7 ? 'Ingresá al menos 7 dígitos' : undefined}
                    />
                    <Select
                      label="Sede de atención"
                      value={sedeSelect}
                      onChange={(e) => setSedeSelect(e.target.value)}
                      options={[
                        { value: 'sede-1', label: 'Sede Centro · Av. Colón 1250' },
                        { value: 'sede-2', label: 'Sede Norte · R. Núñez 4100' },
                      ]}
                    />
                  </div>
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <h3 className="text-title-md text-ink">
                Banners de Reglas de Negocio y Trazabilidad
              </h3>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AlertBanner
                  variant="error"
                  title="Colisión horaria tripartita (409 Conflict · RN-03)"
                  correlationId="c6b4e910-81ad-4d23-9e42-112233445566"
                >
                  El consultorio fijo <strong>Box 101</strong> ya se encuentra asignado a la Dra.
                  Martínez entre las <span className="font-mono-tabular">08:30</span> y{' '}
                  <span className="font-mono-tabular">09:15</span>.
                </AlertBanner>
                <AlertBanner
                  variant="warning"
                  title="Ventana de cancelación menor a 24 hs (RN-05)"
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setLateCancelModalOpen(true)}
                    >
                      Probar modal de advertencia
                    </Button>
                  }
                >
                  Cancelar ahora liberará los recursos de inmediato, pero sumará{' '}
                  <strong>+1 penalización</strong> a tu historial.
                </AlertBanner>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-title-md text-ink">
                  Tabla Clínica de Turnos (7 Estados Oficiales)
                </h3>
                <span className="text-caption text-muted">
                  DataTable responsiva con JetBrains Mono tabular en fechas, horas y aranceles
                </span>
              </div>
              <DataTable
                columns={TURNO_COLUMNS}
                rows={SAMPLE_TURNOS}
                rowKey={(row) => row.id}
              />
            </div>
          </div>
        )}

        {activeTab === 'tokens' && (
          <div className="space-y-10">
            <SwatchGrid title="Acción Primaria & Teal Clínico" swatches={BRAND_SWATCHES} />
            <SwatchGrid title="Superficies, Bordes y Texto" swatches={SURFACE_SWATCHES} />
            <SwatchGrid title="Estados Semánticos" swatches={SEMANTIC_SWATCHES} />
            <SwatchGrid title="Pasteles de Avatar y Categoría" swatches={PASTEL_SWATCHES} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card title="Escala Tipográfica" subtitle="Plus Jakarta Sans (600) + Inter + Mono">
                <div className="space-y-3">
                  <div className="text-display-xl text-ink">Display XL · 56px</div>
                  <div className="text-display-md text-ink">Display MD · 32px</div>
                  <div className="text-title-lg text-ink">Title LG · 22px Inter 600</div>
                  <p className="text-body-md text-body">
                    Body MD · 16px Inter 400 — Español completo: ñ, á, é, í, ó, ú.
                  </p>
                  <p className="text-caption text-muted">Caption · 13px Inter 500</p>
                </div>
              </Card>

              <Card title="Mapeo de 7 Estados del Turno" subtitle="EstadoTurno enum -> Badge">
                <div className="space-y-2.5">
                  {ESTADO_TURNO_META.map((item) => (
                    <div
                      key={item.estado}
                      className="flex items-center justify-between gap-3 rounded-md border border-hairline-soft px-3 py-2"
                    >
                      <code className="text-code text-ink">{item.estado}</code>
                      <TurnoStatusBadge estado={item.estado} />
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Confirmación de Reserva */}
      <Modal
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title={reprogramMode ? 'Confirmar reprogramación' : 'Confirmar solicitud de turno'}
        description="Verificá el resumen tripartito de recursos antes de emitir la reserva."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmModalOpen(false)}>
              Volver
            </Button>
            <Button
              variant="primary"
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => {
                setConfirmModalOpen(false);
                setBookingFeedback(
                  `Turno seleccionado para ${selectedDate} a las ${selectedHora} hs (Dr. Carlos González · Box 101).`,
                );
              }}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-body-sm">
          <div className="flex items-center justify-between rounded-md bg-surface-soft px-4 py-3">
            <span className="inline-flex items-center gap-2 text-muted">
              <Clock className="h-4 w-4 text-brand-accent" aria-hidden="true" />
              Fecha y hora
            </span>
            <span className="font-mono-tabular text-ink">
              {selectedDate} · {selectedHora} hs
            </span>
          </div>
          <div className="flex items-center justify-between rounded-md bg-surface-soft px-4 py-3">
            <span className="text-muted">Arancel acordado</span>
            <span className="font-mono-tabular text-ink">
              {reprogramMode ? '$0,00 (Sin doble cobro RN-07)' : '$28.500,00'}
            </span>
          </div>
        </div>
      </Modal>

      {/* Modal de Advertencia RN-05 (< 24 hs) */}
      <Modal
        open={lateCancelModalOpen}
        onClose={() => setLateCancelModalOpen(false)}
        title="Confirmar cancelación tardía"
        description="Esta acción ejecuta la regla RN-05 sobre el turno seleccionado."
        footer={
          <>
            <Button variant="secondary" onClick={() => setLateCancelModalOpen(false)}>
              Conservar turno
            </Button>
            <Button variant="danger" onClick={() => setLateCancelModalOpen(false)}>
              Confirmar cancelación penalizada
            </Button>
          </>
        }
      >
        <AlertBanner variant="warning" title="Anticipación menor a 24 horas (RN-05)">
          El turno pasará a estado <strong>CANCELADO_PENALIZADO</strong>, se liberarán
          inmediatamente el consultorio y el equipamiento, y tu contador de penalizaciones aumentará
          en <strong>+1</strong>.
        </AlertBanner>
      </Modal>
    </AppShell>
  );
}

export default App;
