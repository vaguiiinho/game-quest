import type { Clock } from '../../../../shared/application/ports/clock.port';
import { NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { evaluateEligibility } from '../../domain/submission-policy';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import type { SubmissionRepository } from '../ports/submission.repository';
import { loadQuest, loadSeasonInfo, resolveActorScope } from '../quest-access';
import { toQuestFields, type QuestOutputFields } from '../quest-output';

export type GetQuestInput = { actorId: string; questId: string };
export type GetQuestOutput = QuestOutputFields & {
  canSubmit: boolean;
  blockReason: string | null;
  /** Ultima submissao "minha" (do membro ou do cla, conforme o escopo); null se nao ha. */
  mySubmissionId: string | null;
};

export class GetQuestUseCase {
  constructor(
    private readonly quests: QuestRepository,
    private readonly submissions: SubmissionRepository,
    private readonly seasons: SeasonLookup,
    private readonly clock: Clock,
  ) {}

  async execute(input: GetQuestInput): Promise<GetQuestOutput> {
    const quest = await loadQuest(this.quests, input.questId);
    const season = await loadSeasonInfo(this.seasons, quest.seasonId.value);
    const actor = await resolveActorScope(this.seasons, season, input.actorId);
    const fields = toQuestFields(quest);

    if (actor.role === 'ORGANIZER')
      return { ...fields, canSubmit: false, blockReason: null, mySubmissionId: null };
    // Participantes nao enxergam rascunhos.
    if (!quest.isPublished) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found');

    const { member } = actor;
    const now = this.clock.now();
    const active = quest.scope.isClan
      ? await this.submissions.findActiveByClan(quest.id, UniqueEntityId.restore(member.clanId))
      : await this.submissions.findActiveByMember(quest.id, UniqueEntityId.restore(member.id));
    const eligibility = evaluateEligibility({
      seasonActive: season.status === 'ACTIVE',
      scope: quest.scope.value,
      allowLate: quest.allowLate,
      deadline: quest.deadline.value,
      now,
      memberSuspended:
        member.redCardUntil !== null && member.redCardUntil.getTime() > now.getTime(),
      memberIsWeeklyLeader: member.isWeeklyLeader,
      clanHasLeader:
        !quest.scope.isClan || (await this.seasons.clanHasLeader(season.id, member.clanId)),
      hasActiveSubmission: active !== null,
    });
    const [mine] = await this.submissions.findMine(
      [quest.id],
      UniqueEntityId.restore(member.id),
      UniqueEntityId.restore(member.clanId),
    );
    return {
      ...fields,
      canSubmit: eligibility.canSubmit,
      blockReason: eligibility.blockReason,
      mySubmissionId: mine?.id.value ?? null,
    };
  }
}
