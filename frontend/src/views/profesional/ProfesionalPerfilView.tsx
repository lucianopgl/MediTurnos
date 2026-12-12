import { Building2, Home, Mail, Phone, Save, Stethoscope, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { AlertBanner, Avatar, Badge, Button, Card, Input } from '@/components/ui';
import type { ConsultorioResponseDTO, ProfesionalResponseDTO } from '@/types/api';

interface ProfesionalPerfilViewProps {
  profesional: ProfesionalResponseDTO;
  onUpdated?: (updated: ProfesionalResponseDTO) => void;
}

export function ProfesionalPerfilView({ profesional, onUpdated }: ProfesionalPerfilViewProps) {
  const [telefono, setTelefono] = useState(profesional.telefonoWhatsapp ?? '');
  const [saving, setSaving] = useState(false);

  const [allConsultorios, setAllConsultorios] = useState<ConsultorioResponseDTO[]>([]);
  const [loadingConsultorios, setLoadingConsultorios] = useState(true);
  const [selectedConsultoriosIds, setSelectedConsultoriosIds] = useState<number[]>(() =>
    (profesional.consultorios ?? []).map((c) => c.id),
  );
  const [savingConsultorios, setSavingConsultorios] = useState(false);

  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setTelefono(profesional.telefonoWhatsapp ?? '');
    setSelectedConsultoriosIds((profesional.consultorios ?? []).map((c) => c.id));
  }, [profesional]);

  const cargarConsultorios = useCallback(async () => {
    setLoadingConsultorios(true);
    try {
      const list = await catalogoApi.listarConsultorios();
      setAllConsultorios(list);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setLoadingConsultorios(false);
    }
  }, []);

  useEffect(() => {
    void cargarConsultorios();
  }, [cargarConsultorios]);

  const consultoriosPorSede = useMemo(() => {
    const groups = new Map<number, { sedeNombre: string; items: ConsultorioResponseDTO[] }>();
    for (const c of allConsultorios) {
      const existing = groups.get(c.sedeId) ?? { sedeNombre: c.sedeNombre, items: [] };
      existing.items.push(c);
      groups.set(c.sedeId, existing);
    }
    return Array.from(groups.entries())
      .map(([sedeId, g]) => ({
        sedeId,
        sedeNombre: g.sedeNombre,
        items: [...g.items].sort((a, b) => a.codigoNombre.localeCompare(b.codigoNombre, 'es')),
      }))
      .sort((a, b) => a.sedeNombre.localeCompare(b.sedeNombre, 'es'));
  }, [allConsultorios]);

  const toggleConsultorio = (id: number) => {
    setSelectedConsultoriosIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmitTelefono = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!telefono.trim()) {
      setErrorBanner({
        title: 'Revisá los datos ingresados',
        message: 'Ingresá un número de teléfono o WhatsApp válido.',
      });
      return;
    }

    setSaving(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const updated = await catalogoApi.actualizarMiPerfilProfesional({
        telefonoWhatsapp: telefono.trim(),
      });
      setTelefono(updated.telefonoWhatsapp ?? telefono.trim());
      setSuccessMsg('Tu número de WhatsApp para notificaciones fue actualizado correctamente.');
      onUpdated?.(updated);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveConsultorios = async () => {
    setSavingConsultorios(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const updated = await catalogoApi.actualizarConsultoriosProfesional(profesional.id, {
        consultoriosIds: selectedConsultoriosIds,
      });
      setSelectedConsultoriosIds((updated.consultorios ?? []).map((c) => c.id));
      setSuccessMsg(
        updated.consultorios.length === 0
          ? 'Actualizamos tus ubicaciones: actualmente operás sin consultorios físicos (podés atender a domicilio).'
          : `Tus sedes y consultorios asignados fueron actualizados (${updated.consultorios.length} consultorio(s)).`,
      );
      onUpdated?.(updated);
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSavingConsultorios(false);
    }
  };

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner
          variant="success"
          title="Perfil actualizado"
          onDismiss={() => setSuccessMsg(null)}
        >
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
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
                  <Badge variant={profesional.activo ? 'accent' : 'neutral'}>
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {profesional.activo ? 'Profesional Activo' : 'Inactivo'}
                  </Badge>
                  {profesional.atiendeDomicilio && (
                    <Badge variant="emerald">
                      <Home className="h-3.5 w-3.5" aria-hidden="true" />
                      Atiende a domicilio
                    </Badge>
                  )}
                  <span className="font-mono-tabular text-caption text-muted">
                    Matrícula {profesional.matricula}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-hairline-soft pt-5 sm:grid-cols-2">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-caption text-muted">
                <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Especialidad</span>
              </div>
              <div className="text-body-sm font-medium text-ink">
                {profesional.especialidadNombre}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-caption text-muted">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sedes y consultorios actuales</span>
              </div>
              {profesional.consultorios.length === 0 ? (
                <div className="text-body-sm text-muted">
                  Sin consultorios físicos asignados (solo domicilio)
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {profesional.consultorios.map((c) => (
                    <Badge key={c.id} variant="neutral">
                      {c.sedeNombre} · {c.codigoNombre}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-caption text-muted">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email e invitaciones de calendario</span>
              </div>
              <div className="text-body-sm font-medium text-ink">{profesional.email}</div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-caption text-muted">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WhatsApp registrado</span>
              </div>
              <div className="font-mono-tabular text-ink">
                {profesional.telefonoWhatsapp || 'Sin número cargado'}
              </div>
            </div>
          </div>
        </Card>

        <Card
          title="Notificaciones de turnos"
          subtitle="Ingresá tu número de WhatsApp para recibir avisos cuando reserven, confirmen o cancelen un turno."
        >
          <form className="space-y-4" onSubmit={(e) => void handleSubmitTelefono(e)}>
            <Input
              label="Teléfono / WhatsApp"
              mono
              required
              placeholder="+5493515551234"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              leftIcon={<Phone className="h-4 w-4" aria-hidden="true" />}
              error={errorBanner?.validationErrors?.telefonoWhatsapp}
            />
            <Button type="submit" variant="primary" fullWidth loading={saving}>
              Guardar teléfono
            </Button>
          </form>
        </Card>
      </div>

      <Card
        title="Mis sedes y consultorios"
        subtitle="Elegí uno o varios consultorios donde atendés de forma presencial (podés dejar sin selección si trabajás únicamente a domicilio). Luego asignalos a cada día desde Horarios de Atención."
        action={
          <Button
            variant="primary"
            size="sm"
            loading={savingConsultorios}
            leftIcon={<Save className="h-4 w-4" />}
            onClick={() => void handleSaveConsultorios()}
          >
            Guardar ubicaciones
          </Button>
        }
      >
        {loadingConsultorios ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-28 animate-pulse rounded-lg bg-surface-card" />
            <div className="h-28 animate-pulse rounded-lg bg-surface-card" />
          </div>
        ) : consultoriosPorSede.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-surface-soft px-4 py-6 text-center text-body-sm text-muted">
            No hay consultorios cargados en el catálogo.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {consultoriosPorSede.map((grupo) => (
              <div
                key={grupo.sedeId}
                className="space-y-2.5 rounded-lg border border-hairline bg-canvas p-4"
              >
                <div className="flex items-center gap-2 border-b border-hairline-soft pb-2">
                  <Building2 className="h-4 w-4 text-brand-accent" aria-hidden="true" />
                  <span className="text-title-sm text-ink">{grupo.sedeNombre}</span>
                </div>
                <div className="space-y-2">
                  {grupo.items.map((c) => {
                    const checked = selectedConsultoriosIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-hairline-soft px-3 py-2 text-body-sm transition-colors hover:bg-surface-soft"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-brand-accent"
                            checked={checked}
                            onChange={() => toggleConsultorio(c.id)}
                          />
                          <span className="font-medium text-ink">{c.codigoNombre}</span>
                        </span>
                        {!c.operativo && (
                          <span className="rounded-pill bg-error-soft px-2.5 py-0.5 text-caption text-error-ink">
                            Mantenimiento
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
