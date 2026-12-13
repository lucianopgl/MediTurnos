import {
  Bell,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarOff,
  Clock,
  ClipboardList,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/auth/authStore';
import {
  AlertBanner,
  AppShell,
  Button,
  Card,
  type AppShellNavItem,
  type UserRole,
} from '@/components/ui';
import { LoginView } from '@/views/LoginView';
import { AdminCatalogoView } from '@/views/admin/AdminCatalogoView';
import { AdminNotificacionesView } from '@/views/admin/AdminNotificacionesView';
import { AdminTurnosView } from '@/views/admin/AdminTurnosView';
import { PacientePacksCuentaView, type ReservaPackPreset } from '@/views/paciente/PacientePacksCuentaView';
import { PacientePerfilView } from '@/views/paciente/PacientePerfilView';
import { PacienteReservaView } from '@/views/paciente/PacienteReservaView';
import { PacienteTurnosView } from '@/views/paciente/PacienteTurnosView';
import { ProfesionalWorkspace } from '@/views/profesional/ProfesionalWorkspace';

const NAV_BY_ROLE: Record<UserRole, AppShellNavItem[]> = {
  ROL_PACIENTE: [
    {
      id: 'reservar',
      label: 'Reservar Turno',
      icon: <Calendar className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'mis-turnos',
      label: 'Mis Turnos',
      icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'packs-saldos',
      label: 'Packs y Saldos',
      icon: <Wallet className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'perfil',
      label: 'Mi Perfil',
      icon: <UserCheck className="h-4 w-4" aria-hidden="true" />,
    },
  ],
  ROL_PROFESIONAL: [
    {
      id: 'agenda',
      label: 'Turnos Agendados',
      icon: <ClipboardList className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'clientes-packs',
      label: 'Clientes y Packs',
      icon: <Wallet className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'horarios',
      label: 'Plantilla Horaria',
      icon: <Clock className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'bloqueos',
      label: 'Bloquear Agenda',
      icon: <CalendarOff className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'perfil-profesional',
      label: 'Mi Perfil',
      icon: <UserCheck className="h-4 w-4" aria-hidden="true" />,
    },
  ],
  ROL_ADMIN: [
    {
      id: 'catalogo',
      label: 'Catálogo Clínico',
      icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'turnos',
      label: 'Supervisión Turnos',
      icon: <ClipboardList className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'notificaciones',
      label: 'Notificaciones',
      icon: <Bell className="h-4 w-4" aria-hidden="true" />,
    },
  ],
};

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  reservar: {
    title: 'Solicitar Turno Médico',
    subtitle: 'Elegí especialidad, profesional, fecha y horario disponible',
  },
  'mis-turnos': {
    title: 'Mis Turnos',
    subtitle: 'Consultá tu calendario de citas, reprogramá o cancelá tus turnos',
  },
  'packs-saldos': {
    title: 'Mis Packs y Cuenta Corriente',
    subtitle: 'Seguimiento por profesional de tus packs, cuotas, saldos pendientes y saldo a favor',
  },
  perfil: {
    title: 'Mi Perfil',
    subtitle: 'Tus datos personales y de contacto para notificaciones',
  },
  agenda: {
    title: 'Mis Turnos Agendados',
    subtitle: 'Consultá tus próximos turnos, registrá la asistencia y cobrá en consulta',
  },
  'clientes-packs': {
    title: 'Clientes, Packs y Cuenta Corriente',
    subtitle: 'Administrá categorías de descuento, packs de sesiones, cuotas y saldos por cliente',
  },
  horarios: {
    title: 'Horarios de Atención',
    subtitle: 'Configurá tus días y franjas habituales de atención',
  },
  bloqueos: {
    title: 'Bloquear Agenda',
    subtitle: 'Registrá ausencias puntuales para avisar a los pacientes afectados',
  },
  'perfil-profesional': {
    title: 'Mi Perfil Profesional',
    subtitle: 'Tus datos clínicos y teléfono de WhatsApp para recibir notificaciones de turnos',
  },
  catalogo: {
    title: 'Catálogo Clínico',
    subtitle: 'Administración de sedes, consultorios, equipamiento, servicios y profesionales',
  },
  turnos: {
    title: 'Supervisión de Turnos',
    subtitle: 'Consulta multi-sede, datos de pacientes y cobros en sede',
  },
  notificaciones: {
    title: 'Historial de Notificaciones',
    subtitle: 'Estado de los avisos enviados a pacientes',
  },
};

