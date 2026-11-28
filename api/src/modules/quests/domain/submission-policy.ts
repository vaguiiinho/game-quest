import type { QuestScopeName } from './quest-scope.vo';

export type BlockReason =
  | 'SEASON_NOT_ACTIVE'
  | 'MEMBER_SUSPENDED'
  | 'CLAN_WITHOUT_LEADER'
  | 'NOT_WEEKLY_LEADER'
  | 'DEADLINE_PASSED'
  | 'ALREADY_SUBMITTED';

export type EligibilityInput = {
  seasonActive: boolean;
  scope: QuestScopeName;
  allowLate: boolean;
  deadline: Date;
  now: Date;
  memberSuspended: boolean;
  memberIsWeeklyLeader: boolean;
  /** R13': o cla tem um lider semanal vigente (so relevante em missoes de cla). */
  clanHasLeader: boolean;
  hasActiveSubmission: boolean;
};

export type Eligibility = { canSubmit: boolean; blockReason: BlockReason | null; isLate: boolean };

/**
 * Regras de envio (R8, R11, R13, R13', R14) em ordem de precedencia. Compartilhada por `get-quest`
 * (informativo) e pelos use cases de submissao (que traduzem o motivo em erro).
 */
export function evaluateEligibility(input: EligibilityInput): Eligibility {
  const isLate = input.now.getTime() > input.deadline.getTime();
  const block = (reason: BlockReason): Eligibility => ({
    canSubmit: false,
    blockReason: reason,
    isLate,
  });

  if (!input.seasonActive) return block('SEASON_NOT_ACTIVE');
  if (input.memberSuspended) return block('MEMBER_SUSPENDED');
  if (input.scope === 'CLAN_COLLECTIVE' && !input.clanHasLeader)
    return block('CLAN_WITHOUT_LEADER');
  if (input.scope === 'CLAN_COLLECTIVE' && !input.memberIsWeeklyLeader)
    return block('NOT_WEEKLY_LEADER');
  if (isLate && !input.allowLate) return block('DEADLINE_PASSED');
  if (input.hasActiveSubmission) return block('ALREADY_SUBMITTED');
  return { canSubmit: true, blockReason: null, isLate };
}
