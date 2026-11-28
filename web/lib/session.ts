import 'server-only';
import { cookies } from 'next/headers';
import { decodeJwtClaims, type SessionClaims } from '@/lib/jwt';

export const SESSION_COOKIE = 'gq_token';
const DEFAULT_MAX_AGE = 8 * 60 * 60;

/**
 * Flag `Secure` do cookie de sessao. `COOKIE_SECURE` ("true"/"false") tem precedencia;
 * sem ela, segue NODE_ENV=production. Permite servir sem HTTPS (ex.: VPS sem TLS).
 */
export function isSecureCookie(env: Record<string, string | undefined> = process.env): boolean {
  const flag = env.COOKIE_SECURE?.trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return env.NODE_ENV === 'production';
}

export async function getToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function getClaims(): Promise<SessionClaims | null> {
  return decodeJwtClaims(await getToken());
}

/** `expiresIn` pode vir em segundos (number) ou como string; cai em 8h se ilegível. */
export function resolveMaxAge(expiresIn: unknown): number {
  if (typeof expiresIn === 'number' && expiresIn > 0) return Math.floor(expiresIn);
  if (typeof expiresIn === 'string') {
    const m = /^(\d+)\s*([smhd]?)$/.exec(expiresIn.trim());
    if (m) {
      const n = Number(m[1]);
      const unit = { '': 1, s: 1, m: 60, h: 3600, d: 86400 }[m[2] as '' | 's' | 'm' | 'h' | 'd'];
      return n * unit;
    }
  }
  return DEFAULT_MAX_AGE;
}

export async function setSession(token: string, expiresIn: unknown): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(),
    path: '/',
    maxAge: resolveMaxAge(expiresIn),
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