export function App() {
  const { session, initializing, logout } = useAuth();
  const role = session?.primaryRole ?? null;
  const navItems = useMemo(() => (role ? NAV_BY_ROLE[role] : []), [role]);
  const [activeNavId, setActiveNavId] = useState<string>('');
  const [reservaPreset, setReservaPreset] = useState<ReservaPackPreset | null>(null);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === activeNavId)) {
      setActiveNavId(navItems[0].id);
    }
  }, [navItems, activeNavId]);

  if (initializing) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-6">
        <Card className="w-full max-w-md text-center">
          <div className="text-title-md text-ink">Cargando tu portal...</div>
          <p className="text-body-sm mt-1 text-muted">Verificando tu sesión.</p>
        </Card>
      </div>
    );
  }

  if (!session) {
    return <LoginView />;
  }

  if (!role) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-6">
        <Card className="w-full max-w-lg space-y-4">
          <AlertBanner variant="error" title="Sin permisos asignados">
            Tu usuario no cuenta con un perfil habilitado para ingresar a la plataforma. Contactá
            al administrador del centro médico.
          </AlertBanner>
          <div className="flex justify-end">
            <Button variant="primary" onClick={logout}>
              Volver al inicio de sesión
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const currentNav = navItems.some((item) => item.id === activeNavId)
    ? activeNavId
    : navItems[0].id;
  const pageInfo = PAGE_TITLES[currentNav] ?? {
    title: 'MediTurnos',
    subtitle: 'Portal Clínico',
  };

  return (
    <AppShell
      role={role}
      userName={session.fullName}
      userSubtitle={session.email ?? session.username}
      navItems={navItems}
      activeNavId={currentNav}
      onNavigate={setActiveNavId}
      onLogout={logout}
      pageTitle={pageInfo.title}
      pageSubtitle={pageInfo.subtitle}
    >
      {role === 'ROL_PACIENTE' && currentNav === 'reservar' && (
        <PacienteReservaView
          onGoToTurnos={() => setActiveNavId('mis-turnos')}
          onGoToPerfil={() => setActiveNavId('perfil')}
          initialPreset={reservaPreset}
          onPresetConsumed={() => setReservaPreset(null)}
        />
      )}
      {role === 'ROL_PACIENTE' && currentNav === 'mis-turnos' && <PacienteTurnosView />}
      {role === 'ROL_PACIENTE' && currentNav === 'packs-saldos' && (
        <PacientePacksCuentaView
          onGoToReservar={(preset) => {
            setReservaPreset(preset);
            setActiveNavId('reservar');
          }}
        />
      )}
      {role === 'ROL_PACIENTE' && currentNav === 'perfil' && <PacientePerfilView />}

      {role === 'ROL_PROFESIONAL' && (
        <ProfesionalWorkspace
          section={
            currentNav === 'clientes-packs'
              ? 'clientes-packs'
              : currentNav === 'horarios'
                ? 'horarios'
                : currentNav === 'bloqueos'
                  ? 'bloqueos'
                  : currentNav === 'perfil-profesional'
                    ? 'perfil'
                    : 'agenda'
          }
        />
      )}

      {role === 'ROL_ADMIN' && currentNav === 'catalogo' && <AdminCatalogoView />}
      {role === 'ROL_ADMIN' && currentNav === 'turnos' && <AdminTurnosView />}
      {role === 'ROL_ADMIN' && currentNav === 'notificaciones' && <AdminNotificacionesView />}
    </AppShell>
  );
}

export default App;
