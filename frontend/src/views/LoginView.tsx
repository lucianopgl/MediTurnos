import { Calendar, Home, KeyRound, Lock, Mail, Phone, ShieldCheck, User, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { formatApiError } from '@/api/httpClient';
import { reservasApi } from '@/api/reservasApi';
import { useAuth } from '@/auth/authStore';
import { AlertBanner, Badge, Button, Card, Input, NavPillGroup } from '@/components/ui';

type AuthMode = 'login' | 'register';

export function LoginView() {
  const { login, loginWithPkce, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');

  // Estado login
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Estado registro paciente
  const [regNombre, setRegNombre] = useState('');
  const [regApellido, setRegApellido] = useState('');
  const [regDni, setRegDni] = useState('');
  const [regTelefono, setRegTelefono] = useState('');
  const [regDireccion, setRegDireccion] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regValidationErrors, setRegValidationErrors] = useState<Record<string, string> | undefined>(
    undefined,
  );

  const displayError = localError ?? authError;

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    setInfoMsg(null);
    setRegValidationErrors(undefined);
    clearAuthError();
  };

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setLocalError('Ingresá usuario y contraseña para continuar.');
      return;
    }
    setLocalError(null);
    setInfoMsg(null);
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

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    setRegValidationErrors(undefined);
    clearAuthError();

    const cleanUsername = regUsername.trim();
    const cleanEmail = regEmail.trim();
    const cleanDni = regDni.trim();
    const cleanNombre = regNombre.trim();
    const cleanApellido = regApellido.trim();
    const cleanTelefono = regTelefono.trim();

    if (
      !cleanNombre ||
      !cleanApellido ||
      !cleanDni ||
      !cleanTelefono ||
      !cleanEmail ||
      !cleanUsername ||
      !regPassword
    ) {
      setLocalError('Completá todos los campos obligatorios para crear tu cuenta.');
      return;
    }

    if (cleanUsername.length < 3) {
      setRegValidationErrors({ username: 'El usuario debe tener al menos 3 caracteres.' });
      setLocalError('Revisá el nombre de usuario ingresado.');
      return;
    }

    if (regPassword.length < 8) {
      setRegValidationErrors({ password: 'La contraseña debe tener al menos 8 caracteres.' });
      setLocalError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegValidationErrors({ confirmPassword: 'Las contraseñas no coinciden.' });
      setLocalError('Las contraseñas ingresadas no coinciden.');
      return;
    }

    setSubmitting(true);
    let cuentaCreada = false;
    try {
      await reservasApi.registrarCuentaPaciente({
        username: cleanUsername,
        password: regPassword,
        dni: cleanDni,
        nombre: cleanNombre,
        apellido: cleanApellido,
        email: cleanEmail,
        telefonoWhatsapp: cleanTelefono,
        direccion: regDireccion.trim() || undefined,
      });
      cuentaCreada = true;

      await login(cleanUsername, regPassword);
    } catch (err) {
      if (cuentaCreada) {
        setUsername(cleanUsername);
        setPassword('');
        setMode('login');
        setInfoMsg(
          'Tu cuenta fue creada con éxito. Ingresá con tu usuario y contraseña para continuar.',
        );
      } else {
        const formatted = formatApiError(err);
        setLocalError(formatted.message);
        setRegValidationErrors(formatted.validationErrors);
      }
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
                  Registro directo, reservas simples y avisos por WhatsApp.
                </p>
              </Card>
              <Card variant="soft" padding="sm">
                <div className="text-title-sm text-ink">Profesionales</div>
                <p className="text-caption mt-1 text-muted">
                  Agenda de turnos, horarios y avisos de nuevas reservas.
                </p>
              </Card>
              <Card variant="soft" padding="sm">
                <div className="text-title-sm text-ink">Administración</div>
                <p className="text-caption mt-1 text-muted">
                  Sedes, consultorios, equipamiento y alta de profesionales.
                </p>
              </Card>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-8">
            <Card variant="elevated" padding="none" className="p-5 sm:p-8">
              <div className="space-y-6">
                <div className="space-y-4">
                  <NavPillGroup<AuthMode>
                    ariaLabel="Acceso o registro de cuenta"
                    value={mode}
                    onChange={handleModeChange}
                    items={[
                      {
                        id: 'login',
                        label: 'Iniciar sesión',
                        icon: <User className="h-4 w-4" />,
                      },
                      {
                        id: 'register',
                        label: 'Crear cuenta',
                        icon: <UserPlus className="h-4 w-4" />,
                      },
                    ]}
                  />
                  <div>
                    <h2 className="text-display-sm text-ink">
                      {mode === 'login' ? 'Iniciar sesión' : 'Registro de paciente'}
                    </h2>
                    <p className="text-body-sm mt-1 text-muted">
                      {mode === 'login'
                        ? 'Ingresá con tu usuario o email para acceder a tu portal.'
                        : 'Creá tu cuenta para solicitar turnos y recibir notificaciones por WhatsApp y correo.'}
                    </p>
                  </div>
                </div>

                {infoMsg && (
                  <AlertBanner variant="success" title="Cuenta creada" onDismiss={() => setInfoMsg(null)}>
                    {infoMsg}
                  </AlertBanner>
                )}

                {displayError && (
                  <AlertBanner
                    variant="error"
                    title={
                      mode === 'login'
                        ? 'No pudimos iniciar sesión'
                        : 'No pudimos completar el registro'
                    }
                    onDismiss={() => {
                      setLocalError(null);
                      setRegValidationErrors(undefined);
                      clearAuthError();
                    }}
                  >
                    {displayError}
                  </AlertBanner>
                )}

                {mode === 'login' ? (
                  <>
                    <form className="space-y-4" onSubmit={(e) => void handleLoginSubmit(e)}>
                      <Input
                        label="Usuario o email"
                        placeholder="Tu usuario o email"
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
                  </>
                ) : (
                  <form className="space-y-4" onSubmit={(e) => void handleRegisterSubmit(e)}>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label="Nombre"
                        required
                        placeholder="Juan"
                        value={regNombre}
                        onChange={(e) => setRegNombre(e.target.value)}
                        error={regValidationErrors?.nombre}
                      />
                      <Input
                        label="Apellido"
                        required
                        placeholder="Pérez"
                        value={regApellido}
                        onChange={(e) => setRegApellido(e.target.value)}
                        error={regValidationErrors?.apellido}
                      />
                      <Input
                        label="DNI"
                        mono
                        required
                        placeholder="40111222"
                        value={regDni}
                        onChange={(e) => setRegDni(e.target.value)}
                        error={regValidationErrors?.dni}
                      />
                      <Input
                        label="Teléfono / WhatsApp"
                        mono
                        required
                        placeholder="+5493515551234"
                        value={regTelefono}
                        onChange={(e) => setRegTelefono(e.target.value)}
                        leftIcon={<Phone className="h-4 w-4" aria-hidden="true" />}
                        error={regValidationErrors?.telefonoWhatsapp}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        label="Email"
                        type="email"
                        required
                        placeholder="juan@correo.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
                        error={regValidationErrors?.email}
                      />
                      <Input
                        label="Usuario"
                        required
                        minLength={3}
                        placeholder="juan.perez"
                        autoComplete="username"
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value)}
                        leftIcon={<User className="h-4 w-4" aria-hidden="true" />}
                        error={regValidationErrors?.username}
                      />
                      <Input
                        label="Contraseña"
                        type="password"
                        required
                        minLength={8}
                        placeholder="Mínimo 8 caracteres"
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                        error={regValidationErrors?.password}
                      />
                      <Input
                        label="Confirmar contraseña"
                        type="password"
                        required
                        minLength={8}
                        placeholder="Repetí tu contraseña"
                        autoComplete="new-password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                        error={regValidationErrors?.confirmPassword}
                      />
                    </div>

                    <Input
                      label="Dirección habitual (opcional, para atención a domicilio)"
                      placeholder="Ej. Av. Colón 1280, Córdoba"
                      value={regDireccion}
                      onChange={(e) => setRegDireccion(e.target.value)}
                      leftIcon={<Home className="h-4 w-4" aria-hidden="true" />}
                      error={regValidationErrors?.direccion}
                    />

                    <Button type="submit" variant="primary" fullWidth loading={submitting}>
                      Crear cuenta e ingresar
                    </Button>
                  </form>
                )}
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
