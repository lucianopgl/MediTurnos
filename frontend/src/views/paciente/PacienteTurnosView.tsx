import { CreditCard, RefreshCw, Search, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { CalendarGrid, TimeSlotPicker, TurnosCalendarView } from '@/components/booking';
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
import {
  buildSlotsForDate,
  formatArs,
  formatTimeShort,
  formatTurnoUbicacion,
  getAvailableJsDays,
  hoursUntilAppointment,
  toLocalIsoDate,
} from '@/lib/scheduleUtils';
import type {
  AgendaProfesionalResponseDTO,
  ConsultorioResponseDTO,
  PacienteResponseDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

type PacienteTurnoFilter = 'todos' | 'activos' | 'reprogramacion' | 'historial';
type TurnoViewMode = 'calendario' | 'lista';
type PagoFilter = 'todos' | 'pagado' | 'pendiente';

export function PacienteTurnosView() {
  const [turnos, setTurnos] = useState<TurnoResponseDTO[]>([]);
  const [profesionales, setProfesionales] = useState<ProfesionalResponseDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);
  const [sedes, setSedes] = useState<SedeResponseDTO[]>([]);
  const [miPerfil, setMiPerfil] = useState<PacienteResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<TurnoViewMode>('calendario');
  const [filter, setFilter] = useState<PacienteTurnoFilter>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [profesionalFilter, setProfesionalFilter] = useState('');
  const [pagoFilter, setPagoFilter] = useState<PagoFilter>('todos');
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal Pago
  const [pagoTurno, setPagoTurno] = useState<TurnoResponseDTO | null>(null);
  const [medioPago, setMedioPago] = useState('EFECTIVO');
  const [montoPago, setMontoPago] = useState('');
  const [comprobante, setComprobante] = useState('');
  const [saldoFavorPorProf, setSaldoFavorPorProf] = useState<Map<number, number>>(new Map());
  const [paying, setPaying] = useState(false);

  // Modal Cancelación
  const [cancelTurno, setCancelTurno] = useState<TurnoResponseDTO | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Modal Reprogramación
  const [reprogTurno, setReprogTurno] = useState<TurnoResponseDTO | null>(null);
  const [reprogAgenda, setReprogAgenda] = useState<AgendaProfesionalResponseDTO | null>(null);
  const [reprogMonth, setReprogMonth] = useState<Date>(() => new Date());
  const [reprogDate, setReprogDate] = useState<string | null>(null);
  const [reprogHora, setReprogHora] = useState<string | null>(null);
  const [reprogDireccion, setReprogDireccion] = useState('');
  const [reprogramming, setReprogramming] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [turnosData, profsData, servsData, sedesData] = await Promise.all([
        reservasApi.listarTurnos(),
        catalogoApi.listarProfesionales(),
        catalogoApi.listarServicios(),
        catalogoApi.listarSedes(),
      ]);
      setTurnos(
        [...turnosData].sort((a, b) =>
          `${b.fecha}T${b.horaInicio}`.localeCompare(`${a.fecha}T${a.horaInicio}`),
        ),
      );
      setProfesionales(profsData);
      setServicios(servsData);
      setSedes(sedesData);
      try {
        const [perfil, miCuenta] = await Promise.all([
          reservasApi.obtenerMiPerfilPaciente(),
          reservasApi.obtenerMiCuentaPaciente().catch(() => null),
        ]);
        setMiPerfil(perfil);
        if (miCuenta) {
          setSaldoFavorPorProf(
            new Map(miCuenta.cuentasPorProfesional.map((c) => [c.profesionalId, c.saldoFavor])),
          );
        }
      } catch {
        setMiPerfil(null);
      }
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const profMap = useMemo(
    () => new Map(profesionales.map((p) => [p.id, p])),
    [profesionales],
  );
  const servMap = useMemo(() => new Map(servicios.map((s) => [s.id, s])), [servicios]);
  const sedeMap = useMemo(() => new Map(sedes.map((s) => [s.id, s])), [sedes]);
  const consultorioMap = useMemo(() => {
    const map = new Map<number, ConsultorioResponseDTO>();
    for (const p of profesionales) {
      for (const c of p.consultorios ?? []) {
        map.set(c.id, c);
      }
    }
    return map;
  }, [profesionales]);

  const getServiceName = useCallback(
    (t: TurnoResponseDTO) => servMap.get(t.servicioId)?.nombre ?? 'Consulta médica',
    [servMap],
  );

  const getSubtitle = useCallback(
    (t: TurnoResponseDTO) => {
      const prof = profMap.get(t.profesionalId);
      const profLabel = prof ? `${prof.nombre} ${prof.apellido}` : 'Profesional asignado';
      const ubicacion = formatTurnoUbicacion(t, sedeMap, consultorioMap);
      return `${profLabel} · ${ubicacion}`;
    },
    [profMap, sedeMap, consultorioMap],
  );

  const profesionalOptions = useMemo(() => {
    const ids = new Set<number>();
    for (const t of turnos) {
      ids.add(t.profesionalId);
    }
    return Array.from(ids)
      .map((id) => {
        const p = profMap.get(id);
        return {
          value: String(id),
          label: p ? `${p.nombre} ${p.apellido}` : 'Profesional asignado',
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [turnos, profMap]);

  const baseFilteredTurnos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return turnos.filter((t) => {
      if (profesionalFilter && String(t.profesionalId) !== profesionalFilter) return false;
      if (pagoFilter === 'pagado' && !t.pagado) return false;
      if (pagoFilter === 'pendiente' && t.pagado) return false;
      if (q) {
        const servicio = getServiceName(t).toLowerCase();
        const subtitulo = getSubtitle(t).toLowerCase();
        if (!servicio.includes(q) && !subtitulo.includes(q)) return false;
      }
      return true;
    });
  }, [turnos, profesionalFilter, pagoFilter, searchQuery, getServiceName, getSubtitle]);

  const counts = useMemo(
    () => ({
      todos: baseFilteredTurnos.length,
      activos: baseFilteredTurnos.filter(
        (t) => t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO',
      ).length,
      reprogramacion: baseFilteredTurnos.filter(
        (t) => t.estado === 'PENDIENTE_REPROGRAMACION',
      ).length,
      historial: baseFilteredTurnos.filter(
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
    if (filter === 'todos') return baseFilteredTurnos;
    if (filter === 'activos') {
      return baseFilteredTurnos.filter(
        (t) => t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO',
      );
    }
    if (filter === 'reprogramacion') {
      return baseFilteredTurnos.filter((t) => t.estado === 'PENDIENTE_REPROGRAMACION');
    }
    return baseFilteredTurnos.filter(
      (t) =>
        t.estado === 'ATENDIDO' ||
        t.estado === 'AUSENTE' ||
        t.estado === 'CANCELADO_PACIENTE' ||
        t.estado === 'CANCELADO_PENALIZADO',
    );
  }, [baseFilteredTurnos, filter]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || profesionalFilter || pagoFilter !== 'todos' || filter !== 'todos',
  );

  const clearFilters = () => {
    setSearchQuery('');
    setProfesionalFilter('');
    setPagoFilter('todos');
    setFilter('todos');
  };

  const openPagoModal = (t: TurnoResponseDTO) => {
    setPagoTurno(t);
    setComprobante('');
    setMedioPago('EFECTIVO');
    setMontoPago(String(t.saldoPendiente > 0 ? t.saldoPendiente : t.costoAcordado));
    setErrorBanner(null);
  };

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
      const fechaConfirmada = pagoTurno.fecha;
      setPagoTurno(null);
      if (resp.excedenteSaldoFavor > 0) {
        setSuccessMsg(
          `Pago acreditado (${resp.comprobanteReferencia}) para el turno del ${fechaConfirmada}. Excedente de ${formatArs(resp.excedenteSaldoFavor)} guardado como saldo a favor.`,
        );
      } else if ((resp.saldoPendienteTurno ?? 0) > 0) {
        setSuccessMsg(
          `Abono parcial registrado y turno del ${fechaConfirmada} confirmado. Saldo pendiente: ${formatArs(resp.saldoPendienteTurno ?? 0)}.`,
        );
      } else {
        setSuccessMsg(
          `¡Listo! Tu pago fue aprobado y el turno del ${fechaConfirmada} quedó confirmado.`,
        );
      }
      await cargar();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setPaying(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTurno) return;
    setCancelling(true);
    setErrorBanner(null);
    try {
      const updated = await reservasApi.cancelarTurnoPaciente(cancelTurno.id);
      setCancelTurno(null);
      setSuccessMsg(
        updated.estado === 'CANCELADO_PENALIZADO'
          ? 'Tu turno fue cancelado fuera de término (menos de 24 hs).'
          : 'Tu turno fue cancelado correctamente.',
      );
      await cargar();
    } catch (err) {
      setCancelTurno(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setCancelling(false);
    }
  };

  const openReprogramModal = useCallback(
    async (t: TurnoResponseDTO) => {
      setReprogTurno(t);
      setReprogDate(null);
      setReprogHora(null);
      setReprogDireccion(t.direccionDomicilio ?? miPerfil?.direccion ?? '');
      setReprogMonth(new Date());
      setReprogAgenda(null);
      setErrorBanner(null);
      try {
        const agenda = await catalogoApi.obtenerAgendaProfesional(t.profesionalId);
        setReprogAgenda(agenda);
      } catch (err) {
        setErrorBanner(formatApiError(err));
      }
    },
    [miPerfil?.direccion],
  );

  const reprogSlots = useMemo(() => {
    if (!reprogTurno || !reprogDate || !reprogAgenda) return [];
    const serv = servMap.get(reprogTurno.servicioId);
    const duracion = serv?.duracionMinutos ?? 30;
    return buildSlotsForDate(reprogAgenda, reprogDate, duracion, turnos, 'ALL');
  }, [reprogTurno, reprogDate, reprogAgenda, servMap, turnos]);

  const selectedReprogSlot = useMemo(
    () => reprogSlots.find((s) => s.horaInicio === reprogHora) ?? null,
    [reprogSlots, reprogHora],
  );

  const reprogEsDomicilio = selectedReprogSlot?.modalidad === 'DOMICILIO';

  const handleConfirmReprogram = async () => {
    if (!reprogTurno || !reprogDate || !reprogHora) return;
    if (reprogEsDomicilio && !reprogDireccion.trim()) return;
    setReprogramming(true);
    setErrorBanner(null);
    try {
      const updated = await reservasApi.reprogramarTurno(reprogTurno.id, {
        nuevaFecha: reprogDate,
        nuevaHoraInicio: reprogHora,
        direccionDomicilio: reprogEsDomicilio ? reprogDireccion.trim() : undefined,
      });
      setReprogTurno(null);
      setSuccessMsg(
        `Tu turno fue reprogramado para el ${updated.fecha} a las ${formatTimeShort(updated.horaInicio)} hs.`,
      );
      await cargar();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setReprogramming(false);
    }
  };

  const renderTurnoActions = useCallback(
    (t: TurnoResponseDTO) => {
      const puedePagar =
        !t.packPacienteId &&
        !t.pagado &&
        t.saldoPendiente > 0 &&
        (t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO' || t.estado === 'ATENDIDO');
      return (
        <div className="flex flex-wrap justify-end gap-2">
          {puedePagar && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<CreditCard className="h-3.5 w-3.5" />}
              onClick={() => openPagoModal(t)}
            >
              {t.montoPagado > 0 ? 'Pagar saldo' : 'Pagar'}
            </Button>
          )}
          {t.estado === 'PENDIENTE_REPROGRAMACION' && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void openReprogramModal(t)}
            >
              Reprogramar
            </Button>
          )}
          {(t.estado === 'RESERVADO' || t.estado === 'CONFIRMADO') && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
              onClick={() => setCancelTurno(t)}
            >
              Cancelar
            </Button>
          )}
        </div>
      );
    },
    [openReprogramModal],
  );

  const columns: Array<DataTableColumn<TurnoResponseDTO>> = useMemo(
    () => [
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
        key: 'servicio',
        header: 'Prestación y Profesional',
        render: (t) => (
          <div>
            <div className="font-medium text-ink">{getServiceName(t)}</div>
            <div className="text-caption text-muted">{getSubtitle(t)}</div>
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
            {t.packPacienteId ? (
              <>
                <div className="text-brand-accent font-medium">
                  Pack · Ses. {t.numeroSesionPack ?? '-'}/{t.packCantidadSesionesTotal ?? '-'}
                </div>
                <div className="text-caption text-muted">
                  {t.packCuotaActualNumero != null && t.packCantidadCuotas != null
                    ? `Cuota ${t.packCuotaActualNumero}/${t.packCantidadCuotas}`
                    : 'Cubierto por pack'}
                </div>
              </>
            ) : (
              <>
                <div>{formatArs(t.costoAcordado)}</div>
                <div className="text-caption text-muted">
                  {t.pagado
                    ? 'Abonado'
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
        key: 'acciones',
        header: 'Acciones',
        align: 'right',
        render: (t) => renderTurnoActions(t),
      },
    ],
    [getServiceName, getSubtitle, renderTurnoActions],
  );

  const cancelHoursLeft = cancelTurno
    ? hoursUntilAppointment(cancelTurno.fecha, cancelTurno.horaInicio)
    : 48;
  const isLateCancel = cancelHoursLeft < 24;

  return (
    <div className="space-y-6">
      {counts.reprogramacion > 0 && (
        <AlertBanner variant="info" title="Tenés turnos pendientes de reprogramación">
          Hay {counts.reprogramacion} turno(s) afectados por cambios en la agenda del profesional.
          Podés elegir un nuevo horario sin volver a pagar si ya lo habías abonado.
        </AlertBanner>
      )}

      {successMsg && (
        <AlertBanner variant="success" title="Operación confirmada" onDismiss={() => setSuccessMsg(null)}>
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

      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <Input
              label="Buscar en mis turnos"
              placeholder="Prestación, profesional o sede..."
              leftIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="lg:col-span-4">
            <Select
              label="Profesional"
              value={profesionalFilter}
              onChange={(e) => setProfesionalFilter(e.target.value)}
              options={[{ value: '', label: 'Todos los profesionales' }, ...profesionalOptions]}
            />
          </div>
          <div className="lg:col-span-3">
            <Select
              label="Pago"
              value={pagoFilter}
              onChange={(e) => setPagoFilter(e.target.value as PagoFilter)}
              options={[
                { value: 'todos', label: 'Todos los pagos' },
                { value: 'pagado', label: 'Abonados' },
                { value: 'pendiente', label: 'Pendientes de pago' },
              ]}
            />
          </div>
        </div>
        {hasActiveFilters && (
          <div className="mt-3 flex justify-end border-t border-hairline-soft pt-3">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={clearFilters}
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <NavPillGroup<PacienteTurnoFilter>
          ariaLabel="Filtrar mis turnos"
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'todos', label: 'Todos', count: counts.todos },
            { id: 'activos', label: 'Próximos', count: counts.activos },
            { id: 'reprogramacion', label: 'Reprogramar', count: counts.reprogramacion },
            { id: 'historial', label: 'Historial', count: counts.historial },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <NavPillGroup<TurnoViewMode>
            ariaLabel="Cambiar visualización de turnos"
            value={viewMode}
            onChange={setViewMode}
            items={[
              { id: 'calendario', label: 'Calendario' },
              { id: 'lista', label: 'Lista' },
            ]}
          />
          <Button variant="secondary" size="sm" onClick={() => void cargar()}>
            Actualizar
          </Button>
        </div>
      </div>

      {viewMode === 'calendario' ? (
        <TurnosCalendarView
          turnos={filteredTurnos}
          getServiceName={getServiceName}
          getSubtitle={getSubtitle}
          renderActions={renderTurnoActions}
          loading={loading}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredTurnos}
          rowKey={(t) => t.id}
          loading={loading}
          emptyTitle="No tenés turnos en esta categoría"
          emptyDescription="Podés ajustar los filtros o solicitar una nueva reserva desde la pestaña Reservar Turno."
        />
      )}

      {/* Modal Pago */}
      <Modal
        open={Boolean(pagoTurno)}
        onClose={() => setPagoTurno(null)}
        title="Registrar pago del turno"
        description="Podés abonar en efectivo u otro medio, pagar una parte o dejar excedente a favor."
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
              Confirmar pago
            </Button>
          </>
        }
      >
        {pagoTurno &&
          (() => {
            const saldoTurno =
              pagoTurno.saldoPendiente > 0 ? pagoTurno.saldoPendiente : pagoTurno.costoAcordado;
            const saldoFavorProf = saldoFavorPorProf.get(pagoTurno.profesionalId) ?? 0;
            const montoNum = Number(montoPago) || 0;
            const excedente =
              medioPago !== 'SALDO_FAVOR' && montoNum > saldoTurno
                ? Number((montoNum - saldoTurno).toFixed(2))
                : 0;
            const restante =
              montoNum > 0 && montoNum < saldoTurno
                ? Number((saldoTurno - montoNum).toFixed(2))
                : 0;

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-md bg-surface-soft px-4 py-3 text-body-sm">
                  <span className="text-muted">Saldo pendiente del turno</span>
                  <span className="font-mono-tabular text-title-sm text-ink">
                    {formatArs(saldoTurno)}
                  </span>
                </div>
                <Select
                  label="Medio de pago"
                  value={medioPago}
                  onChange={(e) => setMedioPago(e.target.value)}
                  options={[
                    { value: 'EFECTIVO', label: 'Efectivo' },
                    { value: 'MERCADOPAGO_QR', label: 'Mercado Pago / QR' },
                    { value: 'TRANSFERENCIA_BANCARIA', label: 'Transferencia Bancaria' },
                    { value: 'TARJETA_DEBITO', label: 'Tarjeta de Débito' },
                    ...(saldoFavorProf > 0
                      ? [
                          {
                            value: 'SALDO_FAVOR',
                            label: `Usar saldo a favor (${formatArs(saldoFavorProf)} disponible)`,
                          },
                        ]
                      : []),
                  ]}
                />
                <Input
                  label="Monto a abonar ($)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  mono
                  required
                  value={montoPago}
                  onChange={(e) => setMontoPago(e.target.value)}
                  helperText="Podés ingresar el saldo exacto, un abono parcial o un monto mayor para saldo a favor."
                />
                {excedente > 0 && (
                  <AlertBanner variant="info" title="Generará saldo a favor">
                    El excedente de <strong>{formatArs(excedente)}</strong> quedará guardado a tu favor
                    con este profesional.
                  </AlertBanner>
                )}
                {restante > 0 && (
                  <AlertBanner variant="warning" title="Pago parcial">
                    El turno quedará confirmado con un saldo pendiente de{' '}
                    <strong>{formatArs(restante)}</strong>.
                  </AlertBanner>
                )}
                <Input
                  label="Número de comprobante"
                  mono
                  placeholder={
                    medioPago === 'EFECTIVO' || medioPago === 'SALDO_FAVOR'
                      ? 'Opcional (se autogenera comprobante)'
                      : 'Ej. MP-2026-001'
                  }
                  value={comprobante}
                  onChange={(e) => setComprobante(e.target.value)}
                />
              </div>
            );
          })()}
      </Modal>

      {/* Modal Cancelación */}
      <Modal
        open={Boolean(cancelTurno)}
        onClose={() => setCancelTurno(null)}
        title="Cancelar turno"
        description="Confirmá si querés liberar este horario."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTurno(null)}>
              Conservar turno
            </Button>
            <Button
              variant={isLateCancel ? 'danger' : 'primary'}
              loading={cancelling}
              onClick={() => void handleConfirmCancel()}
            >
              Confirmar cancelación
            </Button>
          </>
        }
      >
        {cancelTurno && (
          <div className="space-y-4">
            {isLateCancel ? (
              <AlertBanner variant="warning" title="Anticipación menor a 24 horas">
                Faltan menos de 24 hs para tu turno del{' '}
                <span className="font-mono-tabular">{cancelTurno.fecha}</span> a las{' '}
                <span className="font-mono-tabular">
                  {formatTimeShort(cancelTurno.horaInicio)} hs
                </span>
                . Si cancelás ahora, quedará registrada como una cancelación tardía.
              </AlertBanner>
            ) : (
              <AlertBanner variant="info" title="Cancelación sin cargo">
                Faltan más de 24 hs para tu cita. Podés cancelarla sin inconvenientes y el horario
                quedará disponible nuevamente.
              </AlertBanner>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Reprogramación */}
      <Modal
        open={Boolean(reprogTurno)}
        onClose={() => setReprogTurno(null)}
        title="Reprogramar turno"
        description="Elegí una nueva fecha y horario disponibles."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReprogTurno(null)}>
              Cerrar
            </Button>
            <Button
              variant="primary"
              disabled={!reprogDate || !reprogHora || (reprogEsDomicilio && !reprogDireccion.trim())}
              loading={reprogramming}
              onClick={() => void handleConfirmReprogram()}
            >
              Confirmar nuevo horario
            </Button>
          </>
        }
      >
        {reprogTurno && (
          <div className="space-y-5">
            {reprogTurno.pagado ? (
              <AlertBanner variant="info" title="Turno ya abonado">
                Conservás tu pago de {formatArs(reprogTurno.costoAcordado)}. Al elegir un nuevo
                horario no volverás a abonar y tu turno quedará confirmado.
              </AlertBanner>
            ) : (
              <AlertBanner variant="info" title="Pago pendiente">
                Se conservará el mismo importe ({formatArs(reprogTurno.costoAcordado)}) para que
                puedas abonarlo luego.
              </AlertBanner>
            )}

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <CalendarGrid
                month={reprogMonth}
                onMonthChange={setReprogMonth}
                selectedDate={reprogDate}
                onSelectDate={(iso) => {
                  setReprogDate(iso);
                  setReprogHora(null);
                }}
                todayIso={toLocalIsoDate(new Date())}
                minDateIso={toLocalIsoDate(new Date())}
                availableDaysOfWeek={getAvailableJsDays(reprogAgenda)}
              />
              <TimeSlotPicker
                slots={reprogSlots}
                selectedHora={reprogHora}
                onSelectHora={setReprogHora}
                dateLabel={reprogDate ?? undefined}
                loading={!reprogAgenda}
              />
            </div>

            {selectedReprogSlot && (
              <div className="space-y-3 border-t border-hairline-soft pt-4">
                <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5 text-body-sm">
                  <span className="text-muted">Nueva ubicación</span>
                  <span className="font-medium text-ink">
                    {reprogEsDomicilio
                      ? 'Atención a domicilio'
                      : [selectedReprogSlot.sedeNombre, selectedReprogSlot.consultorioCodigo]
                          .filter(Boolean)
                          .join(' · ') || 'Presencial en sede'}
                  </span>
                </div>
                {reprogEsDomicilio && (
                  <Input
                    label="Dirección de visita"
                    required
                    placeholder="Ej. Bv. San Juan 450, Piso 3, Córdoba"
                    value={reprogDireccion}
                    onChange={(e) => setReprogDireccion(e.target.value)}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
