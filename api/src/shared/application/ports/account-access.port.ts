import type { AccountStatusName, UserRole } from '../../domain/roles';

export type AccountSnapshot = { role: UserRole; status: AccountStatusName };

/**
 * Consulta de papel/status atuais da conta por PK (ADR 0007). Usada pelo JwtAuthGuard e pelo
 * handshake do Socket.IO a cada request/conexao. `null` = usuario inexistente.
 */
export interface AccountAccess {
  resolve(userId: string): Promise<AccountSnapshot | null>;
}

export const ACCOUNT_ACCESS = Symbol('AccountAccess');
