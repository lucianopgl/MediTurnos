import { Plus } from 'lucide-react';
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

const HORARIO_COLUMNS: Array<DataTableColumn<HorarioProfesionalResponseDTO>> = [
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
];

const BLOQUEO_COLUMNS: Array<DataTableColumn<BloqueoAgendaResponseDTO>> = [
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
];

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
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
          {errorBanner.message}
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-title-md text-ink">Plantilla horaria semanal vigente</h3>
          <DataTable
            columns={HORARIO_COLUMNS}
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
            columns={BLOQUEO_COLUMNS}
            rows={agenda?.bloqueos ?? []}
            rowKey={(b) => b.id}
            loading={loading}
            emptyTitle="Sin bloqueos registrados"
            emptyDescription="Los bloqueos por ausencias o congresos aparecerán aquí."
          />
        </div>
      </div>
    </div>
  );
}
