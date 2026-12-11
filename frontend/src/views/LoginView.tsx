import { Calendar, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/auth/authStore';
import { AlertBanner, Badge, Button, Card, Input } from '@/components/ui';

export function LoginView() {
  const { login, loginWithPkce, authError, clearAuthError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError ?? authError;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setLocalError('Ingresá usuario y contraseña para continuar.');
      return;
    }
    setLocalError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'No pudimos iniciar sesión. Intentá nuevamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePkceLogin = async () => {
    setLocalError(null);
    clearAuthError();
    try {
      await loginWithPkce();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'No pudimos iniciar el acceso institucional.',
      );
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-canvas text-body">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-accent text-on-primary">
              <Calendar className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="truncate text-title-sm text-ink">MediTurnos</span>
            <Badge variant="accent" className="hidden sm:inline-flex">
              Portal Clínico
            </Badge>
          </div>
          <span className="hidden text-caption text-muted sm:inline">
            Atención ambulatoria multi-sede
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-pill border border-brand-accent-border bg-brand-accent-soft px-3 py-1 text-caption text-brand-accent">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Turnos médicos en línea</span>
            </div>
            <h1 className="text-display-lg text-ink">
              Reservá y gestioná tus turnos médicos en minutos
            </h1>
            <p className="text-body-md max-w-xl text-body">
              Consultá disponibilidad por especialidad, profesional y sede, aboná o reprogramá tus
              citas y mantené tu agenda clínica organizada en un solo lugar.
            </p>
            <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
              <Card variant="soft" padding="sm">
                <div className="text-title-sm text-ink">Pacientes</div>
                <p className="text-caption mt-1 text-muted">
                  Reservas simples, pagos y reprogramación de citas.
                </p>
              </Card>
              <Card variant="soft" padding="sm">
                <div className="text-title-sm text-ink">Profesionales</div>
                <p className="text-caption mt-1 text-muted">
                  Agenda de turnos, horarios y registro de atención.
                </p>
              </Card>
              <Card variant="soft" padding="sm">
                <div className="text-title-sm text-ink">Administración</div>
                <p className="text-caption mt-1 text-muted">
                  Sedes, consultorios, equipamiento y supervisión.
                </p>
              </Card>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-8">
            <Card variant="elevated" padding="none" className="p-5 sm:p-8">
              <div className="space-y-6">
                <div>
                  <h2 className="text-display-sm text-ink">Iniciar sesión</h2>
                  <p className="text-body-sm mt-1 text-muted">
                    Ingresá con tus credenciales para acceder a tu portal.
                  </p>
                </div>

                {displayError && (
                  <AlertBanner
                    variant="error"
                    title="No pudimos iniciar sesión"
                    onDismiss={() => {
                      setLocalError(null);
                      clearAuthError();
                    }}
                  >
                    {displayError}
                  </AlertBanner>
                )}

                <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
                  <Input
                    label="Usuario"
                    placeholder="Tu nombre de usuario"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    leftIcon={<User className="h-4 w-4" aria-hidden="true" />}
                  />
                  <Input
                    label="Contraseña"
                    type="password"
                    placeholder="Ingresá tu contraseña"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                  />

                  <Button type="submit" variant="primary" fullWidth loading={submitting}>
                    Ingresar
                  </Button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-hairline" />
                  <span className="text-caption mx-3 text-muted">o</span>
                  <div className="flex-grow border-t border-hairline" />
                </div>

                <Button
                  variant="secondary"
                  fullWidth
                  leftIcon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => void handlePkceLogin()}
                >
                  Continuar con acceso institucional
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </main>

      <footer className="bg-surface-dark px-6 py-8 text-on-dark-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-body-sm">
          <div className="flex items-center gap-2 text-on-dark">
            <span className="font-semibold">MediTurnos</span>
            <span className="text-on-dark-soft">· Gestión de turnos médicos</span>
          </div>
          <div>Atención clínica integral</div>
        </div>
      </footer>
    </div>
  );
}
