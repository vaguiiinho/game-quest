export type ClearedLeadership = { seasonId: string; clanId: string; weekStart: Date };

/**
 * Consultas/escritas sobre temporadas e inscricoes feitas pelo modulo identity (A7).
 * Todas rodam dentro da transacao do use case, depois de `users.findByIdForUpdate(userId)`.
 * "Aberta" = temporada `DRAFT` ou `ACTIVE`.
 */
export interface AccountMembershipGateway {
  countOpenSeasonsOrganizedBy(userId: string): Promise<number>;
  countOpenMembershipsOf(userId: string): Promise<number>;
  /** Remove a lideranca semanal do usuario nas temporadas abertas e informa o que mudou (D8). */
  clearWeeklyLeadershipsOf(userId: string, now: Date): Promise<ClearedLeadership[]>;
}

export const ACCOUNT_MEMBERSHIP_GATEWAY = Symbol('AccountMembershipGateway');
