import type { UserRole } from '@/lib/api/types';

/** Espelha R25 (ADR 0008): ADMIN satisfaz ORGANIZER. Só para UX; a API autoriza de verdade. */
export function canOrganize(role: UserRole | null | undefined): boolean {
  return role === 'ADMIN' || role === 'ORGANIZER';
}

export function isAdmin(role: UserRole | null | undefined): boolean {
  return role === 'ADMIN';
}

/** Rota inicial por papel (usada por `/home`). */
export function homeForRole(role: UserRole | null | undefined): string {
  return canOrganize(role) ? '/organizer/seasons' : '/seasons';
}

export function isUserRole(value: unknown): value is UserRole {
  return value === 'ADMIN' || value === 'ORGANIZER' || value === 'PARTICIPANT';
}
