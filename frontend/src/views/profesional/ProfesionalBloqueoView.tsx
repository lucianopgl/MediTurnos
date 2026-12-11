import { CalendarOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { AlertBanner, Button, Card, Input, Modal } from '@/components/ui';
import { toLocalIsoDate } from '@/lib/scheduleUtils';
import type {
  CancelacionBloqueProfesionalResponseDTO,
  ProfesionalResponseDTO,
} from '@/types/api';

export function ProfesionalBloqueoView({
  profesional,
}: {
  profesional: ProfesionalResponseDTO;
}) {
  const [fecha, setFecha] = useState(() => toLocalIsoDate(new Date()));
  const [horaInicio, setHoraInicio] = useState('08:00');
  const [horaFin, setHoraFin] = useState('12:00');
  const [motivo, setMotivo] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [result, setResult] = useState<CancelacionBloqueProfesionalResponseDTO | null>(null);

  const handleOpenConfirm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!motivo.trim()) return;
    setErrorBanner(null);
    setConfirmOpen(true);
  };

  const handleExecuteBlock = async () => {
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await reservasApi.cancelarBloqueProfesional({
        profesionalId: profesional.id,
        fecha,
        horaInicio,
        horaFin,
        motivo: motivo.trim(),
      });
      setConfirmOpen(false);
      setResult(res);
      setMotivo('');
    } catch (err) {
      setConfirmOpen(false);
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AlertBanner variant="info" title="Qué ocurre al bloquear una franja">
        No se permitirán nuevos turnos en ese horario y los pacientes que ya tenían cita en esa
        franja recibirán una notificación automática para reprogramar su turno con prioridad.
      </AlertBanner>

      {result && (
        <AlertBanner
          variant="success"
          title="Bloqueo de agenda registrado"
          onDismiss={() => setResult(null)}
        >
          Fecha <span className="font-mono-tabular">{result.fecha}</span> (
          <span className="font-mono-tabular">
            {result.horaInicio.slice(0, 5)}–{result.horaFin.slice(0, 5)}
          </span>
          ). Turnos notificados para reprogramación:{' '}
          <strong className="font-mono-tabular">{result.cantidadTurnosAfectados}</strong>.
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
        title={`Registrar bloqueo puntual · ${profesional.nombre} ${profesional.apellido}`}
        subtitle="Indicá la fecha, el rango horario exacto y el motivo de la ausencia."
      >
        <form className="space-y-4" onSubmit={handleOpenConfirm}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Fecha del bloqueo"
              type="date"
              mono
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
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
          </div>
          <Input
            label="Motivo del bloqueo"
            required
            placeholder="Ej. Congreso Nacional de Cardiología / Guardia de urgencia"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="danger"
              leftIcon={<CalendarOff className="h-4 w-4" />}
            >
              Bloquear franja y alertar pacientes
            </Button>
          </div>
        </form>
      </Card>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar bloqueo de agenda médica"
        description="Esta acción afecta los turnos activos comprendidos en la franja seleccionada."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={submitting}
              onClick={() => void handleExecuteBlock()}
            >
              Confirmar bloqueo
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-body-sm">
          <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5">
            <span className="text-muted">Fecha y rango</span>
            <span className="font-mono-tabular text-ink">
              {fecha} · {horaInicio}–{horaFin} hs
            </span>
          </div>
          <div className="flex justify-between rounded-md bg-surface-soft px-4 py-2.5">
            <span className="text-muted">Motivo</span>
            <span className="font-medium text-ink">{motivo}</span>
          </div>
        </div>
      </Modal>
    </div>
  );
}
