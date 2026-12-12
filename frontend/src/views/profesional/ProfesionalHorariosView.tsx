import { Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Select,
  type DataTableColumn,
} from '@/components/ui';
import {
  DIA_SEMANA_LABELS,
  DIA_SEMANA_ORDER,
  formatTimeShort,
} from '@/lib/scheduleUtils';
import type {
  AgendaProfesionalResponseDTO,
  BloqueoAgendaResponseDTO,
  DiaSemana,
  HorarioProfesionalResponseDTO,
  ProfesionalResponseDTO,
} from '@/types/api';

type DeleteAgendaTarget =
  | { tipo: 'horario'; item: HorarioProfesionalResponseDTO }
  | { tipo: 'bloqueo'; item: BloqueoAgendaResponseDTO };

export function ProfesionalHorariosView({
  profesional,
}: {
  profesional: ProfesionalResponseDTO;
}) {
  const [agenda, setAgenda] = useState<AgendaProfesionalResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [diaSemana, setDiaSemana] = useState<DiaSemana>('LUNES');
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaFin, setHoraFin] = useState('12:00');
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal edición de horario semanal
  const [editHorario, setEditHorario] = useState<HorarioProfesionalResponseDTO | null>(null);
  const [editHorarioDia, setEditHorarioDia] = useState<DiaSemana>('LUNES');
  const [editHorarioInicio, setEditHorarioInicio] = useState('08:00');
  const [editHorarioFin, setEditHorarioFin] = useState('12:00');
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal edición de bloqueo puntual
  const [editBloqueo, setEditBloqueo] = useState<BloqueoAgendaResponseDTO | null>(null);
  const [editBloqueoFecha, setEditBloqueoFecha] = useState('');
  const [editBloqueoInicio, setEditBloqueoInicio] = useState('08:00');
  const [editBloqueoFin, setEditBloqueoFin] = useState('12:00');
  const [editBloqueoMotivo, setEditBloqueoMotivo] = useState('');

  // Modal confirmación baja física
  const [deleteTarget, setDeleteTarget] = useState<DeleteAgendaTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await catalogoApi.obtenerAgendaProfesional(profesional.id);
      setAgenda(data);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [profesional.id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      await catalogoApi.registrarHorarioProfesional(profesional.id, {
        diaSemana,
        horaInicio,
        horaFin,
        activo: true,
      });
      setSuccessMsg(
        `Bloque semanal ${DIA_SEMANA_LABELS[diaSemana]} (${horaInicio}–${horaFin}) guardado.`,
      );
      await cargar();
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEstadoHorario = async (h: HorarioProfesionalResponseDTO) => {
    setTogglingId(h.id);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const updated = await catalogoApi.actualizarEstadoHorarioProfesional(profesional.id, h.id, {
        activo: !h.activo,
      });
      setAgenda((prev) =>
        prev
          ? {
              ...prev,
              horariosSemanales: prev.horariosSemanales.map((item) =>
                item.id === h.id ? updated : item,
              ),
            }
          : prev,
      );
      setSuccessMsg(
        `Bloque ${DIA_SEMANA_LABELS[updated.diaSemana]} (${formatTimeShort(updated.horaInicio)}–${formatTimeShort(updated.horaFin)}) ${updated.activo ? 'activado' : 'desactivado'}.`,
      );
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveEditHorario = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editHorario) return;
    setSavingEdit(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      await catalogoApi.actualizarHorarioProfesional(profesional.id, editHorario.id, {
        diaSemana: editHorarioDia,
        horaInicio: editHorarioInicio,
        horaFin: editHorarioFin,
        activo: editHorario.activo,
      });
      setEditHorario(null);
      setSuccessMsg(
        `Bloque semanal actualizado a ${DIA_SEMANA_LABELS[editHorarioDia]} (${editHorarioInicio}–${editHorarioFin}).`,
      );
      await cargar();
    } catch (err) {
      setEditHorario(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveEditBloqueo = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editBloqueo) return;
    setSavingEdit(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      await catalogoApi.actualizarBloqueoProfesional(profesional.id, editBloqueo.id, {
        fecha: editBloqueoFecha,
        horaInicio: editBloqueoInicio,
        horaFin: editBloqueoFin,
        motivo: editBloqueoMotivo.trim(),
      });
      setEditBloqueo(null);
      setSuccessMsg('Bloqueo puntual actualizado correctamente.');
      await cargar();
    } catch (err) {
      setEditBloqueo(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      if (deleteTarget.tipo === 'horario') {
        await catalogoApi.eliminarHorarioProfesional(profesional.id, deleteTarget.item.id);
        setSuccessMsg('Bloque horario eliminado permanentemente.');
      } else {
        await catalogoApi.eliminarBloqueoProfesional(profesional.id, deleteTarget.item.id);
        setSuccessMsg('Bloqueo puntual eliminado permanentemente.');
      }
      setDeleteTarget(null);
      await cargar();
    } catch (err) {
      setDeleteTarget(null);
      setErrorBanner(formatApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const horarioColumns: Array<DataTableColumn<HorarioProfesionalResponseDTO>> = [
    {
      key: 'dia',
      header: 'Día de la semana',
      render: (h) => <span className="font-medium text-ink">{DIA_SEMANA_LABELS[h.diaSemana]}</span>,
    },
    {
      key: 'inicio',
      header: 'Hora inicio',
      mono: true,
      render: (h) => formatTimeShort(h.horaInicio),
    },
    {
      key: 'fin',
      header: 'Hora fin',
      mono: true,
      render: (h) => formatTimeShort(h.horaFin),
    },
    {
      key: 'activo',
      header: 'Estado',
      render: (h) => (
        <Badge variant={h.activo ? 'accent' : 'neutral'}>
          {h.activo ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (h) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setEditHorario(h);
              setEditHorarioDia(h.diaSemana);
              setEditHorarioInicio(formatTimeShort(h.horaInicio));
              setEditHorarioFin(formatTimeShort(h.horaFin));
            }}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={togglingId === h.id}
            leftIcon={<Power className="h-3.5 w-3.5" />}
            onClick={() => void handleToggleEstadoHorario(h)}
          >
            {h.activo ? 'Desactivar' : 'Activar'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={h.activo}
            title={
              h.activo
                ? 'Primero desactivá el horario para poder eliminarlo'
                : 'Eliminar físicamente'
            }
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({ tipo: 'horario', item: h });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  const bloqueoColumns: Array<DataTableColumn<BloqueoAgendaResponseDTO>> = [
    {
      key: 'fecha',
      header: 'Fecha',
      mono: true,
      render: (b) => b.fecha,
    },
    {
      key: 'franja',
      header: 'Franja bloqueada',
      mono: true,
      render: (b) => `${formatTimeShort(b.horaInicio)} – ${formatTimeShort(b.horaFin)}`,
    },
    {
      key: 'motivo',
      header: 'Motivo',
      render: (b) => b.motivo,
    },
    {
      key: 'acc',
      header: 'Acciones',
      align: 'right',
      render: (b) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setEditBloqueo(b);
              setEditBloqueoFecha(b.fecha);
              setEditBloqueoInicio(formatTimeShort(b.horaInicio));
              setEditBloqueoFin(formatTimeShort(b.horaFin));
              setEditBloqueoMotivo(b.motivo);
            }}
          >
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              setErrorBanner(null);
              setDeleteTarget({ tipo: 'bloqueo', item: b });
            }}
          >
            Eliminar
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Plantilla actualizada" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorBanner && (
        <AlertBanner
          variant="error"
          title={errorBanner.title}
          onDismiss={() => setErrorBanner(null)}
        >
          <div>{errorBanner.message}</div>
          {errorBanner.correlationId && (
            <div className="mt-1 font-mono-tabular text-caption opacity-80">
              ID de trazabilidad: {errorBanner.correlationId}
            </div>
          )}
        </AlertBanner>
      )}

      <Card
        title="Agregar horario habitual"
        subtitle="Definí los días y horarios en los que atendés en tu consultorio asignado."
      >
        <form
          className="grid grid-cols-1 items-end gap-4 sm:grid-cols-4"
          onSubmit={(e) => void handleSubmit(e)}
        >
          <Select
            label="Día de la semana"
            value={diaSemana}
            onChange={(e) => setDiaSemana(e.target.value as DiaSemana)}
            options={DIA_SEMANA_ORDER.map((d) => ({
              value: d,
              label: DIA_SEMANA_LABELS[d],
            }))}
          />
          <Input
            label="Hora inicio"
            type="time"
            mono
            required
            value={horaInicio}
            onChange={(e) => setHoraInicio(e.target.value)}
          />
          <Input
            label="Hora fin"
            type="time"
            mono
            required
            value={horaFin}
            onChange={(e) => setHoraFin(e.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Agregar horario
          </Button>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-title-md text-ink">Plantilla horaria semanal vigente</h3>
          <DataTable
            columns={horarioColumns}
            rows={agenda?.horariosSemanales ?? []}
            rowKey={(h) => h.id}
            loading={loading}
            emptyTitle="Sin horarios parametrizados"
            emptyDescription="Agregá al menos un día y rango horario para habilitar reservas."
          />
        </div>

        <div className="space-y-3">
          <h3 className="text-title-md text-ink">Bloqueos puntuales registrados</h3>
          <DataTable
            columns={bloqueoColumns}
            rows={agenda?.bloqueos ?? []}
            rowKey={(b) => b.id}
            loading={loading}
            emptyTitle="Sin bloqueos registrados"
            emptyDescription="Los bloqueos por ausencias o congresos aparecerán aquí."
          />
        </div>
      </div>

      {/* Modal edición de horario */}
      <Modal
        open={Boolean(editHorario)}
        onClose={() => setEditHorario(null)}
        title="Editar bloque horario semanal"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditHorario(null)}>
              Cancelar
            </Button>
            <Button type="submit" form="edit-horario-form" variant="primary" loading={savingEdit}>
              Guardar cambios
            </Button>
          </>
        }
      >
        <form
          id="edit-horario-form"
          className="space-y-4"
          onSubmit={(e) => void handleSaveEditHorario(e)}
        >
          <Select
            label="Día de la semana"
            value={editHorarioDia}
            onChange={(e) => setEditHorarioDia(e.target.value as DiaSemana)}
            options={DIA_SEMANA_ORDER.map((d) => ({
              value: d,
              label: DIA_SEMANA_LABELS[d],
            }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Hora inicio"
              type="time"
              mono
              required
              value={editHorarioInicio}
              onChange={(e) => setEditHorarioInicio(e.target.value)}
            />
            <Input
              label="Hora fin"
              type="time"
              mono
              required
              value={editHorarioFin}
              onChange={(e) => setEditHorarioFin(e.target.value)}
            />
          </div>
        </form>
      </Modal>

      {/* Modal edición de bloqueo */}
      <Modal
        open={Boolean(editBloqueo)}
        onClose={() => setEditBloqueo(null)}
        title="Editar bloqueo puntual"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditBloqueo(null)}>
              Cancelar
            </Button>
            <Button type="submit" form="edit-bloqueo-form" variant="primary" loading={savingEdit}>
              Guardar cambios
            </Button>
          </>
        }
      >
        <form
          id="edit-bloqueo-form"
          className="space-y-4"
          onSubmit={(e) => void handleSaveEditBloqueo(e)}
        >
          <Input
            label="Fecha"
            type="date"
            mono
            required
            value={editBloqueoFecha}
            onChange={(e) => setEditBloqueoFecha(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Hora inicio"
              type="time"
              mono
              required
              value={editBloqueoInicio}
              onChange={(e) => setEditBloqueoInicio(e.target.value)}
            />
            <Input
              label="Hora fin"
              type="time"
              mono
              required
              value={editBloqueoFin}
              onChange={(e) => setEditBloqueoFin(e.target.value)}
            />
          </div>
          <Input
            label="Motivo del bloqueo"
            required
            value={editBloqueoMotivo}
            onChange={(e) => setEditBloqueoMotivo(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal confirmación eliminación física */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={
          deleteTarget?.tipo === 'horario'
            ? 'Eliminar bloque horario'
            : 'Eliminar bloqueo puntual'
        }
        description="Esta acción elimina permanentemente el registro de la agenda."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => void handleConfirmDelete()}
            >
              Confirmar eliminación
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div className="space-y-4">
            <AlertBanner variant="warning" title="Eliminación permanente">
              {deleteTarget.tipo === 'horario'
                ? 'Se eliminará este bloque horario de tu plantilla semanal.'
                : 'Se eliminará este bloqueo puntual y la franja volverá a quedar disponible según tu plantilla semanal.'}
            </AlertBanner>
            <div className="rounded-md bg-surface-soft px-4 py-3 text-body-sm">
              {deleteTarget.tipo === 'horario' ? (
                <span>
                  <strong className="text-ink">
                    {DIA_SEMANA_LABELS[deleteTarget.item.diaSemana]}
                  </strong>{' '}
                  ·{' '}
                  <span className="font-mono-tabular">
                    {formatTimeShort(deleteTarget.item.horaInicio)}–
                    {formatTimeShort(deleteTarget.item.horaFin)} hs
                  </span>
                </span>
              ) : (
                <span>
                  <strong className="font-mono-tabular text-ink">
                    {deleteTarget.item.fecha} · {formatTimeShort(deleteTarget.item.horaInicio)}–
                    {formatTimeShort(deleteTarget.item.horaFin)} hs
                  </strong>{' '}
                  — {deleteTarget.item.motivo}
                </span>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
