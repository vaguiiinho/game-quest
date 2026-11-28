import type { UserRole } from '@/lib/api/types';
import { isUserRole } from '@/lib/roles';

export type SessionClaims = { sub: string; role: UserRole; exp?: number };

/**
 * Decodifica (sem verificar assinatura) o payload do JWT. Uso restrito a UX
 * (redirecionamentos do proxy); a autorização real é sempre da API (ADR 0003).
 * O `role` do claim pode estar desatualizado após promoção (D3/D15): o roteamento por papel usa `getMe()`.
 */
export function decodeJwtClaims(token: string | undefined | null, nowMs = Date.now()): SessionClaims | null {
  if (!token) return null;
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))));
    if (!isUserRole(json.role)) return null;
    if (typeof json.sub !== 'string') return null;
    if (typeof json.exp === 'number' && json.exp * 1000 <= nowMs) return null;
    return { sub: json.sub, role: json.role, exp: json.exp };
  } catch {
    return null;
  }
}
