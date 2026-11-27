import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { QuestScopeName } from '../../domain/quest-scope.vo';
import type { Quest, QuestStatus } from '../../domain/quest.entity';

export interface QuestRepository {
  findById(id: UniqueEntityId): Promise<Quest | null>;
  findBySeason(
    seasonId: UniqueEntityId,
    filter?: { status?: QuestStatus; scope?: QuestScopeName },
  ): Promise<Quest[]>;
  /** Upsert. */
  save(quest: Quest): Promise<void>;
}

export const QUEST_REPOSITORY = Symbol('QuestRepository');
