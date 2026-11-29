import type { UserRole } from '@/lib/api/types';

/** Espelha R25 (ADR 0008): ADMIN satisfaz ORGANIZER. Só para UX; a API autoriza de verdade. */
export function canOrganize(role: UserRole | null | undefined): boolean {
  return role === 'ADMIN' || role === 'ORGANIZER';
}

export function isAdmin(role: UserRole | null | undefined): boolean {
  return role === 'ADMIN';
}

/** V1.4 (ADR 0009): conta demo, isolada; só vê o avatar. */
export function isDemo(role: UserRole | null | undefined): boolean {
  return role === 'DEMO';
}

/** Rota inicial por papel (usada por `/home`). */
export function homeForRole(role: UserRole | null | undefined): string {
  if (isDemo(role)) return '/avatar';
  return canOrganize(role) ? '/organizer/seasons' : '/seasons';
}

export function isUserRole(value: unknown): value is UserRole {
  return value === 'ADMIN' || value === 'ORGANIZER' || value === 'PARTICIPANT' || value === 'DEMO';
}
