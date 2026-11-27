import type { Clock } from '../../../../shared/application/ports/clock.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { parseIsoDate } from '../../../../shared/domain/parse-iso-date';
import { Percentage } from '../../../../shared/domain/value-objects/percentage.vo';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { XpAmount } from '../../../../shared/domain/value-objects/xp-amount.vo';
import { Deadline } from '../../domain/deadline.vo';
import { QuestDescription } from '../../domain/quest-description.vo';
import { QuestScope } from '../../domain/quest-scope.vo';
import { QuestTitle } from '../../domain/quest-title.vo';
import { Quest } from '../../domain/quest.entity';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import { assertOrganizer, loadSeasonInfo } from '../quest-access';

export type CreateQuestInput = {
  actorId: string;
  seasonId: string;
  scope: string;
  title: string;
  description: string;
  baseXp: number;
  deadline: string;
  allowLate: boolean;
  requiresEvidence: boolean;
  maxBonusPercent?: number;
  maxBonusXp?: number;
};
export type CreateQuestOutput = { questId: string; status: string };

export class CreateQuestUseCase {
  constructor(
    private readonly quests: QuestRepository,
    private readonly seasons: SeasonLookup,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateQuestInput): Promise<CreateQuestOutput> {
    const season = await loadSeasonInfo(this.seasons, input.seasonId);
    assertOrganizer(season, input.actorId);
    if (season.status === 'CLOSED') throw new ConflictError('SEASON_CLOSED', 'Season is closed');

    const now = this.clock.now();
    const quest = Quest.create({
      seasonId: UniqueEntityId.restore(input.seasonId),
      scope: QuestScope.create(input.scope),
      title: QuestTitle.create(input.title),
      description: QuestDescription.create(input.description),
      baseXp: XpAmount.create(input.baseXp),
      deadline: Deadline.create(parseIsoDate(input.deadline, 'deadline'), now),
      allowLate: input.allowLate,
      requiresEvidence: input.requiresEvidence,
      maxBonusPercent:
        input.maxBonusPercent === undefined ? null : Percentage.create(input.maxBonusPercent),
      maxBonusXp: input.maxBonusXp === undefined ? null : XpAmount.create(input.maxBonusXp),
      now,
    });
    await this.quests.save(quest);
    return { questId: quest.id.value, status: quest.status };
  }
}
