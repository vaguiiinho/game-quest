import 'server-only';
import { headers } from 'next/headers';
import { messageForCode } from '@/lib/errors/messages';
import { getToken } from '@/lib/session';
import { redirectUnauthorized } from './unauthorized';

export const API_BASE_URL = process.env.API_URL ?? 'http://localhost:3001/api';

export type ApiFailure = { ok: false; status: number; code: string; message: string; details?: unknown };
export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(messageForCode(code));
    this.name = 'ApiError';
  }
}

/** Acima do teto de 15 s das transações da API: só corta chamada pendurada, não escrita lenta. */
const REQUEST_TIMEOUT_MS = 20_000;

/** Código usado quando a resposta de erro não traz `code` (ex.: erro do proxy). */
const FALLBACK_CODES: Record<number, string> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
};

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  auth?: boolean;
};

/** IDs chegam ao path sem escape: recusa segmentos que mudariam a rota (traversal, query, fragmento). */
export function assertSafeApiPath(path: string): void {
  if (!path.startsWith('/') || /(^|\/)\.\.?(\/|$)|[?#\\]|%2e|%2f|%5c/i.test(path)) {
    throw new Error(`Unsafe API path: ${path}`);
  }
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  assertSafeApiPath(path);
  const url = new URL(API_BASE_URL.replace(/\/$/, '') + path);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  return url.toString();
}

/**
 * IP do cliente final (definido pelo Nginx em X-Real-IP = $remote_addr; fallback: 1o item do
 * X-Forwarded-For). Repassado à API para rate limit por IP. Fora de request scope => undefined.
 */
export async function getClientIp(): Promise<string | undefined> {
  try {
    const h = await headers();
    const real = h.get('x-real-ip')?.trim();
    if (real) return real;
    return h.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined;
  } catch {
    return undefined;
  }
}

/** Chamada à API com Bearer do cookie httpOnly. Nunca lança: devolve ApiResult. */
export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<ApiResult<T>> {
  const reqHeaders: Record<string, string> = { Accept: 'application/json' };
  if (opts.auth !== false) {
    const token = await getToken();
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
  }
  const clientIp = await getClientIp();
  if (clientIp) reqHeaders['X-Forwarded-For'] = clientIp;
  if (opts.body !== undefined) reqHeaders['Content-Type'] = 'application/json';
  try {
    const res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers: reqHeaders,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (res.ok) return { ok: true, data: json as T };
    const err = (json ?? {}) as { code?: string; details?: unknown };
    const code = err.code ?? FALLBACK_CODES[res.status] ?? 'UNKNOWN_ERROR';
    return { ok: false, status: res.status, code, message: messageForCode(code), details: err.details };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK_ERROR', message: messageForCode('NETWORK_ERROR') };
  }
}

/** Leitura para Server Components: lança ApiError (vai para error.tsx); 401 redireciona ao login. */
export async function apiGet<T>(path: string, query?: RequestOptions['query']): Promise<T> {
  const res = await apiRequest<T>(path, { query });
  if (res.ok) return res.data;
  if (res.status === 401) redirectUnauthorized(res.code);
  throw new ApiError(res.status, res.code);
}

/** Como apiGet, mas devolve null para 403/404 (página decide o estado). */
export async function apiGetOrNull<T>(path: string, query?: RequestOptions['query']): Promise<{ data: T | null; code: string | null }> {
  const res = await apiRequest<T>(path, { query });
  if (res.ok) return { data: res.data, code: null };
  if (res.status === 401) redirectUnauthorized(res.code);
  if (res.status === 403 || res.status === 404 || res.status === 409 || res.status === 422) return { data: null, code: res.code };
  throw new ApiError(res.status, res.code);
}
