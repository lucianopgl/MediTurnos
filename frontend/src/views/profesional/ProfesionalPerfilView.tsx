import { Building2, Mail, Phone, Stethoscope, UserCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { catalogoApi } from '@/api/catalogoApi';
import { formatApiError } from '@/api/httpClient';
import { AlertBanner, Avatar, Badge, Button, Card, Input } from '@/components/ui';
import type { ProfesionalResponseDTO } from '@/types/api';

interface ProfesionalPerfilViewProps {
  profesional: ProfesionalResponseDTO;
  onUpdated?: (updated: ProfesionalResponseDTO) => void;
}

export function ProfesionalPerfilView({ profesional, onUpdated }: ProfesionalPerfilViewProps) {
  const [telefono, setTelefono] = useState(profesional.telefonoWhatsapp ?? '');
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setTelefono(profesional.telefonoWhatsapp ?? '');
  }, [profesional.id, profesional.telefonoWhatsapp]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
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
          {errorBanner.message}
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
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-caption text-muted">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sede y consultorio fijo</span>
              </div>
              <div className="text-body-sm font-medium text-ink">
                {profesional.sedeNombre} · {profesional.consultorioCodigo}
              </div>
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
          <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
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
    </div>
  );
}
