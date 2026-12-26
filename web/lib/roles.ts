import type { UserRole } from '@/lib/api/types';

/** Espelha R25 (ADR 0008) e R33 (ADR 0010): ADMIN e DEMO satisfazem ORGANIZER. Só para UX; a API autoriza de verdade. */
export function canOrganize(role: UserRole | null | undefined): boolean {
  return role === 'ADMIN' || role === 'ORGANIZER' || role === 'DEMO';
}

export function isAdmin(role: UserRole | null | undefined): boolean {
  return role === 'ADMIN';
}

/** Conta demo (ADR 0009/0010): organizador em sandbox, sem socket nem upload. */
export function isDemo(role: UserRole | null | undefined): boolean {
  return role === 'DEMO';
}

/** Rota inicial por papel (usada por `/home`). */
export function homeForRole(role: UserRole | null | undefined): string {
  return canOrganize(role) ? '/organizer/seasons' : '/seasons';
}

export function isUserRole(value: unknown): value is UserRole {
  return value === 'ADMIN' || value === 'ORGANIZER' || value === 'PARTICIPANT' || value === 'DEMO';
}
