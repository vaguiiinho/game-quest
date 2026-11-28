export type MemberCounterResult = {
  appliedSeason: number;
  appliedWeekly: number;
  seasonXp: number;
  weeklyXp: number;
};

/**
 * Incrementos ATOMICOS dos contadores com piso zero (R7, ADR 0004).
 * Implementacao Prisma: `UPDATE ... SET x = GREATEST(x + delta, 0)` lendo o valor anterior
 * sob `FOR UPDATE`. Ordem de locks (anti-deadlock): membro -> cla -> usuario.
 */
export interface XpCounterRepository {
  applyToMember(
    memberId: string,
    delta: { season: number; weekly: number },
  ): Promise<MemberCounterResult>;
  applyToClan(clanId: string, delta: number): Promise<{ applied: number; totalXp: number }>;
  /** `amount >= 0`: historicalXp nunca diminui (R7). */
  addHistoricalXp(
    userId: string,
    amount: number,
  ): Promise<{ previousXp: number; historicalXp: number }>;
  setUserRank(userId: string, rank: string): Promise<void>;
  /** Zera `weeklyXp` de todos os membros do cla (virada semanal, R17). */
  resetWeeklyForClan(clanId: string): Promise<void>;
}

export const XP_COUNTER_REPOSITORY = Symbol('XpCounterRepository');
