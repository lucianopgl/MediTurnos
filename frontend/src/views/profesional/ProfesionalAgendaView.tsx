import { CalendarDays, Check, Edit3, List, Plus, Search, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import {
  CalendarGrid,
  FinancialStatusBadge,
  TimeSlotPicker,
  WeeklyTurnosCalendar,
} from '@/components/booking';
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
  buildSlotsForDate,
  formatArs,
  formatProfesionalUbicacionesSummary,
  formatTimeShort,
  formatTurnoUbicacion,
  getAvailableJsDays,
  toLocalIsoDate,
} from '@/lib/scheduleUtils';
import type {
  AgendaProfesionalResponseDTO,
  ConsultorioResponseDTO,
  CuentaCorrienteClienteDTO,
  PackPacienteResponseDTO,
  PacienteResponseDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TarifaPacienteDTO,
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

  // Agenda semanal/pacientes propios para agendar y modificar turnos
  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const [agendaProf, setAgendaProf] = useState<AgendaProfesionalResponseDTO | null>(null);
  const [misPacientes, setMisPacientes] = useState<PacienteResponseDTO[]>([]);

  // Modal Nuevo Turno (Profesional agenda turno a paciente propio o por DNI exacto)
  const [newOpen, setNewOpen] = useState(false);
  const [newPacMode, setNewPacMode] = useState<'cliente' | 'dni'>('cliente');
  const [newPacId, setNewPacId] = useState('');
  const [newDniInput, setNewDniInput] = useState('');
  const [newDniPaciente, setNewDniPaciente] = useState<PacienteResponseDTO | null>(null);
  const [searchingNewDni, setSearchingNewDni] = useState(false);
  const [newDniError, setNewDniError] = useState<string | null>(null);
  const [newServicioId, setNewServicioId] = useState('');
  const [newTarifa, setNewTarifa] = useState<TarifaPacienteDTO | null>(null);
  const [newPackId, setNewPackId] = useState('');
  const [newMonth, setNewMonth] = useState<Date>(() => new Date());
  const [newDate, setNewDate] = useState<string | null>(null);
  const [newHora, setNewHora] = useState<string | null>(null);
  const [newDireccion, setNewDireccion] = useState('');
  const [creatingTurno, setCreatingTurno] = useState(false);
  const [newError, setNewError] = useState<string | null>(null);

  // Modal Modificar Turno (Reprogramar fecha/hora/sede/modalidad sin penalizar)
  const [modTurno, setModTurno] = useState<TurnoResponseDTO | null>(null);
  const [modMonth, setModMonth] = useState<Date>(() => new Date());
  const [modDate, setModDate] = useState<string | null>(null);
  const [modHora, setModHora] = useState<string | null>(null);
  const [modDireccion, setModDireccion] = useState('');
  const [savingMod, setSavingMod] = useState(false);
  const [modError, setModError] = useState<string | null>(null);

  // Modal Cancelar Turno individual sin penalización
  const [cancelTurno, setCancelTurno] = useState<TurnoResponseDTO | null>(null);
  const [cancellingTurno, setCancellingTurno] = useState(false);

  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const cargarAgenda = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [turnosData, servsData, sedesData, consData, packsData, cuentasData, pacsData] =
        await Promise.all([
          reservasApi.listarTurnos({
            profesionalId: profesional.id,
            fecha: fechaFiltro || undefined,
          }),
          catalogoApi.listarServicios(),
          catalogoApi.listarSedes(),
          catalogoApi.listarConsultorios(),
          reservasApi.listarPacksPaciente({ profesionalId: profesional.id }).catch(() => []),
          reservasApi.listarCuentasCorrientes(profesional.id).catch(() => []),
          reservasApi.listarPacientes().catch(() => []),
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
      setMisPacientes(pacsData);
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
      const packDeTurno = turno.packPacienteId ? packMap.get(turno.packPacienteId) : undefined;
      setCierreTurno(turno);
      setCierreAsistio('atendido');
      setCierreMedioPago(turno.medioPagoPreferido || packDeTurno?.medioPagoPreferido || 'EFECTIVO');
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

  const serviciosHabilitados = useMemo(
    () =>
      servicios
        .filter((s) => s.activo && profesional.serviciosHabilitadosIds.includes(s.id))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [servicios, profesional.serviciosHabilitadosIds],
  );

  const ensureAgendaLoaded = useCallback(async () => {
    if (agendaProf) return agendaProf;
    const loaded = await catalogoApi.obtenerAgendaProfesional(profesional.id);
    setAgendaProf(loaded);
    return loaded;
  }, [agendaProf, profesional.id]);

  const resolvedNewPacienteId = useMemo(() => {
    if (newPacMode === 'dni') return newDniPaciente?.id ?? null;
    return newPacId ? Number(newPacId) : null;
  }, [newPacMode, newDniPaciente, newPacId]);

  useEffect(() => {
    if (!newOpen || !resolvedNewPacienteId || !newServicioId) {
      setNewTarifa(null);
      setNewPackId('');
      return;
    }
    let active = true;
    reservasApi
      .obtenerTarifaPaciente(resolvedNewPacienteId, profesional.id, Number(newServicioId))
      .then((dto) => {
        if (!active) return;
        setNewTarifa(dto);
        setNewPackId((prev) =>
          prev && dto.packsActivosDisponibles.some((pk) => String(pk.id) === prev) ? prev : '',
        );
      })
      .catch(() => {
        if (active) {
          setNewTarifa(null);
          setNewPackId('');
        }
      });
    return () => {
      active = false;
    };
  }, [newOpen, resolvedNewPacienteId, newServicioId, profesional.id]);

  const openNuevoTurnoModal = useCallback(async () => {
    setErrorBanner(null);
    setSuccessMsg(null);
    setNewError(null);
    setNewPacMode(misPacientes.length > 0 ? 'cliente' : 'dni');
    setNewPacId(misPacientes[0] ? String(misPacientes[0].id) : '');
    setNewDniInput('');
    setNewDniPaciente(null);
    setNewDniError(null);
    const firstServ = serviciosHabilitados[0] ?? null;
    setNewServicioId(firstServ ? String(firstServ.id) : '');
    setNewMonth(new Date());
    setNewDate(null);
    setNewHora(null);
    setNewDireccion(misPacientes[0]?.direccion ?? '');
    setNewOpen(true);
    try {
      await ensureAgendaLoaded();
    } catch (err) {
      setNewError(formatApiError(err).message);
    }
  }, [misPacientes, serviciosHabilitados, ensureAgendaLoaded]);

  const handleBuscarDniNuevoTurno = async () => {
    const dniNorm = newDniInput.trim();
    if (!dniNorm) return;
    setSearchingNewDni(true);
    setNewDniError(null);
    setNewDniPaciente(null);
    try {
      const pac = await reservasApi.buscarPacientePorDni(dniNorm);
      setNewDniPaciente(pac);
      setNewDireccion(pac.direccion ?? '');
    } catch (err) {
      setNewDniError(formatApiError(err).message);
    } finally {
      setSearchingNewDni(false);
    }
  };

  const newAvailableWeekdays = useMemo(() => getAvailableJsDays(agendaProf, 'ALL'), [agendaProf]);

  const newSlots = useMemo(() => {
    if (!newDate || !newServicioId || !agendaProf) return [];
    const serv = servMap.get(Number(newServicioId));
    const dur = serv?.duracionMinutos ?? 30;
    return buildSlotsForDate(agendaProf, newDate, dur, turnos, 'ALL');
  }, [agendaProf, newDate, newServicioId, servMap, turnos]);

  const selectedNewSlot = useMemo(
    () => newSlots.find((s) => s.horaInicio === newHora) ?? null,
    [newSlots, newHora],
  );
  const newEsDomicilio = selectedNewSlot?.modalidad === 'DOMICILIO';

  const handleConfirmNuevoTurno = async () => {
    if (!resolvedNewPacienteId || !newServicioId || !newDate || !newHora) return;
    if (newEsDomicilio && !newDireccion.trim()) return;
    setCreatingTurno(true);
    setNewError(null);
    setSuccessMsg(null);
    try {
      const creado = await reservasApi.solicitarTurno({
        pacienteId: resolvedNewPacienteId,
        profesionalId: profesional.id,
        servicioId: Number(newServicioId),
        packPacienteId: newPackId ? Number(newPackId) : undefined,
        fecha: newDate,
        horaInicio: newHora,
        direccionDomicilio: newEsDomicilio ? newDireccion.trim() : undefined,
      });
      setNewOpen(false);
      setSuccessMsg(
        `Turno #${creado.id} agendado para ${creado.pacienteNombreCompleto} el ${creado.fecha} a las ${formatTimeShort(creado.horaInicio)} hs.`,
      );
      await cargarAgenda();
    } catch (err) {
      setNewError(formatApiError(err).message);
    } finally {
      setCreatingTurno(false);
    }
  };

  const openModificarModal = useCallback(
    async (t: TurnoResponseDTO) => {
      setModTurno(t);
      setModMonth(new Date());
      setModDate(null);
      setModHora(null);
      setModDireccion(t.direccionDomicilio ?? '');
      setModError(null);
      setErrorBanner(null);
      try {
        await ensureAgendaLoaded();
      } catch (err) {
        setModError(formatApiError(err).message);
      }
    },
    [ensureAgendaLoaded],
  );

  const modSlots = useMemo(() => {
    if (!modTurno || !modDate || !agendaProf) return [];
    const serv = servMap.get(modTurno.servicioId);
    const dur = serv?.duracionMinutos ?? 30;
    const otrosTurnos = turnos.filter((item) => item.id !== modTurno.id);
    return buildSlotsForDate(agendaProf, modDate, dur, otrosTurnos, 'ALL');
  }, [modTurno, modDate, agendaProf, servMap, turnos]);

  const selectedModSlot = useMemo(
    () => modSlots.find((s) => s.horaInicio === modHora) ?? null,
    [modSlots, modHora],
  );
  const modEsDomicilio = selectedModSlot?.modalidad === 'DOMICILIO';

  const handleConfirmModificar = async () => {
    if (!modTurno || !modDate || !modHora) return;
    if (modEsDomicilio && !modDireccion.trim()) return;
    setSavingMod(true);
    setModError(null);
    setSuccessMsg(null);
    try {
      const updated = await reservasApi.reprogramarTurno(modTurno.id, {
        nuevaFecha: modDate,
        nuevaHoraInicio: modHora,
        direccionDomicilio: modEsDomicilio ? modDireccion.trim() : undefined,
      });
      setModTurno(null);
      setSuccessMsg(
        `Turno #${updated.id} reprogramado para el ${updated.fecha} a las ${formatTimeShort(updated.horaInicio)} hs.`,
      );
      await cargarAgenda();
    } catch (err) {
      setModError(formatApiError(err).message);
    } finally {
      setSavingMod(false);
    }
  };

  const handleConfirmCancelarTurno = async () => {
    if (!cancelTurno) return;
    setCancellingTurno(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const cancelled = await reservasApi.cancelarTurnoPaciente(cancelTurno.id);
      setCancelTurno(null);
      setSuccessMsg(
        cancelled.sesionPackDevuelta
          ? `Turno #${cancelled.id} cancelado sin penalización y sesión devuelta al pack.`
          : `Turno #${cancelled.id} cancelado correctamente (sin penalización).`,
      );
      await cargarAgenda();
    } catch (err) {
      setCancelTurno(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setCancellingTurno(false);
    }
  };

  const renderAsistenciaActions = useCallback((t: TurnoResponseDTO) => {
    const puedeCerrar = t.estado === 'CONFIRMADO' || t.estado === 'RESERVADO';
    const puedeModificarOCancelar =
      t.estado === 'CONFIRMADO' ||
      t.estado === 'RESERVADO' ||
      t.estado === 'PENDIENTE_REPROGRAMACION';

    if (!puedeCerrar && !puedeModificarOCancelar) {
      return <span className="text-caption text-muted">—</span>;
    }

    return (
      <div className="flex flex-wrap justify-end gap-1.5">
        {puedeCerrar && (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={() => openCierreModal(t)}
          >
            Cerrar / Cobrar
          </Button>
        )}
        {puedeModificarOCancelar && (
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
              onClick={() => void openModificarModal(t)}
            >
              Modificar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
              onClick={() => setCancelTurno(t)}
            >
              Cancelar
            </Button>
          </>
        )}
      </div>
    );
  }, [openCierreModal, openModificarModal]);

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
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => void openNuevoTurnoModal()}
            >
              Nuevo turno
            </Button>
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
                        {(cierreTurno.medioPagoPreferido ?? pack?.medioPagoPreferido) && (
                          <div className="text-caption text-muted">
                            Preferencia elegida por el paciente:{' '}
                            <span className="font-medium text-ink">
                              {(cierreTurno.medioPagoPreferido ?? pack?.medioPagoPreferido) === 'EFECTIVO'
                                ? 'Efectivo'
                                : (cierreTurno.medioPagoPreferido ?? pack?.medioPagoPreferido) === 'MERCADOPAGO_QR'
                                  ? 'Mercado Pago / QR'
                                  : (cierreTurno.medioPagoPreferido ?? pack?.medioPagoPreferido)}
                            </span>
                          </div>
                        )}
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

      {/* Modal Nuevo Turno (Profesional agenda turno para su paciente o buscando por DNI) */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Agendar nuevo turno"
        description="Seleccioná uno de tus pacientes o buscalo por DNI exacto, prestación y horario disponible."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={creatingTurno}
              disabled={
                !resolvedNewPacienteId ||
                !newServicioId ||
                !newDate ||
                !newHora ||
                (newEsDomicilio && !newDireccion.trim())
              }
              onClick={() => void handleConfirmNuevoTurno()}
            >
              Confirmar turno
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {newError && (
            <AlertBanner variant="error" title="No se pudo agendar">
              {newError}
            </AlertBanner>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <NavPillGroup<'cliente' | 'dni'>
              ariaLabel="Selección de paciente"
              value={newPacMode}
              onChange={(mode) => {
                setNewPacMode(mode);
                setNewDniError(null);
              }}
              items={[
                { id: 'cliente', label: `Mis pacientes (${misPacientes.length})` },
                { id: 'dni', label: 'Buscar por DNI' },
              ]}
            />
          </div>

          {newPacMode === 'cliente' ? (
            misPacientes.length > 0 ? (
              <Select
                label="Paciente"
                value={newPacId}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewPacId(val);
                  const found = misPacientes.find((p) => String(p.id) === val);
                  setNewDireccion(found?.direccion ?? '');
                }}
                options={misPacientes.map((p) => ({
                  value: String(p.id),
                  label: `${p.nombre} ${p.apellido} · DNI ${p.dni}`,
                }))}
              />
            ) : (
              <AlertBanner variant="info" title="Sin pacientes previos">
                Todavía no tenés pacientes con turnos previos. Usá la pestaña{' '}
                <strong>Buscar por DNI</strong> para agendar al paciente.
              </AlertBanner>
            )
          ) : (
            <div className="space-y-2">
              <div className="flex items-end gap-2">
                <Input
                  label="DNI exacto del paciente"
                  mono
                  containerClassName="flex-1"
                  placeholder="Ej. 40111222"
                  value={newDniInput}
                  onChange={(e) => setNewDniInput(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  loading={searchingNewDni}
                  onClick={() => void handleBuscarDniNuevoTurno()}
                >
                  Buscar
                </Button>
              </div>
              {newDniError && (
                <AlertBanner variant="warning" title="Sin resultados">
                  {newDniError}
                </AlertBanner>
              )}
              {newDniPaciente && (
                <div className="rounded-md border border-brand-accent-border bg-brand-accent-soft px-3 py-2 text-body-sm">
                  Paciente:{' '}
                  <span className="font-semibold text-ink">
                    {newDniPaciente.nombre} {newDniPaciente.apellido}
                  </span>{' '}
                  · DNI {newDniPaciente.dni}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Prestación médica"
              value={newServicioId}
              onChange={(e) => {
                setNewServicioId(e.target.value);
                setNewHora(null);
              }}
              options={serviciosHabilitados.map((s) => ({
                value: String(s.id),
                label: `${s.nombre} (${s.duracionMinutos} min · ${formatArs(s.costo)})`,
              }))}
            />
            {newTarifa && (
              <Select
                label="Modalidad / Pack"
                value={newPackId}
                onChange={(e) => setNewPackId(e.target.value)}
                helperText={
                  newTarifa.porcentajeDescuento > 0 && newTarifa.categoriaClienteNombre
                    ? `Categoría ${newTarifa.categoriaClienteNombre} (-${newTarifa.porcentajeDescuento}%)`
                    : 'Tarifa según categoría del paciente'
                }
                options={[
                  { value: '', label: `Turno (${formatArs(newTarifa.precioFinal)})` },
                  ...newTarifa.packsActivosDisponibles.map((pk) => ({
                    value: String(pk.id),
                    label: `Usar pack: ${pk.nombrePack} (${pk.sesionesRestantes} disp.)`,
                  })),
                ]}
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CalendarGrid
              month={newMonth}
              onMonthChange={setNewMonth}
              selectedDate={newDate}
              onSelectDate={(iso) => {
                setNewDate(iso);
                setNewHora(null);
              }}
              todayIso={todayIso}
              minDateIso={todayIso}
              availableDaysOfWeek={newAvailableWeekdays}
            />
            <TimeSlotPicker
              slots={newSlots}
              selectedHora={newHora}
              onSelectHora={setNewHora}
              dateLabel={newDate ?? undefined}
              emptyMessage={
                newDate
                  ? 'No hay horarios libres ese día para la duración de la prestación.'
                  : 'Elegí un día disponible en el calendario.'
              }
            />
          </div>

          {newEsDomicilio && (
            <Input
              label="Dirección de visita"
              required
              placeholder="Ej. Av. Colón 1280, Córdoba"
              value={newDireccion}
              onChange={(e) => setNewDireccion(e.target.value)}
            />
          )}
        </div>
      </Modal>

      {/* Modal Modificar / Reprogramar Turno */}
      <Modal
        open={Boolean(modTurno)}
        onClose={() => setModTurno(null)}
        title={`Modificar turno #${modTurno?.id ?? ''}`}
        description={
          modTurno
            ? `${modTurno.pacienteNombreCompleto} · Actual: ${modTurno.fecha} ${formatTimeShort(modTurno.horaInicio)} hs`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModTurno(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={savingMod}
              disabled={!modDate || !modHora || (modEsDomicilio && !modDireccion.trim())}
              onClick={() => void handleConfirmModificar()}
            >
              Guardar cambio
            </Button>
          </>
        }
      >
        {modTurno && (
          <div className="space-y-4">
            {modError && (
              <AlertBanner variant="error" title="No se pudo modificar">
                {modError}
              </AlertBanner>
            )}
            <AlertBanner variant="info" title="Reprogramación sin doble cobro">
              Se respeta tu agenda y disponibilidad de recursos. Si el turno ya estaba abonado o
              pertenecía a un pack, conserva su estado sin cobro adicional.
            </AlertBanner>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <CalendarGrid
                month={modMonth}
                onMonthChange={setModMonth}
                selectedDate={modDate}
                onSelectDate={(iso) => {
                  setModDate(iso);
                  setModHora(null);
                }}
                todayIso={todayIso}
                minDateIso={todayIso}
                availableDaysOfWeek={newAvailableWeekdays}
              />
              <TimeSlotPicker
                slots={modSlots}
                selectedHora={modHora}
                onSelectHora={setModHora}
                dateLabel={modDate ?? undefined}
                emptyMessage={
                  modDate
                    ? 'No hay horarios libres ese día.'
                    : 'Elegí el nuevo día en el calendario.'
                }
              />
            </div>
            {modEsDomicilio && (
              <Input
                label="Dirección de visita"
                required
                value={modDireccion}
                onChange={(e) => setModDireccion(e.target.value)}
              />
            )}
          </div>
        )}
      </Modal>

      {/* Modal Cancelar Turno Individual (sin penalización al paciente) */}
      <Modal
        open={Boolean(cancelTurno)}
        onClose={() => setCancelTurno(null)}
        title={`Cancelar turno #${cancelTurno?.id ?? ''}`}
        description={
          cancelTurno
            ? `${cancelTurno.pacienteNombreCompleto} · ${cancelTurno.fecha} ${formatTimeShort(cancelTurno.horaInicio)} hs`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTurno(null)}>
              Conservar turno
            </Button>
            <Button
              variant="danger"
              loading={cancellingTurno}
              onClick={() => void handleConfirmCancelarTurno()}
            >
              Confirmar cancelación
            </Button>
          </>
        }
      >
        {cancelTurno && (
          <AlertBanner variant="warning" title="Cancelación sin penalización">
            El horario quedará liberado inmediatamente y <strong>no sumará penalizaciones</strong> al
            paciente.
            {cancelTurno.packPacienteId
              ? ' Además, la sesión será devuelta automáticamente a su pack.'
              : ''}
          </AlertBanner>
        )}
      </Modal>
    </div>
  );
}
