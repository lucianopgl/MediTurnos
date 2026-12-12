import { CalendarDays, Check, List, Search, UserX, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { WeeklyTurnosCalendar } from '@/components/booking';
import {
  AlertBanner,
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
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
  const [viewMode, setViewMode] = useState<AgendaViewMode>('semanal');
  const [fechaFiltro, setFechaFiltro] = useState<string>('');
  const [pacienteSearch, setPacienteSearch] = useState<string>('');
  const [pacienteSelect, setPacienteSelect] = useState<string>('');
  const [servicioFilter, setServicioFilter] = useState<string>('');
  const [ubicacionFilter, setUbicacionFilter] = useState<string>('');
  const [pagoFilter, setPagoFilter] = useState<PagoFilter>('todos');
  const [statusFilter, setStatusFilter] = useState<AgendaFilter>('todos');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<number | null>(null);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const cargarAgenda = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [turnosData, servsData, sedesData, consData] = await Promise.all([
        reservasApi.listarTurnos({
          profesionalId: profesional.id,
          fecha: fechaFiltro || undefined,
        }),
        catalogoApi.listarServicios(),
        catalogoApi.listarSedes(),
        catalogoApi.listarConsultorios(),
      ]);
      setTurnos(
        [...turnosData].sort((a, b) =>
          `${a.fecha}T${a.horaInicio}`.localeCompare(`${b.fecha}T${b.horaInicio}`),
        ),
      );
      setServicios(servsData);
      setSedes(sedesData);
      setConsultorios(consData);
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

  const handleCerrarAtencion = useCallback(
    async (turno: TurnoResponseDTO, asistio: boolean) => {
      setActionId(turno.id);
      setErrorBanner(null);
      setSuccessMsg(null);
      try {
        const updated = await reservasApi.cerrarAtencion(turno.id, { asistio });
        setSuccessMsg(
          updated.estado === 'ATENDIDO'
            ? 'La consulta fue marcada como atendida.'
            : 'Se registró la ausencia del paciente.',
        );
        await cargarAgenda();
      } catch (err) {
        setErrorBanner(formatApiError(err));
      } finally {
        setActionId(null);
      }
    },
    [cargarAgenda],
  );

  const renderAsistenciaActions = useCallback(
    (t: TurnoResponseDTO) =>
      t.estado === 'CONFIRMADO' ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="primary"
            size="sm"
            loading={actionId === t.id}
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={() => void handleCerrarAtencion(t, true)}
          >
            Atendido
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={actionId === t.id}
            leftIcon={<UserX className="h-3.5 w-3.5" />}
            onClick={() => void handleCerrarAtencion(t, false)}
          >
            Ausente
          </Button>
        </div>
      ) : (
        <span className="text-caption text-muted">
          {t.estado === 'RESERVADO' ? 'Pago pendiente' : '—'}
        </span>
      ),
    [actionId, handleCerrarAtencion],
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
        header: 'Arancel',
        align: 'right',
        mono: true,
        render: (t) => (
          <div>
            <div>{formatArs(t.costoAcordado)}</div>
            <div className="text-caption text-muted">{t.pagado ? 'Abonado' : 'Pendiente'}</div>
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
    </div>
  );
}
