import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  NavPillGroup,
  Select,
  type DataTableColumn,
} from '@/components/ui';
import type {
  CanalNotificacion,
  NotificacionResponseDTO,
  TipoAlertaNotificacion,
} from '@/types/api';

type NotifFilter = 'TODAS' | 'ENVIADO' | 'ERROR';

const CANAL_LABELS: Record<CanalNotificacion, string> = {
  TELEGRAM: 'Telegram',
  EMAIL: 'Email',
  GOOGLE_CALENDAR: 'Google Calendar',
};

const TIPO_ALERTA_LABELS: Record<TipoAlertaNotificacion, string> = {
  RESERVA: 'Nueva reserva',
  CONFIRMACION: 'Pago confirmado',
  CANCELACION: 'Cancelación',
  REPROGRAMACION: 'Reprogramación',
};

const NOTIF_COLUMNS: Array<DataTableColumn<NotificacionResponseDTO>> = [
  { key: 'id', header: 'ID', mono: true, render: (n) => `#${n.id}` },
  {
    key: 'turno',
    header: 'Turno',
    mono: true,
    render: (n) => (n.turnoId ? `#${n.turnoId}` : '—'),
  },
  {
    key: 'canal',
    header: 'Canal',
    render: (n) => <Badge variant="neutral">{CANAL_LABELS[n.canal] ?? n.canal}</Badge>,
  },
  {
    key: 'tipo',
    header: 'Alerta',
    render: (n) => (
      <Badge variant="accent">{TIPO_ALERTA_LABELS[n.tipoAlerta] ?? n.tipoAlerta}</Badge>
    ),
  },
  { key: 'dest', header: 'Destinatario', mono: true, render: (n) => n.destinatario },
  {
    key: 'estado',
    header: 'Estado de entrega',
    render: (n) => (
      <span
        className={
          n.estadoEnvio === 'ENVIADO'
            ? 'rounded-pill bg-success-soft px-3 py-1 text-caption text-success-ink'
            : 'rounded-pill bg-error-soft px-3 py-1 text-caption text-error-ink'
        }
      >
        {n.estadoEnvio === 'ENVIADO' ? 'Enviado' : 'Error'}
      </span>
    ),
  },
  {
    key: 'msg',
    header: 'Detalle',
    render: (n) => (
      <div className="max-w-md truncate text-body-sm text-body" title={n.detalleMensaje}>
        {n.detalleMensaje}
      </div>
    ),
  },
];

export function AdminNotificacionesView() {
  const [notificaciones, setNotificaciones] = useState<NotificacionResponseDTO[]>([]);
  const [filter, setFilter] = useState<NotifFilter>('TODAS');
  const [searchQuery, setSearchQuery] = useState('');
  const [canalFilter, setCanalFilter] = useState('');
  const [tipoFilter, setTipoFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await reservasApi.listarNotificaciones();
      setNotificaciones([...data].sort((a, b) => b.id - a.id));
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notificaciones.filter((n) => {
      if (canalFilter && n.canal !== canalFilter) return false;
      if (tipoFilter && n.tipoAlerta !== tipoFilter) return false;
      if (q) {
        const dest = n.destinatario.toLowerCase();
        const detail = n.detalleMensaje.toLowerCase();
        if (!dest.includes(q) && !detail.includes(q)) return false;
      }
      return true;
    });
  }, [notificaciones, canalFilter, tipoFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      TODAS: baseFiltered.length,
      ENVIADO: baseFiltered.filter((n) => n.estadoEnvio === 'ENVIADO').length,
      ERROR: baseFiltered.filter((n) => n.estadoEnvio === 'ERROR').length,
    }),
    [baseFiltered],
  );

  const filtered = useMemo(() => {
    if (filter === 'TODAS') return baseFiltered;
    return baseFiltered.filter((n) => n.estadoEnvio === filter);
  }, [baseFiltered, filter]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || canalFilter || tipoFilter || filter !== 'TODAS',
  );

  const clearFilters = () => {
    setSearchQuery('');
    setCanalFilter('');
    setTipoFilter('');
    setFilter('TODAS');
  };

  return (
    <div className="space-y-6">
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
              label="Buscar destinatario o mensaje"
              placeholder="Destinatario o contenido del mensaje..."
              leftIcon={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="lg:col-span-3">
            <Select
              label="Canal"
              value={canalFilter}
              onChange={(e) => setCanalFilter(e.target.value)}
              options={[
                { value: '', label: 'Todos los canales' },
                { value: 'TELEGRAM', label: 'Telegram' },
                { value: 'EMAIL', label: 'Email' },
                { value: 'GOOGLE_CALENDAR', label: 'Google Calendar' },
              ]}
            />
          </div>
          <div className="lg:col-span-4">
            <Select
              label="Tipo de alerta"
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value)}
              options={[
                { value: '', label: 'Todas las alertas' },
                { value: 'RESERVA', label: 'Nueva reserva' },
                { value: 'CONFIRMACION', label: 'Pago confirmado' },
                { value: 'CANCELACION', label: 'Cancelación' },
                { value: 'REPROGRAMACION', label: 'Reprogramación' },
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <NavPillGroup<NotifFilter>
          ariaLabel="Filtrar notificaciones externas"
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'TODAS', label: 'Todas', count: counts.TODAS },
            { id: 'ENVIADO', label: 'Enviadas', count: counts.ENVIADO },
            { id: 'ERROR', label: 'Error', count: counts.ERROR },
          ]}
        />
        <Button variant="secondary" size="sm" onClick={() => void cargar()}>
          Actualizar auditoría
        </Button>
      </div>

      <DataTable
        columns={NOTIF_COLUMNS}
        rows={filtered}
        rowKey={(n) => n.id}
        loading={loading}
        emptyTitle="Sin registros de notificaciones"
        emptyDescription={
          hasActiveFilters
            ? 'Limpiá los filtros para revisar todos los avisos enviados.'
            : undefined
        }
      />
    </div>
  );
}
