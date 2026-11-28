import type { Clock } from '../../../shared/application/ports/clock.port';
import type { ObjectStorage } from '../../../shared/application/ports/object-storage.port';
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { EvidenceKey } from '../domain/evidence-key.vo';
import type { QuestScopeName } from '../domain/quest-scope.vo';
import { SubmissionText } from '../domain/submission-text.vo';
import { evaluateEligibility } from '../domain/submission-policy';
import { Submission } from '../domain/submission.entity';
import type { QuestRepository } from './ports/quest.repository';
import type { SeasonLookup } from './ports/season-lookup.port';
import type { SubmissionRepository } from './ports/submission.repository';
import { loadQuest, loadSeasonInfo, resolveActorScope } from './quest-access';

export const MAX_EVIDENCES_PER_SUBMISSION = 10;

export type SubmitQuestInput = {
  actorId: string;
  questId: string;
  text?: string;
  evidenceKeys: string[];
};
export type SubmitQuestOutput = { submissionId: string; status: string; isLate: boolean };

export type SubmitQuestDeps = {
  quests: QuestRepository;
  submissions: SubmissionRepository;
  seasons: SeasonLookup;
  storage: ObjectStorage;
  clock: Clock;
};

/**
 * Fluxo comum das duas submissoes (R8, R11, R13, R14). Nenhum I/O de storage ocorre dentro de transacao (ADR 0001).
 * Ponto de extensao: a avaliacao (aprovar/rejeitar) e da parte B e usa `Submission.approve/reject/voidByCard`.
 */
export async function submitQuest(
  deps: SubmitQuestDeps,
  input: SubmitQuestInput,
  expected: QuestScopeName,
): Promise<SubmitQuestOutput> {
  const quest = await loadQuest(deps.quests, input.questId);
  const season = await loadSeasonInfo(deps.seasons, quest.seasonId.value);
  const actor = await resolveActorScope(deps.seasons, season, input.actorId);
  if (actor.role !== 'PARTICIPANT') {
    throw new ForbiddenError('FORBIDDEN_ROLE', 'Only participants can submit');
  }
  const member = actor.member;

  if (!quest.isPublished) throw new ConflictError('QUEST_NOT_PUBLISHED', 'Quest is not published');
  if (quest.scope.value !== expected) {
    throw new ConflictError('WRONG_QUEST_SCOPE', `This quest has scope ${quest.scope.value}`);
  }

  const now = deps.clock.now();
  const memberId = UniqueEntityId.restore(member.id);
  const clanId = UniqueEntityId.restore(member.clanId);
  const active =
    expected === 'CLAN_COLLECTIVE'
      ? await deps.submissions.findActiveByClan(quest.id, clanId)
      : await deps.submissions.findActiveByMember(quest.id, memberId);

  const eligibility = evaluateEligibility({
    seasonActive: season.status === 'ACTIVE',
    scope: expected,
    allowLate: quest.allowLate,
    deadline: quest.deadline.value,
    now,
    memberSuspended: member.redCardUntil !== null && member.redCardUntil.getTime() > now.getTime(),
    memberIsWeeklyLeader: member.isWeeklyLeader,
    clanHasLeader:
      expected !== 'CLAN_COLLECTIVE' ||
      (await deps.seasons.clanHasLeader(season.id, member.clanId)),
    hasActiveSubmission: active !== null,
  });
  switch (eligibility.blockReason) {
    case null:
      break;
    case 'SEASON_NOT_ACTIVE':
      throw new ConflictError('SEASON_NOT_ACTIVE', 'Season is not active');
    case 'MEMBER_SUSPENDED':
      throw new ForbiddenError('MEMBER_SUSPENDED', 'You are suspended by a red card');
    case 'CLAN_WITHOUT_LEADER':
      throw new ForbiddenError(
        'CLAN_WITHOUT_LEADER',
        'Your clan has no weekly leader; ask the organizer to assign one',
      );
    case 'NOT_WEEKLY_LEADER':
      throw new ForbiddenError(
        'NOT_WEEKLY_LEADER',
        'Only the current weekly leader can submit clan quests',
      );
    case 'DEADLINE_PASSED':
      throw new ConflictError(
        'SUBMISSION_DEADLINE_PASSED',
        'The deadline has passed and this quest does not accept late submissions',
      );
    case 'ALREADY_SUBMITTED':
      throw new ConflictError(
        'ALREADY_SUBMITTED',
        'There is already an active submission for this quest',
      );
  }

  const text = SubmissionText.create(input.text);
  const keys = [
    ...new Set(
      (input.evidenceKeys ?? []).map(
        (raw) => EvidenceKey.createFor(raw, season.id, input.actorId).value,
      ),
    ),
  ];
  if (keys.length > MAX_EVIDENCES_PER_SUBMISSION) {
    throw new ValidationError(
      `At most ${MAX_EVIDENCES_PER_SUBMISSION} evidences per submission`,
      'TOO_MANY_EVIDENCES',
    );
  }
  if (quest.requiresEvidence && keys.length === 0) {
    throw new ValidationError('This quest requires at least one evidence', 'EVIDENCE_REQUIRED');
  }
  for (const key of keys) {
    if (!(await deps.storage.exists(key))) {
      throw new ValidationError('Evidence was not uploaded', 'EVIDENCE_NOT_UPLOADED', { key });
    }
  }

  const submission = Submission.create({
    questId: quest.id,
    seasonId: quest.seasonId,
    scope: expected,
    memberId,
    clanId,
    submittedByUserId: UniqueEntityId.restore(input.actorId),
    text: text?.value ?? null,
    evidenceKeys: keys,
    isLate: eligibility.isLate,
    now,
  });
  await deps.submissions.save(submission); // corrida: activeKey unico => ALREADY_SUBMITTED
  return {
    submissionId: submission.id.value,
    status: submission.status,
    isLate: submission.isLate,
  };
}
