/**
 * Papel global do usuario (persistido). `ADMIN` (V1.1, ADR 0008) satisfaz `ORGANIZER` no RBAC
 * global, mas o escopo por temporada (R2) continua sendo `season.organizerId`.
 * `DEMO` (V1.5, ADR 0010) tambem satisfaz `ORGANIZER`, sempre sujeito ao deny-by-default de `@AllowDemo()`.
 */
export type UserRole = 'ADMIN' | 'ORGANIZER' | 'PARTICIPANT' | 'DEMO';

/** Papel resolvido no contexto de uma temporada (nao persistido por linha). Nunca `ADMIN`. */
export type SeasonRole = 'ORGANIZER' | 'PARTICIPANT';

/**
 * Hierarquia de papel global (R25/R33): `ADMIN` e `DEMO` satisfazem `ORGANIZER`; `PARTICIPANT` so
 * satisfaz `PARTICIPANT`; nenhum outro papel satisfaz `PARTICIPANT` nem `DEMO`.
 */
export function roleSatisfies(actual: UserRole, required: UserRole): boolean {
  if (actual === required) return true;
  return required === 'ORGANIZER' && (actual === 'ADMIN' || actual === 'DEMO');
}

/** Pode atuar como organizador no RBAC global (escopo por temporada continua em `organizerId`). */
export function canOrganize(role: UserRole): boolean {
  return roleSatisfies(role, 'ORGANIZER');
}

export function isUserRole(value: unknown): value is UserRole {
  return value === 'ADMIN' || value === 'ORGANIZER' || value === 'PARTICIPANT' || value === 'DEMO';
}

/** Conta de demonstracao (V1.4): acesso restrito por deny-by-default. */
export function isDemo(role: UserRole): boolean {
  return role === 'DEMO';
}

/** Status da conta como string (ADR 0007). O VO `AccountStatus` vive no modulo identity. */
export type AccountStatusName = 'PENDING_APPROVAL' | 'ACTIVE' | 'DEACTIVATED';
