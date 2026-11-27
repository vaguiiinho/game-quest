import type { UserRole } from '../../../../shared/domain/roles';

export type IssuedToken = { accessToken: string; expiresIn: number };

export interface TokenIssuer {
  issue(claims: { userId: string; role: UserRole }): IssuedToken;
}

export const TOKEN_ISSUER = Symbol('TokenIssuer');
