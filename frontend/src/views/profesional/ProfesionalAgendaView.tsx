import { CalendarDays, Check, List, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { FinancialStatusBadge, WeeklyTurnosCalendar } from '@/components/booking';
import {
  AlertBanner,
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
  type DataTableColumn,
} from '@/components/ui';
import {
  formatArs,
  formatProfesionalUbicacionesSummary,
  formatTimeShort,
  formatTurnoUbicacion,
  toLocalIsoDate,
} from '@/lib/scheduleUtils';
import type {
  ConsultorioResponseDTO,
  CuentaCorrienteClienteDTO,
  PackPacienteResponseDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

type AgendaFilter = 'todos' | 'confirmados' | 'reservados' | 'reprogramacion' | 'finalizados';
type AgendaViewMode = 'semanal' | 'lista';
type PagoFilter = 'todos' | 'pagado' | 'pendiente';

export function ProfesionalAgendaView({
  profesional,
}: {
  profesional: ProfesionalResponseDTO;
}) {
  const [turnos, setTurnos] = useState<TurnoResponseDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);
  const [sedes, setSedes] = useState<SedeResponseDTO[]>([]);
  const [consultorios, setConsultorios] = useState<ConsultorioResponseDTO[]>([]);
  const [packs, setPacks] = useState<PackPacienteResponseDTO[]>([]);
  const [cuentas, setCuentas] = useState<CuentaCorrienteClienteDTO[]>([]);
  const [viewMode, setViewMode] = useState<AgendaViewMode>('semanal');
  const [fechaFiltro, setFechaFiltro] = useState<string>('');
  const [pacienteSearch, setPacienteSearch] = useState<string>('');
  const [pacienteSelect, setPacienteSelect] = useState<string>('');
  const [servicioFilter, setServicioFilter] = useState<string>('');
  const [ubicacionFilter, setUbicacionFilter] = useState<string>('');
  const [pagoFilter, setPagoFilter] = useState<PagoFilter>('todos');
  const [statusFilter, setStatusFilter] = useState<AgendaFilter>('todos');
  const [loading, setLoading] = useState(true);
  const [cierreTurno, setCierreTurno] = useState<TurnoResponseDTO | null>(null);
  const [cierreAsistio, setCierreAsistio] = useState<'atendido' | 'ausente'>('atendido');
  const [cierreMontoPago, setCierreMontoPago] = useState<string>('0');
  const [cierreMedioPago, setCierreMedioPago] = useState<string>('EFECTIVO');
  const [cierreCuotaNumero, setCierreCuotaNumero] = useState<string>('');
  const [cierreComprobante, setCierreComprobante] = useState<string>('');
  const [cierreObsPago, setCierreObsPago] = useState<string>('');
  const [cierreDevolverSesion, setCierreDevolverSesion] = useState<boolean>(false);
  const [submittingCierre, setSubmittingCierre] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const cargarAgenda = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [turnosData, servsData, sedesData, consData, packsData, cuentasData] = await Promise.all([
        reservasApi.listarTurnos({
          profesionalId: profesional.id,
          fecha: fechaFiltro || undefined,
        }),
        catalogoApi.listarServicios(),
        catalogoApi.listarSedes(),
        catalogoApi.listarConsultorios(),
        reservasApi.listarPacksPaciente({ profesionalId: profesional.id }).catch(() => []),
        reservasApi.listarCuentasCorrientes(profesional.id).catch(() => []),
      ]);
      setTurnos(
        [...turnosData].sort((a, b) =>
          `${a.fecha}T${a.horaInicio}`.localeCompare(`${b.fecha}T${b.horaInicio}`),
        ),
      );
      setServicios(servsData);
      setSedes(sedesData);
      setConsultorios(consData);
      setPacks(packsData);
      setCuentas(cuentasData);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [profesional.id, fechaFiltro]);

  useEffect(() => {
    void cargarAgenda();
  }, [cargarAgenda]);

  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);
  const sedeMap = useMemo(() => new Map(sedes.map((s) => [s.id, s])), [sedes]);
  const consultorioMap = useMemo(
    () => new Map(consultorios.map((c) => [c.id, c])),
    [consultorios],
  );
  const packMap = useMemo(() => new Map(packs.map((p) => [p.id, p])), [packs]);
  const saldoFavorMap = useMemo(
    () => new Map(cuentas.map((c) => [c.pacienteId, c.saldoFavor])),
    [cuentas],
  );

  const ubicacionOptions = useMemo(() => {
    const sedeIds = new Set<number>();
    for (const c of profesional.consultorios ?? []) {
      sedeIds.add(c.sedeId);
    }
    for (const t of turnos) {
      if (t.sedeId != null) sedeIds.add(t.sedeId);
    }
    const sedeOpts = Array.from(sedeIds)
      .map((id) => ({
        value: `SEDE:${id}`,
        label: sedeMap.get(id)?.nombre ?? `Sede #${id}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));

    return [
      { value: '', label: 'Todas las ubicaciones' },
      { value: 'DOMICILIO', label: 'A domicilio' },
      ...sedeOpts,
    ];
  }, [profesional.consultorios, turnos, sedeMap]);

  const pacienteOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of turnos) {
      if (!map.has(t.pacienteId)) {
        map.set(t.pacienteId, t.pacienteNombreCompleto);
      }
    }
    return Array.from(map.entries())
      .map(([id, label]) => ({ value: String(id), label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [turnos]);

  const servicioOptions = useMemo(() => {
    const ids = new Set<number>();
    for (const t of turnos) {
      ids.add(t.servicioId);
    }
    return Array.from(ids)
      .map((id) => ({
        value: String(id),
        label: servMap.get(id)?.nombre ?? `Prestación #${id}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [turnos, servMap]);

  const baseFilteredTurnos = useMemo(() => {
    const q = pacienteSearch.trim().toLowerCase();
    return turnos.filter((t) => {
      if (q && !t.pacienteNombreCompleto.toLowerCase().includes(q)) return false;
      if (pacienteSelect && String(t.pacienteId) !== pacienteSelect) return false;
      if (servicioFilter && String(t.servicioId) !== servicioFilter) return false;
      if (ubicacionFilter === 'DOMICILIO' && t.modalidad !== 'DOMICILIO') return false;
      if (ubicacionFilter.startsWith('SEDE:')) {
        const targetSedeId = Number(ubicacionFilter.slice(5));
        if (t.modalidad !== 'PRESENCIAL' || t.sedeId !== targetSedeId) return false;
      }
      if (pagoFilter === 'pagado' && !t.pagado) return false;
      if (pagoFilter === 'pendiente' && t.pagado) return false;
      return true;
    });
  }, [turnos, pacienteSearch, pacienteSelect, servicioFilter, ubicacionFilter, pagoFilter]);

  const counts = useMemo(
    () => ({
      todos: baseFilteredTurnos.length,
      confirmados: baseFilteredTurnos.filter((t) => t.estado === 'CONFIRMADO').length,
      reservados: baseFilteredTurnos.filter((t) => t.estado === 'RESERVADO').length,
      reprogramacion: baseFilteredTurnos.filter(
        (t) => t.estado === 'PENDIENTE_REPROGRAMACION',
      ).length,
      finalizados: baseFilteredTurnos.filter(
        (t) =>
          t.estado === 'ATENDIDO' ||
          t.estado === 'AUSENTE' ||
          t.estado === 'CANCELADO_PACIENTE' ||
          t.estado === 'CANCELADO_PENALIZADO',
      ).length,
    }),
    [baseFilteredTurnos],
  );

  const filteredTurnos = useMemo(() => {
    switch (statusFilter) {
      case 'confirmados':
        return baseFilteredTurnos.filter((t) => t.estado === 'CONFIRMADO');
      case 'reservados':
        return baseFilteredTurnos.filter((t) => t.estado === 'RESERVADO');
      case 'reprogramacion':
        return baseFilteredTurnos.filter((t) => t.estado === 'PENDIENTE_REPROGRAMACION');
      case 'finalizados':
        return baseFilteredTurnos.filter(
          (t) =>
            t.estado === 'ATENDIDO' ||
            t.estado === 'AUSENTE' ||
            t.estado === 'CANCELADO_PACIENTE' ||
            t.estado === 'CANCELADO_PENALIZADO',
        );
      default:
        return baseFilteredTurnos;
    }
  }, [baseFilteredTurnos, statusFilter]);

  const hasActiveFilters = Boolean(
    fechaFiltro ||
      pacienteSearch.trim() ||
      pacienteSelect ||
      servicioFilter ||
      ubicacionFilter ||
      pagoFilter !== 'todos' ||
      statusFilter !== 'todos',
  );

  const clearAllFilters = () => {
    setFechaFiltro('');
    setPacienteSearch('');
    setPacienteSelect('');
    setServicioFilter('');
    setUbicacionFilter('');
    setPagoFilter('todos');
    setStatusFilter('todos');
  };

  const openCierreModal = useCallback(
    (turno: TurnoResponseDTO) => {
      setCierreTurno(turno);
      setCierreAsistio('atendido');
      setCierreMedioPago('EFECTIVO');
      setCierreCuotaNumero('');
      setCierreComprobante('');
      setCierreObsPago('');
      setCierreDevolverSesion(false);
      setErrorBanner(null);

      if (turno.packPacienteId) {
        const pk = packMap.get(turno.packPacienteId);
        const cuotaAct = pk?.cuotas.find((q) => q.numeroCuota === pk.cuotaActualNumero);
        const montoSugerido = cuotaAct && cuotaAct.saldoPendiente > 0 ? cuotaAct.saldoPendiente : 0;
        setCierreMontoPago(String(montoSugerido));
      } else {
        setCierreMontoPago(String(turno.saldoPendiente > 0 ? turno.saldoPendiente : 0));
      }
    },
    [packMap],
  );

  const handleConfirmCierre = async (e: FormEvent) => {
    e.preventDefault();
    if (!cierreTurno) return;
    setSubmittingCierre(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const asistio = cierreAsistio === 'atendido';
      const montoNum = Number(cierreMontoPago) || 0;
      const updated = await reservasApi.cerrarAtencion(cierreTurno.id, {
        asistio,
        registrarPago: asistio && montoNum > 0,
        montoPago: asistio && montoNum > 0 ? montoNum : undefined,
        medioPago: asistio && montoNum > 0 ? cierreMedioPago : undefined,
        comprobanteReferencia:
          asistio && montoNum > 0 && cierreComprobante.trim() ? cierreComprobante.trim() : undefined,
        cuotaNumeroPack:
          asistio && montoNum > 0 && cierreCuotaNumero ? Number(cierreCuotaNumero) : undefined,
        observacionesPago:
          asistio && montoNum > 0 && cierreObsPago.trim() ? cierreObsPago.trim() : undefined,
        devolverSesionPack: !asistio && cierreTurno.packPacienteId ? cierreDevolverSesion : undefined,
      });
      setCierreTurno(null);
      if (updated.estado === 'ATENDIDO') {
        setSuccessMsg(
          montoNum > 0
            ? `Consulta #${updated.id} marcada como atendida con cobro de ${formatArs(montoNum)}.`
            : `Consulta #${updated.id} marcada como atendida.${updated.saldoPendiente > 0 ? ` Saldo pendiente: ${formatArs(updated.saldoPendiente)}.` : ''}`,
        );
      } else {
        setSuccessMsg(
          updated.sesionPackDevuelta
            ? `Ausencia registrada en turno #${updated.id} y sesión devuelta al pack.`
            : `Se registró la ausencia del paciente en turno #${updated.id}.`,
        );
      }
      await cargarAgenda();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmittingCierre(false);
    }
  };

  const renderAsistenciaActions = useCallback(
    (t: TurnoResponseDTO) =>
      t.estado === 'CONFIRMADO' || t.estado === 'RESERVADO' ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={() => openCierreModal(t)}
          >
            Cerrar / Cobrar
          </Button>
        </div>
      ) : (
        <span className="text-caption text-muted">—</span>
      ),
    [openCierreModal],
  );

  const columns: Array<DataTableColumn<TurnoResponseDTO>> = useMemo(
    () => [
      {
        key: 'fecha',
        header: 'Fecha / Franja',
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
        key: 'paciente',
        header: 'Paciente',
        render: (t) => (
          <div className="flex items-center gap-2.5">
            <Avatar name={t.pacienteNombreCompleto} size="sm" />
            <div>
              <div className="font-medium text-ink">{t.pacienteNombreCompleto}</div>
              <div className="font-mono-tabular text-caption text-muted">Turno #{t.id}</div>
            </div>
          </div>
        ),
      },
      {
        key: 'servicio',
        header: 'Prestación y Ubicación',
        render: (t) => (
          <div>
            <div className="font-medium text-ink">
              {servMap.get(t.servicioId)?.nombre ?? 'Consulta médica'}
            </div>
            <div className="text-caption text-muted">
              {formatTurnoUbicacion(t, sedeMap, consultorioMap)}
            </div>
          </div>
        ),
      },
      {
        key: 'costo',
        header: 'Arancel y Pack',
        align: 'right',
        mono: true,
        render: (t) => (
          <div>
            {t.packPacienteId ? (
              <>
                <div className="text-brand-accent font-medium">
                  Pack · Ses. {t.numeroSesionPack ?? '-'}/{t.packCantidadSesionesTotal ?? '-'}
                </div>
                {t.packCuotaActualNumero != null && t.packCantidadCuotas != null && (
                  <div className="text-caption text-muted">
                    Cuota {t.packCuotaActualNumero}/{t.packCantidadCuotas}
                  </div>
                )}
              </>
            ) : (
              <>
                <div>{formatArs(t.costoAcordado)}</div>
                <div className="text-caption text-muted">
                  {t.pagado
                    ? 'Saldado'
                    : t.montoPagado > 0
                      ? `Falta ${formatArs(t.saldoPendiente)}`
                      : `Pendiente ${formatArs(t.saldoPendiente)}`}
                  {t.porcentajeDescuento > 0 && t.categoriaClienteNombre
                    ? ` · ${t.categoriaClienteNombre} -${t.porcentajeDescuento}%`
                    : ''}
                </div>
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
        key: 'cierre',
        header: 'Asistencia',
        align: 'right',
        render: (t) => renderAsistenciaActions(t),
      },
    ],
    [
      servMap,
      sedeMap,
      consultorioMap,
      renderAsistenciaActions,
    ],
  );

  return (
    <div className="space-y-6">
      {/* Encabezado profesional */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar
              name={`${profesional.nombre} ${profesional.apellido}`}
              size="lg"
              tone="accent"
            />
            <div>
              <h2 className="text-title-lg text-ink">
                {profesional.nombre} {profesional.apellido}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Badge variant="emerald">{profesional.especialidadNombre}</Badge>
                <span className="font-mono-tabular text-caption text-muted">
                  MP {profesional.matricula}
                </span>
                <span className="text-caption text-muted">
                  · {formatProfesionalUbicacionesSummary(profesional)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <NavPillGroup<AgendaViewMode>
              ariaLabel="Modo de visualización de agenda"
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
            <Button variant="secondary" size="sm" onClick={() => void cargarAgenda()}>
              Actualizar
            </Button>
          </div>
        </div>
      </Card>

      {/* Filtros operativos */}
      <Card
        title="Filtrar agenda"
        subtitle="Buscá rápidamente por paciente, prestación, estado de pago o fecha."
        action={
          hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={clearAllFilters}
            >
              Limpiar filtros
            </Button>
          ) : undefined
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            label="Buscar paciente"
            placeholder="Nombre o apellido..."
            leftIcon={<Search className="h-4 w-4" />}
            value={pacienteSearch}
            onChange={(e) => setPacienteSearch(e.target.value)}
          />
          <Select
            label="Paciente"
            value={pacienteSelect}
            onChange={(e) => setPacienteSelect(e.target.value)}
            options={[{ value: '', label: 'Todos los pacientes' }, ...pacienteOptions]}
          />
          <Select
            label="Ubicación"
            value={ubicacionFilter}
            onChange={(e) => setUbicacionFilter(e.target.value)}
            options={ubicacionOptions}
          />
          <Select
            label="Prestación"
            value={servicioFilter}
            onChange={(e) => setServicioFilter(e.target.value)}
            options={[{ value: '', label: 'Todas las prestaciones' }, ...servicioOptions]}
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
          <div className="flex items-end gap-2">
            <Input
              label="Fecha puntual"
              type="date"
              mono
              containerClassName="flex-1"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
            />
            <Button
              variant="secondary"
              onClick={() => setFechaFiltro(toLocalIsoDate(new Date()))}
            >
              Hoy
            </Button>
          </div>
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card variant="soft" padding="sm">
          <div className="text-caption text-muted">Total visibles</div>
          <div className="font-mono-tabular text-display-sm mt-1 text-ink">{counts.todos}</div>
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
            {counts.reservados}
          </div>
        </Card>
        <Card variant="soft" padding="sm">
          <div className="text-caption text-muted">Requieren reprogramación</div>
          <div className="font-mono-tabular text-display-sm mt-1 text-info-ink">
            {counts.reprogramacion}
          </div>
        </Card>
      </div>

      {successMsg && (
        <AlertBanner variant="success" title="Cierre registrado" onDismiss={() => setSuccessMsg(null)}>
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <NavPillGroup<AgendaFilter>
          ariaLabel="Filtrar agenda por estado"
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { id: 'todos', label: 'Todos', count: counts.todos },
            { id: 'confirmados', label: 'Confirmados', count: counts.confirmados },
            { id: 'reservados', label: 'Pend. de pago', count: counts.reservados },
            { id: 'reprogramacion', label: 'Reprogramar', count: counts.reprogramacion },
            { id: 'finalizados', label: 'Finalizados', count: counts.finalizados },
          ]}
        />
      </div>

      {viewMode === 'semanal' ? (
        <WeeklyTurnosCalendar
          turnos={filteredTurnos}
          getPrimaryLabel={(t) => t.pacienteNombreCompleto}
          getSecondaryLabel={(t) => servMap.get(t.servicioId)?.nombre ?? 'Consulta médica'}
          getLocationLabel={(t) => formatTurnoUbicacion(t, sedeMap, consultorioMap)}
          renderDetailActions={renderAsistenciaActions}
          focusDateIso={fechaFiltro || undefined}
          loading={loading}
          emptyDayHint="Elegí otro día de la semana o modificá los filtros activos para ver tus turnos."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredTurnos}
          rowKey={(t) => t.id}
          loading={loading}
          emptyTitle="Sin turnos agendados para este filtro"
          emptyDescription={
            hasActiveFilters
              ? 'Limpiá los filtros activos para ver toda tu agenda completa.'
              : 'Todavía no tenés turnos asignados.'
          }
        />
      )}

      {/* Modal Cierre de Atención y Cobro Integrado */}
      <Modal
        open={Boolean(cierreTurno)}
        onClose={() => setCierreTurno(null)}
        title={`Cierre de atención · Turno #${cierreTurno?.id ?? ''}`}
        description={
          cierreTurno
            ? `${cierreTurno.pacienteNombreCompleto} · ${cierreTurno.fecha} ${formatTimeShort(cierreTurno.horaInicio)} hs`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setCierreTurno(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={submittingCierre}
              onClick={(e) => void handleConfirmCierre(e as unknown as FormEvent)}
            >
              Confirmar cierre
            </Button>
          </>
        }
      >
        {cierreTurno && (
          <form onSubmit={(e) => void handleConfirmCierre(e)} className="space-y-4">
            <div className="flex justify-center">
              <NavPillGroup<'atendido' | 'ausente'>
                ariaLabel="Resultado de asistencia"
                value={cierreAsistio}
                onChange={setCierreAsistio}
                items={[
                  { id: 'atendido', label: 'Asistió (Atendido)' },
                  { id: 'ausente', label: 'Ausente' },
                ]}
              />
            </div>

            {cierreAsistio === 'atendido' ? (
              (() => {
                const pack = cierreTurno.packPacienteId
                  ? packMap.get(cierreTurno.packPacienteId) ?? null
                  : null;
                const saldoFavor = saldoFavorMap.get(cierreTurno.pacienteId) ?? 0;
                const saldoObjetivo = pack ? pack.saldoPendiente : cierreTurno.saldoPendiente;
                const montoNum = Number(cierreMontoPago) || 0;
                const excedente =
                  cierreMedioPago !== 'SALDO_FAVOR' && montoNum > saldoObjetivo
                    ? Number((montoNum - saldoObjetivo).toFixed(2))
                    : 0;

                return (
                  <div className="space-y-3">
                    {pack ? (
                      <div className="rounded-lg border border-hairline bg-surface-soft p-3.5 space-y-1.5 text-body-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-ink">
                            {pack.nombrePack} (Sesión {cierreTurno.numeroSesionPack}/{pack.cantidadSesionesTotal})
                          </span>
                          <FinancialStatusBadge estado={pack.estadoFinanciero} />
                        </div>
                        <div className="text-brand-accent font-medium">{pack.resumenCuotaActual}</div>
                        <div className="text-caption text-muted">
                          Saldo total pendiente del pack:{' '}
                          <span className="font-mono-tabular text-ink">
                            {formatArs(pack.saldoPendiente)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-hairline bg-surface-soft p-3.5 text-body-sm space-y-1">
                        <div className="flex justify-between">
                          <span className="text-muted">Acordado</span>
                          <span className="font-mono-tabular text-ink">
                            {formatArs(cierreTurno.costoAcordado)}
                            {cierreTurno.porcentajeDescuento > 0 && cierreTurno.categoriaClienteNombre
                              ? ` (${cierreTurno.categoriaClienteNombre} -${cierreTurno.porcentajeDescuento}%)`
                              : ''}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted">Saldo pendiente</span>
                          <span className="font-mono-tabular font-semibold text-ink">
                            {formatArs(cierreTurno.saldoPendiente)}
                          </span>
                        </div>
                      </div>
                    )}

                    {saldoObjetivo > 0 && (
                      <>
                        <Select
                          label="Medio de pago"
                          value={cierreMedioPago}
                          onChange={(e) => setCierreMedioPago(e.target.value)}
                          options={[
                            { value: 'EFECTIVO', label: 'Efectivo' },
                            { value: 'TRANSFERENCIA', label: 'Transferencia Bancaria' },
                            { value: 'MERCADOPAGO_QR', label: 'Mercado Pago / QR' },
                            { value: 'TARJETA_DEBITO', label: 'Tarjeta de Débito' },
                            ...(saldoFavor > 0
                              ? [
                                  {
                                    value: 'SALDO_FAVOR',
                                    label: `Saldo a favor (${formatArs(saldoFavor)} disponible)`,
                                  },
                                ]
                              : []),
                          ]}
                        />

                        {pack && (
                          <Select
                            label="Imputar pago a cuota"
                            value={cierreCuotaNumero}
                            onChange={(e) => setCierreCuotaNumero(e.target.value)}
                            options={[
                              { value: '', label: `Automático (${pack.resumenCuotaActual})` },
                              ...pack.cuotas
                                .filter((q) => q.saldoPendiente > 0)
                                .map((q) => ({
                                  value: String(q.numeroCuota),
                                  label: `Cuota ${q.numeroCuota} · faltan ${formatArs(q.saldoPendiente)}`,
                                })),
                            ]}
                          />
                        )}

                        <Input
                          label="Monto cobrado ahora ($)"
                          type="number"
                          step="0.01"
                          min="0"
                          mono
                          value={cierreMontoPago}
                          onChange={(e) => setCierreMontoPago(e.target.value)}
                          helperText="Ingresá $0 para dejar el saldo pendiente, menos para pago parcial, o más para saldo a favor."
                        />

                        {excedente > 0 && (
                          <AlertBanner variant="info" title="Excedente a saldo a favor">
                            Se acreditarán <strong>{formatArs(excedente)}</strong> como saldo a favor del
                            paciente.
                          </AlertBanner>
                        )}

                        {montoNum > 0 && (
                          <>
                            <Input
                              label="Comprobante"
                              mono
                              placeholder="Opcional en efectivo (autogenerado)"
                              value={cierreComprobante}
                              onChange={(e) => setCierreComprobante(e.target.value)}
                            />
                            <Input
                              label="Observaciones del cobro"
                              placeholder="Opcional..."
                              value={cierreObsPago}
                              onChange={(e) => setCierreObsPago(e.target.value)}
                            />
                          </>
                        )}
                      </>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="space-y-3">
                <AlertBanner variant="warning" title="Registrar ausencia">
                  El turno pasará a estado <strong>AUSENTE</strong>.
                </AlertBanner>
                {cierreTurno.packPacienteId && (
                  <label className="flex items-start gap-2.5 rounded-lg border border-hairline p-3 text-body-sm text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cierreDevolverSesion}
                      onChange={(e) => setCierreDevolverSesion(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-hairline accent-brand-accent"
                    />
                    <span>
                      Devolver esta sesión al pack del paciente (ausencia justificada; si no se marca,
                      la sesión queda consumida).
                    </span>
                  </label>
                )}
              </div>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}
