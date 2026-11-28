/**
 * Papel global do usuario (persistido). `ADMIN` (V1.1, ADR 0008) satisfaz `ORGANIZER` no RBAC
 * global, mas o escopo por temporada (R2) continua sendo `season.organizerId`.
 */
export type UserRole = 'ADMIN' | 'ORGANIZER' | 'PARTICIPANT';

/** Papel resolvido no contexto de uma temporada (nao persistido por linha). Nunca `ADMIN`. */
export type SeasonRole = 'ORGANIZER' | 'PARTICIPANT';

/**
 * Hierarquia de papel global (R25): `ADMIN` satisfaz `ORGANIZER`; `PARTICIPANT` so satisfaz
 * `PARTICIPANT`; nenhum outro papel satisfaz `PARTICIPANT`.
 */
export function roleSatisfies(actual: UserRole, required: UserRole): boolean {
  if (actual === required) return true;
  return actual === 'ADMIN' && required === 'ORGANIZER';
}

/** Pode atuar como organizador no RBAC global (escopo por temporada continua em `organizerId`). */
export function canOrganize(role: UserRole): boolean {
  return roleSatisfies(role, 'ORGANIZER');
}

export function isUserRole(value: unknown): value is UserRole {
  return value === 'ADMIN' || value === 'ORGANIZER' || value === 'PARTICIPANT';
}

/** Status da conta como string (ADR 0007). O VO `AccountStatus` vive no modulo identity. */
export type AccountStatusName = 'PENDING_APPROVAL' | 'ACTIVE' | 'DEACTIVATED';
