import { Home, MapPin, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { ApiError, formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { CalendarGrid, ResourceSummaryCard, TimeSlotPicker } from '@/components/booking';
import { AlertBanner, Badge, Button, Card, Input, Modal, Select } from '@/components/ui';
import {
  buildSlotsForDate,
  formatArs,
  formatProfesionalUbicacionesSummary,
  getAvailableJsDays,
  summarizeWeeklyLocations,
  toLocalIsoDate,
  type LocationFilter,
} from '@/lib/scheduleUtils';
import type {
  AgendaProfesionalResponseDTO,
  CompatibilidadRecursoDTO,
  EspecialidadResponseDTO,
  PacienteResponseDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TarifaPacienteDTO,
  TurnoResponseDTO,
} from '@/types/api';

export interface ReservaPackPreset {
  profesionalId: number;
  servicioId: number;
  packPacienteId: number;
}

interface PacienteReservaViewProps {
  onGoToTurnos: () => void;
  onGoToPerfil: () => void;
  initialPreset?: ReservaPackPreset | null;
  onPresetConsumed?: () => void;
}

function parseLocationFilter(ubicacion: string): LocationFilter {
  if (!ubicacion) return 'ALL';
  if (ubicacion === 'DOMICILIO') return 'DOMICILIO';
  if (ubicacion.startsWith('SEDE:')) {
    return { sedeId: Number(ubicacion.slice(5)) };
  }
  return 'ALL';
}

function profesionalMatchesUbicacion(p: ProfesionalResponseDTO, ubicacion: string): boolean {
  if (!ubicacion) return true;
  if (ubicacion === 'DOMICILIO') return Boolean(p.atiendeDomicilio);
  if (ubicacion.startsWith('SEDE:')) {
    const sedeId = Number(ubicacion.slice(5));
    return (p.consultorios ?? []).some((c) => c.sedeId === sedeId);
  }
  return true;
}

export function PacienteReservaView({
  onGoToTurnos,
  onGoToPerfil,
  initialPreset,
  onPresetConsumed,
}: PacienteReservaViewProps) {
  const [especialidades, setEspecialidades] = useState<EspecialidadResponseDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);
  const [profesionales, setProfesionales] = useState<ProfesionalResponseDTO[]>([]);
  const [sedes, setSedes] = useState<SedeResponseDTO[]>([]);
  const [misTurnos, setMisTurnos] = useState<TurnoResponseDTO[]>([]);
  const [miPerfil, setMiPerfil] = useState<PacienteResponseDTO | null>(null);
  const [perfilFaltante, setPerfilFaltante] = useState(false);

  const [selectedEspecialidadId, setSelectedEspecialidadId] = useState<string>('');
  const [selectedServicioId, setSelectedServicioId] = useState<string>('');
  const [selectedUbicacion, setSelectedUbicacion] = useState<string>('');
  const [selectedProfesionalId, setSelectedProfesionalId] = useState<string>('');

  const [agenda, setAgenda] = useState<AgendaProfesionalResponseDTO | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingAgenda, setLoadingAgenda] = useState(false);

  const todayIso = useMemo(() => toLocalIsoDate(new Date()), []);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedHora, setSelectedHora] = useState<string | null>(null);

  const [compatibilidad, setCompatibilidad] = useState<CompatibilidadRecursoDTO | null>(null);
  const [checkingCompat, setCheckingCompat] = useState(false);
  const [compatError, setCompatError] = useState<ReturnType<typeof formatApiError> | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [direccionDomicilio, setDireccionDomicilio] = useState('');
  const [tarifa, setTarifa] = useState<TarifaPacienteDTO | null>(null);
  const [selectedPackId, setSelectedPackId] = useState<string>('');
  const [medioPagoPreferido, setMedioPagoPreferido] = useState<string>('EFECTIVO');
  const latestPresetRef = useRef<ReservaPackPreset | null | undefined>(initialPreset);
  latestPresetRef.current = initialPreset;
  const pendingPackIdRef = useRef<number | null>(initialPreset?.packPacienteId ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [createdTurno, setCreatedTurno] = useState<TurnoResponseDTO | null>(null);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      setLoadingCatalog(true);
      try {
        const [esps, servs, profs, sedesList] = await Promise.all([
          catalogoApi.listarEspecialidades(true),
          catalogoApi.listarServicios({ activo: true }),
          catalogoApi.listarProfesionales({ activo: true }),
          catalogoApi.listarSedes(true),
        ]);
        if (!active) return;
        setEspecialidades(esps);
        setServicios(servs);
        setProfesionales(profs);
        setSedes(sedesList);

        try {
          const perfil = await reservasApi.obtenerMiPerfilPaciente();
          if (!active) return;
          setMiPerfil(perfil);
          setDireccionDomicilio(perfil.direccion ?? '');
          setPerfilFaltante(false);
          const turnosPropios = await reservasApi.listarTurnos();
          if (!active) return;
          setMisTurnos(turnosPropios);
        } catch (err) {
          if (!active) return;
          if (err instanceof ApiError && err.status === 404) {
            setMiPerfil(null);
            setPerfilFaltante(true);
          }
        }

        const preset = latestPresetRef.current;
        if (preset) {
          const targetServ = servs.find((s) => s.id === preset.servicioId) ?? servs[0];
          const targetProf = profs.find((p) => p.id === preset.profesionalId);
          if (targetServ) {
            setSelectedEspecialidadId(String(targetServ.especialidadId));
            setSelectedServicioId(String(targetServ.id));
          }
          if (targetProf) {
            setSelectedUbicacion('');
            setSelectedProfesionalId(String(targetProf.id));
          }
          pendingPackIdRef.current = preset.packPacienteId;
          setSelectedPackId(String(preset.packPacienteId));
        } else if (esps.length > 0) {
          const firstEspId = String(esps[0].id);
          setSelectedEspecialidadId((prev) => prev || firstEspId);
          const firstServ = servs.find((s) => String(s.especialidadId) === firstEspId) ?? servs[0];
          if (firstServ) {
            setSelectedServicioId((prev) => prev || String(firstServ.id));
            const firstProf = profs.find((p) =>
              p.serviciosHabilitadosIds.includes(firstServ.id),
            );
            if (firstProf) {
              setSelectedProfesionalId((prev) => prev || String(firstProf.id));
            }
          }
        }
      } catch (err) {
        if (active) setSubmitError(formatApiError(err));
      } finally {
        if (active) setLoadingCatalog(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!initialPreset || loadingCatalog) return;
    const targetServ = servicios.find((s) => s.id === initialPreset.servicioId);
    const targetProf = profesionales.find((p) => p.id === initialPreset.profesionalId);
    if (targetServ) {
      setSelectedEspecialidadId(String(targetServ.especialidadId));
      setSelectedServicioId(String(targetServ.id));
    }
    if (targetProf) {
      setSelectedUbicacion('');
      setSelectedProfesionalId(String(targetProf.id));
    }
    pendingPackIdRef.current = initialPreset.packPacienteId;
    setSelectedPackId(String(initialPreset.packPacienteId));
    setCreatedTurno(null);
    onPresetConsumed?.();
  }, [initialPreset, loadingCatalog, servicios, profesionales, onPresetConsumed]);

  const serviciosFiltrados = useMemo(() => {
    if (!selectedEspecialidadId) return servicios;
    return servicios.filter((s) => String(s.especialidadId) === selectedEspecialidadId);
  }, [servicios, selectedEspecialidadId]);

  const profesionalesFiltrados = useMemo(() => {
    const servIdNum = selectedServicioId ? Number(selectedServicioId) : null;
    return profesionales.filter((p) => {
      if (servIdNum && !p.serviciosHabilitadosIds.includes(servIdNum)) return false;
      if (!profesionalMatchesUbicacion(p, selectedUbicacion)) return false;
      return true;
    });
  }, [profesionales, selectedServicioId, selectedUbicacion]);

  const activeServicio = useMemo(
    () => servicios.find((s) => String(s.id) === selectedServicioId) ?? null,
    [servicios, selectedServicioId],
  );

  const activeProfesional = useMemo(
    () => profesionales.find((p) => String(p.id) === selectedProfesionalId) ?? null,
    [profesionales, selectedProfesionalId],
  );

  const locationFilter = useMemo(() => parseLocationFilter(selectedUbicacion), [selectedUbicacion]);

  // Cargar agenda semanal y bloqueos cuando cambia el profesional
  useEffect(() => {
    if (!selectedProfesionalId) {
      setAgenda(null);
      return;
    }
    let active = true;
    setLoadingAgenda(true);
    setSelectedDate(null);
    setSelectedHora(null);
    setCompatibilidad(null);
    setCompatError(null);

    catalogoApi
      .obtenerAgendaProfesional(Number(selectedProfesionalId))
      .then((data) => {
        if (active) setAgenda(data);
      })
      .catch((err) => {
        if (active) setCompatError(formatApiError(err));
      })
      .finally(() => {
        if (active) setLoadingAgenda(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProfesionalId]);

  const availableWeekdays = useMemo(
    () => getAvailableJsDays(agenda, locationFilter),
    [agenda, locationFilter],
  );

  const weeklySummaries = useMemo(() => summarizeWeeklyLocations(agenda), [agenda]);

  const slots = useMemo(() => {
    if (!selectedDate || !activeServicio) return [];
    return buildSlotsForDate(
      agenda,
      selectedDate,
      activeServicio.duracionMinutos,
      misTurnos,
      locationFilter,
    );
  }, [agenda, selectedDate, activeServicio, misTurnos, locationFilter]);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.horaInicio === selectedHora) ?? null,
    [slots, selectedHora],
  );

  // Cargar tarifa personalizada (categoría/descuento y packs disponibles) cuando cambia profesional o servicio
  useEffect(() => {
    if (!miPerfil?.id || !selectedProfesionalId || !selectedServicioId) {
      setTarifa(null);
      setSelectedPackId('');
      return;
    }
    let active = true;
    reservasApi
      .obtenerTarifaPaciente(
        miPerfil.id,
        Number(selectedProfesionalId),
        Number(selectedServicioId),
      )
      .then((dto) => {
        if (!active) return;
        setTarifa(dto);
        const pendingPackFromPreset = pendingPackIdRef.current;
        pendingPackIdRef.current = null;
        setSelectedPackId((prev) => {
          const wanted = pendingPackFromPreset != null ? String(pendingPackFromPreset) : prev;
          if (wanted && dto.packsActivosDisponibles.some((pk) => String(pk.id) === wanted)) {
            return wanted;
          }
          return '';
        });
      })
      .catch(() => {
        if (active) {
          setTarifa(null);
          setSelectedPackId('');
        }
      });

    return () => {
      active = false;
    };
  }, [miPerfil?.id, selectedProfesionalId, selectedServicioId, createdTurno?.id]);

  // Prevalidación síncrona FUNC-05 (GET /api/catalogo/compatibilidad) al elegir hora
  useEffect(() => {
    if (!selectedProfesionalId || !selectedServicioId || !selectedDate || !selectedHora) {
      setCompatibilidad(null);
      setCompatError(null);
      return;
    }
    let active = true;
    setCheckingCompat(true);
    setCompatError(null);

    catalogoApi
      .evaluarCompatibilidad({
        profesionalId: Number(selectedProfesionalId),
        servicioId: Number(selectedServicioId),
        fecha: selectedDate,
        horaInicio: selectedHora,
      })
      .then((dto) => {
        if (active) setCompatibilidad(dto);
      })
      .catch((err) => {
        if (active) {
          setCompatibilidad(null);
          setCompatError(formatApiError(err));
        }
      })
      .finally(() => {
        if (active) setCheckingCompat(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProfesionalId, selectedServicioId, selectedDate, selectedHora]);

  const handleEspecialidadChange = (espId: string) => {
    setSelectedEspecialidadId(espId);
    const nextServs = servicios.filter((s) => String(s.especialidadId) === espId);
    const nextServ = nextServs[0] ?? null;
    const nextServId = nextServ ? String(nextServ.id) : '';
    setSelectedServicioId(nextServId);
    const nextProf = nextServ
      ? profesionales.find(
          (p) =>
            p.serviciosHabilitadosIds.includes(nextServ.id) &&
            profesionalMatchesUbicacion(p, selectedUbicacion),
        )
      : undefined;
    setSelectedProfesionalId(nextProf ? String(nextProf.id) : '');
    setCreatedTurno(null);
  };

  const handleServicioChange = (servId: string) => {
    setSelectedServicioId(servId);
    const servIdNum = Number(servId);
    const currentValid =
      activeProfesional &&
      activeProfesional.serviciosHabilitadosIds.includes(servIdNum) &&
      profesionalMatchesUbicacion(activeProfesional, selectedUbicacion);
    if (!currentValid) {
      const nextProf = profesionales.find(
        (p) =>
          p.serviciosHabilitadosIds.includes(servIdNum) &&
          profesionalMatchesUbicacion(p, selectedUbicacion),
      );
      setSelectedProfesionalId(nextProf ? String(nextProf.id) : '');
    }
    setCreatedTurno(null);
  };

  const handleUbicacionChange = (nextUbicacion: string) => {
    setSelectedUbicacion(nextUbicacion);
    setSelectedDate(null);
    setSelectedHora(null);
    setCompatibilidad(null);
    setCompatError(null);
    const servIdNum = selectedServicioId ? Number(selectedServicioId) : null;
    const currentValid =
      activeProfesional &&
      profesionalMatchesUbicacion(activeProfesional, nextUbicacion) &&
      (!servIdNum || activeProfesional.serviciosHabilitadosIds.includes(servIdNum));
    if (!currentValid) {
      const nextProf = profesionales.find(
        (p) =>
          profesionalMatchesUbicacion(p, nextUbicacion) &&
          (!servIdNum || p.serviciosHabilitadosIds.includes(servIdNum)),
      );
      setSelectedProfesionalId(nextProf ? String(nextProf.id) : '');
    }
    setCreatedTurno(null);
  };

  const esDomicilioSeleccionado =
    compatibilidad?.modalidad === 'DOMICILIO' || selectedSlot?.modalidad === 'DOMICILIO';

  const summaryProps = useMemo(() => {
    const resolvedModalidad =
      compatibilidad?.modalidad ??
      selectedSlot?.modalidad ??
      (selectedUbicacion === 'DOMICILIO'
        ? 'DOMICILIO'
        : selectedUbicacion.startsWith('SEDE:')
          ? 'PRESENCIAL'
          : undefined);

    if (resolvedModalidad === 'DOMICILIO') {
      return {
        modalidad: 'DOMICILIO' as const,
        sedeNombre: null,
        sedeDireccion: null,
        sedeActiva: true,
        consultorioNombre: null,
        consultorioOperativo: true,
        direccionDomicilio: direccionDomicilio.trim() || miPerfil?.direccion || null,
        ubicacionesDisponibles: [] as string[],
      };
    }

    const resolvedSedeId =
      compatibilidad?.sedeId ??
      selectedSlot?.sedeId ??
      (selectedUbicacion.startsWith('SEDE:') ? Number(selectedUbicacion.slice(5)) : null);
    const resolvedSede =
      resolvedSedeId != null ? sedes.find((s) => s.id === resolvedSedeId) ?? null : null;

    const resolvedConsId = compatibilidad?.consultorioFijoId ?? selectedSlot?.consultorioId ?? null;
    const resolvedCons =
      resolvedConsId != null && activeProfesional
        ? activeProfesional.consultorios.find((c) => c.id === resolvedConsId) ?? null
        : null;

    const sedeConsultoriosNames =
      !resolvedCons && resolvedSedeId != null && activeProfesional
        ? activeProfesional.consultorios
            .filter((c) => c.sedeId === resolvedSedeId)
            .map((c) => c.codigoNombre)
            .join(', ')
        : null;

    return {
      modalidad: resolvedModalidad,
      sedeNombre: compatibilidad?.sedeNombre ?? selectedSlot?.sedeNombre ?? resolvedSede?.nombre ?? null,
      sedeDireccion: resolvedSede?.direccion ?? null,
      sedeActiva: resolvedSede?.activa ?? true,
      consultorioNombre:
        compatibilidad?.consultorioCodigo ??
        selectedSlot?.consultorioCodigo ??
        resolvedCons?.codigoNombre ??
        sedeConsultoriosNames ??
        null,
      consultorioOperativo: resolvedCons?.operativo ?? true,
      direccionDomicilio: null,
      ubicacionesDisponibles: weeklySummaries.map((w) => `${w.daysLabel}: ${w.label}`),
    };
  }, [
    compatibilidad,
    selectedSlot,
    selectedUbicacion,
    sedes,
    activeProfesional,
    direccionDomicilio,
    miPerfil?.direccion,
    weeklySummaries,
  ]);

  const requiereEquipoEnDomicilio =
    Boolean(activeServicio && activeServicio.equipamientosRequeridos.length > 0) &&
    selectedUbicacion === 'DOMICILIO';

  const handleOpenConfirm = () => {
    if (!direccionDomicilio.trim() && miPerfil?.direccion) {
      setDireccionDomicilio(miPerfil.direccion);
    }
    setConfirmOpen(true);
  };

  const selectedPack = useMemo(
    () =>
      tarifa?.packsActivosDisponibles.find((pk) => String(pk.id) === selectedPackId) ?? null,
    [tarifa, selectedPackId],
  );

  useEffect(() => {
    if (selectedPack?.medioPagoPreferido) {
      setMedioPagoPreferido(selectedPack.medioPagoPreferido);
    }
  }, [selectedPack]);

  const handleConfirmReserva = async () => {
    if (!selectedProfesionalId || !selectedServicioId || !selectedDate || !selectedHora) return;
    if (esDomicilioSeleccionado && !direccionDomicilio.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const creado = await reservasApi.solicitarTurno({
        profesionalId: Number(selectedProfesionalId),
        servicioId: Number(selectedServicioId),
        packPacienteId: selectedPack ? selectedPack.id : undefined,
        fecha: selectedDate,
        horaInicio: selectedHora,
        direccionDomicilio: esDomicilioSeleccionado ? direccionDomicilio.trim() : undefined,
        medioPagoPreferido,
      });
      setConfirmOpen(false);
      setCreatedTurno(creado);
      setMisTurnos((prev) => [creado, ...prev]);
      setSelectedHora(null);
    } catch (err) {
      setConfirmOpen(false);
      setSubmitError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingCatalog) {
    return (
      <Card>
        <div className="space-y-4 py-6">
          <div className="h-6 w-60 animate-pulse rounded-md bg-surface-card" />
          <div className="h-48 w-full animate-pulse rounded-lg bg-surface-card" />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {perfilFaltante && (
        <AlertBanner
          variant="warning"
          title="Completá tus datos antes de reservar"
          action={
            <Button variant="secondary" size="sm" onClick={onGoToPerfil}>
              Completar mi perfil
            </Button>
          }
        >
          Necesitamos tu DNI y número de contacto para confirmar y notificarte sobre tu turno.
        </AlertBanner>
      )}

      {createdTurno && (
        <AlertBanner
          variant="success"
          title="Turno reservado"
          action={
            <Button variant="secondary" size="sm" onClick={onGoToTurnos}>
              Ir a Mis Turnos
            </Button>
          }
        >
          Reservamos tu cita para el{' '}
          <span className="font-mono-tabular">{createdTurno.fecha}</span> a las{' '}
          <span className="font-mono-tabular">{createdTurno.horaInicio.slice(0, 5)} hs</span>
          {createdTurno.modalidad === 'DOMICILIO' && createdTurno.direccionDomicilio
            ? ` (A domicilio en ${createdTurno.direccionDomicilio})`
            : ''}
          .{' '}
          {createdTurno.packPacienteId
            ? `Quedó confirmada usando la sesión ${createdTurno.numeroSesionPack ?? ''}/${createdTurno.packCantidadSesionesTotal ?? ''} de tu pack.`
            : 'El cobro se confirmará en consulta con el profesional.'}
        </AlertBanner>
      )}

      {submitError && (
        <AlertBanner
          variant="error"
          title={submitError.title}
          onDismiss={() => setSubmitError(null)}
        >
          <div>{submitError.message}</div>
        </AlertBanner>
      )}

      <Card
        title="Elegí prestación médica y profesional"
        subtitle="Seleccioná especialidad, servicio, ubicación (sede o a domicilio) y el profesional de tu preferencia."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Especialidad"
            value={selectedEspecialidadId}
            onChange={(e) => handleEspecialidadChange(e.target.value)}
            placeholder="Seleccioná especialidad"
            options={especialidades.map((e) => ({ value: String(e.id), label: e.nombre }))}
          />
          <Select
            label="Servicio médico"
            value={selectedServicioId}
            onChange={(e) => handleServicioChange(e.target.value)}
            placeholder="Seleccioná servicio"
            options={serviciosFiltrados.map((s) => ({
              value: String(s.id),
              label: `${s.nombre} (${s.duracionMinutos} min · ${formatArs(s.costo)})`,
            }))}
          />
          <Select
            label="Ubicación / Sede"
            value={selectedUbicacion}
            onChange={(e) => handleUbicacionChange(e.target.value)}
            options={[
              { value: '', label: 'Todas las ubicaciones' },
              { value: 'DOMICILIO', label: 'A domicilio' },
              ...sedes.map((s) => ({ value: `SEDE:${s.id}`, label: s.nombre })),
            ]}
          />
          <Select
            label="Profesional"
            value={selectedProfesionalId}
            onChange={(e) => {
              setSelectedProfesionalId(e.target.value);
              setCreatedTurno(null);
            }}
            placeholder={
              profesionalesFiltrados.length === 0
                ? 'Sin profesionales disponibles'
                : 'Seleccioná profesional'
            }
            options={profesionalesFiltrados.map((p) => ({
              value: String(p.id),
              label: `${p.nombre} ${p.apellido} · ${formatProfesionalUbicacionesSummary(p)}`,
            }))}
          />
        </div>
      </Card>

      {requiereEquipoEnDomicilio && (
        <AlertBanner variant="warning" title="Prestación con equipamiento médico en sede">
          El servicio <strong>{activeServicio?.nombre}</strong> requiere equipamiento diagnóstico fijo
          y solo puede realizarse de manera presencial en la sede correspondiente. Cambiá el filtro de
          ubicación a <strong>Todas las ubicaciones</strong> o seleccioná una sede física.
        </AlertBanner>
      )}

      {activeServicio && activeProfesional ? (
        <Card variant="elevated" padding="none" className="overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-hairline lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="p-4 sm:p-6 lg:col-span-4 space-y-4">
              <ResourceSummaryCard
                profesionalNombre={`${activeProfesional.nombre} ${activeProfesional.apellido}`}
                especialidad={activeProfesional.especialidadNombre}
                servicioNombre={activeServicio.nombre}
                duracionMinutos={activeServicio.duracionMinutos}
                costo={
                  selectedPack
                    ? 0
                    : (tarifa?.precioFinal ?? compatibilidad?.costo ?? activeServicio.costo)
                }
                packNombre={
                  selectedPack
                    ? `${selectedPack.nombrePack} (Sesión ${selectedPack.sesionesConsumidas + 1}/${selectedPack.cantidadSesionesTotal})`
                    : null
                }
                modalidad={summaryProps.modalidad}
                sedeNombre={summaryProps.sedeNombre}
                sedeDireccion={summaryProps.sedeDireccion}
                sedeActiva={summaryProps.sedeActiva}
                consultorioNombre={summaryProps.consultorioNombre}
                consultorioOperativo={summaryProps.consultorioOperativo}
                direccionDomicilio={summaryProps.direccionDomicilio}
                ubicacionesDisponibles={summaryProps.ubicacionesDisponibles}
                equipamientos={activeServicio.equipamientosRequeridos.map((eq) => ({
                  nombre: eq.nombre,
                  operativo: eq.operativo,
                }))}
                selectedDateLabel={selectedDate}
                selectedHora={selectedHora}
              />

              {tarifa && tarifa.packsActivosDisponibles.length > 0 && (
                <div className="rounded-lg border border-brand-accent-border bg-brand-accent-soft p-3.5 space-y-2">
                  <Select
                    label="Modalidad de cobro para este turno"
                    value={selectedPackId}
                    onChange={(e) => setSelectedPackId(e.target.value)}
                    options={[
                      {
                        value: '',
                        label: `Turno (${formatArs(tarifa.precioFinal)})`,
                      },
                      ...tarifa.packsActivosDisponibles.map((pk) => ({
                        value: String(pk.id),
                        label: `Usar pack: ${pk.nombrePack} (${pk.sesionesRestantes} disp.)`,
                      })),
                    ]}
                  />
                  {selectedPack && (
                    <div className="text-caption text-brand-accent">
                      Se descontará 1 sesión de este pack; la cuota correspondiente (Cuota{' '}
                      {selectedPack.cuotaActualNumero}/{selectedPack.cantidadCuotas}) se confirma en
                      consulta con {activeProfesional.nombre} {activeProfesional.apellido}.
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-lg border border-hairline bg-surface-soft p-3.5 space-y-2">
                <Select
                  label="Medio de pago preferido"
                  value={medioPagoPreferido}
                  onChange={(e) => setMedioPagoPreferido(e.target.value)}
                  helperText={
                    selectedPack
                      ? 'Solo informativo: indicá cómo planeás abonar la cuota del pack en consulta.'
                      : 'Solo informativo: el profesional confirmará el cobro en consulta.'
                  }
                  options={[
                    { value: 'EFECTIVO', label: 'Efectivo' },
                    { value: 'MERCADOPAGO_QR', label: 'Mercado Pago / QR' },
                    { value: 'TRANSFERENCIA', label: 'Transferencia Bancaria' },
                    { value: 'TARJETA_DEBITO', label: 'Tarjeta de Débito' },
                    ...(tarifa && tarifa.saldoFavorDisponible > 0
                      ? [
                          {
                            value: 'SALDO_FAVOR',
                            label: `Saldo a favor (${formatArs(tarifa.saldoFavorDisponible)} disponible)`,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            </div>

            <div className="p-4 sm:p-6 lg:col-span-4">
              {!loadingAgenda && weeklySummaries.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-1.5 border-b border-hairline-soft pb-3">
                  {weeklySummaries.map((w) => (
                    <Badge
                      key={w.key}
                      variant={w.modalidad === 'DOMICILIO' ? 'accent' : 'neutral'}
                    >
                      {w.modalidad === 'DOMICILIO' ? (
                        <Home className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>
                        {w.daysLabel}: {w.label}
                      </span>
                    </Badge>
                  ))}
                </div>
              )}

              {loadingAgenda ? (
                <div className="space-y-3">
                  <div className="h-6 w-40 animate-pulse rounded-md bg-surface-card" />
                  <div className="h-64 w-full animate-pulse rounded-md bg-surface-card" />
                </div>
              ) : (
                <CalendarGrid
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  selectedDate={selectedDate}
                  onSelectDate={(iso) => {
                    setSelectedDate(iso);
                    setSelectedHora(null);
                    setSubmitError(null);
                  }}
                  todayIso={todayIso}
                  minDateIso={todayIso}
                  availableDaysOfWeek={availableWeekdays}
                />
              )}
              {!loadingAgenda && availableWeekdays.length === 0 && (
                <p className="text-caption mt-3 text-warning-ink">
                  Este profesional no tiene horarios habilitados para la ubicación seleccionada.
                </p>
              )}
            </div>

            <div className="flex flex-col justify-between gap-5 p-4 sm:p-6 lg:col-span-4">
              <TimeSlotPicker
                slots={slots}
                selectedHora={selectedHora}
                onSelectHora={setSelectedHora}
                dateLabel={selectedDate ?? undefined}
                emptyMessage={
                  selectedDate
                    ? 'No hay franjas disponibles para la duración de esta prestación.'
                    : 'Elegí un día habilitado en el calendario.'
                }
              />

              <div className="space-y-3 border-t border-hairline-soft pt-4">
                {compatError && (
                  <AlertBanner variant="error" title={compatError.title}>
                    <div>{compatError.message}</div>
                  </AlertBanner>
                )}

                <Button
                  variant="primary"
                  fullWidth
                  disabled={
                    perfilFaltante ||
                    !selectedDate ||
                    !selectedHora ||
                    checkingCompat ||
                    !compatibilidad
                  }
                  loading={checkingCompat}
                  onClick={handleOpenConfirm}
                >
                  Reservar turno
                </Button>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <AlertBanner variant="info" title="Seleccioná especialidad, servicio y profesional">
          <ShieldAlert className="inline h-4 w-4 mr-1" aria-hidden="true" />
          Elegí una combinación válida arriba para consultar los horarios de atención.
        </AlertBanner>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar reserva"
        description="Revisá los datos de tu turno antes de confirmar."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Volver
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              disabled={esDomicilioSeleccionado && !direccionDomicilio.trim()}
              onClick={() => void handleConfirmReserva()}
            >
              Confirmar reserva
            </Button>
          </>
        }
      >
        {activeProfesional && activeServicio && (
          <div className="space-y-3 text-body-sm">
            <div className="flex justify-between gap-4 rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Profesional</span>
              <span className="text-right font-medium text-ink">
                {activeProfesional.nombre} {activeProfesional.apellido}
              </span>
            </div>
            <div className="flex justify-between gap-4 rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Prestación</span>
              <span className="text-right font-medium text-ink">{activeServicio.nombre}</span>
            </div>
            <div className="flex justify-between gap-4 rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">
                {esDomicilioSeleccionado ? 'Modalidad' : 'Sede y consultorio'}
              </span>
              <span className="text-right font-medium text-ink">
                {esDomicilioSeleccionado
                  ? 'Atención a domicilio'
                  : [summaryProps.sedeNombre, summaryProps.consultorioNombre]
                      .filter(Boolean)
                      .join(' · ')}
              </span>
            </div>
            <div className="flex justify-between gap-4 rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Fecha y hora</span>
              <span className="font-mono-tabular text-ink">
                {selectedDate} · {selectedHora} hs
              </span>
            </div>
            <div className="flex justify-between gap-4 rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Importe</span>
              <span className="font-mono-tabular text-ink">
                {selectedPack
                  ? `Incluido en ${selectedPack.nombrePack} (Sesión ${selectedPack.sesionesConsumidas + 1}/${selectedPack.cantidadSesionesTotal})`
                  : formatArs(tarifa?.precioFinal ?? compatibilidad?.costo ?? activeServicio.costo)}
              </span>
            </div>
            <div className="flex justify-between gap-4 rounded-md bg-surface-soft px-4 py-2.5">
              <span className="text-muted">Pago preferido</span>
              <span className="text-right font-medium text-ink">
                {medioPagoPreferido === 'EFECTIVO'
                  ? 'Efectivo'
                  : medioPagoPreferido === 'MERCADOPAGO_QR'
                    ? 'Mercado Pago / QR'
                    : medioPagoPreferido === 'TRANSFERENCIA'
                      ? 'Transferencia Bancaria'
                      : medioPagoPreferido === 'TARJETA_DEBITO'
                        ? 'Tarjeta de Débito'
                        : 'Saldo a favor'}
              </span>
            </div>

            {esDomicilioSeleccionado && (
              <div className="pt-1">
                <Input
                  label="Dirección de visita"
                  required
                  placeholder="Ej. Bv. San Juan 450, Piso 3, Córdoba"
                  value={direccionDomicilio}
                  onChange={(e) => setDireccionDomicilio(e.target.value)}
                  helperText="El profesional acudirá a este domicilio en la franja seleccionada."
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
