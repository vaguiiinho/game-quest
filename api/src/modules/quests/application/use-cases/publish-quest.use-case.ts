import type { Clock } from '../../../../shared/application/ports/clock.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import { assertOrganizer, loadQuest, loadSeasonInfo } from '../quest-access';

export type PublishQuestInput = { actorId: string; questId: string };
export type PublishQuestOutput = { questId: string; publishedAt: string };

export class PublishQuestUseCase {
  constructor(
    private readonly quests: QuestRepository,
    private readonly seasons: SeasonLookup,
    private readonly clock: Clock,
  ) {}

  async execute(input: PublishQuestInput): Promise<PublishQuestOutput> {
    const quest = await loadQuest(this.quests, input.questId);
    const season = await loadSeasonInfo(this.seasons, quest.seasonId.value);
    assertOrganizer(season, input.actorId);
    // R5: publicar exige temporada ACTIVE ou DRAFT
    if (season.status === 'CLOSED') throw new ConflictError('SEASON_CLOSED', 'Season is closed');

    quest.publish(this.clock.now());
    await this.quests.save(quest);
    return { questId: quest.id.value, publishedAt: (quest.publishedAt as Date).toISOString() };
  }
}
