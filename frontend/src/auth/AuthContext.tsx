import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setAuthTokenProvider, setUnauthorizedHandler } from '@/api/httpClient';
import type { AuthSession } from '@/types/api';
import { AuthContext, type AuthContextValue } from './authStore';
import {
  clearSession,
  completePkceCallbackIfPresent,
  getActiveAccessToken,
  loadStoredSession,
  loginWithCredentials,
  startPkceLogin,
} from './keycloakAuth';

setAuthTokenProvider(getActiveAccessToken);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredSession());
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      setSession(null);
      setAuthError('Tu sesión expiró. Volvé a iniciar sesión.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const pkceSession = await completePkceCallbackIfPresent();
        if (active && pkceSession) {
          setSession(pkceSession);
          setAuthError(null);
        }
      } catch (err) {
        if (active) {
          setAuthError(err instanceof Error ? err.message : 'No pudimos completar el inicio de sesión.');
        }
      } finally {
        if (active) setInitializing(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    setAuthError(null);
    const nextSession = await loginWithCredentials(username, password);
    setSession(nextSession);
  }, []);

  const loginWithPkce = useCallback(async () => {
    setAuthError(null);
    await startPkceLogin();
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      initializing,
      authError,
      clearAuthError,
      login,
      loginWithPkce,
      logout,
    }),
    [session, initializing, authError, clearAuthError, login, loginWithPkce, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
