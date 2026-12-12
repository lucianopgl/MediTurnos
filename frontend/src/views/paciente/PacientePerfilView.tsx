import { AlertTriangle, CheckCircle2, Home, Mail, Phone, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { useAuth } from '@/auth/authStore';
import { AlertBanner, Avatar, Badge, Button, Card, Input } from '@/components/ui';
import type { PacienteResponseDTO } from '@/types/api';

export function PacientePerfilView() {
  const { session } = useAuth();
  const [perfil, setPerfil] = useState<PacienteResponseDTO | null>(null);
  const [notRegistered, setNotRegistered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<ReturnType<typeof formatApiError> | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [dni, setDni] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [email, setEmail] = useState(session?.email ?? '');
  const [telefonoWhatsapp, setTelefonoWhatsapp] = useState('');
  const [direccion, setDireccion] = useState('');
  const [editTelefono, setEditTelefono] = useState('');
  const [editDireccion, setEditDireccion] = useState('');
  const [updatingTel, setUpdatingTel] = useState(false);

  const cargarPerfil = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await reservasApi.obtenerMiPerfilPaciente();
      setPerfil(data);
      setEditTelefono(data.telefonoWhatsapp ?? '');
      setEditDireccion(data.direccion ?? '');
      setNotRegistered(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setPerfil(null);
        setNotRegistered(true);
      } else {
        setErrorBanner(formatApiError(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargarPerfil();
  }, [cargarPerfil]);

  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const creado = await reservasApi.registrarPaciente({
        dni: dni.trim(),
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        email: email.trim(),
        telefonoWhatsapp: telefonoWhatsapp.trim(),
        direccion: direccion.trim() || undefined,
      });
      setPerfil(creado);
      setEditTelefono(creado.telefonoWhatsapp ?? '');
      setEditDireccion(creado.direccion ?? '');
      setNotRegistered(false);
      setSuccessMsg('Tu perfil fue guardado correctamente.');
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTelefono = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTelefono.trim()) {
      setErrorBanner({
        title: 'Revisá los datos ingresados',
        message: 'Ingresá un número de teléfono o WhatsApp válido.',
      });
      return;
    }
    setUpdatingTel(true);
    setErrorBanner(null);
    setSuccessMsg(null);
    try {
      const updated = await reservasApi.actualizarMiPerfilPaciente({
        telefonoWhatsapp: editTelefono.trim(),
        direccion: editDireccion.trim(),
      });
      setPerfil(updated);
      setEditTelefono(updated.telefonoWhatsapp ?? '');
      setEditDireccion(updated.direccion ?? '');
      setSuccessMsg('Tus datos de contacto y domicilio fueron actualizados correctamente.');
    } catch (err) {
      setErrorBanner(formatApiError(err));
    } finally {
      setUpdatingTel(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <div className="space-y-3 py-4">
          <div className="h-6 w-48 animate-pulse rounded-md bg-surface-card" />
          <div className="h-24 w-full animate-pulse rounded-md bg-surface-card" />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {successMsg && (
        <AlertBanner variant="success" title="Perfil actualizado" onDismiss={() => setSuccessMsg(null)}>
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

      {notRegistered && (
        <Card
          title="Completá tu perfil"
          subtitle="Necesitamos tus datos de contacto para enviarte avisos sobre tus turnos."
        >
          <form className="space-y-4" onSubmit={(e) => void handleRegister(e)}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="DNI"
                mono
                required
                placeholder="38456120"
                value={dni}
                onChange={(e) => setDni(e.target.value)}
                error={errorBanner?.validationErrors?.dni}
              />
              <Input
                label="Teléfono / WhatsApp"
                mono
                required
                placeholder="+5493515551234"
                value={telefonoWhatsapp}
                onChange={(e) => setTelefonoWhatsapp(e.target.value)}
                error={errorBanner?.validationErrors?.telefonoWhatsapp}
              />
              <Input
                label="Nombre"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                error={errorBanner?.validationErrors?.nombre}
              />
              <Input
                label="Apellido"
                required
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                error={errorBanner?.validationErrors?.apellido}
              />
            </div>
            <Input
              label="Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errorBanner?.validationErrors?.email}
            />
            <Input
              label="Dirección habitual (opcional)"
              placeholder="Ej. Bv. San Juan 450, Piso 3, Córdoba (para turnos a domicilio)"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              error={errorBanner?.validationErrors?.direccion}
            />
            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={submitting}>
                Registrar perfil de paciente
              </Button>
            </div>
          </form>
        </Card>
      )}

      {perfil && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar name={`${perfil.nombre} ${perfil.apellido}`} size="lg" tone="accent" />
                <div>
                  <h2 className="text-title-lg text-ink">
                    {perfil.nombre} {perfil.apellido}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant="accent">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {perfil.activo ? 'Paciente Activo' : 'Inactivo'}
                    </Badge>
                    <span className="font-mono-tabular text-caption text-muted">
                      DNI {perfil.dni}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-hairline-soft pt-5 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-caption text-muted">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email de notificaciones</span>
                </div>
                <div className="text-body-sm font-medium text-ink">{perfil.email}</div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-caption text-muted">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp / Teléfono</span>
                </div>
                <div className="font-mono-tabular text-ink">{perfil.telefonoWhatsapp}</div>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <div className="flex items-center gap-1.5 text-caption text-muted">
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dirección habitual (atención a domicilio)</span>
                </div>
                <div className="text-body-sm font-medium text-ink">
                  {perfil.direccion || 'Sin dirección registrada'}
                </div>
              </div>
            </div>

            <form
              className="mt-6 grid grid-cols-1 gap-3 border-t border-hairline-soft pt-5 sm:grid-cols-12 sm:items-end"
              onSubmit={(e) => void handleUpdateTelefono(e)}
            >
              <Input
                label="Actualizar WhatsApp / Teléfono"
                mono
                required
                placeholder="+5493515551234"
                value={editTelefono}
                onChange={(e) => setEditTelefono(e.target.value)}
                containerClassName="sm:col-span-5"
                error={errorBanner?.validationErrors?.telefonoWhatsapp}
              />
              <Input
                label="Dirección habitual (para domicilio)"
                placeholder="Bv. San Juan 450, Córdoba"
                value={editDireccion}
                onChange={(e) => setEditDireccion(e.target.value)}
                containerClassName="sm:col-span-5"
                error={errorBanner?.validationErrors?.direccion}
              />
              <div className="sm:col-span-2">
                <Button type="submit" variant="secondary" fullWidth loading={updatingTel}>
                  Guardar
                </Button>
              </div>
            </form>
          </Card>

          <Card
            title="Cancelaciones tardías"
            subtitle="Turnos cancelados con menos de 24 horas de anticipación."
          >
            <div className="space-y-4">
              <div className="flex items-baseline justify-between rounded-lg bg-surface-soft px-4 py-4">
                <span className="text-body-sm text-body">Registradas</span>
                <span className="font-mono-tabular text-display-sm text-ink">
                  {perfil.cantidadPenalizaciones}
                </span>
              </div>
              {perfil.cantidadPenalizaciones > 0 ? (
                <AlertBanner variant="warning" title="Recordatorio">
                  Tenés {perfil.cantidadPenalizaciones} cancelación(es) tardía(s) registrada(s).
                </AlertBanner>
              ) : (
                <div className="flex items-center gap-2 text-body-sm text-success-ink">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>No tenés cancelaciones tardías registradas.</span>
                </div>
              )}
              {!perfil.activo && (
                <AlertBanner variant="error" title="Cuenta inactiva">
                  <AlertTriangle className="inline h-4 w-4" aria-hidden="true" /> Contactá a
                  administración.
                </AlertBanner>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
