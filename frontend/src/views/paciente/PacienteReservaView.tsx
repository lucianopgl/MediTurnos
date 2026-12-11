import { ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { ApiError, formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { CalendarGrid, ResourceSummaryCard, TimeSlotPicker } from '@/components/booking';
import { AlertBanner, Button, Card, Modal, Select } from '@/components/ui';
import {
  buildSlotsForDate,
  formatArs,
  getAvailableJsDays,
  toLocalIsoDate,
} from '@/lib/scheduleUtils';
import type {
  AgendaProfesionalResponseDTO,
  CompatibilidadRecursoDTO,
  EspecialidadResponseDTO,
  ProfesionalResponseDTO,
  SedeResponseDTO,
  ServicioResponseDTO,
  TurnoResponseDTO,
} from '@/types/api';

interface PacienteReservaViewProps {
  onGoToTurnos: () => void;
  onGoToPerfil: () => void;
}

export function PacienteReservaView({ onGoToTurnos, onGoToPerfil }: PacienteReservaViewProps) {
  const [especialidades, setEspecialidades] = useState<EspecialidadResponseDTO[]>([]);
  const [servicios, setServicios] = useState<ServicioResponseDTO[]>([]);
  const [profesionales, setProfesionales] = useState<ProfesionalResponseDTO[]>([]);
  const [sedes, setSedes] = useState<SedeResponseDTO[]>([]);
  const [misTurnos, setMisTurnos] = useState<TurnoResponseDTO[]>([]);
  const [perfilFaltante, setPerfilFaltante] = useState(false);

  const [selectedEspecialidadId, setSelectedEspecialidadId] = useState<string>('');
  const [selectedServicioId, setSelectedServicioId] = useState<string>('');
  const [selectedSedeId, setSelectedSedeId] = useState<string>('');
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
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [createdTurno, setCreatedTurno] = useState<TurnoResponseDTO | null>(null);

  const loadInitial = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [esps, servs, profs, sedesList] = await Promise.all([
        catalogoApi.listarEspecialidades(true),
        catalogoApi.listarServicios({ activo: true }),
        catalogoApi.listarProfesionales({ activo: true }),
        catalogoApi.listarSedes(true),
      ]);
      setEspecialidades(esps);
      setServicios(servs);
      setProfesionales(profs);
      setSedes(sedesList);

      try {
        await reservasApi.obtenerMiPerfilPaciente();
        setPerfilFaltante(false);
        const turnosPropios = await reservasApi.listarTurnos();
        setMisTurnos(turnosPropios);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setPerfilFaltante(true);
        }
      }

      if (esps.length > 0) {
        const firstEspId = String(esps[0].id);
        setSelectedEspecialidadId(firstEspId);
        const firstServ = servs.find((s) => String(s.especialidadId) === firstEspId) ?? servs[0];
        if (firstServ) {
          setSelectedServicioId(String(firstServ.id));
          const firstProf = profs.find((p) =>
            p.serviciosHabilitadosIds.includes(firstServ.id),
          );
          if (firstProf) {
            setSelectedProfesionalId(String(firstProf.id));
          }
        }
      }
    } catch (err) {
      setSubmitError(formatApiError(err));
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const serviciosFiltrados = useMemo(() => {
    if (!selectedEspecialidadId) return servicios;
    return servicios.filter((s) => String(s.especialidadId) === selectedEspecialidadId);
  }, [servicios, selectedEspecialidadId]);

  const profesionalesFiltrados = useMemo(() => {
    const servIdNum = selectedServicioId ? Number(selectedServicioId) : null;
    return profesionales.filter((p) => {
      if (servIdNum && !p.serviciosHabilitadosIds.includes(servIdNum)) return false;
      if (selectedSedeId && String(p.sedeId) !== selectedSedeId) return false;
      return true;
    });
  }, [profesionales, selectedServicioId, selectedSedeId]);

  const activeServicio = useMemo(
    () => servicios.find((s) => String(s.id) === selectedServicioId) ?? null,
    [servicios, selectedServicioId],
  );

  const activeProfesional = useMemo(
    () => profesionales.find((p) => String(p.id) === selectedProfesionalId) ?? null,
    [profesionales, selectedProfesionalId],
  );

  const activeSede = useMemo(
    () =>
      activeProfesional
        ? sedes.find((s) => s.id === activeProfesional.sedeId) ?? null
        : null,
    [sedes, activeProfesional],
  );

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

  const availableWeekdays = useMemo(() => getAvailableJsDays(agenda), [agenda]);

  const slots = useMemo(() => {
    if (!selectedDate || !activeServicio) return [];
    return buildSlotsForDate(agenda, selectedDate, activeServicio.duracionMinutos, misTurnos);
  }, [agenda, selectedDate, activeServicio, misTurnos]);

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
            (!selectedSedeId || String(p.sedeId) === selectedSedeId),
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
      (!selectedSedeId || String(activeProfesional.sedeId) === selectedSedeId);
    if (!currentValid) {
      const nextProf = profesionales.find(
        (p) =>
          p.serviciosHabilitadosIds.includes(servIdNum) &&
          (!selectedSedeId || String(p.sedeId) === selectedSedeId),
      );
      setSelectedProfesionalId(nextProf ? String(nextProf.id) : '');
    }
    setCreatedTurno(null);
  };

  const handleSedeChange = (sedeId: string) => {
    setSelectedSedeId(sedeId);
    const servIdNum = selectedServicioId ? Number(selectedServicioId) : null;
    const currentValid =
      activeProfesional &&
      (!sedeId || String(activeProfesional.sedeId) === sedeId) &&
      (!servIdNum || activeProfesional.serviciosHabilitadosIds.includes(servIdNum));
    if (!currentValid) {
      const nextProf = profesionales.find(
        (p) =>
          (!sedeId || String(p.sedeId) === sedeId) &&
          (!servIdNum || p.serviciosHabilitadosIds.includes(servIdNum)),
      );
      setSelectedProfesionalId(nextProf ? String(nextProf.id) : '');
    }
    setCreatedTurno(null);
  };

  const handleConfirmReserva = async () => {
    if (!selectedProfesionalId || !selectedServicioId || !selectedDate || !selectedHora) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const creado = await reservasApi.solicitarTurno({
        profesionalId: Number(selectedProfesionalId),
        servicioId: Number(selectedServicioId),
        fecha: selectedDate,
        horaInicio: selectedHora,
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
              Ir a Mis Turnos y pagar ({formatArs(createdTurno.costoAcordado)})
            </Button>
          }
        >
          Reservamos tu cita para el{' '}
          <span className="font-mono-tabular">{createdTurno.fecha}</span> a las{' '}
          <span className="font-mono-tabular">{createdTurno.horaInicio.slice(0, 5)} hs</span>.
          Recordá abonar el turno para confirmarlo definitivamente.
        </AlertBanner>
      )}

      {submitError && (
        <AlertBanner
          variant="error"
          title={submitError.title}
          onDismiss={() => setSubmitError(null)}
        >
          {submitError.message}
        </AlertBanner>
      )}

      <Card
        title="Elegí prestación médica y profesional"
        subtitle="Seleccioná especialidad, servicio, sede y el profesional de tu preferencia."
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
            label="Sede"
            value={selectedSedeId}
            onChange={(e) => handleSedeChange(e.target.value)}
            options={[
              { value: '', label: 'Todas las sedes' },
              ...sedes.map((s) => ({ value: String(s.id), label: s.nombre })),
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
              label: `${p.nombre} ${p.apellido} · ${p.sedeNombre}`,
            }))}
          />
        </div>
      </Card>

      {activeServicio && activeProfesional ? (
        <Card variant="elevated" padding="none" className="overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-hairline lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="p-4 sm:p-6 lg:col-span-4">
              <ResourceSummaryCard
                profesionalNombre={`${activeProfesional.nombre} ${activeProfesional.apellido}`}
                especialidad={activeProfesional.especialidadNombre}
                servicioNombre={activeServicio.nombre}
                duracionMinutos={activeServicio.duracionMinutos}
                costo={activeServicio.costo}
                sedeNombre={activeProfesional.sedeNombre}
                sedeDireccion={activeSede?.direccion}
                sedeActiva={activeSede?.activa ?? true}
                consultorioNombre={activeProfesional.consultorioCodigo}
                consultorioOperativo
                equipamientos={activeServicio.equipamientosRequeridos.map((eq) => ({
                  nombre: eq.nombre,
                  operativo: eq.operativo,
                }))}
                selectedDateLabel={selectedDate}
                selectedHora={selectedHora}
              />
            </div>

            <div className="p-4 sm:p-6 lg:col-span-4">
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
                  Este profesional no tiene horarios habilitados en este momento.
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
                    {compatError.message}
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
                  onClick={() => setConfirmOpen(true)}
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
              <span className="text-muted">Sede y consultorio</span>
              <span className="text-right font-medium text-ink">
                {activeProfesional.sedeNombre} · {activeProfesional.consultorioCodigo}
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
                {formatArs(compatibilidad?.costo ?? activeServicio.costo)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
