import { CalendarDays, CreditCard, Eye, List, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { WeeklyTurnosCalendar } from '@/components/booking';
import {
  AlertBanner,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  NavPillGroup,
  Select,
  TurnoStatusBadge,
  type DataTableColumn,
} from '@/components/ui';
import { formatArs, formatTimeShort, formatTurnoUbicacion, toLocalIsoDate } from '@/lib/scheduleUtils';
import type { EstadoTurno } from '@/styles/designTokens';
import type {
  ConsultorioResponseDTO,
  ModalidadAtencion,
  PacienteResponseDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

type AdminTurnosViewMode = 'semanal' | 'lista';
type PagoFilter = 'todos' | 'pagado' | 'pendiente';

const ESTADO_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'RESERVADO', label: 'Pendiente de pago' },
  { value: 'CONFIRMADO', label: 'Confirmado' },
  { value: 'PENDIENTE_REPROGRAMACION', label: 'Requiere reprogramación' },
  { value: 'ATENDIDO', label: 'Atendido' },
  { value: 'AUSENTE', label: 'Ausente' },
  { value: 'CANCELADO_PACIENTE', label: 'Cancelado' },
  { value: 'CANCELADO_PENALIZADO', label: 'Cancelado (tardío)' },
];

export function AdminTurnosView() {
  const [turnos, setTurnos] = useState<TurnoResponseDTO[]>([]);
  const [sedes, setSedes] = useState<SedeResponseDTO[]>([]);
  const [consultorios, setConsultorios] = useState<ConsultorioResponseDTO[]>([]);
  const [profesionales, setProfesionales] = useState<ProfesionalResponseDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);

  const [viewMode, setViewMode] = useState<AdminTurnosViewMode>('semanal');
  const [pacienteSearch, setPacienteSearch] = useState('');
  const [ubicacionFilter, setUbicacionFilter] = useState('');
  const [profFilter, setProfFilter] = useState('');
  const [servicioFilter, setServicioFilter] = useState('');
  const [fechaFilter, setFechaFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');
  const [pagoFilter, setPagoFilter] = useState<PagoFilter>('todos');

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Detalle de paciente
  const [pacienteDetalle, setPacienteDetalle] = useState<PacienteResponseDTO | null>(null);
  const [loadingPaciente, setLoadingPaciente] = useState(false);

  // Pago administrativo
  const [pagoTurno, setPagoTurno] = useState<TurnoResponseDTO | null>(null);
  const [medioPago, setMedioPago] = useState('EFECTIVO');
  const [montoPago, setMontoPago] = useState('');
  const [comprobante, setComprobante] = useState('');
  const [paying, setPaying] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const sedeIdParam = ubicacionFilter.startsWith('SEDE:')
        ? Number(ubicacionFilter.slice(5))
        : undefined;
      const modalidadParam: ModalidadAtencion | undefined =
        ubicacionFilter === 'DOMICILIO' ? 'DOMICILIO' : undefined;

      const [turnosD, sedesD, consD, profsD, servsD] = await Promise.all([
        reservasApi.listarTurnos({
          sedeId: sedeIdParam,
          modalidad: modalidadParam,
          profesionalId: profFilter ? Number(profFilter) : undefined,
          fecha: fechaFilter || undefined,
          estado: (estadoFilter as EstadoTurno) || undefined,
        }),
        catalogoApi.listarSedes(),
        catalogoApi.listarConsultorios(),
        catalogoApi.listarProfesionales(),
        catalogoApi.listarServicios(),
      ]);
      setTurnos(
        [...turnosD].sort((a, b) =>
          `${b.fecha}T${b.horaInicio}`.localeCompare(`${a.fecha}T${a.horaInicio}`),
        ),
      );
      setSedes(sedesD);
      setConsultorios(consD);
      setProfesionales(profsD);
      setServicios(servsD);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [ubicacionFilter, profFilter, fechaFilter, estadoFilter]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const profMap = useMemo(() => new Map(profesionales.map((p) => [p.id, p])), [profesionales]);
  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);
  const sedeMap = useMemo(() => new Map(sedes.map((s) => [s.id, s])), [sedes]);
  const consultorioMap = useMemo(
    () => new Map(consultorios.map((c) => [c.id, c])),
    [consultorios],
  );

  const profesionalesFiltrados = useMemo(() => {
    const list =
      ubicacionFilter === 'DOMICILIO'
        ? profesionales.filter((p) => p.atiendeDomicilio)
        : ubicacionFilter.startsWith('SEDE:')
          ? profesionales.filter((p) =>
              (p.consultorios ?? []).some(
                (c) => String(c.sedeId) === ubicacionFilter.slice(5),
              ),
            )
          : profesionales;
    return [...list].sort((a, b) =>
      `${a.nombre} ${a.apellido}`.localeCompare(`${b.nombre} ${b.apellido}`, 'es'),
    );
  }, [profesionales, ubicacionFilter]);

  const serviciosOrdenados = useMemo(
    () => [...servicios].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [servicios],
  );

  const handleUbicacionChange = (nextUbicacion: string) => {
    setUbicacionFilter(nextUbicacion);
    if (nextUbicacion && profFilter) {
      const selectedProf = profMap.get(Number(profFilter));
      if (selectedProf) {
        const matches =
          nextUbicacion === 'DOMICILIO'
            ? selectedProf.atiendeDomicilio
            : nextUbicacion.startsWith('SEDE:')
              ? (selectedProf.consultorios ?? []).some(
                  (c) => String(c.sedeId) === nextUbicacion.slice(5),
                )
              : true;
        if (!matches) {
          setProfFilter('');
        }
      }
    }
  };

  const filteredTurnos = useMemo(() => {
    const q = pacienteSearch.trim().toLowerCase();
    return turnos.filter((t) => {
      if (q && !t.pacienteNombreCompleto.toLowerCase().includes(q)) return false;
      if (servicioFilter && String(t.servicioId) !== servicioFilter) return false;
      if (pagoFilter === 'pagado' && !t.pagado) return false;
      if (pagoFilter === 'pendiente' && t.pagado) return false;
      return true;
    });
  }, [turnos, pacienteSearch, servicioFilter, pagoFilter]);

  const counts = useMemo(
    () => ({
      total: filteredTurnos.length,
      confirmados: filteredTurnos.filter((t) => t.estado === 'CONFIRMADO').length,
      pendientesPago: filteredTurnos.filter((t) => t.estado === 'RESERVADO').length,
      reprogramacion: filteredTurnos.filter((t) => t.estado === 'PENDIENTE_REPROGRAMACION')
        .length,
    }),
    [filteredTurnos],
  );

  const hasActiveFilters = Boolean(
    pacienteSearch.trim() ||
      ubicacionFilter ||
      profFilter ||
      servicioFilter ||
      fechaFilter ||
      estadoFilter ||
      pagoFilter !== 'todos',
  );

  const clearAllFilters = () => {
    setPacienteSearch('');
    setUbicacionFilter('');
    setProfFilter('');
    setServicioFilter('');
    setFechaFilter('');
    setEstadoFilter('');
    setPagoFilter('todos');
  };

  const handleVerPaciente = useCallback(async (pacienteId: number) => {
    setLoadingPaciente(true);
    setErrorBanner(null);
    try {
      const p = await reservasApi.obtenerPacientePorId(pacienteId);
      setPacienteDetalle(p);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoadingPaciente(false);
    }
  }, []);

  const openPagoModal = useCallback((t: TurnoResponseDTO) => {
    setPagoTurno(t);
    setComprobante('');
    setMedioPago('EFECTIVO');
    setMontoPago(String(t.saldoPendiente > 0 ? t.saldoPendiente : t.costoAcordado));
  }, []);

  const handleConfirmPago = async () => {
    if (!pagoTurno) return;
    const montoNum = Number(montoPago) || 0;
    if (montoNum <= 0) return;
    setPaying(true);
    setErrorBanner(null);
    try {
      const resp = await reservasApi.registrarPagoTurno(pagoTurno.id, {
        comprobanteReferencia: comprobante.trim() || undefined,
        medioPago,
        monto: montoNum,
      });
      setPagoTurno(null);
      setSuccessMsg(
        resp.excedenteSaldoFavor > 0
          ? `Cobro registrado (${resp.comprobanteReferencia}). Excedente de ${formatArs(resp.excedenteSaldoFavor)} guardado como saldo a favor.`
          : 'Cobro registrado correctamente.',
      );
      await cargar();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setPaying(false);
    }
  };

  const columns: Array<DataTableColumn<TurnoResponseDTO>> = useMemo(
    () => [
      { key: 'id', header: 'ID', mono: true, render: (t) => `#${t.id}` },
      {
        key: 'fecha',
        header: 'Fecha / Hora',
        mono: true,
        render: (t) => (
          <div>
            <div>{t.fecha}</div>
            <div className="text-caption text-brand-accent">
              {formatTimeShort(t.horaInicio)} – {formatTimeShort(t.horaFin)}
            </div>
          </div>
        ),
      },
      {
        key: 'pac',
        header: 'Paciente',
        render: (t) => (
          <div className="flex items-center gap-2">
            <span className="font-medium text-ink">{t.pacienteNombreCompleto}</span>
            <Button
              variant="ghost"
              size="sm"
              loading={loadingPaciente}
              onClick={() => void handleVerPaciente(t.pacienteId)}
              aria-label={`Ver perfil de ${t.pacienteNombreCompleto}`}
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
      {
        key: 'prof',
        header: 'Profesional & Ubicación',
        render: (t) => {
          const prof = profMap.get(t.profesionalId);
          const serv = servMap.get(t.servicioId);
          return (
            <div>
              <div className="font-medium text-ink">{serv?.nombre ?? 'Consulta médica'}</div>
              <div className="text-caption text-muted">
                {prof ? `${prof.nombre} ${prof.apellido}` : 'Profesional asignado'} ·{' '}
                {formatTurnoUbicacion(t, sedeMap, consultorioMap)}
              </div>
            </div>
          );
        },
      },
      {
        key: 'monto',
        header: 'Arancel',
        align: 'right',
        mono: true,
        render: (t) => (
          <div>
            {t.packPacienteId ? (
              <span className="text-brand-accent font-medium">
                Pack · Ses. {t.numeroSesionPack ?? '-'}/{t.packCantidadSesionesTotal ?? '-'}
              </span>
            ) : (
              <>
                <div>{formatArs(t.costoAcordado)}</div>
                {!t.pagado && t.saldoPendiente > 0 && (
                  <div className="text-caption text-warning-ink">
                    Falta {formatArs(t.saldoPendiente)}
                  </div>
                )}
              </>
            )}
          </div>
        ),
      },
      {
        key: 'estado',
        header: 'Estado',
        render: (t) => <TurnoStatusBadge estado={t.estado} />,
      },
      {
        key: 'acc',
        header: 'Acción',
        align: 'right',
        render: (t) =>
          !t.packPacienteId &&
          !t.pagado &&
          t.saldoPendiente > 0 &&
          (t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO' || t.estado === 'ATENDIDO') ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<CreditCard className="h-3.5 w-3.5" />}
              onClick={() => openPagoModal(t)}
            >
              Registrar cobro
            </Button>
          ) : (
            <span className="text-caption text-muted">{t.pagado ? 'Abonado' : '—'}</span>
          ),
      },
    ],
    [
      loadingPaciente,
      handleVerPaciente,
      profMap,
      servMap,
      sedeMap,
      consultorioMap,
      openPagoModal,
    ],
  );

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Pago confirmado" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorBanner && (
        <AlertBanner
          variant="error"
          title={errorBanner.title}
          onDismiss={() => setErrorBanner(null)}
        >
          {errorBanner.message}
        </AlertBanner>
      )}

      <Card
        title="Filtros de supervisión"
        subtitle="Consultá la agenda global por paciente, sede, profesional, prestación o estado."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={clearAllFilters}
              >
                Limpiar filtros
              </Button>
            )}
            <NavPillGroup<AdminTurnosViewMode>
              ariaLabel="Modo de visualización de turnos globales"
              value={viewMode}
              onChange={setViewMode}
              items={[
                {
                  id: 'semanal',
                  label: 'Semanal',
                  icon: <CalendarDays className="h-3.5 w-3.5" />,
                },
                {
                  id: 'lista',
                  label: 'Lista',
                  icon: <List className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Paciente"
            placeholder="Nombre del paciente..."
            leftIcon={<Search className="h-4 w-4" />}
            value={pacienteSearch}
            onChange={(e) => setPacienteSearch(e.target.value)}
          />
          <Select
            label="Ubicación / Sede"
            value={ubicacionFilter}
            onChange={(e) => handleUbicacionChange(e.target.value)}
            options={[
              { value: '', label: 'Todas las ubicaciones' },
              { value: 'DOMICILIO', label: 'A domicilio' },
              ...sedes.map((s) => ({ value: `SEDE:${s.id}`, label: s.nombre })),
            ]}
          />
          <Select
            label="Profesional"
            value={profFilter}
            onChange={(e) => setProfFilter(e.target.value)}
            options={[
              { value: '', label: 'Todos los profesionales' },
              ...profesionalesFiltrados.map((p) => ({
                value: String(p.id),
                label: `${p.nombre} ${p.apellido}`,
              })),
            ]}
          />
          <Select
            label="Prestación médica"
            value={servicioFilter}
            onChange={(e) => setServicioFilter(e.target.value)}
            options={[
              { value: '', label: 'Todas las prestaciones' },
              ...serviciosOrdenados.map((s) => ({
                value: String(s.id),
                label: s.nombre,
              })),
            ]}
          />
          <Select
            label="Estado del turno"
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            options={ESTADO_OPTIONS}
          />
          <Select
            label="Estado de pago"
            value={pagoFilter}
            onChange={(e) => setPagoFilter(e.target.value as PagoFilter)}
            options={[
              { value: 'todos', label: 'Todos los pagos' },
              { value: 'pagado', label: 'Abonados' },
              { value: 'pendiente', label: 'Pendientes de pago' },
            ]}
          />
          <div className="flex items-end gap-2 sm:col-span-2">
            <Input
              label="Fecha puntual"
              type="date"
              mono
              containerClassName="flex-1"
              value={fechaFilter}
              onChange={(e) => setFechaFilter(e.target.value)}
            />
            <Button
              variant="secondary"
              onClick={() => setFechaFilter(toLocalIsoDate(new Date()))}
            >
              Hoy
            </Button>
          </div>
        </div>
      </Card>

      {/* KPIs de supervisión */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card variant="soft" padding="sm">
          <div className="text-caption text-muted">Turnos visibles</div>
          <div className="font-mono-tabular text-display-sm mt-1 text-ink">{counts.total}</div>
        </Card>
        <Card variant="soft" padding="sm">
          <div className="text-caption text-muted">Confirmados</div>
          <div className="font-mono-tabular text-display-sm mt-1 text-success-ink">
            {counts.confirmados}
          </div>
        </Card>
        <Card variant="soft" padding="sm">
          <div className="text-caption text-muted">Pendientes de pago</div>
          <div className="font-mono-tabular text-display-sm mt-1 text-warning-ink">
            {counts.pendientesPago}
          </div>
        </Card>
        <Card variant="soft" padding="sm">
          <div className="text-caption text-muted">Requieren reprogramación</div>
          <div className="font-mono-tabular text-display-sm mt-1 text-info-ink">
            {counts.reprogramacion}
          </div>
        </Card>
      </div>

      {viewMode === 'semanal' ? (
        <WeeklyTurnosCalendar
          turnos={filteredTurnos}
          getPrimaryLabel={(t) => t.pacienteNombreCompleto}
          getSecondaryLabel={(t) => {
            const prof = profMap.get(t.profesionalId);
            const serv = servMap.get(t.servicioId);
            const profName = prof ? `${prof.nombre} ${prof.apellido}` : 'Profesional asignado';
            return `${serv?.nombre ?? 'Consulta médica'} · ${profName}`;
          }}
          getLocationLabel={(t) => formatTurnoUbicacion(t, sedeMap, consultorioMap)}
          renderDetailActions={(t) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                loading={loadingPaciente}
                leftIcon={<Eye className="h-3.5 w-3.5" />}
                onClick={() => void handleVerPaciente(t.pacienteId)}
              >
                Ver paciente
              </Button>
              {!t.packPacienteId &&
                !t.pagado &&
                t.saldoPendiente > 0 &&
                (t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO' || t.estado === 'ATENDIDO') && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                  onClick={() => openPagoModal(t)}
                >
                  Registrar cobro
                </Button>
              )}
            </div>
          )}
          focusDateIso={fechaFilter || undefined}
          loading={loading}
          emptyDayHint="Elegí otro día de la semana o ajustá los filtros de sede, profesional o estado."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredTurnos}
          rowKey={(t) => t.id}
          loading={loading}
          emptyTitle="No se encontraron turnos con esos filtros"
          emptyDescription="Probá limpiando alguno de los criterios de búsqueda para ver más resultados."
        />
      )}

      {/* Modal detalle paciente */}
      <Modal
        open={Boolean(pacienteDetalle)}
        onClose={() => setPacienteDetalle(null)}
        title={
          pacienteDetalle
            ? `${pacienteDetalle.nombre} ${pacienteDetalle.apellido}`
            : 'Perfil del paciente'
        }
        description="Datos de contacto y registro de cancelaciones tardías."
      >
        {pacienteDetalle && (
          <div className="space-y-3 text-body-sm">
            <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">DNI</span>
              <span className="font-mono-tabular text-ink">{pacienteDetalle.dni}</span>
            </div>
            <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Email</span>
              <span className="text-ink">{pacienteDetalle.email}</span>
            </div>
            <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">WhatsApp</span>
              <span className="font-mono-tabular text-ink">{pacienteDetalle.telefonoWhatsapp}</span>
            </div>
            <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Cancelaciones tardías (&lt; 24 hs)</span>
              <span className="font-mono-tabular text-ink">
                {pacienteDetalle.cantidadPenalizaciones}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal pago administrativo */}
      <Modal
        open={Boolean(pagoTurno)}
        onClose={() => setPagoTurno(null)}
        title={`Registrar cobro · Turno #${pagoTurno?.id ?? ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPagoTurno(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={paying}
              disabled={(Number(montoPago) || 0) <= 0}
              onClick={() => void handleConfirmPago()}
            >
              Confirmar cobro
            </Button>
          </>
        }
      >
        {pagoTurno && (
          <div className="space-y-4">
            <div className="flex justify-between rounded-md bg-surface-soft px-4 py-3 text-body-sm">
              <span className="text-muted">Saldo pendiente</span>
              <span className="font-mono-tabular text-title-sm text-ink">
                {formatArs(pagoTurno.saldoPendiente > 0 ? pagoTurno.saldoPendiente : pagoTurno.costoAcordado)}
              </span>
            </div>
            <Select
              label="Medio de pago"
              value={medioPago}
              onChange={(e) => setMedioPago(e.target.value)}
              options={[
                { value: 'EFECTIVO', label: 'Efectivo' },
                { value: 'TARJETA_DEBITO', label: 'Tarjeta de Débito' },
                { value: 'TRANSFERENCIA_BANCARIA', label: 'Transferencia Bancaria' },
                { value: 'MERCADOPAGO_QR', label: 'Mercado Pago / QR' },
              ]}
            />
            <Input
              label="Monto cobrado ($)"
              type="number"
              step="0.01"
              min="0.01"
              mono
              required
              value={montoPago}
              onChange={(e) => setMontoPago(e.target.value)}
            />
            <Input
              label="Comprobante"
              mono
              placeholder="Opcional en efectivo (autogenerado)"
              value={comprobante}
              onChange={(e) => setComprobante(e.target.value)}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
