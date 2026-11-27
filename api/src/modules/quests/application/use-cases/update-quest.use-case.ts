import type { Clock } from '../../../../shared/application/ports/clock.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { parseIsoDate } from '../../../../shared/domain/parse-iso-date';
import { Percentage } from '../../../../shared/domain/value-objects/percentage.vo';
import { XpAmount } from '../../../../shared/domain/value-objects/xp-amount.vo';
import { Deadline } from '../../domain/deadline.vo';
import { QuestDescription } from '../../domain/quest-description.vo';
import { QuestScope } from '../../domain/quest-scope.vo';
import { QuestTitle } from '../../domain/quest-title.vo';
import type { QuestChanges } from '../../domain/quest.entity';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import { assertOrganizer, loadQuest, loadSeasonInfo } from '../quest-access';

/** `maxBonusPercent`/`maxBonusXp` = `null` removem o override da missao. */
export type UpdateQuestInput = {
  actorId: string;
  questId: string;
  scope?: string;
  title?: string;
  description?: string;
  baseXp?: number;
  deadline?: string;
  allowLate?: boolean;
  requiresEvidence?: boolean;
  maxBonusPercent?: number | null;
  maxBonusXp?: number | null;
};
export type UpdateQuestOutput = { questId: string };

export class UpdateQuestUseCase {
  constructor(
    private readonly quests: QuestRepository,
    private readonly seasons: SeasonLookup,
    private readonly clock: Clock,
  ) {}

  async execute(input: UpdateQuestInput): Promise<UpdateQuestOutput> {
    const quest = await loadQuest(this.quests, input.questId);
    const season = await loadSeasonInfo(this.seasons, quest.seasonId.value);
    assertOrganizer(season, input.actorId);
    if (season.status === 'CLOSED') throw new ConflictError('SEASON_CLOSED', 'Season is closed');

    const changes: QuestChanges = {
      scope: input.scope === undefined ? undefined : QuestScope.create(input.scope),
      title: input.title === undefined ? undefined : QuestTitle.create(input.title),
      description:
        input.description === undefined ? undefined : QuestDescription.create(input.description),
      baseXp: input.baseXp === undefined ? undefined : XpAmount.create(input.baseXp),
      deadline:
        input.deadline === undefined
          ? undefined
          : Deadline.create(parseIsoDate(input.deadline, 'deadline'), this.clock.now()),
      allowLate: input.allowLate,
      requiresEvidence: input.requiresEvidence,
      maxBonusPercent:
        input.maxBonusPercent === undefined
          ? undefined
          : input.maxBonusPercent === null
            ? null
            : Percentage.create(input.maxBonusPercent),
      maxBonusXp:
        input.maxBonusXp === undefined
          ? undefined
          : input.maxBonusXp === null
            ? null
            : XpAmount.create(input.maxBonusXp),
    };
    quest.update(changes);
    await this.quests.save(quest);
    return { questId: quest.id.value };
  }
}
