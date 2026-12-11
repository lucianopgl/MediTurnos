import type { UserRole } from '@/components/ui';
import type { AuthSession } from '@/types/api';

const KEYCLOAK_URL = (
  (import.meta.env.VITE_KEYCLOAK_URL as string | undefined) ?? 'http://localhost:8083'
).replace(/\/+$/, '');
const KEYCLOAK_REALM = (
  (import.meta.env.VITE_KEYCLOAK_REALM as string | undefined) ?? 'MediTurnos'
).trim();
const KEYCLOAK_CLIENT_ID = (
  (import.meta.env.VITE_KEYCLOAK_CLIENT_ID as string | undefined) ?? 'mediturnos-client'
).trim();

const SESSION_KEY = 'mediturnos.auth.session';
const PKCE_STATE_KEY = 'mediturnos.auth.pkce_state';
const PKCE_VERIFIER_KEY = 'mediturnos.auth.pkce_verifier';

const ROLE_PRIORITY: UserRole[] = ['ROL_ADMIN', 'ROL_PROFESIONAL', 'ROL_PACIENTE'];

let activeAccessToken: string | null = null;

interface TokenEndpointResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface JwtClaims {
  sub?: string;
  preferred_username?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  email?: string;
  exp?: number;
  realm_access?: {
    roles?: string[];
  };
}

function getOidcBase(): string {
  return `${KEYCLOAK_URL}/realms/${encodeURIComponent(KEYCLOAK_REALM)}/protocol/openid-connect`;
}

function getTokenEndpoint(): string {
  if (import.meta.env.DEV) {
    return `/realms/${encodeURIComponent(KEYCLOAK_REALM)}/protocol/openid-connect/token`;
  }
  return `${getOidcBase()}/token`;
}

function base64UrlDecode(segment: string): string {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseJwtClaims(token: string): JwtClaims {
  const parts = token.split('.');
  if (parts.length < 2) {
    throw new Error('Token JWT con formato inválido');
  }
  const json = base64UrlDecode(parts[1]);
  return JSON.parse(json) as JwtClaims;
}

function buildSessionFromTokens(tokens: TokenEndpointResponse): AuthSession {
  const claims = parseJwtClaims(tokens.access_token);
  const rawRoles = claims.realm_access?.roles ?? [];
  const roles = ROLE_PRIORITY.filter((r) => rawRoles.includes(r));
  const primaryRole = roles[0] ?? null;

  const fullName =
    claims.name?.trim() ||
    [claims.given_name, claims.family_name].filter(Boolean).join(' ').trim() ||
    claims.preferred_username ||
    'Usuario MediTurnos';

  const expiresAt = claims.exp
    ? claims.exp * 1000
    : Date.now() + (tokens.expires_in ?? 3600) * 1000;

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt,
    sub: claims.sub ?? '',
    username: claims.preferred_username ?? '',
    fullName,
    email: claims.email,
    roles,
    primaryRole,
  };
}

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) {
      activeAccessToken = null;
      return null;
    }
    const session = JSON.parse(raw) as AuthSession;
    if (!session.accessToken || session.expiresAt <= Date.now() + 10_000) {
      activeAccessToken = null;
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    activeAccessToken = session.accessToken;
    return session;
  } catch {
    activeAccessToken = null;
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  activeAccessToken = session.accessToken;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  activeAccessToken = null;
  sessionStorage.removeItem(SESSION_KEY);
}

export function getActiveAccessToken(): string | null {
  return activeAccessToken ?? loadStoredSession()?.accessToken ?? null;
}

async function parseTokenResponse(response: Response): Promise<TokenEndpointResponse> {
  const rawText = await response.text();
  let data: TokenEndpointResponse | null = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText) as TokenEndpointResponse;
    } catch {
      data = null;
    }
  }

  if (!response.ok || !data?.access_token) {
    if (response.status >= 500) {
      throw new Error(
        'El servicio de inicio de sesión no está disponible en este momento. Intentá nuevamente en unos instantes.',
      );
    }
    if (data?.error === 'invalid_grant') {
      throw new Error('Usuario o contraseña incorrectos.');
    }
    throw new Error('No pudimos iniciar sesión. Verificá tus datos e intentá nuevamente.');
  }

  return data;
}

export async function loginWithCredentials(
  username: string,
  password: string,
): Promise<AuthSession> {
  const body = new URLSearchParams({
    client_id: KEYCLOAK_CLIENT_ID,
    grant_type: 'password',
    username: username.trim(),
    password,
  });

  let response: Response;
  try {
    response = await fetch(getTokenEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
  } catch {
    throw new Error(
      'No pudimos conectarnos con el servicio de acceso. Intentá nuevamente en unos momentos.',
    );
  }

  const data = await parseTokenResponse(response);
  const session = buildSessionFromTokens(data);
  saveSession(session);
  return session;
}

function randomUrlSafeString(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function createCodeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const bytes = new Uint8Array(digest);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function startPkceLogin(): Promise<void> {
  if (!window.crypto?.subtle) {
    throw new Error(
      'El acceso institucional requiere una conexión segura. Ingresá con tu usuario y contraseña.',
    );
  }

  const state = randomUrlSafeString(16);
  const verifier = randomUrlSafeString(32);
  const challenge = await createCodeChallenge(verifier);

  sessionStorage.setItem(PKCE_STATE_KEY, state);
  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);

  const redirectUri = `${window.location.origin}/`;
  const params = new URLSearchParams({
    client_id: KEYCLOAK_CLIENT_ID,
    response_type: 'code',
    scope: 'openid profile email',
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  window.location.assign(`${getOidcBase()}/auth?${params.toString()}`);
}

export async function completePkceCallbackIfPresent(): Promise<AuthSession | null> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const errorParam = url.searchParams.get('error');

  if (errorParam) {
    window.history.replaceState({}, document.title, window.location.pathname);
    throw new Error('No se pudo completar el inicio de sesión. Intentá nuevamente.');
  }

  if (!code) return null;

  const expectedState = sessionStorage.getItem(PKCE_STATE_KEY);
  const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
  sessionStorage.removeItem(PKCE_STATE_KEY);
  sessionStorage.removeItem(PKCE_VERIFIER_KEY);

  window.history.replaceState({}, document.title, window.location.pathname);

  if (!expectedState || state !== expectedState || !verifier) {
    throw new Error('La sesión de acceso expiró. Volvé a intentarlo.');
  }

  const body = new URLSearchParams({
    client_id: KEYCLOAK_CLIENT_ID,
    grant_type: 'authorization_code',
    code,
    redirect_uri: `${window.location.origin}/`,
    code_verifier: verifier,
  });

  let response: Response;
  try {
    response = await fetch(getTokenEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
  } catch {
    throw new Error(
      'No pudimos conectarnos con el servicio de acceso. Intentá nuevamente en unos momentos.',
    );
  }

  const data = await parseTokenResponse(response);
  const session = buildSessionFromTokens(data);
  saveSession(session);
  return session;
}

export function logoutFromKeycloak(redirect = false): void {
  clearSession();
  if (redirect) {
    const params = new URLSearchParams({
      client_id: KEYCLOAK_CLIENT_ID,
      post_logout_redirect_uri: `${window.location.origin}/`,
    });
    window.location.assign(`${getOidcBase()}/logout?${params.toString()}`);
  }
}
