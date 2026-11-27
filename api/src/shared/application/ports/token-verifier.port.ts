import type { UserRole } from '../../domain/roles';

export type AuthenticatedUser = { userId: string; role: UserRole };

/** Valida o JWT Bearer (ADR 0003). Retorna `null` se invalido/expirado. */
export interface TokenVerifier {
  verify(token: string): AuthenticatedUser | null;
}

export const TOKEN_VERIFIER = Symbol('TokenVerifier');
