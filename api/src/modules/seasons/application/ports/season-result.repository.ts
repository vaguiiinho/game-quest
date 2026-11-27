import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonResultSnapshot } from '../../domain/season-highlights';

export interface SeasonResultRepository {
  save(result: SeasonResultSnapshot): Promise<void>;
  findBySeason(seasonId: UniqueEntityId): Promise<SeasonResultSnapshot | null>;
}

export const SEASON_RESULT_REPOSITORY = Symbol('SeasonResultRepository');
