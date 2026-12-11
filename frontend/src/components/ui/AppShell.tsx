import { Calendar, LogOut, Menu, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';

export type UserRole = 'ROL_PACIENTE' | 'ROL_PROFESIONAL' | 'ROL_ADMIN';

export interface AppShellNavItem {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
}

export interface AppShellProps {
  role: UserRole;
  userName: string;
  userSubtitle?: string;
  navItems: AppShellNavItem[];
  activeNavId: string;
  onNavigate: (id: string) => void;
  onLogout?: () => void;
  pageTitle: string;
  pageSubtitle?: string;
  headerExtra?: ReactNode;
  children: ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ROL_PACIENTE: 'Paciente',
  ROL_PROFESIONAL: 'Profesional',
  ROL_ADMIN: 'Administrador',
};

export function AppShell({
  role,
  userName,
  userSubtitle,
  navItems,
  activeNavId,
  onNavigate,
  onLogout,
  pageTitle,
  pageSubtitle,
  headerExtra,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectNav = (id: string) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-accent text-on-primary">
              <Calendar className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div>
              <div className="text-title-sm text-ink leading-tight">MediTurnos</div>
              <div className="text-caption text-muted">Portal Clínico</div>
            </div>
          </div>
          <Button
            variant="icon"
            aria-label="Cerrar menú lateral"
            className="lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <nav aria-label="Navegación principal" className="space-y-1">
          {navItems.map((item) => {
            const isActive = item.id === activeNavId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 lg:min-h-10 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-body-sm font-medium transition-colors duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent/30',
                  isActive
                    ? 'border border-brand-accent-border bg-brand-accent-soft text-brand-accent'
                    : 'border border-transparent text-body hover:bg-canvas hover:text-ink',
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon && <span className="shrink-0">{item.icon}</span>}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'font-mono-tabular rounded-pill px-2 py-0.5 text-caption leading-none',
                      isActive
                        ? 'bg-canvas text-brand-accent'
                        : 'bg-surface-card text-muted',
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-hairline pt-4">
        <div className="flex items-center gap-3 px-1">
          <Avatar name={userName} tone="accent" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-body-sm font-medium text-ink">{userName}</div>
            <div className="truncate text-caption text-muted">
              {userSubtitle ?? ROLE_LABELS[role]}
            </div>
          </div>
        </div>
        {onLogout && (
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
            onClick={onLogout}
          >
            Cerrar sesión
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas text-body lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-[248px] shrink-0 border-r border-hairline bg-surface-soft p-4 lg:block">
        <div className="sticky top-4 h-[calc(100dvh-2rem)]">{renderSidebarBody()}</div>
      </aside>

      {/* Mobile/Tablet Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[min(280px,85vw)] overflow-y-auto border-r border-hairline bg-surface-soft p-4 shadow-modal">
            {renderSidebarBody()}
          </aside>
        </div>
      )}

      {/* Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-hairline bg-canvas px-4 py-2.5 lg:px-8">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Button
              variant="icon"
              aria-label="Abrir menú lateral"
              className="lg:hidden shrink-0"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-title-md sm:text-title-lg text-ink">{pageTitle}</h1>
              {pageSubtitle && (
                <p className="hidden truncate text-caption text-muted sm:block">{pageSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
            {headerExtra}
            <Badge variant="accent">{ROLE_LABELS[role]}</Badge>
          </div>
        </header>

        <main className="w-full flex-1">
          <div className="mx-auto max-w-[1280px] p-4 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
