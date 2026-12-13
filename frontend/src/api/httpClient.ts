import type { ErrorResponseDTO } from '@/types/api';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';
const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

type TokenProvider = () => string | null;
type UnauthorizedHandler = () => void;

let tokenProvider: TokenProvider = () => null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setAuthTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  readonly status: number;
  readonly ruleCode?: string;
  readonly correlationId?: string;
  readonly validationErrors?: Record<string, string>;
  readonly raw?: ErrorResponseDTO;

  constructor(
    message: string,
    status: number,
    options?: {
      ruleCode?: string;
      correlationId?: string;
      validationErrors?: Record<string, string>;
      raw?: ErrorResponseDTO;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.ruleCode = options?.ruleCode;
    this.correlationId = options?.correlationId;
    this.validationErrors = options?.validationErrors;
    this.raw = options?.raw;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function generateCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mt-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullPath = `${API_BASE_URL}${normalizedPath}`;
  if (!query) return fullPath;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${fullPath}?${qs}` : fullPath;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const correlationId = generateCorrelationId();
  const token = tokenProvider();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Correlation-Id': correlationId,
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let serializedBody: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: serializedBody,
      signal: options.signal,
    });
  } catch {
    console.error('[MediTurnos API Error]', { status: 0, path, correlationId });
    throw new ApiError(
      'No pudimos conectarnos con el servidor. Intentá nuevamente en unos momentos.',
      0,
      { correlationId },
    );
  }

  const responseCorrelationId = response.headers.get('X-Correlation-Id') ?? correlationId;

  if (response.status === 204) {
    return undefined as T;
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }

    const dto = (parsed && typeof parsed === 'object' ? parsed : null) as ErrorResponseDTO | null;
    const message =
      dto?.message ??
      (rawText && rawText.length < 300
        ? rawText
        : response.status >= 500
          ? 'El servicio no se encuentra disponible temporalmente. Intentá nuevamente en unos instantes.'
          : 'No pudimos procesar tu solicitud. Verificá los datos e intentá nuevamente.');

    const resolvedCorrelationId = dto?.correlationId ?? responseCorrelationId;
    console.error('[MediTurnos API Error]', {
      status: response.status,
      path,
      correlationId: resolvedCorrelationId,
      ruleCode: dto?.ruleCode,
      message,
    });

    throw new ApiError(message, response.status, {
      ruleCode: dto?.ruleCode,
      correlationId: resolvedCorrelationId,
      validationErrors: dto?.validationErrors,
      raw: dto ?? undefined,
    });
  }

  return parsed as T;
}

export function formatApiError(err: unknown): {
  title: string;
  message: string;
  correlationId?: string;
  validationErrors?: Record<string, string>;
} {
  if (err instanceof ApiError) {
    let title = 'No se pudo completar la operación';
    if (err.status === 409) {
      if (err.ruleCode === 'BAJA_LOGICA_REQUERIDA') {
        title = 'Baja lógica previa requerida';
      } else if (err.ruleCode === 'INTEGRIDAD_CATALOGO') {
        title = 'Recurso en uso en el catálogo';
      } else if (err.ruleCode === 'INTEGRIDAD_RESERVAS') {
        title = 'Recurso vinculado a turnos históricos';
      } else {
        title = 'Horario o turno no disponible';
      }
    } else if (err.status === 422) {
      title = 'No pudimos validar tu solicitud';
    } else if (err.status === 403) {
      title = 'Sin permisos para esta acción';
    } else if (err.status === 400) {
      title = 'Revisá los datos ingresados';
    } else if (err.status === 404) {
      title = 'No encontramos el registro solicitado';
    } else if (err.status >= 500 || err.status === 0) {
      title = 'Servicio temporalmente no disponible';
    }

    const detailMessages = err.validationErrors
      ? Object.values(err.validationErrors)
          .map((value) => value.trim())
          .filter(Boolean)
      : [];

    return {
      title,
      message: detailMessages.length > 0 ? detailMessages.join(' · ') : err.message,
      correlationId: err.correlationId,
      validationErrors: err.validationErrors,
    };
  }

  if (err instanceof Error) {
    return {
      title: 'Error de conexión',
      message: err.message,
    };
  }

  return {
    title: 'Ocurrió un inconveniente',
    message: 'No pudimos completar la operación solicitada. Intentá nuevamente.',
  };
}
