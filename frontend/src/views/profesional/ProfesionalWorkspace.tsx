import { useCallback, useEffect, useState } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { useAuth } from '@/auth/authStore';
import { AlertBanner, Card, Select } from '@/components/ui';
import type { ProfesionalResponseDTO } from '@/types/api';
import { ProfesionalAgendaView } from './ProfesionalAgendaView';
import { ProfesionalBloqueoView } from './ProfesionalBloqueoView';
import { ProfesionalClientesPacksView } from './ProfesionalClientesPacksView';
import { ProfesionalHorariosView } from './ProfesionalHorariosView';
import { ProfesionalPerfilView } from './ProfesionalPerfilView';

export type ProfesionalSection = 'agenda' | 'clientes-packs' | 'horarios' | 'bloqueos' | 'perfil';

export function ProfesionalWorkspace({ section }: { section: ProfesionalSection }) {
  const { session } = useAuth();
  const [profesionales, setProfesionales] = useState<ProfesionalResponseDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);

  const cargarProfesionales = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const list = await catalogoApi.listarProfesionales();
      setProfesionales(list);
      const own = list.find((p) => session?.sub && p.keycloakSub === session.sub);
      if (own) {
        setSelectedId(String(own.id));
      } else if (list.length > 0) {
        setSelectedId(String(list[0].id));
      }
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [session?.sub]);

  useEffect(() => {
    void cargarProfesionales();
  }, [cargarProfesionales]);

  if (loading) {
    return (
      <Card>
        <div className="space-y-3 py-6">
          <div className="h-6 w-52 animate-pulse rounded-md bg-surface-card" />
          <div className="h-32 w-full animate-pulse rounded-md bg-surface-card" />
        </div>
      </Card>
    );
  }

  if (errorBanner) {
    return (
      <AlertBanner variant="error" title={errorBanner.title}>
        {errorBanner.message}
      </AlertBanner>
    );
  }

  const matchedOwn = profesionales.find((p) => session?.sub && p.keycloakSub === session.sub);
  const activeProf = profesionales.find((p) => String(p.id) === selectedId) ?? null;

  if (!activeProf) {
    return (
      <AlertBanner variant="warning" title="Sin profesional configurado">
        No hay profesionales registrados en el catálogo para operar la agenda.
      </AlertBanner>
    );
  }

  return (
    <div className="space-y-6">
      {!matchedOwn && (
        <AlertBanner
          variant="warning"
          title="Seleccioná el profesional a consultar"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
            <span>Elegí un perfil profesional de la clínica para ver su agenda:</span>
            <Select
              aria-label="Seleccionar profesional"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              options={profesionales.map((p) => ({
                value: String(p.id),
                label: `${p.nombre} ${p.apellido} · ${p.especialidadNombre}`,
              }))}
              containerClassName="min-w-[260px]"
            />
          </div>
        </AlertBanner>
      )}

      {section === 'agenda' && <ProfesionalAgendaView profesional={activeProf} />}
      {section === 'clientes-packs' && <ProfesionalClientesPacksView profesional={activeProf} />}
      {section === 'horarios' && <ProfesionalHorariosView profesional={activeProf} />}
      {section === 'bloqueos' && <ProfesionalBloqueoView profesional={activeProf} />}
      {section === 'perfil' && (
        <ProfesionalPerfilView
          profesional={activeProf}
          onUpdated={(updated) =>
            setProfesionales((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
          }
        />
      )}
    </div>
  );
}
